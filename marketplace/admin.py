from django.contrib import admin

from .models import Category, Product, ProductImage, ProductVariant


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 0


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 0


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "parent", "icon", "sort_order", "is_active")
    list_filter = ("is_active", "parent")
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "seller",
        "category",
        "price",
        "stock",
        "status",
        "is_featured",
        "is_removed",
        "rating_average",
        "created_at",
    )
    list_filter = ("status", "condition", "is_featured", "is_removed", "category")
    search_fields = ("name", "brand", "sku", "seller__display_name")
    inlines = [ProductImageInline, ProductVariantInline]
    readonly_fields = (
        "views_count",
        "favorites_count",
        "sales_count",
        "rating_average",
        "review_count",
        "created_at",
        "updated_at",
    )
    actions = ["publish", "pause", "archive"]

    @admin.action(description="Publish selected listings")
    def publish(self, request, queryset):
        queryset.update(status=Product.Status.PUBLISHED)

    @admin.action(description="Pause selected listings")
    def pause(self, request, queryset):
        queryset.update(status=Product.Status.PAUSED)

    @admin.action(description="Archive selected listings")
    def archive(self, request, queryset):
        queryset.update(status=Product.Status.ARCHIVED)