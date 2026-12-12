"""Guest identity and CSRF middleware for Endorbit.

Guest identity is a secure, random, server-side session referenced by an
HttpOnly cookie. It is never derived from a browser fingerprint.

CSRF uses a double-submit cookie: API mutations must echo ``endorbit_csrf``
in the ``X-CSRF-Token`` header. The cookie is SameSite=Lax so cross-site
requests cannot read or send it.
"""

from __future__ import annotations

import secrets
import uuid
from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.http import JsonResponse
from django.utils import timezone

from accounts.models import GuestSession

COOKIE_MAX_AGE = settings.GUEST_COOKIE_AGE_DAYS * 24 * 60 * 60
CSRF_COOKIE = "endorbit_csrf"
CSRF_HEADER = "X-CSRF-Token"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS", "TRACE"}
SKIP_PREFIXES = ("/admin", "/static", "/media", "/schema", "/docs")


def _client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


class GuestSessionMiddleware:
    """Attach a persistent guest identity to every visitor."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith(SKIP_PREFIXES):
            request.guest_session = None
            return self.get_response(request)

        cookie_key = request.COOKIES.get(settings.GUEST_COOKIE_NAME)
        guest = self._load_guest(cookie_key)
        created = guest is None
        if created:
            guest = GuestSession.objects.create(
                created_ip=_client_ip(request),
                user_agent=request.META.get("HTTP_USER_AGENT", "")[:255],
            )
            guest.display_name = f"Guest {str(guest.key)[:4].upper()}"
            guest.save(update_fields=["display_name"])

        request.guest_session = guest
        response = self.get_response(request)

        if created:
            response.set_cookie(
                settings.GUEST_COOKIE_NAME,
                str(guest.key),
                max_age=COOKIE_MAX_AGE,
                httponly=True,
                samesite="Lax",
                secure=settings.COOKIE_SECURE,
                path="/",
            )
        return response

    @staticmethod
    def _load_guest(cookie_key):
        if not cookie_key:
            return None
        try:
            key = uuid.UUID(str(cookie_key))
        except (ValueError, AttributeError, TypeError):
            return None
        guest = GuestSession.objects.filter(key=key).first()
        if guest is None or guest.expires_at <= timezone.now():
            return None
        # Keep the sliding expiry fresh without a database write on every
        # request. Five minutes is ample for an identity session.
        if cache.add(f"guest-seen:{guest.pk}", 1, timeout=300):
            GuestSession.objects.filter(pk=guest.pk).update(
                last_seen_at=timezone.now(),
                expires_at=timezone.now() + timedelta(days=settings.GUEST_COOKIE_AGE_DAYS),
            )
        return guest


class DoubleSubmitCSRFMiddleware:
    """Enforce a double-submit CSRF token for API mutations."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = request.COOKIES.get(CSRF_COOKIE)
        new_token = None
        if not token:
            token = secrets.token_urlsafe(32)
            new_token = token
        request.csrf_token = token

        if (
            settings.ENDORBIT_CSRF_ENFORCE
            and request.path.startswith("/api/")
            and request.method not in SAFE_METHODS
        ):
            supplied = request.headers.get(CSRF_HEADER, "")
            if not supplied or not secrets.compare_digest(supplied, token):
                return JsonResponse(
                    {"detail": "CSRF token missing or invalid. Refresh and try again."},
                    status=403,
                )

        response = self.get_response(request)
        if new_token:
            response.set_cookie(
                CSRF_COOKIE,
                token,
                max_age=365 * 24 * 60 * 60,
                httponly=False,
                samesite="Lax",
                secure=settings.COOKIE_SECURE,
                path="/",
            )
        return response