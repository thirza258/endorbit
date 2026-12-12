from __future__ import annotations

from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q
from django.urls import reverse
from django.utils import timezone
from django.utils.text import slugify

from accounts.models import SellerProfile
from endorbit.utils import short_token


def validate_product_image(file):
    max_bytes = 5 * 1024 * 1024
    if file.size > max_bytes:
        raise ValidationError("Images must be 5 MB or smaller.")
    content_type = getattr(file, "content_type", "") or ""
    if content_type not in {"image/jpeg", "image/png", "image/webp", "image/gif"}:
        raise ValidationError("Only JPEG, PNG, WebP or GIF images are accepted.")
    try:
        from PIL import Image

        file.seek(0)
        image = Image.open(file)
        image.verify()
        file.seek(0)
    except Exception as exc:  # noqa: BLE001
        raise ValidationError("That file is not a valid image.") from exc


def product_image_path(instance, filename):
    import os
    import uuid

    ext = os.path.splitext(filename)[1].lower() or ".jpg"
    return f"products/{timezone.now():%Y/%m}/{uuid.uuid4().hex}{ext}"


class Category(models.Model):
    name = models.CharField(max_length=80)
    slug = models.SlugField(max_length=100, unique=True)
    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.CASCADE, related_name="children"
    )
    icon = models.CharField(max_length=16, blank=True, help_text="Emoji or short icon")
    description = models.CharField(max_length=300, blank=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = "categories"
        ordering = ["sort_order", "name"]
        indexes = [models.Index(fields=["is_active", "sort_order"])]

    def __str__(self):
        return self.name

    def descendant_ids(self):
        ids = [self.pk]
        frontier = [self.pk]
        while frontier:
            children = list(
                Category.objects.filter(parent_id__in=frontier).values_list("id", flat=True)
            )
            frontier = [cid for cid in children if cid not in ids]
            ids.extend(frontier)
        return ids


class Product(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"
        PAUSED = "paused", "Paused"
        ARCHIVED = "archived", "Archived"

    class Condition(models.TextChoices):
        NEW = "new", "New"
        LIKE_NEW = "like_new", "Like new"
        GOOD = "good", "Good"
        FAIR = "fair", "Fair"
        REFURBISHED = "refurbished", "Refurbished"

    seller = models.ForeignKey(
        SellerProfile, on_delete=models.CASCADE, related_name="products"
    )
    category = models.ForeignKey(
        Category, on_delete=models.PROTECT, related_name="products"
    )
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=240, unique=True, blank=True)
    description = models.TextField()
    brand = models.CharField(max_length=120, blank=True)
    sku = models.CharField(max_length=80, blank=True)
    condition = models.CharField(
        max_length=20, choices=Condition.choices, default=Condition.NEW
    )
    tags = models.JSONField(default=list, blank=True)
    tags_text = models.CharField(max_length=500, blank=True, editable=False)
    specs = models.JSONField(default=dict, blank=True)

    price = models.DecimalField(
        max_digits=14, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))]
    )
    original_price = models.DecimalField(
        max_digits=14, decimal_places=2, null=True, blank=True
    )
    currency = models.CharField(max_length=8, default="IDR")
    stock = models.PositiveIntegerField(default=0)
    max_per_purchase = models.PositiveIntegerField(
        default=10, validators=[MinValueValidator(1), MaxValueValidator(99)]
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )

    is_featured = models.BooleanField(default=False)
    is_removed = models.BooleanField(default=False)
    moderation_note = models.CharField(max_length=300, blank=True)

    views_count = models.PositiveBigIntegerField(default=0)
    favorites_count = models.PositiveIntegerField(default=0)
    sales_count = models.PositiveIntegerField(default=0)
    rating_average = models.DecimalField(
        max_digits=3, decimal_places=2, default=Decimal("0.00")
    )
    review_count = models.PositiveIntegerField(default=0)

    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "-published_at"]),
            models.Index(fields=["category", "status"]),
            models.Index(fields=["seller", "status"]),
            models.Index(fields=["price"]),
            models.Index(fields=["-rating_average"]),
            models.Index(fields=["-views_count"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(price__gt=0), name="product_price_positive"
            )
        ]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = self._unique_slug()
        if isinstance(self.tags, list):
            self.tags_text = ", ".join(str(tag) for tag in self.tags)[:500]
        if self.status == self.Status.PUBLISHED and self.published_at is None:
            self.published_at = timezone.now()
        if self.original_price is not None and self.original_price < self.price:
            self.original_price = self.price
        super().save(*args, **kwargs)

    def _unique_slug(self):
        base = slugify(self.name)[:180] or "product"
        candidate = base
        for _ in range(8):
            if not Product.objects.filter(slug=candidate).exists():
                return candidate
            candidate = f"{base}-{short_token(4).lower()}"
        return f"{base}-{short_token(8).lower()}"

    @property
    def discount_percent(self):
        if self.original_price and self.original_price > self.price:
            return int(
                round((self.original_price - self.price) / self.original_price * 100)
            )
        return 0

    @property
    def in_stock(self):
        return self.stock > 0

    @property
    def is_public(self):
        return self.status == self.Status.PUBLISHED and not self.is_removed

    @property
    def cover_image(self):
        images = list(self.images.all())
        if not images:
            return ""
        primary = next((img for img in images if img.is_primary), images[0])
        return primary.url

    def get_absolute_url(self):
        return reverse("product-detail", kwargs={"slug": self.slug})


class ProductImage(models.Model):
    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="images"
    )
    image = models.ImageField(
        upload_to=product_image_path, blank=True, null=True, validators=[validate_product_image]
    )
    external_url = models.URLField(max_length=600, blank=True)
    alt = models.CharField(max_length=200, blank=True)
    is_primary = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_primary", "sort_order", "id"]

    @property
    def url(self):
        if self.image:
            try:
                return self.image.url
            except ValueError:
                return ""
        return self.external_url

    def __str__(self):
        return f"{self.product.name} image"


class ProductVariant(models.Model):
    class OptionType(models.TextChoices):
        COLOR = "color", "Color"
        SIZE = "size", "Size"
        STORAGE = "storage", "Storage"
        MATERIAL = "material", "Material"
        CUSTOM = "custom", "Custom"

    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="variants"
    )
    option_type = models.CharField(
        max_length=20, choices=OptionType.choices, default=OptionType.CUSTOM
    )
    option_value = models.CharField(max_length=80)
    sku = models.CharField(max_length=80, blank=True)
    stock = models.PositiveIntegerField(default=0)
    price_adjustment = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal("0.00")
    )

    class Meta:
        ordering = ["option_type", "option_value"]
        constraints = [
            models.UniqueConstraint(
                fields=["product", "option_type", "option_value"],
                name="unique_variant_option",
            )
        ]

    def __str__(self):
        return f"{self.product.name} — {self.option_value}"

    @property
    def label(self):
        return f"{self.get_option_type_display()}: {self.option_value}"

    @property
    def effective_price(self):
        return self.product.price + self.price_adjustment

    @property
    def in_stock(self):
        return self.stock > 0