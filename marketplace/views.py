from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import ensure_not_suspended
from accounts.services import audit, get_actor, owns_seller, seller_for_actor
from endorbit.pagination import StandardPagination
from endorbit.ratelimit import is_rate_limited, rate_limit_identity
from reviews.models import Review
from reviews.serializers import ReviewSerializer

from .models import Category, Product, ProductImage
from .serializers import (
    CategorySerializer,
    ProductDetailSerializer,
    ProductImageSerializer,
    ProductListSerializer,
    ProductWriteSerializer,
    SellerProductSerializer,
    seller_payload,
)
from .services import (
    activity_feed,
    category_with_counts,
    home_feed,
    public_products,
    recommended_for_actor,
    record_view,
    similar_products,
    apply_filters,
)
from .models import validate_product_image


def favorited_ids_for(actor) -> set[int]:
    from wishlist.models import WishlistItem

    if actor.is_authenticated:
        return set(
            WishlistItem.objects.filter(user=actor.user).values_list(
                "product_id", flat=True
            )
        )
    if actor.guest:
        return set(
            WishlistItem.objects.filter(guest=actor.guest).values_list(
                "product_id", flat=True
            )
        )
    return set()


class ProductListView(ListAPIView):
    serializer_class = ProductListSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        return apply_filters(public_products(), self.request.query_params)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        actor = get_actor(self.request)
        context["favorited_ids"] = favorited_ids_for(actor)
        return context


class ProductDetailView(APIView):
    def get(self, request, slug):
        actor = get_actor(request)
        product = (
            Product.objects.select_related("category", "seller")
            .prefetch_related("images", "variants")
            .filter(slug=slug)
            .first()
        )
        if product is None:
            return Response({"detail": "Product not found."}, status=404)
        owner = owns_seller(actor, product.seller)
        if not product.is_public and not owner:
            return Response({"detail": "Product not found."}, status=404)

        if not owner:
            record_view(product, request)

        recent_reviews = (
            Review.objects.filter(product=product)
            .select_related("buyer_user")
            .order_by("-created_at")[:6]
        )
        context = {
            "request": request,
            "favorited_ids": favorited_ids_for(actor),
        }
        data = ProductDetailSerializer(product, context=context).data
        data["similar"] = ProductListSerializer(
            similar_products(product), many=True, context=context
        ).data
        data["recent_reviews"] = ReviewSerializer(
            recent_reviews, many=True, context={"request": request}
        ).data
        data["simulation_notice"] = (
            "All listings, prices and purchases on Endorbit are simulated."
        )
        return Response(data)


@api_view(["GET"])
def categories(request):
    flat = Category.objects.filter(is_active=True).order_by("sort_order", "name")
    return Response(
        {
            "categories": category_with_counts(),
            "flat": CategorySerializer(flat, many=True).data,
        }
    )


@api_view(["GET"])
def home(request):
    actor = get_actor(request)
    feed = home_feed()
    context = {
        "request": request,
        "favorited_ids": favorited_ids_for(actor),
    }
    for key in ("featured", "trending", "recent", "best_rated", "popular"):
        feed[key] = ProductListSerializer(
            feed[key], many=True, context=context
        ).data
    feed["recommended"] = ProductListSerializer(
        recommended_for_actor(actor), many=True, context=context
    ).data
    return Response(feed)


@api_view(["GET"])
def activity(request):
    return Response({"results": activity_feed(limit=20)})


@api_view(["GET"])
def seller_profile(request, seller_id):
    from accounts.models import SellerProfile

    seller = get_object_or_404(SellerProfile, pk=seller_id)
    return Response(seller_payload(seller, request))


class SellerProductsListView(ListAPIView):
    serializer_class = ProductListSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        actor = get_actor(self.request)
        seller = seller_for_actor(actor, create=False)
        if seller is None:
            return Product.objects.none()
        queryset = Product.objects.filter(seller=seller).select_related(
            "category", "seller"
        ).prefetch_related("images", "variants")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        stock_filter = self.request.query_params.get("stock")
        if stock_filter == "out":
            queryset = queryset.filter(stock=0)
        elif stock_filter == "in":
            queryset = queryset.filter(stock__gt=0)
        q = self.request.query_params.get("q")
        if q:
            queryset = queryset.filter(
                Q(name__icontains=q) | Q(brand__icontains=q)
            )
        return queryset.order_by("-created_at")

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["favorited_ids"] = favorited_ids_for(get_actor(self.request))
        return context


class SellerProductCreateView(APIView):
    def post(self, request):
        actor = get_actor(request)
        ensure_not_suspended(actor)
        if is_rate_limited(f"product-create:{rate_limit_identity(request)}", 30, 3600):
            return Response(
                {"detail": "You are publishing too quickly. Try again later."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        seller = seller_for_actor(actor)
        desired_status = request.data.get("status") or Product.Status.DRAFT

        if not actor.is_authenticated:
            from django.conf import settings

            active = Product.objects.filter(seller=seller).exclude(
                status=Product.Status.ARCHIVED
            ).count()
            if active >= settings.ENDORBIT["GUEST_MAX_ACTIVE_LISTINGS"]:
                raise ValidationError(
                    {
                        "detail": (
                            "Guest sellers can keep up to "
                            f"{settings.ENDORBIT['GUEST_MAX_ACTIVE_LISTINGS']} active listings. "
                            "Create a free account to publish more."
                        )
                    }
                )
            from django.utils import timezone

            today = Product.objects.filter(
                seller=seller, created_at__date=timezone.localdate()
            ).count()
            if today >= settings.ENDORBIT["GUEST_LISTINGS_PER_DAY"]:
                raise ValidationError(
                    {"detail": "Daily guest listing limit reached. Try again tomorrow."}
                )

        serializer = ProductWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = serializer.save(seller=seller, status=desired_status)
        audit(
            request,
            "product.created",
            target_type="product",
            target_id=product.pk,
            metadata={"status": product.status},
        )
        if product.status == Product.Status.PUBLISHED:
            from notifications.services import notify_seller_actor

            notify_seller_actor(
                seller,
                kind="product_published",
                title="Your listing is live",
                message=f"“{product.name}” is now visible in the shared marketplace.",
                url=f"/products/{product.slug}",
            )
        return Response(
            ProductDetailSerializer(
                product, context={"request": request}
            ).data,
            status=status.HTTP_201_CREATED,
        )


def _own_product_or_404(request, pk):
    actor = get_actor(request)
    product = (
        Product.objects.select_related("seller", "category")
        .prefetch_related("images", "variants")
        .filter(pk=pk)
        .first()
    )
    if product is None or not owns_seller(actor, product.seller):
        raise PermissionDenied("You can only manage your own listings.")
    return product


class SellerProductDetailView(APIView):
    def get(self, request, pk):
        product = _own_product_or_404(request, pk)
        return Response(
            ProductDetailSerializer(product, context={"request": request}).data
        )

    def patch(self, request, pk):
        actor = get_actor(request)
        ensure_not_suspended(actor)
        product = _own_product_or_404(request, pk)
        if product.is_removed:
            raise PermissionDenied(
                "This listing was removed by moderation and cannot be edited."
            )
        old_status = product.status
        serializer = ProductWriteSerializer(product, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        audit(
            request,
            "product.updated",
            target_type="product",
            target_id=product.pk,
            metadata={"status": product.status},
        )
        if (
            product.status == Product.Status.PUBLISHED
            and old_status != Product.Status.PUBLISHED
        ):
            from notifications.services import notify_seller_actor

            notify_seller_actor(
                product.seller,
                kind="product_published",
                title="Your listing is live",
                message=f"“{product.name}” is now visible in the shared marketplace.",
                url=f"/products/{product.slug}",
            )
        return Response(
            ProductDetailSerializer(product, context={"request": request}).data
        )

    def delete(self, request, pk):
        actor = get_actor(request)
        ensure_not_suspended(actor)
        product = _own_product_or_404(request, pk)
        product_id = product.pk
        product_name = product.name
        product.delete()
        audit(
            request,
            "product.deleted",
            target_type="product",
            target_id=product_id,
            metadata={"name": product_name},
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class SellerProductImageUploadView(APIView):
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        actor = get_actor(request)
        ensure_not_suspended(actor)
        product = _own_product_or_404(request, pk)
        files = request.FILES.getlist("images") or request.FILES.getlist("image")
        if not files:
            raise ValidationError({"images": "Choose at least one image file."})
        existing = product.images.count()
        if existing + len(files) > 8:
            raise ValidationError({"images": "A listing can have at most 8 images."})

        created = []
        for index, file in enumerate(files):
            try:
                validate_product_image(file)
            except DjangoValidationError as exc:
                raise ValidationError({"images": exc.messages}) from exc
            image = ProductImage.objects.create(
                product=product,
                image=file,
                alt=f"{product.name} image",
                is_primary=(existing == 0 and index == 0),
                sort_order=existing + index,
            )
            created.append(image)

        if existing == 0:
            ProductImage.objects.filter(product=product).exclude(
                pk=created[0].pk
            ).update(is_primary=False)
            created[0].is_primary = True
            created[0].save(update_fields=["is_primary"])

        audit(
            request,
            "product.images_uploaded",
            target_type="product",
            target_id=product.pk,
            metadata={"count": len(created)},
        )
        return Response(
            ProductImageSerializer(
                created, many=True, context={"request": request}
            ).data,
            status=status.HTTP_201_CREATED,
        )


class SellerProductImageDetailView(APIView):
    def patch(self, request, pk, image_id):
        actor = get_actor(request)
        ensure_not_suspended(actor)
        product = _own_product_or_404(request, pk)
        image = get_object_or_404(ProductImage, pk=image_id, product=product)
        if request.data.get("is_primary") is True:
            product.images.update(is_primary=False)
            image.is_primary = True
        if "alt" in request.data:
            image.alt = str(request.data.get("alt") or "")[:200]
        if "sort_order" in request.data:
            try:
                image.sort_order = max(0, int(request.data["sort_order"]))
            except (TypeError, ValueError):
                pass
        image.save()
        return Response(
            ProductImageSerializer(image, context={"request": request}).data
        )

    def delete(self, request, pk, image_id):
        actor = get_actor(request)
        ensure_not_suspended(actor)
        product = _own_product_or_404(request, pk)
        image = get_object_or_404(ProductImage, pk=image_id, product=product)
        was_primary = image.is_primary
        image.delete()
        if was_primary:
            replacement = product.images.first()
            if replacement:
                replacement.is_primary = True
                replacement.save(update_fields=["is_primary"])
        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["GET"])
def simulate_public_seller_products(request, seller_id):
    from accounts.models import SellerProfile

    seller = get_object_or_404(SellerProfile, pk=seller_id)
    queryset = public_products().filter(seller=seller)
    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    serializer = ProductListSerializer(
        page,
        many=True,
        context={
            "request": request,
            "favorited_ids": favorited_ids_for(get_actor(request)),
        },
    )
    return paginator.get_paginated_response(serializer.data)