from __future__ import annotations

from .models import Notification


def notify(*, user=None, guest=None, kind=Notification.Kind.SYSTEM, title="", message="", url=""):
    if user is None and guest is None:
        return None
    return Notification.objects.create(
        recipient_user=user if user is not None and getattr(user, "is_authenticated", True) else None,
        recipient_guest=guest if user is None else None,
        kind=kind,
        title=title[:160],
        message=message[:500],
        url=url[:300],
    )


def notify_actor(actor, *, kind, title, message="", url=""):
    if actor.is_authenticated:
        return notify(user=actor.user, kind=kind, title=title, message=message, url=url)
    return notify(
        guest=actor.guest, kind=kind, title=title, message=message, url=url
    )


def _recipient_kwargs_for_seller(seller):
    if seller.user_id:
        return {"user": seller.user}
    return {"guest": seller.guest}


def notify_seller_actor(seller, *, kind, title, message="", url=""):
    if seller is None:
        return None
    return notify(
        kind=kind, title=title, message=message, url=url, **(_recipient_kwargs_for_seller(seller))
    )


def notify_order_buyer(order, *, kind, title, message="", url=""):
    if order.buyer_user_id:
        return notify(user=order.buyer_user, kind=kind, title=title, message=message, url=url)
    if order.buyer_guest_id:
        return notify(guest=order.buyer_guest, kind=kind, title=title, message=message, url=url)
    return None