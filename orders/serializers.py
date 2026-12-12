from __future__ import annotations

from django.conf import settings
from rest_framework import serializers

from accounts.services import display_name_for_user
from marketplace.serializers import absolute_url

from .models import Checkout, Order, OrderItem, OrderStatusHistory, SimulatedPayment


def buyer_display(order):
    if order.buyer_user_id:
        return display_name_for_user(order.buyer_user)
    if order.buyer_guest_id:
        return order.buyer_guest.display_name
    return "Deleted identity"


def seller_display(order):
    return order.seller.display_name if order.seller_id else "Deleted seller"


class OrderItemSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    variant = serializers.CharField(source="variant_name", read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "product_name",
            "product_slug",
            "image",
            "seller_name",
            "variant",
            "unit_price",
            "quantity",
            "line_total",
            "reviewed",
            "created_at",
        ]

    def get_image(self, obj):
        return absolute_url(self.context.get("request"), obj.image_url)


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    actor_role = serializers.SerializerMethodField()
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = OrderStatusHistory
        fields = [
            "id",
            "from_status",
            "to_status",
            "status_label",
            "actor_role",
            "note",
            "created_at",
        ]

    def get_status_label(self, obj):
        return dict(Order.Status.choices).get(obj.to_status, obj.to_status)

    def get_actor_role(self, obj):
        order = obj.order
        if obj.actor_user_id:
            if order.seller and order.seller.user_id == obj.actor_user_id:
                return "seller"
            if order.buyer_user_id == obj.actor_user_id:
                return "buyer"
            if obj.actor_user.is_staff:
                return "admin"
            return "system"
        if obj.actor_guest_id:
            if order.buyer_guest_id == obj.actor_guest_id:
                return "buyer"
            return "guest"
        return "system"


class SimulatedPaymentSerializer(serializers.ModelSerializer):
    method_label = serializers.SerializerMethodField()

    class Meta:
        model = SimulatedPayment
        fields = ["reference", "method", "method_label", "status", "amount", "currency", "created_at"]

    def get_method_label(self, obj):
        return dict(Checkout.PaymentMethod.choices).get(obj.method, obj.method)


class OrderListSerializer(serializers.ModelSerializer):
    seller = serializers.SerializerMethodField()
    buyer = serializers.SerializerMethodField()
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    item_count = serializers.SerializerMethodField()
    preview_image = serializers.SerializerMethodField()
    first_item_name = serializers.SerializerMethodField()
    checkout_reference = serializers.CharField(source="checkout.reference", read_only=True)
    can_cancel = serializers.BooleanField(read_only=True)

    class Meta:
        model = Order
        fields = [
            "number",
            "status",
            "status_label",
            "checkout_reference",
            "seller",
            "buyer",
            "item_count",
            "preview_image",
            "first_item_name",
            "subtotal",
            "discount",
            "shipping_fee",
            "total",
            "currency",
            "delivery_method",
            "recipient_name",
            "delivery_location",
            "cancellation_deadline",
            "can_cancel",
            "created_at",
            "updated_at",
        ]

    def get_seller(self, obj):
        return {
            "id": obj.seller_id,
            "display_name": obj.seller.display_name,
            "avatar_url": absolute_url(self.context.get("request"), obj.seller.avatar_url),
            "is_registered": obj.seller.is_registered,
        }

    def get_buyer(self, obj):
        return {
            "display_name": buyer_display(obj),
            "is_guest": obj.buyer_guest_id is not None,
        }

    def get_item_count(self, obj):
        items = getattr(obj, "prefetched_items", None)
        if items is None:
            items = list(obj.items.all())
        return sum(item.quantity for item in items)

    def get_preview_image(self, obj):
        items = getattr(obj, "prefetched_items", None)
        if items is None:
            items = list(obj.items.all())
        if not items:
            return ""
        return absolute_url(self.context.get("request"), items[0].image_url)

    def get_first_item_name(self, obj):
        items = getattr(obj, "prefetched_items", None)
        if items is None:
            items = list(obj.items.all())
        return items[0].product_name if items else ""


class OrderDetailSerializer(OrderListSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    history = OrderStatusHistorySerializer(many=True, read_only=True)
    payment = serializers.SerializerMethodField()
    simulation_notice = serializers.SerializerMethodField()

    class Meta(OrderListSerializer.Meta):
        fields = OrderListSerializer.Meta.fields + [
            "items",
            "history",
            "payment",
            "seller_note",
            "completed_at",
            "cancelled_at",
            "inventory_restored",
            "simulation_notice",
        ]

    def get_payment(self, obj):
        payment = getattr(obj.checkout, "payment", None)
        return SimulatedPaymentSerializer(payment).data if payment else None

    def get_simulation_notice(self, obj):
        return settings.ENDORBIT["SIMULATION_NOTICE"]


class CheckoutSerializer(serializers.ModelSerializer):
    orders = serializers.SerializerMethodField()
    payment = serializers.SerializerMethodField()
    summary = serializers.SerializerMethodField()
    simulation_notice = serializers.SerializerMethodField()

    class Meta:
        model = Checkout
        fields = [
            "reference",
            "subtotal",
            "discount_total",
            "shipping_total",
            "grand_total",
            "item_count",
            "currency",
            "delivery_method",
            "recipient_name",
            "delivery_location",
            "payment_method",
            "payment_status",
            "note",
            "orders",
            "payment",
            "summary",
            "simulation_notice",
            "created_at",
        ]

    def get_orders(self, obj):
        orders = obj.orders.select_related("seller", "checkout").prefetch_related("items")
        return OrderListSerializer(
            list(orders), many=True, context=self.context
        ).data

    def get_payment(self, obj):
        payment = getattr(obj, "payment", None)
        return SimulatedPaymentSerializer(payment).data if payment else None

    def get_summary(self, obj):
        return {
            "subtotal": str(obj.subtotal),
            "discount_total": str(obj.discount_total),
            "shipping_total": str(obj.shipping_total),
            "grand_total": str(obj.grand_total),
            "item_count": obj.item_count,
            "seller_count": len(obj.orders.all()),
            "currency": obj.currency,
        }

    def get_simulation_notice(self, obj):
        return settings.ENDORBIT["SIMULATION_NOTICE"]


class CheckoutCreateSerializer(serializers.Serializer):
    idempotency_key = serializers.CharField(min_length=8, max_length=100)
    delivery_method = serializers.ChoiceField(
        choices=Checkout.DeliveryMethod.choices, default=Checkout.DeliveryMethod.STANDARD
    )
    payment_method = serializers.ChoiceField(
        choices=Checkout.PaymentMethod.choices, default=Checkout.PaymentMethod.DEMO
    )
    recipient_name = serializers.CharField(min_length=2, max_length=100)
    delivery_location = serializers.CharField(min_length=3, max_length=200)
    cart_item_ids = serializers.ListField(
        child=serializers.IntegerField(), required=False, allow_empty=False
    )
    note = serializers.CharField(required=False, allow_blank=True, max_length=300)

    def validate(self, attrs):
        from .services import SENSITIVE_FIELDS

        if SENSITIVE_FIELDS.intersection(set(self.initial_data.keys())):
            raise serializers.ValidationError(
                "Endorbit never collects real payment credentials. "
                "Choose a simulated payment method instead."
            )
        return attrs