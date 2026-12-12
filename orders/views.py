from __future__ import annotations

from django.conf import settings
from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.response import Response

from accounts.permissions import ensure_not_suspended
from accounts.services import get_actor
from endorbit.pagination import StandardPagination
from endorbit.ratelimit import is_rate_limited, rate_limit_identity

from .models import Checkout, Order
from .serializers import (
    CheckoutCreateSerializer,
    CheckoutSerializer,
    OrderDetailSerializer,
    OrderListSerializer,
)
from .services import (
    build_preview,
    buyer_cancel_order,
    buyer_orders,
    create_checkout,
    get_order_for_actor,
    seller_orders,
    seller_transition,
)


@api_view(["POST"])
def checkout_preview(request):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    preview = build_preview(
        actor,
        delivery_method=request.data.get("delivery_method") or "standard",
        item_ids=request.data.get("cart_item_ids") or None,
    )
    return Response(preview)


@api_view(["POST"])
def checkout_create(request):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    limit = (
        60
        if actor.is_authenticated
        else settings.ENDORBIT["GUEST_CHECKOUTS_PER_HOUR"]
    )
    if is_rate_limited(f"checkout:{rate_limit_identity(request)}", limit, 3600):
        return Response(
            {"detail": "Too many checkout attempts. Try again shortly."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    serializer = CheckoutCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    checkout, duplicate = create_checkout(actor, serializer.validated_data)
    checkout = (
        Checkout.objects.select_related("payment")
        .prefetch_related("orders__items", "orders__seller")
        .get(pk=checkout.pk)
    )
    data = CheckoutSerializer(
        checkout, context={"request": request}
    ).data
    data["duplicate_submission"] = duplicate
    return Response(
        data,
        status=status.HTTP_200_OK if duplicate else status.HTTP_201_CREATED,
    )


@api_view(["GET"])
def checkout_detail(request, reference):
    actor = get_actor(request)
    checkout = (
        Checkout.objects.select_related("payment")
        .prefetch_related("orders__items", "orders__seller")
        .filter(reference=reference)
        .first()
    )
    if checkout is None:
        raise NotFound("Checkout not found.")
    is_buyer = (
        (actor.is_authenticated and checkout.buyer_user_id == actor.user.pk)
        or (actor.guest and checkout.buyer_guest_id == actor.guest.pk)
        or (actor.is_authenticated and actor.user.is_staff)
    )
    if not is_buyer:
        raise NotFound("Checkout not found.")
    return Response(
        CheckoutSerializer(checkout, context={"request": request}).data
    )


class BuyerOrdersView(ListAPIView):
    serializer_class = OrderListSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        actor = get_actor(self.request)
        queryset = buyer_orders(actor).select_related("seller", "checkout", "buyer_user", "buyer_guest").prefetch_related("items")
        status_filter = self.request.query_params.get("status")
        if status_filter == "active":
            queryset = queryset.filter(
                status__in=[
                    Order.Status.PENDING,
                    Order.Status.CONFIRMED,
                    Order.Status.PROCESSING,
                    Order.Status.READY_FOR_SHIPMENT,
                    Order.Status.SHIPPED,
                ]
            )
        elif status_filter and status_filter != "all":
            queryset = queryset.filter(status=status_filter)
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            queryset = queryset.filter(
                Q(number__icontains=q) | Q(items__product_name__icontains=q)
            ).distinct()
        return queryset.order_by("-created_at")

    def get_serializer_context(self):
        return {**super().get_serializer_context()}


@api_view(["GET"])
def buyer_order_detail(request, number):
    actor = get_actor(request)
    order = get_order_for_actor(actor, number)
    return Response(
        OrderDetailSerializer(order, context={"request": request}).data
    )


@api_view(["POST"])
def buyer_order_cancel(request, number):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    order = get_order_for_actor(actor, number)
    order = buyer_cancel_order(actor, order, note=str(request.data.get("note") or ""))
    order = Order.objects.select_related("seller", "checkout").prefetch_related(
        "items", "history"
    ).get(pk=order.pk)
    return Response(OrderDetailSerializer(order, context={"request": request}).data)


class SellerOrdersView(ListAPIView):
    serializer_class = OrderListSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        actor = get_actor(self.request)
        queryset = seller_orders(actor).select_related("seller", "checkout", "buyer_user", "buyer_guest").prefetch_related("items")
        status_filter = self.request.query_params.get("status")
        if status_filter and status_filter != "all":
            queryset = queryset.filter(status=status_filter)
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            queryset = queryset.filter(
                Q(number__icontains=q)
                | Q(items__product_name__icontains=q)
                | Q(recipient_name__icontains=q)
            ).distinct()
        return queryset.order_by("-created_at")


@api_view(["POST"])
def seller_order_transition(request, number):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    order = Order.objects.filter(number=number).first()
    if order is None:
        raise NotFound("Order not found.")
    new_status = str(request.data.get("status") or "").strip()
    if not new_status:
        raise ValidationError({"status": "Choose a new order status."})
    order = seller_transition(
        actor, order, new_status, note=str(request.data.get("note") or "")
    )
    order = Order.objects.select_related("seller", "checkout").prefetch_related(
        "items", "history"
    ).get(pk=order.pk)
    return Response(OrderDetailSerializer(order, context={"request": request}).data)