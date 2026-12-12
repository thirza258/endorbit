from django.contrib.auth import authenticate, login, logout
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework.response import Response

from endorbit.ratelimit import is_rate_limited, rate_limit_identity

from .models import SellerProfile
from .serializers import (
    LoginSerializer,
    RegisterSerializer,
    UserPublicSerializer,
    user_payload,
)
from .services import (
    get_actor,
    migrate_guest_activity,
    profile_for,
    seller_for_actor,
)


def _guest_payload(actor):
    if not actor.guest:
        return None
    return {
        "display_name": actor.guest.display_name,
        "created_at": actor.guest.created_at,
        "is_guest": True,
        "is_suspended": actor.guest.is_suspended,
        "migrated": actor.guest.migrated_to_id is not None,
    }


@api_view(["GET"])
def csrf_token(request):
    """Ensure the CSRF cookie exists before the SPA performs mutations."""
    return Response({"detail": "CSRF cookie ready.", "token": request.csrf_token})


@api_view(["GET"])
def me(request):
    actor = get_actor(request)
    from carts.services import cart_count

    data = {
        "authenticated": actor.is_authenticated,
        "user": user_payload(actor.user, request) if actor.is_authenticated else None,
        "guest": None if actor.is_authenticated else _guest_payload(actor),
        "is_admin": bool(actor.is_authenticated and actor.user.is_staff),
        "cart_count": cart_count(actor),
        "simulation": True,
    }
    if actor.is_authenticated and actor.guest:
        data["guest"] = _guest_payload(actor)
    return Response(data)


@api_view(["GET"])
def guest_identity(request):
    actor = get_actor(request)
    if actor.is_authenticated:
        return Response(
            {
                "authenticated": True,
                "user": user_payload(actor.user, request),
                "guest": _guest_payload(actor) if actor.guest else None,
            }
        )
    return Response(
        {
            "authenticated": False,
            "guest": _guest_payload(actor),
            "message": (
                "This browser is using a guest identity. Create a free account "
                "to keep your listings, cart and orders permanently."
            ),
        }
    )


@api_view(["POST"])
def register(request):
    if is_rate_limited(f"register:{rate_limit_identity(request)}", 10, 3600):
        return Response(
            {"detail": "Too many registration attempts. Try again later."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    actor = get_actor(request)

    with transaction.atomic():
        from django.contrib.auth import get_user_model

        User = get_user_model()
        user = User.objects.create_user(
            username=data["username"],
            email=data["email"],
            password=data["password"],
        )
        profile = profile_for(user)
        profile.display_name = data.get("display_name") or data["username"]
        profile.save(update_fields=["display_name"])

        migration = migrate_guest_activity(actor.guest, user)

    login(request, user, backend="accounts.auth.EmailOrUsernameBackend")
    request.guest_session = actor.guest  # keep read access for payload
    return Response(
        {
            "authenticated": True,
            "user": user_payload(user, request),
            "migration": migration,
            "detail": "Account created. Your guest activity has been carried over.",
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
def login_view(request):
    if is_rate_limited(f"login:{rate_limit_identity(request)}", 20, 900):
        return Response(
            {"detail": "Too many sign-in attempts. Try again in a few minutes."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    actor = get_actor(request)
    user = authenticate(
        request,
        username=serializer.validated_data["identifier"],
        password=serializer.validated_data["password"],
    )
    if user is None:
        raise AuthenticationFailed("Incorrect username/email or password.")
    if not user.is_active:
        raise AuthenticationFailed(
            "This account has been suspended for marketplace abuse."
        )

    login(request, user, backend="accounts.auth.EmailOrUsernameBackend")
    migration = migrate_guest_activity(actor.guest, user)
    return Response(
        {
            "authenticated": True,
            "user": user_payload(user, request),
            "migration": migration,
            "detail": "Signed in successfully.",
        }
    )


@api_view(["POST"])
def logout_view(request):
    logout(request)
    response = Response({"authenticated": False, "detail": "Signed out."})
    # Rotate the guest identity so the previous guest's records are not
    # silently inherited by the next anonymous visitor on this browser.
    response.delete_cookie("endorbit_session", path="/")
    return response


@api_view(["GET", "PATCH"])
def profile_view(request):
    actor = get_actor(request)
    if not actor.is_authenticated:
        return Response(
            {"detail": "Sign in to manage your profile."}, status=401
        )

    profile = profile_for(actor.user)
    if request.method == "PATCH":
        for field in ("display_name", "bio", "avatar_url"):
            if field in request.data:
                value = str(request.data.get(field) or "")
                if field == "display_name" and len(value) > 80:
                    raise ValidationError({"display_name": "Keep it under 80 characters."})
                if field == "bio" and len(value) > 500:
                    raise ValidationError({"bio": "Keep it under 500 characters."})
                setattr(profile, field, value)
        profile.save()

        seller = seller_for_actor(actor, create=False)
        if seller:
            seller.display_name = profile.display_name or actor.user.username
            seller.avatar_url = profile.avatar_url
            seller.save(update_fields=["display_name", "avatar_url"])

    return Response(
        {
            "user": user_payload(actor.user, request),
            "joined_at": actor.user.date_joined,
            "updated_at": profile.updated_at,
            "server_time": timezone.now(),
        }
    )