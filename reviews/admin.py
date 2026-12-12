from django.contrib import admin

from .models import Review


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ("product", "rating", "buyer_user", "buyer_guest", "is_verified", "created_at")
    list_filter = ("rating", "is_verified")
    search_fields = ("product__name", "title", "body")
    readonly_fields = ("created_at", "updated_at")