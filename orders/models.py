from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from accounts.models import GuestSession, SellerProfile
from endorbit.utils import public_reference

User = settings.AUTH_USER_MODEL


def default_cancellation_deadline():
    return timezone.now() + timedelta(
        hours=settings.ENDORBIT["CANCELLATION_WINDOW_HOURS"]
    )


def default_checkout_reference():
    return public_reference("CHK")


def default_order_number():
    return public_reference("ORD")


def default_payment_reference():
    return public_reference("SIMULATED-PAY")


class Checkout(models.Model):
    class DeliveryMethod(models.TextChoices):
        STANDARD = "standard", "Standard delivery"
        EXPRESS = "express", "Express delivery"
        SAME_DAY = "same_day", "Same-day delivery"
        DIGITAL = "digital", "Digital delivery"

    class PaymentMethod(models.TextChoices):
        EWALLET = "ewallet", "Simulated e-wallet"
        BANK_TRANSFER = "bank_transfer", "Simulated bank transfer"
        COD = "cod", "Cash on delivery simulation"
        DEMO = "demo", "Demo payment"

    class PaymentStatus(models.TextChoices):
        PAID = "simulated_paid", "Simulated paid"
        REFUNDED = "simulated_refunded", "Simulated refunded"

    reference = models.CharField(
        max_length=32, unique=True, default=default_checkout_reference, editable=False
    )
    idempotency_key = models.CharField(max_length=100, unique=True)
    buyer_user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="checkouts",
    )
    buyer_guest = models.ForeignKey(
        GuestSession,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="checkouts",
    )
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    discount_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    shipping_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    grand_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    item_count = models.PositiveIntegerField(default=0)
    currency = models.CharField(max_length=8, default="IDR")
    delivery_method = models.CharField(
        max_length=20, choices=DeliveryMethod.choices, default=DeliveryMethod.STANDARD
    )
    recipient_name = models.CharField(max_length=100)
    delivery_location = models.CharField(max_length=200)
    payment_method = models.CharField(
        max_length=30, choices=PaymentMethod.choices, default=PaymentMethod.DEMO
    )
    payment_status = models.CharField(
        max_length=30, choices=PaymentStatus.choices, default=PaymentStatus.PAID
    )
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["-created_at"])]

    def __str__(self):
        return self.reference


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending confirmation"
        CONFIRMED = "confirmed", "Confirmed"
        PROCESSING = "processing", "Processing"
        READY_FOR_SHIPMENT = "ready_for_shipment", "Ready for shipment"
        SHIPPED = "shipped", "Shipped (simulated)"
        DELIVERED = "delivered", "Delivered (simulated)"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"
        REFUNDED = "refunded", "Refunded (simulated)"

    number = models.CharField(
        max_length=32, unique=True, default=default_order_number, editable=False
    )
    checkout = models.ForeignKey(
        Checkout, on_delete=models.CASCADE, related_name="orders"
    )
    seller = models.ForeignKey(
        SellerProfile, on_delete=models.PROTECT, related_name="orders"
    )
    buyer_user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="orders",
    )
    buyer_guest = models.ForeignKey(
        GuestSession,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="orders",
    )
    status = models.CharField(
        max_length=30, choices=Status.choices, default=Status.PENDING
    )
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    discount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    shipping_fee = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    currency = models.CharField(max_length=8, default="IDR")
    delivery_method = models.CharField(
        max_length=20, choices=Checkout.DeliveryMethod.choices
    )
    recipient_name = models.CharField(max_length=100)
    delivery_location = models.CharField(max_length=200)
    seller_note = models.CharField(max_length=300, blank=True)
    cancellation_deadline = models.DateTimeField(default=default_cancellation_deadline)
    inventory_restored = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["seller", "status", "-created_at"]),
            models.Index(fields=["buyer_user", "-created_at"]),
            models.Index(fields=["buyer_guest", "-created_at"]),
            models.Index(fields=["status"]),
        ]

    def __str__(self):
        return self.number

    @property
    def item_count(self):
        return sum(item.quantity for item in self.items.all())

    @property
    def can_cancel(self):
        return (
            self.status in {self.Status.PENDING, self.Status.CONFIRMED, self.Status.PROCESSING}
            and timezone.now() < self.cancellation_deadline
        )


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        "marketplace.Product", null=True, blank=True, on_delete=models.SET_NULL
    )
    variant = models.ForeignKey(
        "marketplace.ProductVariant",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    product_name = models.CharField(max_length=200)
    product_slug = models.SlugField(max_length=240, blank=True)
    image_url = models.URLField(max_length=600, blank=True)
    seller_name = models.CharField(max_length=120)
    variant_name = models.CharField(max_length=120, blank=True)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    quantity = models.PositiveIntegerField()
    line_total = models.DecimalField(max_digits=14, decimal_places=2)
    reviewed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.product_name} x{self.quantity}"


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(
        Order, on_delete=models.CASCADE, related_name="history"
    )
    from_status = models.CharField(max_length=30, blank=True)
    to_status = models.CharField(max_length=30)
    actor_user = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL
    )
    actor_guest = models.ForeignKey(
        GuestSession, null=True, blank=True, on_delete=models.SET_NULL
    )
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self):
        return f"{self.from_status or 'new'} → {self.to_status}"


class SimulatedPayment(models.Model):
    checkout = models.OneToOneField(
        Checkout, on_delete=models.CASCADE, related_name="payment"
    )
    method = models.CharField(max_length=30, choices=Checkout.PaymentMethod.choices)
    status = models.CharField(max_length=30, default="simulated_paid")
    reference = models.CharField(
        max_length=40, default=default_payment_reference, editable=False
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=8, default="IDR")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.reference} ({self.status})"


class InventoryLog(models.Model):
    class Reason(models.TextChoices):
        ORDER = "order", "Order reserved"
        CANCEL = "cancel", "Order cancelled / restored"
        MANUAL = "manual", "Manual adjustment"
        SEED = "seed", "Demo seed"

    product = models.ForeignKey(
        "marketplace.Product",
        on_delete=models.CASCADE,
        related_name="inventory_logs",
    )
    variant = models.ForeignKey(
        "marketplace.ProductVariant",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )
    order_item = models.ForeignKey(
        OrderItem, null=True, blank=True, on_delete=models.SET_NULL
    )
    quantity_delta = models.IntegerField()
    stock_after = models.PositiveIntegerField()
    reason = models.CharField(max_length=20, choices=Reason.choices)
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["product", "-created_at"])]

    def __str__(self):
        return f"{self.product.name}: {self.quantity_delta:+d}"