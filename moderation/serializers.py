from __future__ import annotations

from rest_framework import serializers

from marketplace.models import Category, Product
from marketplace.serializers import SellerProductSerializer

from .models import ProductReport


class ReportCreateSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    reason = serializers.ChoiceField(choices=ProductReport.Reason.choices)
    details = serializers.CharField(
        required=False, allow_blank=True, max_length=1000
    )


class ReportSerializer(serializers.ModelSerializer):
    product_slug = serializers.SerializerMethodField()
    reporter = serializers.SerializerMethodField()
    reason_label = serializers.CharField(source="get_reason_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = ProductReport
        fields = [
            "id",
            "product",
            "product_name",
            "product_slug",
            "seller",
            "seller_name",
            "reason",
            "reason_label",
            "details",
            "status",
            "status_label",
            "reporter",
            "resolution_note",
            "created_at",
            "reviewed_at",
        ]

    def get_product_slug(self, obj):
        return obj.product.slug if obj.product else ""

    def get_reporter(self, obj):
        if obj.reporter_user_id:
            return {"display_name": obj.reporter_user.get_username(), "is_guest": False}
        if obj.reporter_guest_id:
            return {"display_name": obj.reporter_guest.display_name, "is_guest": True}
        return {"display_name": "Unknown", "is_guest": False}


class AdminProductSerializer(SellerProductSerializer):
    seller = serializers.SerializerMethodField()
    report_count = serializers.IntegerField(read_only=True, default=0)

    class Meta(SellerProductSerializer.Meta):
        fields = SellerProductSerializer.Meta.fields + ["report_count", "views_count"]

    def get_seller(self, obj):
        return {
            "id": obj.seller_id,
            "display_name": obj.seller.display_name,
            "is_registered": obj.seller.is_registered,
            "is_suspended": (
                obj.seller.guest.is_suspended
                if obj.seller.guest_id
                else not obj.seller.user.is_active
            ),
        }


class AdminCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "parent",
            "icon",
            "description",
            "sort_order",
            "is_active",
        ]
        extra_kwargs = {"slug": {"required": False}}

    def validate(self, attrs):
        if not attrs.get("slug"):
            from django.utils.text import slugify

            base = slugify(attrs.get("name") or "") or "category"
            candidate = base
            index = 1
            while Category.objects.filter(slug=candidate).exclude(
                pk=getattr(self.instance, "pk", None)
            ).exists():
                index += 1
                candidate = f"{base}-{index}"
            attrs["slug"] = candidate
        return attrs


class AdminIdentitySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    kind = serializers.CharField()
    display_name = serializers.CharField()
    username = serializers.CharField(allow_blank=True, required=False)
    email = serializers.CharField(allow_blank=True, required=False)
    joined_at = serializers.DateTimeField(allow_null=True)
    is_suspended = serializers.BooleanField()
    products_count = serializers.IntegerField()
    orders_count = serializers.IntegerField()
    migrated = serializers.BooleanField(required=False)