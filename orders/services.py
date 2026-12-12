from __future__ import annotations

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from accounts.services import Actor, owns_seller
from carts.services import get_cart
from marketplace.models import Product, ProductVariant

from .models import (
    Checkout,
    InventoryLog,
    Order,
    OrderItem,
    OrderStatusHistory,
    SimulatedPayment,
)

DECIMAL_ZERO = Decimal("0.00")

SHIPPING_METHODS = [
    {
        "id": "standard",
        "label": "Standard delivery",
        "fee": settings.ENDORBIT["SHIPPING_FEES"]["standard"],
        "eta": "3–5 simulated days",
    },
    {
        "id": "express",
        "label": "Express delivery",
        "fee": settings.ENDORBIT["SHIPPING_FEES"]["express"],
        "eta": "1–2 simulated days",
    },
    {
        "id": "same_day",
        "label": "Same-day delivery",
        "fee": settings.ENDORBIT["SHIPPING_FEES"]["same_day"],
        "eta": "Today (simulated)",
    },
    {
        "id": "digital",
        "label": "Digital delivery",
        "fee": settings.ENDORBIT["SHIPPING_FEES"]["digital"],
        "eta": "Instant (simulated)",
    },
]

PAYMENT_METHODS = [
    {"id": "ewallet", "label": "Simulated e-wallet"},
    {"id": "bank_transfer", "label": "Simulated bank transfer"},
    {"id": "cod", "label": "Cash on delivery simulation"},
    {"id": "demo", "label": "Demo payment"},
]

SELLER_TRANSITIONS = {
    Order.Status.PENDING: {Order.Status.CONFIRMED, Order.Status.CANCELLED},
    Order.Status.CONFIRMED: {Order.Status.PROCESSING, Order.Status.CANCELLED},
    Order.Status.PROCESSING: {Order.Status.READY_FOR_SHIPMENT},
    Order.Status.READY_FOR_SHIPMENT: {Order.Status.SHIPPED},
    Order.Status.SHIPPED: {Order.Status.DELIVERED},
    Order.Status.DELIVERED: {Order.Status.COMPLETED},
    Order.Status.COMPLETED: set(),
    Order.Status.CANCELLED: {Order.Status.REFUNDED},
    Order.Status.REFUNDED: set(),
}

BUYER_CANCELLABLE = {
    Order.Status.PENDING,
    Order.Status.CONFIRMED,
    Order.Status.PROCESSING,
}

SENSITIVE_FIELDS = {
    "card_number",
    "cardNumber",
    "cvv",
    "cvc",
    "otp",
    "bank_account",
    "iban",
    "routing_number",
    "password",
}


def _reject_sensitive_payment_data(data):
    present = SENSITIVE_FIELDS.intersection(set(data.keys()))
    if present:
        raise ValidationError(
            {
                "detail": (
                    "Endorbit never collects real payment credentials. "
                    "Choose a simulated payment method instead."
                )
            }
        )


def _cart_items(actor: Actor, item_ids=None):
    cart = get_cart(actor, create=False)
    if cart is None:
        raise ValidationError({"detail": "Your cart is empty."})
    items = list(
        cart.items.select_related(
            "product", "variant", "product__seller", "product__category"
        ).prefetch_related("product__images")
    )
    if item_ids:
        allowed = set(int(item_id) for item_id in item_ids)
        items = [item for item in items if item.pk in allowed]
    if not items:
        raise ValidationError({"detail": "There are no items to check out."})
    return cart, items


def _validate_items(actor: Actor, items):
    for item in items:
        product = item.product
        if not product.is_public:
            raise ValidationError(
                {"detail": f"“{product.name}” is no longer available."}
            )
        if owns_seller(actor, product.seller):
            raise ValidationError(
                {"detail": "You cannot buy a product from your own listing."}
            )
        available = item.variant.stock if item.variant else product.stock
        if available < item.quantity:
            raise ValidationError(
                {
                    "detail": (
                        f"Only {available} unit(s) of “{product.name}” remain. "
                        "Update your cart before checking out."
                    )
                }
            )


def _group_items(items):
    groups = {}
    for item in items:
        groups.setdefault(item.product.seller_id, {"seller": item.product.seller, "items": []})
        groups[item.product.seller_id]["items"].append(item)
    return list(groups.values())


def _delivery_fee(method):
    return Decimal(settings.ENDORBIT["SHIPPING_FEES"][method])


def build_preview(actor: Actor, delivery_method="standard", item_ids=None):
    if delivery_method not in {method["id"] for method in SHIPPING_METHODS}:
        raise ValidationError({"delivery_method": "Choose a valid delivery method."})
    _, items = _cart_items(actor, item_ids)
    _validate_items(actor, items)
    groups = _group_items(items)
    fee = _delivery_fee(delivery_method)

    group_payload = []
    checkout_subtotal = DECIMAL_ZERO
    checkout_discount = DECIMAL_ZERO
    item_count = 0
    for group in groups:
        seller = group["seller"]
        subtotal = DECIMAL_ZERO
        discount = DECIMAL_ZERO
        rows = []
        for item in group["items"]:
            unit = item.unit_price
            line_total = unit * item.quantity
            subtotal += line_total
            if item.product.original_price and item.product.original_price > item.product.price:
                discount += (item.product.original_price - item.product.price) * item.quantity
            item_count += item.quantity
            rows.append(
                {
                    "cart_item_id": item.pk,
                    "product_id": item.product_id,
                    "name": item.product.name,
                    "slug": item.product.slug,
                    "image": item.product.cover_image,
                    "variant": item.variant.label if item.variant else "",
                    "quantity": item.quantity,
                    "unit_price": str(unit),
                    "line_total": str(line_total),
                }
            )
        group_payload.append(
            {
                "seller": {
                    "id": seller.pk,
                    "display_name": seller.display_name,
                    "avatar_url": seller.avatar_url,
                    "is_registered": seller.is_registered,
                },
                "items": rows,
                "subtotal": str(subtotal),
                "discount": str(discount),
                "shipping_fee": str(fee),
                "total": str(subtotal + fee),
            }
        )
        checkout_subtotal += subtotal
        checkout_discount += discount

    shipping_total = fee * len(groups)
    return {
        "groups": group_payload,
        "summary": {
            "subtotal": str(checkout_subtotal),
            "discount_total": str(checkout_discount),
            "shipping_total": str(shipping_total),
            "grand_total": str(checkout_subtotal + shipping_total),
            "item_count": item_count,
            "seller_count": len(groups),
            "currency": "IDR",
            "delivery_method": delivery_method,
        },
        "shipping_methods": SHIPPING_METHODS,
        "payment_methods": PAYMENT_METHODS,
        "simulation_notice": settings.ENDORBIT["SIMULATION_NOTICE"],
    }


def _buyer_matches(checkout, actor):
    if actor.is_authenticated:
        return checkout.buyer_user_id == actor.user.pk
    return actor.guest is not None and checkout.buyer_guest_id == actor.guest.pk


@transaction.atomic
def create_checkout(actor: Actor, data):
    _reject_sensitive_payment_data(data)
    key = str(data.get("idempotency_key") or "").strip()
    if len(key) < 8 or len(key) > 100:
        raise ValidationError(
            {"idempotency_key": "Provide a unique checkout key (8–100 characters)."}
        )

    existing = Checkout.objects.filter(idempotency_key=key).first()
    if existing is not None:
        if not _buyer_matches(existing, actor):
            raise ValidationError({"detail": "That checkout key belongs to another buyer."})
        return existing, True

    delivery_method = data.get("delivery_method") or "standard"
    payment_method = data.get("payment_method") or "demo"
    if delivery_method not in {method["id"] for method in SHIPPING_METHODS}:
        raise ValidationError({"delivery_method": "Choose a valid delivery method."})
    if payment_method not in {method["id"] for method in PAYMENT_METHODS}:
        raise ValidationError({"payment_method": "Choose a simulated payment method."})
    recipient_name = str(data.get("recipient_name") or "").strip()[:100]
    delivery_location = str(data.get("delivery_location") or "").strip()[:200]
    if len(recipient_name) < 2:
        raise ValidationError({"recipient_name": "Enter a fictional recipient name."})
    if len(delivery_location) < 3:
        raise ValidationError({"delivery_location": "Enter a fictional delivery location."})

    cart, items = _cart_items(actor, data.get("cart_item_ids"))
    _validate_items(actor, items)

    # Lock every product and variant involved in the checkout.
    product_ids = sorted({item.product_id for item in items})
    variant_ids = sorted({item.variant_id for item in items if item.variant_id})
    locked_products = {
        product.pk: product
        for product in Product.objects.select_for_update().filter(pk__in=product_ids)
    }
    locked_variants = {
        variant.pk: variant
        for variant in ProductVariant.objects.select_for_update().filter(pk__in=variant_ids)
    }

    required_product = defaultdict(int)
    required_variant = defaultdict(int)
    for item in items:
        if item.product_id not in locked_products:
            raise ValidationError({"detail": "A product in your cart is no longer available."})
        required_product[item.product_id] += item.quantity
        if item.variant_id:
            if item.variant_id not in locked_variants:
                raise ValidationError({"detail": "A selected variant is no longer available."})
            required_variant[item.variant_id] += item.quantity

    for product_id, quantity in required_product.items():
        if locked_products[product_id].stock < quantity:
            raise ValidationError(
                {
                    "detail": (
                        f"“{locked_products[product_id].name}” sold out while you were "
                        "checking out. Update your cart and try again."
                    )
                }
            )
    for variant_id, quantity in required_variant.items():
        if locked_variants[variant_id].stock < quantity:
            raise ValidationError(
                {"detail": "A product variant sold out while you were checking out."}
            )

    groups = _group_items(items)
    fee = _delivery_fee(delivery_method)

    try:
        with transaction.atomic():
            checkout = Checkout.objects.create(
                idempotency_key=key,
                buyer_user=actor.user if actor.is_authenticated else None,
                buyer_guest=None if actor.is_authenticated else actor.guest,
                delivery_method=delivery_method,
                recipient_name=recipient_name,
                delivery_location=delivery_location,
                payment_method=payment_method,
                note=str(data.get("note") or "")[:300],
            )
    except IntegrityError:
        # A concurrent duplicate submission won the unique-key race.
        existing = Checkout.objects.filter(idempotency_key=key).first()
        if existing is None:
            raise
        if not _buyer_matches(existing, actor):
            raise ValidationError(
                {"detail": "That checkout key belongs to another buyer."}
            )
        return existing, True

    grand_subtotal = DECIMAL_ZERO
    grand_discount = DECIMAL_ZERO
    grand_shipping = DECIMAL_ZERO
    total_items = 0

    for group in groups:
        seller = group["seller"]
        seller_items = group["items"]
        subtotal = DECIMAL_ZERO
        discount = DECIMAL_ZERO
        for item in seller_items:
            subtotal += item.unit_price * item.quantity
            if item.product.original_price and item.product.original_price > item.product.price:
                discount += (item.product.original_price - item.product.price) * item.quantity

        order = Order.objects.create(
            checkout=checkout,
            seller=seller,
            buyer_user=actor.user if actor.is_authenticated else None,
            buyer_guest=None if actor.is_authenticated else actor.guest,
            subtotal=subtotal,
            discount=discount,
            shipping_fee=fee,
            total=subtotal + fee,
            delivery_method=delivery_method,
            recipient_name=recipient_name,
            delivery_location=delivery_location,
            cancellation_deadline=timezone.now()
            + timedelta(hours=settings.ENDORBIT["CANCELLATION_WINDOW_HOURS"]),
        )
        OrderStatusHistory.objects.create(
            order=order,
            from_status="",
            to_status=Order.Status.PENDING,
            actor_user=actor.user if actor.is_authenticated else None,
            actor_guest=None if actor.is_authenticated else actor.guest,
            note="Simulated order placed.",
        )

        for item in seller_items:
            product = locked_products[item.product_id]
            variant = locked_variants.get(item.variant_id) if item.variant_id else None
            unit_price = (
                product.price + variant.price_adjustment if variant else product.price
            )
            order_item = OrderItem.objects.create(
                order=order,
                product=product,
                variant=variant,
                product_name=product.name,
                product_slug=product.slug,
                image_url=product.cover_image,
                seller_name=seller.display_name,
                variant_name=variant.label if variant else "",
                unit_price=unit_price,
                quantity=item.quantity,
                line_total=unit_price * item.quantity,
            )

            product.stock -= item.quantity
            product.sales_count += item.quantity
            product.save(update_fields=["stock", "sales_count", "updated_at"])
            InventoryLog.objects.create(
                product=product,
                variant=variant,
                order_item=order_item,
                quantity_delta=-item.quantity,
                stock_after=product.stock,
                reason=InventoryLog.Reason.ORDER,
                note=f"Reserved for {order.number}",
            )
            if variant is not None:
                variant.stock -= item.quantity
                variant.save(update_fields=["stock"])

            total_items += item.quantity
            if product.stock <= 3:
                from notifications.services import notify_seller_actor

                notify_seller_actor(
                    seller,
                    kind="stock_low",
                    title="Stock running low",
                    message=f"“{product.name}” has only {product.stock} unit(s) left.",
                    url="/seller/products",
                )

        grand_subtotal += subtotal
        grand_discount += discount
        grand_shipping += fee

        from notifications.services import notify_seller_actor

        notify_seller_actor(
            seller,
            kind="order_received",
            title="New simulated order",
            message=(
                f"{order.number} · {len(seller_items)} item(s) · "
                f"Rp{order.total:,.0f}. Review it in your seller dashboard."
            ),
            url=f"/seller/orders?order={order.number}",
        )

    checkout.subtotal = grand_subtotal
    checkout.discount_total = grand_discount
    checkout.shipping_total = grand_shipping
    checkout.grand_total = grand_subtotal + grand_shipping
    checkout.item_count = total_items
    checkout.save(
        update_fields=[
            "subtotal",
            "discount_total",
            "shipping_total",
            "grand_total",
            "item_count",
        ]
    )
    SimulatedPayment.objects.create(
        checkout=checkout,
        method=payment_method,
        amount=checkout.grand_total,
        status="simulated_paid",
        reference=f"SIMULATED-PAY-{checkout.reference.split('-')[-1]}",
    )
    cart.items.filter(pk__in=[item.pk for item in items]).delete()

    from notifications.services import notify_actor

    notify_actor(
        actor,
        kind="order_placed",
        title="Simulated purchase complete",
        message=(
            f"{checkout.reference} created {checkout.orders.count()} seller order(s). "
            "No real payment was made."
        ),
        url=f"/checkout/{checkout.reference}",
    )
    return checkout, False


def buyer_cancel_order(actor: Actor, order: Order, note=""):
    with transaction.atomic():
        order = Order.objects.select_for_update().select_related("checkout").get(pk=order.pk)
        is_buyer = (
            (actor.is_authenticated and order.buyer_user_id == actor.user.pk)
            or (actor.guest and order.buyer_guest_id == actor.guest.pk)
        )
        if not is_buyer:
            raise PermissionDenied("Only the buyer can cancel this order.")
        if order.status not in BUYER_CANCELLABLE:
            raise ValidationError(
                {"detail": "This order can no longer be cancelled by the buyer."}
            )
        if timezone.now() >= order.cancellation_deadline:
            raise ValidationError(
                {"detail": "The simulated cancellation window has closed."}
            )

        old_status = order.status
        restore_order_inventory(order)
        order.status = Order.Status.CANCELLED
        order.cancelled_at = timezone.now()
        order.save(update_fields=["status", "cancelled_at", "inventory_restored", "updated_at"])
        OrderStatusHistory.objects.create(
            order=order,
            from_status=old_status,
            to_status=Order.Status.CANCELLED,
            actor_user=actor.user if actor.is_authenticated else None,
            actor_guest=None if actor.is_authenticated else actor.guest,
            note=note or "Cancelled by buyer within the simulated cancellation window.",
        )
        _maybe_refund_checkout(order.checkout)

        from notifications.services import notify_seller_actor

        notify_seller_actor(
            order.seller,
            kind="order_cancelled",
            title="Order cancelled by buyer",
            message=f"{order.number} was cancelled. Inventory has been restored.",
            url="/seller/orders",
        )
    return order


@transaction.atomic
def seller_transition(actor: Actor, order: Order, new_status: str, note=""):
    order = (
        Order.objects.select_for_update()
        .select_related("seller", "checkout")
        .get(pk=order.pk)
    )
    if not actor.is_authenticated or (
        not actor.user.is_staff and not owns_seller(actor, order.seller)
    ):
        raise PermissionDenied("Only the seller can update this order.")

    valid_statuses = {choice.value for choice in Order.Status}
    if new_status not in valid_statuses:
        raise ValidationError({"status": "Unknown order status."})

    if actor.user.is_staff:
        allowed = valid_statuses - {order.status}
    else:
        allowed = SELLER_TRANSITIONS.get(order.status, set())

    if new_status not in allowed:
        raise ValidationError(
            {
                "status": (
                    f"An order in “{order.get_status_display()}” cannot move to "
                    f"“{dict(Order.Status.choices).get(new_status, new_status)}”."
                )
            }
        )
    if new_status == Order.Status.CANCELLED and not note.strip():
        raise ValidationError({"note": "Add a cancellation reason for the buyer."})

    old_status = order.status
    if new_status == Order.Status.CANCELLED:
        restore_order_inventory(order)
        order.cancelled_at = timezone.now()
    if new_status == Order.Status.COMPLETED:
        order.completed_at = timezone.now()

    order.status = new_status
    order.seller_note = note[:300]
    order.save(
        update_fields=[
            "status",
            "seller_note",
            "cancelled_at",
            "completed_at",
            "inventory_restored",
            "updated_at",
        ]
    )
    OrderStatusHistory.objects.create(
        order=order,
        from_status=old_status,
        to_status=new_status,
        actor_user=actor.user,
        note=note[:300],
    )
    if new_status in {Order.Status.CANCELLED, Order.Status.REFUNDED}:
        _maybe_refund_checkout(order.checkout)

    from notifications.services import notify_order_buyer

    notify_order_buyer(
        order,
        kind="order_status",
        title=f"Order {order.get_status_display()}",
        message=f"{order.number}: {order.get_status_display()}.",
        url=f"/orders/{order.number}",
    )
    return order


def restore_order_inventory(order: Order):
    if order.inventory_restored:
        return
    items = list(order.items.select_related("product", "variant"))
    for item in items:
        if item.product_id is None:
            continue
        product = Product.objects.select_for_update().get(pk=item.product_id)
        product.stock += item.quantity
        product.save(update_fields=["stock", "updated_at"])
        variant = None
        if item.variant_id:
            variant = ProductVariant.objects.select_for_update().filter(
                pk=item.variant_id
            ).first()
            if variant:
                variant.stock += item.quantity
                variant.save(update_fields=["stock"])
        InventoryLog.objects.create(
            product=product,
            variant=variant,
            order_item=item,
            quantity_delta=item.quantity,
            stock_after=product.stock,
            reason=InventoryLog.Reason.CANCEL,
            note=f"Restored from {order.number}",
        )
    order.inventory_restored = True
    order.save(update_fields=["inventory_restored"])


def _maybe_refund_checkout(checkout: Checkout):
    """Mark the simulated payment refunded once every seller order is cancelled."""
    active = checkout.orders.exclude(
        status__in=[Order.Status.CANCELLED, Order.Status.REFUNDED]
    ).exists()
    if not active:
        checkout.payment_status = Checkout.PaymentStatus.REFUNDED
        checkout.save(update_fields=["payment_status"])
        SimulatedPayment.objects.filter(checkout=checkout).update(
            status="simulated_refunded"
        )


def get_order_for_actor(actor: Actor, number: str) -> Order:
    order = (
        Order.objects.select_related("seller", "checkout")
        .prefetch_related("items", "history")
        .filter(number=number)
        .first()
    )
    if order is None:
        raise NotFound("Order not found.")
    if actor.is_authenticated and actor.user.is_staff:
        return order
    is_buyer = (
        (actor.is_authenticated and order.buyer_user_id == actor.user.pk)
        or (actor.guest and order.buyer_guest_id == actor.guest.pk)
    )
    is_seller = owns_seller(actor, order.seller)
    if not (is_buyer or is_seller):
        raise NotFound("Order not found.")
    return order


def buyer_orders(actor: Actor):
    if actor.is_authenticated:
        return Order.objects.filter(buyer_user=actor.user)
    if actor.guest:
        return Order.objects.filter(buyer_guest=actor.guest)
    return Order.objects.none()


def seller_orders(actor: Actor):
    if actor.is_authenticated:
        from accounts.models import SellerProfile

        seller = SellerProfile.objects.filter(user=actor.user).first()
    elif actor.guest:
        from accounts.models import SellerProfile

        seller = SellerProfile.objects.filter(guest=actor.guest).first()
    else:
        seller = None
    if seller is None:
        return Order.objects.none()
    return Order.objects.filter(seller=seller)