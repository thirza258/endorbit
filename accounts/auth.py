from django.contrib.auth import get_user_model
from django.contrib.auth.backends import ModelBackend
from django.db.models import Q
from rest_framework.authentication import SessionAuthentication


class EmailOrUsernameBackend(ModelBackend):
    """Allow logging in with either a username or an email address."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        User = get_user_model()
        if username is None:
            username = kwargs.get(User.USERNAME_FIELD)
        if not username or password is None:
            return None
        user = (
            User.objects.filter(
                Q(username__iexact=username) | Q(email__iexact=username)
            )
            .order_by("id")
            .first()
        )
        if user and user.check_password(password) and self.user_can_authenticate(user):
            return user
        return None


class CsrfExemptSessionAuthentication(SessionAuthentication):
    """Session auth for the SPA.

    CSRF is enforced for every API mutation by
    ``endorbit.middleware.DoubleSubmitCSRFMiddleware`` using a double-submit
    token. This class only disables DRF's second, cookie-secret based check.
    """

    def enforce_csrf(self, request):
        return