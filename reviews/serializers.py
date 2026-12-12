from __future__ import annotations

from rest_framework import serializers

from accounts.services import display_name_for_user

from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    reviewer = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()
    product = serializers.SerializerMethodField()
    order_number = serializers.CharField(source="order_item.order.number", read_only=True)

    class Meta:
        model = Review
        fields = [
            "id",
            "product",
            "order_number",
            "rating",
            "title",
            "body",
            "image_urls",
            "is_verified",
            "reviewer",
            "is_mine",
            "created_at",
            "updated_at",
        ]

    def get_reviewer(self, obj):
        if obj.buyer_user_id:
            name = display_name_for_user(obj.buyer_user)
            return {"display_name": name, "is_guest": False}
        if obj.buyer_guest_id:
            return {"display_name": obj.buyer_guest.display_name, "is_guest": True}
        return {"display_name": "Former participant", "is_guest": False}

    def get_is_mine(self, obj):
        request = self.context.get("request")
        if request is None:
            return False
        user = getattr(request, "user", None)
        guest = getattr(request, "guest_session", None)
        if user is not None and user.is_authenticated:
            return obj.buyer_user_id == user.pk
        return guest is not None and obj.buyer_guest_id == guest.pk

    def get_product(self, obj):
        return {
            "id": obj.product_id,
            "slug": obj.product.slug,
            "name": obj.product.name,
        }


class ReviewWriteSerializer(serializers.Serializer):
    order_item = serializers.IntegerField()
    rating = serializers.IntegerField(min_value=1, max_value=5)
    title = serializers.CharField(max_length=120, required=False, allow_blank=True)
    body = serializers.CharField(min_length=5, max_length=2000)
    image_urls = serializers.ListField(
        child=serializers.URLField(max_length=600),
        required=False,
        allow_empty=True,
        max_length=4,
    )


class ReviewUpdateSerializer(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5, required=False)
    title = serializers.CharField(max_length=120, required=False, allow_blank=True)
    body = serializers.CharField(min_length=5, max_length=2000, required=False)
    image_urls = serializers.ListField(
        child=serializers.URLField(max_length=600),
        required=False,
        allow_empty=True,
        max_length=4,
    )


class EligibleReviewItemSerializer(serializers.Serializer):
    order_item_id = serializers.IntegerField()
    order_number = serializers.CharField()
    product = serializers.DictField()
    variant = serializers.CharField()
    quantity = serializers.IntegerField()
    delivered_at = serializers.DateTimeField(allow_null=True)
    status = serializers.CharField()