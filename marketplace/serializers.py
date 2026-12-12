from __future__ import annotations

from decimal import Decimal

from django.db import transaction
from django.db.models import Avg, Count
from rest_framework import serializers

from accounts.services import get_actor
from orders.models import Order
from reviews.models import Review

from .models import Category, Product, ProductImage, ProductVariant


def absolute_url(request, url):
    if not url:
        return ""
    if url.startswith(("http://", "https://", "data:")):
        return url
    if request is not None:
        return request.build_absolute_uri(url)
    return url


class CategorySerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True, default=0)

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
            "product_count",
        ]


class SellerMiniSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    display_name = serializers.CharField()
    avatar_url = serializers.CharField()
    is_registered = serializers.BooleanField()
    joined_at = serializers.DateTimeField()


class SellerPublicSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    display_name = serializers.CharField()
    avatar_url = serializers.CharField()
    bio = serializers.CharField()
    joined_at = serializers.DateTimeField()
    is_registered = serializers.BooleanField()
    rating_average = serializers.FloatField()
    review_count = serializers.IntegerField()
    products_count = serializers.IntegerField()
    completed_orders = serializers.IntegerField()


def seller_payload(seller, request=None):
    reviews = Review.objects.filter(product__seller=seller)
    aggregates = reviews.aggregate(avg=Avg("rating"), count=Count("id"))
    return {
        "id": seller.pk,
        "display_name": seller.display_name,
        "avatar_url": absolute_url(request, seller.avatar_url),
        "bio": seller.bio,
        "joined_at": seller.joined_at,
        "is_registered": seller.is_registered,
        "rating_average": round(float(aggregates["avg"] or 0), 2),
        "review_count": aggregates["count"] or 0,
        "products_count": Product.objects.filter(
            seller=seller, status=Product.Status.PUBLISHED, is_removed=False
        ).count(),
        "completed_orders": Order.objects.filter(
            seller=seller,
            status__in=[Order.Status.DELIVERED, Order.Status.COMPLETED],
        ).count(),
    }


class ProductImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ["id", "url", "alt", "is_primary", "sort_order", "created_at"]

    def get_url(self, obj):
        return absolute_url(self.context.get("request"), obj.url)


class ProductVariantSerializer(serializers.ModelSerializer):
    label = serializers.CharField(read_only=True)
    effective_price = serializers.DecimalField(
        max_digits=14, decimal_places=2, read_only=True
    )
    in_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "option_type",
            "option_value",
            "label",
            "sku",
            "stock",
            "price_adjustment",
            "effective_price",
            "in_stock",
        ]


class ProductListSerializer(serializers.ModelSerializer):
    seller = serializers.SerializerMethodField()
    category = serializers.SerializerMethodField()
    cover_image = serializers.SerializerMethodField()
    discount_percent = serializers.IntegerField(read_only=True)
    in_stock = serializers.BooleanField(read_only=True)
    is_owner = serializers.SerializerMethodField()
    is_favorited = serializers.SerializerMethodField()
    has_variants = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "slug",
            "name",
            "price",
            "original_price",
            "currency",
            "discount_percent",
            "condition",
            "stock",
            "in_stock",
            "max_per_purchase",
            "rating_average",
            "review_count",
            "views_count",
            "sales_count",
            "favorites_count",
            "seller",
            "category",
            "cover_image",
            "tags",
            "is_featured",
            "is_owner",
            "is_favorited",
            "has_variants",
            "status",
            "created_at",
            "published_at",
        ]

    def get_seller(self, obj):
        seller = obj.seller
        return {
            "id": seller.pk,
            "display_name": seller.display_name,
            "avatar_url": absolute_url(self.context.get("request"), seller.avatar_url),
            "is_registered": seller.is_registered,
            "joined_at": seller.joined_at,
        }

    def get_category(self, obj):
        return {"id": obj.category_id, "name": obj.category.name, "slug": obj.category.slug}

    def get_cover_image(self, obj):
        return absolute_url(self.context.get("request"), obj.cover_image)

    def get_is_owner(self, obj):
        request = self.context.get("request")
        if request is None:
            return False
        actor = get_actor(request)
        return (
            (actor.is_authenticated and obj.seller.user_id == actor.user.pk)
            or (actor.guest is not None and obj.seller.guest_id == actor.guest.pk)
        )

    def get_has_variants(self, obj):
        return bool(obj.variants.all())

    def get_is_favorited(self, obj):
        favorited = self.context.get("favorited_ids")
        if favorited is not None:
            return obj.pk in favorited
        request = self.context.get("request")
        if request is None:
            return False
        actor = get_actor(request)
        if actor.is_authenticated:
            return obj.favorited_by.filter(user=actor.user).exists()
        if actor.guest:
            return obj.favorited_by.filter(guest=actor.guest).exists()
        return False


class ProductDetailSerializer(ProductListSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    seller = serializers.SerializerMethodField()
    description = serializers.CharField()
    brand = serializers.CharField()
    sku = serializers.CharField()
    specs = serializers.JSONField()

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + [
            "description",
            "brand",
            "sku",
            "specs",
            "images",
            "variants",
            "updated_at",
        ]

    def get_seller(self, obj):
        return seller_payload(obj.seller, self.context.get("request"))


class ProductVariantWriteSerializer(serializers.Serializer):
    option_type = serializers.ChoiceField(
        choices=ProductVariant.OptionType.choices,
        default=ProductVariant.OptionType.CUSTOM,
    )
    option_value = serializers.CharField(max_length=80)
    sku = serializers.CharField(max_length=80, required=False, allow_blank=True)
    stock = serializers.IntegerField(min_value=0, max_value=1_000_000, default=0)
    price_adjustment = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, default=Decimal("0.00")
    )


class ProductWriteSerializer(serializers.ModelSerializer):
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.filter(is_active=True))
    tags = serializers.ListField(
        child=serializers.CharField(max_length=40), required=False, default=list
    )
    specs = serializers.DictField(required=False, default=dict)
    variants = ProductVariantWriteSerializer(many=True, required=False)

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "description",
            "category",
            "brand",
            "sku",
            "condition",
            "tags",
            "specs",
            "price",
            "original_price",
            "currency",
            "stock",
            "max_per_purchase",
            "status",
            "variants",
        ]
        read_only_fields = ["id"]

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 3:
            raise serializers.ValidationError("Give your product a longer name.")
        return value

    def validate_description(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError("Add at least a short description.")
        return value.strip()

    def validate_tags(self, value):
        cleaned = []
        for tag in value[:10]:
            tag = tag.strip()
            if tag and tag.lower() not in {item.lower() for item in cleaned}:
                cleaned.append(tag)
        return cleaned

    def validate(self, attrs):
        price = attrs.get("price", getattr(self.instance, "price", None))
        original = attrs.get("original_price", getattr(self.instance, "original_price", None))
        if price is not None and price <= 0:
            raise serializers.ValidationError({"price": "Price must be greater than zero."})
        if original is not None and price is not None and original < price:
            raise serializers.ValidationError(
                {"original_price": "Original price cannot be lower than the selling price."}
            )
        stock = attrs.get("stock", getattr(self.instance, "stock", 0))
        max_per = attrs.get(
            "max_per_purchase", getattr(self.instance, "max_per_purchase", 10)
        )
        if stock < 0:
            raise serializers.ValidationError({"stock": "Stock cannot be negative."})
        if max_per > 99:
            raise serializers.ValidationError(
                {"max_per_purchase": "Maximum simulated purchase is 99 units."}
            )
        variants = attrs.get("variants")
        if variants:
            seen = set()
            for variant in variants:
                key = (variant["option_type"], variant["option_value"].strip().lower())
                if key in seen:
                    raise serializers.ValidationError(
                        {"variants": "Variant options must be unique."}
                    )
                seen.add(key)
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        variants = validated_data.pop("variants", [])
        product = Product.objects.create(**validated_data)
        self._replace_variants(product, variants)
        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        variants = validated_data.pop("variants", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        if variants is not None:
            self._replace_variants(instance, variants)
        return instance

    @staticmethod
    def _replace_variants(product, variants):
        product.variants.all().delete()
        for variant in variants:
            ProductVariant.objects.create(
                product=product,
                option_type=variant.get("option_type", ProductVariant.OptionType.CUSTOM),
                option_value=variant["option_value"].strip(),
                sku=variant.get("sku", ""),
                stock=variant.get("stock", 0),
                price_adjustment=variant.get("price_adjustment", Decimal("0.00")),
            )
        # Keep parent stock consistent with variant stock when variants exist.
        if variants:
            total = sum(variant.get("stock", 0) for variant in variants)
            Product.objects.filter(pk=product.pk).update(stock=total)
            product.refresh_from_db(fields=["stock"])


class SellerProductSerializer(ProductListSerializer):
    """Seller dashboard view: includes drafts and moderation info."""

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + ["is_removed", "moderation_note", "updated_at"]