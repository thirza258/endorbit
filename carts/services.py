from __future__ import annotations

from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from rest_framework.exceptions import NotFound, ValidationError

from accounts.services import Actor, owns_seller
from marketplace.models import Product, ProductVariant

from .models import Cart, CartItem


def get_cart(actor: Actor, create: bool = True) -> Cart | None:
    if actor.is_authenticated:
        if not create:
            return Cart.objects.filter(user=actor.user).first()
        cart, _ = Cart.objects.get_or_create(user=actor.user)
        return cart
    if actor.guest is None:
        return None
    if not create:
        return Cart.objects.filter(guest=actor.guest).first()
    cart, _ = Cart.objects.get_or_create(guest=actor.guest)
    return cart


def cart_count(actor: Actor) -> int:
    cart = get_cart(actor, create=False)
    if cart is None:
        return 0
    return int(cart.items.aggregate(total=Sum("quantity"))["total"] or 0)


def _limits(product: Product, variant: ProductVariant | None) -> int:
    available = variant.stock if variant else product.stock
    return min(
        settings.ENDORBIT["CART_MAX_QUANTITY_PER_ITEM"],
        product.max_per_purchase,
        max(available, 0),
    )


def _validate_product(product, actor, variant):
    if not product.is_public:
        raise ValidationError({"detail": "This product is not available."})
    if owns_seller(actor, product.seller):
        raise ValidationError({"detail": "You cannot buy your own listing."})
    if product.stock <= 0:
        raise ValidationError({"detail": "This product is out of stock."})
    if variant is not None:
        if variant.product_id != product.pk:
            raise ValidationError({"detail": "That variant does not belong to this product."})
        if variant.stock <= 0:
            raise ValidationError({"detail": "That variant is out of stock."})
    elif product.variants.exists():
        raise ValidationError({"detail": "Choose a product variant before adding to cart."})


def _line_quantity(product, variant, quantity):
    limit = _limits(product, variant)
    if limit <= 0:
        raise ValidationError({"detail": "This item is out of stock."})
    if quantity < 1:
        raise ValidationError({"quantity": "Quantity must be at least 1."})
    if quantity > limit:
        raise ValidationError(
            {"quantity": f"You can add at most {limit} of this item."}
        )
    return quantity


@transaction.atomic
def add_to_cart(actor: Actor, product_id: int, quantity: int = 1, variant_id=None):
    cart = get_cart(actor)
    if cart is None:
        raise ValidationError({"detail": "No cart available for this identity."})
    try:
        product = Product.objects.select_related("seller").get(pk=product_id)
    except Product.DoesNotExist as exc:
        raise NotFound("Product not found.") from exc
    variant = None
    if variant_id:
        variant = ProductVariant.objects.filter(pk=variant_id).first()
    _validate_product(product, actor, variant)

    distinct = cart.items.values("product_id").distinct().count()
    existing = cart.items.filter(product=product, variant=variant).first()
    if existing is None and distinct >= settings.ENDORBIT["CART_MAX_DISTINCT_ITEMS"]:
        raise ValidationError(
            {"detail": "Your cart is full. Remove an item before adding another."}
        )

    new_quantity = (existing.quantity if existing else 0) + quantity
    _line_quantity(product, variant, new_quantity)

    if existing:
        existing.quantity = new_quantity
        existing.save(update_fields=["quantity", "updated_at"])
        item = existing
    else:
        item = CartItem.objects.create(
            cart=cart, product=product, variant=variant, quantity=quantity
        )
    from django.utils import timezone

    Cart.objects.filter(pk=cart.pk).update(updated_at=timezone.now())
    return item


def _get_item(actor, item_id) -> CartItem:
    cart = get_cart(actor, create=False)
    if cart is None:
        raise NotFound("Cart item not found.")
    item = (
        CartItem.objects.select_related("product", "variant", "product__seller")
        .filter(pk=item_id, cart=cart)
        .first()
    )
    if item is None:
        raise NotFound("Cart item not found.")
    return item


@transaction.atomic
def update_item(actor: Actor, item_id, quantity: int):
    item = _get_item(actor, item_id)
    if quantity <= 0:
        item.delete()
        return None
    _validate_product(item.product, actor, item.variant)
    _line_quantity(item.product, item.variant, quantity)
    item.quantity = quantity
    item.save(update_fields=["quantity", "updated_at"])
    return item


@transaction.atomic
def remove_item(actor: Actor, item_id):
    item = _get_item(actor, item_id)
    item.delete()


@transaction.atomic
def clear_cart(actor: Actor):
    cart = get_cart(actor, create=False)
    if cart is not None:
        cart.items.all().delete()


def cart_payload(actor: Actor):
    cart = get_cart(actor, create=False)
    if cart is None:
        return {
            "items": [],
            "groups": [],
            "summary": {
                "subtotal": "0.00",
                "discount_total": "0.00",
                "estimated_shipping": "0",
                "estimated_total": "0.00",
                "item_count": 0,
                "distinct_count": 0,
                "currency": "IDR",
            },
        }

    items = list(
        cart.items.select_related(
            "product", "variant", "product__seller", "product__category"
        ).prefetch_related("product__images")
    )
    rows = []
    subtotal = Decimal("0")
    discount = Decimal("0")
    count = 0
    groups: dict[int, dict] = {}

    for item in items:
        product = item.product
        available_qty = item.variant.stock if item.variant else product.stock
        line_available = (
            product.is_public and available_qty >= item.quantity and available_qty > 0
        )
        unit = item.unit_price
        line_total = unit * item.quantity
        if line_available:
            subtotal += line_total
            count += item.quantity
            if product.original_price and product.original_price > product.price:
                discount += (product.original_price - product.price) * item.quantity
        row = {
            "id": item.pk,
            "quantity": item.quantity,
            "unit_price": str(unit),
            "line_total": str(line_total),
            "is_available": line_available,
            "available_stock": available_qty,
            "max_quantity": _limits(product, item.variant),
            "product": {
                "id": product.pk,
                "slug": product.slug,
                "name": product.name,
                "price": str(product.price),
                "original_price": str(product.original_price) if product.original_price else None,
                "currency": product.currency,
                "cover_image": product.cover_image,
                "status": product.status,
                "in_stock": product.in_stock,
                "seller_id": product.seller_id,
                "seller_name": product.seller.display_name,
            },
            "variant": (
                {
                    "id": item.variant.pk,
                    "label": item.variant.label,
                    "option_type": item.variant.option_type,
                    "option_value": item.variant.option_value,
                    "price_adjustment": str(item.variant.price_adjustment),
                }
                if item.variant
                else None
            ),
        }
        rows.append(row)
        group = groups.setdefault(
            product.seller_id,
            {
                "seller": {
                    "id": product.seller_id,
                    "display_name": product.seller.display_name,
                    "avatar_url": product.seller.avatar_url,
                    "is_registered": product.seller.is_registered,
                },
                "items": [],
                "subtotal": Decimal("0"),
            },
        )
        group["items"].append(row)
        if line_available:
            group["subtotal"] += line_total

    standard_fee = Decimal(settings.ENDORBIT["SHIPPING_FEES"]["standard"])
    shipping = standard_fee * len(groups) if groups else Decimal("0")
    group_rows = []
    for group in groups.values():
        group["subtotal"] = str(group["subtotal"])
        group_rows.append(group)

    return {
        "items": rows,
        "groups": group_rows,
        "summary": {
            "subtotal": str(subtotal),
            "discount_total": str(discount),
            "estimated_shipping": str(shipping),
            "estimated_total": str(subtotal + shipping),
            "item_count": count,
            "distinct_count": len(rows),
            "currency": "IDR",
            "all_available": all(row["is_available"] for row in rows) if rows else False,
        },
        "shipping_methods": [
            {"id": "standard", "label": "Standard delivery", "fee": settings.ENDORBIT["SHIPPING_FEES"]["standard"], "eta": "3–5 simulated days"},
            {"id": "express", "label": "Express delivery", "fee": settings.ENDORBIT["SHIPPING_FEES"]["express"], "eta": "1–2 simulated days"},
            {"id": "same_day", "label": "Same-day delivery", "fee": settings.ENDORBIT["SHIPPING_FEES"]["same_day"], "eta": "Today (simulated)"},
            {"id": "digital", "label": "Digital delivery", "fee": settings.ENDORBIT["SHIPPING_FEES"]["digital"], "eta": "Instant (simulated)"},
        ],
        "simulation_notice": settings.ENDORBIT["SIMULATION_NOTICE"],
    }