from __future__ import annotations

import secrets
import string

from django.utils.crypto import get_random_string


def public_reference(prefix: str, length: int = 8) -> str:
    alphabet = string.ascii_uppercase + string.digits
    return f"{prefix}-{get_random_string(length, alphabet)}"


def short_token(length: int = 24) -> str:
    return secrets.token_urlsafe(length)


def client_ip(request) -> str | None:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")