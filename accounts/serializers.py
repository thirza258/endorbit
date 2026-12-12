from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db.models import Q
from rest_framework import serializers

from .models import Profile, SellerProfile
from .services import display_name_for_user, profile_for

User = get_user_model()


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = ["display_name", "bio", "avatar_url"]


class UserPublicSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    joined_at = serializers.DateTimeField(source="date_joined", read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "display_name", "avatar_url", "joined_at", "is_staff"]

    def get_display_name(self, obj):
        return display_name_for_user(obj)

    def get_avatar_url(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.avatar_url if profile and profile.avatar_url else ""


class GuestPublicSerializer(serializers.Serializer):
    display_name = serializers.CharField()
    created_at = serializers.DateTimeField()
    is_guest = serializers.BooleanField(default=True)


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(min_length=3, max_length=40)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    display_name = serializers.CharField(
        required=False, allow_blank=True, max_length=80
    )

    def validate_username(self, value):
        value = value.strip()
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("That username is already taken.")
        if not value.replace("_", "").replace("-", "").isalnum():
            raise serializers.ValidationError(
                "Use only letters, numbers, hyphens and underscores."
            )
        return value

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "An account with that email already exists."
            )
        return value

    def validate_password(self, value):
        validate_password(value)
        return value


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(write_only=True)


class SellerMiniSerializer(serializers.ModelSerializer):
    is_registered = serializers.BooleanField(read_only=True)

    class Meta:
        model = SellerProfile
        fields = ["id", "display_name", "avatar_url", "is_registered", "joined_at"]


def user_payload(user, request=None):
    from .services import get_actor

    profile = profile_for(user)
    avatar = profile.avatar_url
    if avatar and request is not None and avatar.startswith("/"):
        avatar = request.build_absolute_uri(avatar)
    return {
        "id": user.pk,
        "username": user.username,
        "email": user.email,
        "display_name": display_name_for_user(user),
        "bio": profile.bio,
        "avatar_url": avatar,
        "is_staff": user.is_staff,
        "joined_at": user.date_joined,
    }