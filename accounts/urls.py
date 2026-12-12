from django.urls import path

from . import views

urlpatterns = [
    path("auth/csrf/", views.csrf_token, name="auth-csrf"),
    path("auth/me/", views.me, name="auth-me"),
    path("auth/guest/", views.guest_identity, name="auth-guest"),
    path("auth/register/", views.register, name="auth-register"),
    path("auth/login/", views.login_view, name="auth-login"),
    path("auth/logout/", views.logout_view, name="auth-logout"),
    path("auth/profile/", views.profile_view, name="auth-profile"),
]