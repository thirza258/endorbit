from rest_framework.exceptions import PermissionDenied

from .services import Actor


def ensure_not_suspended(actor: Actor) -> None:
    if actor.is_suspended:
        raise PermissionDenied(
            "This identity has been suspended for marketplace abuse. "
            "Contact the Endorbit administrators if you believe this is a mistake."
        )


def ensure_authenticated(actor: Actor) -> None:
    if not actor.is_authenticated:
        raise PermissionDenied("Sign in to use this feature.")
    ensure_not_suspended(actor)