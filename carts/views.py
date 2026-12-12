from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.permissions import ensure_not_suspended
from accounts.services import get_actor

from .services import (
    add_to_cart,
    cart_payload,
    clear_cart,
    remove_item,
    update_item,
)


@api_view(["GET"])
def cart_detail(request):
    return Response(cart_payload(get_actor(request)))


@api_view(["POST"])
def cart_add(request):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    product_id = request.data.get("product_id")
    if not product_id:
        raise ValidationError({"product_id": "Choose a product."})
    quantity = int(request.data.get("quantity") or 1)
    variant_id = request.data.get("variant_id") or None
    add_to_cart(actor, product_id, quantity=quantity, variant_id=variant_id)
    return Response(cart_payload(actor), status=status.HTTP_201_CREATED)


@api_view(["PATCH", "DELETE"])
def cart_item_detail(request, item_id):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    if request.method == "PATCH":
        try:
            quantity = int(request.data.get("quantity", 1))
        except (TypeError, ValueError) as exc:
            raise ValidationError({"quantity": "Enter a whole number."}) from exc
        update_item(actor, item_id, quantity)
    else:
        remove_item(actor, item_id)
    return Response(cart_payload(actor))


@api_view(["DELETE"])
def cart_clear(request):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    clear_cart(actor)
    return Response(cart_payload(actor))