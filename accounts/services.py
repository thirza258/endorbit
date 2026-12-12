from __future__ import annotations

from dataclasses import dataclass

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from .models import AuditLog, GuestSession, Profile, SellerProfile


@dataclass(frozen=True)
class Actor:
    user: object | None
    guest: GuestSession | None

    @property
    def is_authenticated(self) -> bool:
        return self.user is not None and self.user.is_authenticated

    @property
    def key(self) -> str:
        return f"user:{self.user.pk}" if self.is_authenticated else f"guest:{self.guest.pk}"

    @property
    def display_name(self) -> str:
        if self.is_authenticated:
            return display_name_for_user(self.user)
        return self.guest.display_name if self.guest else "Guest"

    @property
    def is_suspended(self) -> bool:
        if self.is_authenticated:
            return not self.user.is_active
        return bool(self.guest and self.guest.is_suspended)


def get_actor(request) -> Actor:
    user = request.user if getattr(request, "user", None) and request.user.is_authenticated else None
    return Actor(user=user, guest=getattr(request, "guest_session", None))


def display_name_for_user(user) -> str:
    profile = getattr(user, "profile", None)
    if profile and profile.display_name:
        return profile.display_name
    return user.get_username()


def profile_for(user) -> Profile:
    profile, _ = Profile.objects.get_or_create(user=user)
    return profile


def seller_for_actor(actor: Actor, create: bool = True) -> SellerProfile | None:
    if actor.is_authenticated:
        seller = SellerProfile.objects.filter(user=actor.user).first()
        if seller or not create:
            return seller
        return SellerProfile.objects.create(
            user=actor.user, display_name=display_name_for_user(actor.user)
        )
    if actor.guest is None:
        return None
    seller = SellerProfile.objects.filter(guest=actor.guest).first()
    if seller or not create:
        return seller
    return SellerProfile.objects.create(
        guest=actor.guest, display_name=actor.guest.display_name
    )


def ensure_seller(actor: Actor) -> SellerProfile:
    seller = seller_for_actor(actor)
    if seller is None:
        raise ValueError("No actor identity available")
    return seller


def owns_seller(actor: Actor, seller: SellerProfile) -> bool:
    if actor.is_authenticated and seller.user_id == actor.user.pk:
        return True
    if actor.guest and seller.guest_id == actor.guest.pk:
        return True
    return False


def can_manage_product(actor: Actor, product) -> bool:
    return owns_seller(actor, product.seller)


def audit(request, action: str, *, target_type="", target_id="", metadata=None):
    actor = get_actor(request) if request is not None else Actor(None, None)
    return AuditLog.objects.create(
        actor_user=actor.user if actor.is_authenticated else None,
        actor_guest=actor.guest if not actor.is_authenticated else None,
        action=action,
        target_type=str(target_type)[:60],
        target_id=str(target_id)[:80],
        metadata=metadata or {},
        ip_address=(
            request.META.get("HTTP_X_FORWARDED_FOR", "").split(",")[0].strip()
            if request is not None and request.META.get("HTTP_X_FORWARDED_FOR")
            else (request.META.get("REMOTE_ADDR") if request is not None else None)
        ),
    )


@transaction.atomic
def migrate_guest_activity(guest: GuestSession | None, user) -> dict:
    """Move a verified guest's marketplace activity into a registered account.

    Called only from a request carrying the guest's own HttpOnly cookie.
    """
    if guest is None or guest.migrated_to_id == user.pk:
        return {"migrated": False}
    if guest.migrated_to_id is not None:
        return {"migrated": False}

    from carts.models import Cart, CartItem
    from moderation.models import ProductReport
    from notifications.models import Notification
    from orders.models import Checkout, Order
    from reviews.models import Review
    from wishlist.models import WishlistItem

    stats = {}

    # --- Seller identity -------------------------------------------------
    guest_seller = SellerProfile.objects.filter(guest=guest).first()
    if guest_seller:
        user_seller = seller_for_actor(Actor(user=user, guest=None))
        if user_seller.pk != guest_seller.pk:
            from marketplace.models import Product

            moved = Product.objects.filter(seller=guest_seller).update(seller=user_seller)
            Order.objects.filter(seller=guest_seller).update(seller=user_seller)
            stats["products"] = moved
            guest_seller.delete()

    # --- Cart merge -------------------------------------------------------
    guest_cart = Cart.objects.filter(guest=guest).first()
    if guest_cart:
        user_cart, _ = Cart.objects.get_or_create(user=user)
        merged = 0
        for item in guest_cart.items.select_related("product", "variant"):
            existing = user_cart.items.filter(
                product=item.product, variant=item.variant
            ).first()
            if existing:
                existing.quantity = min(existing.quantity + item.quantity, 20)
                existing.save(update_fields=["quantity"])
                item.delete()
            else:
                item.cart = user_cart
                item.save(update_fields=["cart"])
            merged += 1
        guest_cart.delete()
        stats["cart_items"] = merged

    # --- Buyer history ----------------------------------------------------
    stats["orders"] = Checkout.objects.filter(buyer_guest=guest).update(
        buyer_user=user, buyer_guest=None
    )
    stats["seller_orders"] = Order.objects.filter(buyer_guest=guest).update(
        buyer_user=user, buyer_guest=None
    )
    stats["reviews"] = Review.objects.filter(buyer_guest=guest).update(
        buyer_user=user, buyer_guest=None
    )

    # --- Wishlist ---------------------------------------------------------
    wishlist_moved = 0
    for item in WishlistItem.objects.filter(guest=guest).select_related("product"):
        _, created = WishlistItem.objects.get_or_create(
            user=user, product=item.product
        )
        if created:
            wishlist_moved += 1
        item.delete()
    stats["wishlist"] = wishlist_moved

    # --- Notifications & reports -----------------------------------------
    stats["notifications"] = Notification.objects.filter(recipient_guest=guest).update(
        recipient_user=user, recipient_guest=None
    )
    ProductReport.objects.filter(reporter_guest=guest).update(
        reporter_user=user, reporter_guest=None
    )

    guest.migrated_to = user
    guest.save(update_fields=["migrated_to"])
    stats["migrated"] = True
    return stats


def merge_guest_cart_only(guest: GuestSession | None, user) -> None:
    """Merge a guest cart when someone logs into an existing account."""
    if guest is None:
        return
    from carts.models import Cart

    guest_cart = Cart.objects.filter(guest=guest).first()
    if not guest_cart:
        return
    user_cart, _ = Cart.objects.get_or_create(user=user)
    for item in guest_cart.items.all():
        existing = user_cart.items.filter(
            product=item.product, variant=item.variant
        ).first()
        if existing:
            existing.quantity = min(existing.quantity + item.quantity, 20)
            existing.save(update_fields=["quantity"])
            item.delete()
        else:
            item.cart = user_cart
            item.save(update_fields=["cart"])
    guest_cart.delete()


def mark_guest_seen(guest: GuestSession) -> None:
    GuestSession.objects.filter(pk=guest.pk).update(last_seen_at=timezone.now())