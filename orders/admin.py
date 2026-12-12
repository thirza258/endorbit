from django.contrib import admin

from .models import (
    Checkout,
    InventoryLog,
    Order,
    OrderItem,
    OrderStatusHistory,
    SimulatedPayment,
)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("product_name", "unit_price", "quantity", "line_total")


class HistoryInline(admin.TabularInline):
    model = OrderStatusHistory
    extra = 0


@admin.register(Checkout)
class CheckoutAdmin(admin.ModelAdmin):
    list_display = (
        "reference",
        "buyer_user",
        "buyer_guest",
        "grand_total",
        "payment_method",
        "payment_status",
        "created_at",
    )
    search_fields = ("reference", "idempotency_key")
    readonly_fields = ("reference", "idempotency_key", "created_at")


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "number",
        "seller",
        "buyer_user",
        "status",
        "total",
        "created_at",
    )
    list_filter = ("status", "delivery_method")
    search_fields = ("number", "recipient_name", "seller__display_name")
    inlines = [OrderItemInline, HistoryInline]
    readonly_fields = ("number", "created_at", "updated_at")


@admin.register(SimulatedPayment)
class SimulatedPaymentAdmin(admin.ModelAdmin):
    list_display = ("reference", "checkout", "method", "status", "amount", "created_at")
    list_filter = ("method", "status")


@admin.register(InventoryLog)
class InventoryLogAdmin(admin.ModelAdmin):
    list_display = ("product", "variant", "quantity_delta", "stock_after", "reason", "created_at")
    list_filter = ("reason",)
    search_fields = ("product__name", "note")