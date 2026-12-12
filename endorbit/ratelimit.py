"""Small cache-backed rate limiter used to protect guest/abuse-prone actions."""

from __future__ import annotations

from django.core.cache import cache


def _bucket(key: str, window_seconds: int) -> str:
    import time

    return f"rl:{key}:{int(time.time()) // window_seconds}"


def is_rate_limited(key: str, limit: int, window_seconds: int) -> bool:
    if limit <= 0:
        return False
    bucket = _bucket(key, window_seconds)
    try:
        added = cache.add(bucket, 1, timeout=window_seconds)
        if added:
            return False
        try:
            count = cache.incr(bucket)
        except ValueError:
            cache.set(bucket, 1, timeout=window_seconds)
            return False
        return count > limit
    except Exception:  # cache outage must not take the marketplace down
        return False


def rate_limit_identity(request) -> str:
    """Stable, non-reversible identity key for throttling."""
    import hashlib

    user = getattr(request, "user", None)
    if user is not None and user.is_authenticated:
        raw = f"user:{user.pk}"
    else:
        guest = getattr(request, "guest_session", None)
        raw = f"guest:{guest.pk}" if guest else f"ip:{request.META.get('REMOTE_ADDR', '')}"
    return hashlib.sha256(raw.encode()).hexdigest()[:24]