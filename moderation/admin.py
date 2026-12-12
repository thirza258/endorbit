from django.contrib import admin

from .models import ProductReport


@admin.register(ProductReport)
class ProductReportAdmin(admin.ModelAdmin):
    list_display = ("id", "product_name", "seller_name", "reason", "status", "created_at")
    list_filter = ("reason", "status")
    search_fields = ("product_name", "seller_name", "details")
    readonly_fields = ("created_at", "reviewed_at")