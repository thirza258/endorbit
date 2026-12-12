from __future__ import annotations

from django.conf import settings
from django.db import transaction
from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from accounts.permissions import ensure_not_suspended
from accounts.services import get_actor
from endorbit.pagination import StandardPagination
from endorbit.ratelimit import is_rate_limited, rate_limit_identity
from marketplace.models import Product
from orders.models import Order, OrderItem

from .models import Review
from .serializers import (
    ReviewSerializer,
    ReviewUpdateSerializer,
    ReviewWriteSerializer,
)
from .services import recalculate_product_rating, review_summary


@api_view(["GET"])
def product_reviews(request, slug):
    product = get_object_or_404(Product, slug=slug)
    queryset = Review.objects.filter(product=product).select_related(
        "buyer_user", "buyer_guest", "order_item__order"
    )
    rating_filter = request.query_params.get("rating")
    if rating_filter and rating_filter.isdigit():
        queryset = queryset.filter(rating=int(rating_filter))
    sort = request.query_params.get("sort") or "newest"
    if sort == "highest":
        queryset = queryset.order_by("-rating", "-created_at")
    elif sort == "lowest":
        queryset = queryset.order_by("rating", "-created_at")
    else:
        queryset = queryset.order_by("-created_at")

    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    payload = paginator.get_paginated_response(
        ReviewSerializer(page, many=True, context={"request": request}).data
    ).data
    payload["summary"] = review_summary(product)
    return Response(payload)


def _eligible_items(actor):
    if actor.is_authenticated:
        base = OrderItem.objects.filter(
            order__buyer_user=actor.user,
            order__status__in=[Order.Status.DELIVERED, Order.Status.COMPLETED],
            reviewed=False,
            product__isnull=False,
        )
    elif actor.guest:
        base = OrderItem.objects.filter(
            order__buyer_guest=actor.guest,
            order__status__in=[Order.Status.DELIVERED, Order.Status.COMPLETED],
            reviewed=False,
            product__isnull=False,
        )
    else:
        base = OrderItem.objects.none()
    return base.select_related("order", "product")


@api_view(["GET"])
def eligible_reviews(request):
    actor = get_actor(request)
    rows = []
    for item in _eligible_items(actor).order_by("-order__created_at"):
        rows.append(
            {
                "order_item_id": item.pk,
                "order_number": item.order.number,
                "product": {
                    "id": item.product_id,
                    "slug": item.product.slug,
                    "name": item.product_name,
                    "image": item.image_url,
                },
                "variant": item.variant_name,
                "quantity": item.quantity,
                "delivered_at": item.order.updated_at,
                "status": item.order.status,
            }
        )
    return Response({"results": rows, "count": len(rows)})


@api_view(["GET"])
def my_reviews(request):
    actor = get_actor(request)
    if actor.is_authenticated:
        queryset = Review.objects.filter(buyer_user=actor.user)
    elif actor.guest:
        queryset = Review.objects.filter(buyer_guest=actor.guest)
    else:
        queryset = Review.objects.none()
    queryset = queryset.select_related(
        "product", "buyer_user", "buyer_guest", "order_item__order"
    )
    return Response(
        {
            "results": ReviewSerializer(
                queryset, many=True, context={"request": request}
            ).data
        }
    )


@api_view(["POST"])
def create_review(request):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    if is_rate_limited(f"review:{rate_limit_identity(request)}", settings.ENDORBIT["REVIEWS_PER_HOUR"], 3600):
        return Response(
            {"detail": "You are reviewing too quickly. Slow down a little."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    serializer = ReviewWriteSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    with transaction.atomic():
        item = (
            OrderItem.objects.select_for_update()
            .select_related("order", "product")
            .filter(pk=data["order_item"])
            .first()
        )
        if item is None or item.product_id is None:
            raise NotFound("Purchased item not found.")
        order = item.order
        is_buyer = (
            (actor.is_authenticated and order.buyer_user_id == actor.user.pk)
            or (actor.guest and order.buyer_guest_id == actor.guest.pk)
        )
        if not is_buyer:
            raise PermissionDenied("You can only review items you purchased.")
        if order.status not in {Order.Status.DELIVERED, Order.Status.COMPLETED}:
            raise ValidationError(
                {"detail": "Reviews open after the simulated delivery completes."}
            )
        if item.reviewed or Review.objects.filter(order_item=item).exists():
            raise ValidationError({"detail": "You already reviewed this item."})

        review = Review.objects.create(
            product=item.product,
            order_item=item,
            buyer_user=actor.user if actor.is_authenticated else None,
            buyer_guest=None if actor.is_authenticated else actor.guest,
            rating=data["rating"],
            title=data.get("title", ""),
            body=data["body"],
            image_urls=data.get("image_urls") or [],
        )
        item.reviewed = True
        item.save(update_fields=["reviewed"])
        recalculate_product_rating(item.product)

        from notifications.services import notify_seller_actor

        notify_seller_actor(
            item.product.seller,
            kind="review_received",
            title=f"New {review.rating}-star review",
            message=f"“{item.product.name}” received a verified simulated review.",
            url=f"/products/{item.product.slug}",
        )

    return Response(
        ReviewSerializer(review, context={"request": request}).data,
        status=status.HTTP_201_CREATED,
    )


def _own_review_or_404(actor, review_id):
    review = (
        Review.objects.select_related("product", "buyer_user", "buyer_guest", "order_item__order")
        .filter(pk=review_id)
        .first()
    )
    if review is None:
        raise NotFound("Review not found.")
    is_owner = (
        (actor.is_authenticated and review.buyer_user_id == actor.user.pk)
        or (actor.guest and review.buyer_guest_id == actor.guest.pk)
    )
    if not is_owner:
        raise PermissionDenied("You can only edit your own reviews.")
    return review


@api_view(["PATCH", "DELETE"])
def review_detail(request, review_id):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    review = _own_review_or_404(actor, review_id)
    if request.method == "DELETE":
        product = review.product
        order_item = review.order_item
        review.delete()
        if order_item:
            order_item.reviewed = False
            order_item.save(update_fields=["reviewed"])
        recalculate_product_rating(product)
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = ReviewUpdateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    for field, value in serializer.validated_data.items():
        setattr(review, field, value)
    review.save()
    recalculate_product_rating(review.product)
    return Response(
        ReviewSerializer(review, context={"request": request}).data
    )


@api_view(["GET"])
def seller_reviews(request):
    actor = get_actor(request)
    if actor.is_authenticated:
        seller_q = {"product__seller__user": actor.user}
    elif actor.guest:
        seller_q = {"product__seller__guest": actor.guest}
    else:
        seller_q = None
    if seller_q is None:
        return Response({"results": [], "count": 0, "summary": {"average": 0, "count": 0}})
    queryset = Review.objects.filter(**seller_q).select_related(
        "product", "buyer_user", "buyer_guest", "order_item__order"
    )
    aggregates = queryset.aggregate(avg=Avg("rating"), count=Count("id"))
    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    payload = paginator.get_paginated_response(
        ReviewSerializer(page, many=True, context={"request": request}).data
    ).data
    payload["summary"] = {
        "average": round(float(aggregates["avg"] or 0), 2),
        "count": aggregates["count"] or 0,
    }
    return Response(payload)