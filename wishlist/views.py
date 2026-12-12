from __future__ import annotations

from django.db.models import F
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from accounts.permissions import ensure_not_suspended
from accounts.services import get_actor, owns_seller
from marketplace.models import Product
from marketplace.serializers import ProductListSerializer

from .models import WishlistItem


def _items(actor):
    if actor.is_authenticated:
        return WishlistItem.objects.filter(user=actor.user)
    if actor.guest:
        return WishlistItem.objects.filter(guest=actor.guest)
    return WishlistItem.objects.none()


def _serialize(actor, request):
    items = _items(actor).select_related(
        "product", "product__category", "product__seller"
    ).prefetch_related("product__images")
    products = [item.product for item in items if item.product.is_public]
    return {
        "results": ProductListSerializer(
            products,
            many=True,
            context={
                "request": request,
                "favorited_ids": {product.pk for product in products},
            },
        ).data,
        "count": len(products),
    }


@api_view(["GET"])
def wishlist_list(request):
    return Response(_serialize(get_actor(request), request))


@api_view(["POST"])
def wishlist_toggle(request):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    product_id = request.data.get("product_id")
    if not product_id:
        raise ValidationError({"product_id": "Choose a product."})
    product = Product.objects.select_related("seller").filter(pk=product_id).first()
    if product is None or not product.is_public:
        raise NotFound("Product not found.")

    if actor.is_authenticated:
        item = WishlistItem.objects.filter(user=actor.user, product=product).first()
        create_kwargs = {"user": actor.user}
    elif actor.guest:
        item = WishlistItem.objects.filter(guest=actor.guest, product=product).first()
        create_kwargs = {"guest": actor.guest}
    else:
        raise ValidationError({"detail": "No identity available."})

    if item:
        item.delete()
        Product.objects.filter(pk=product.pk).update(
            favorites_count=F("favorites_count") - 1
        )
        action = "removed"
    else:
        WishlistItem.objects.create(product=product, **create_kwargs)
        Product.objects.filter(pk=product.pk).update(
            favorites_count=F("favorites_count") + 1
        )
        action = "added"
        if not owns_seller(actor, product.seller):
            from notifications.services import notify_seller_actor

            notify_seller_actor(
                product.seller,
                kind="favorite",
                title="Your listing was favorited",
                message=f"Someone added “{product.name}” to their wishlist.",
                url=f"/products/{product.slug}",
            )

    favorited = action == "added"
    return Response(
        {
            "action": action,
            "favorited": favorited,
            "product_id": product.pk,
            "wishlist": _serialize(actor, request) if action == "removed" else None,
        },
        status=status.HTTP_200_OK,
    )


@api_view(["DELETE"])
def wishlist_remove(request, product_id):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    if actor.is_authenticated:
        item = WishlistItem.objects.filter(user=actor.user, product_id=product_id).first()
    elif actor.guest:
        item = WishlistItem.objects.filter(guest=actor.guest, product_id=product_id).first()
    else:
        item = None
    if item:
        item.delete()
        Product.objects.filter(pk=product_id).update(
            favorites_count=F("favorites_count") - 1
        )
    return Response(_serialize(actor, request))


@api_view(["GET"])
def wishlist_ids(request):
    actor = get_actor(request)
    ids = list(_items(actor).values_list("product_id", flat=True))
    return Response({"ids": ids})