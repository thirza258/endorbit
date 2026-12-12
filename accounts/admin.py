from django.contrib import admin

from .models import AuditLog, GuestSession, Profile, SellerProfile


@admin.register(GuestSession)
class GuestSessionAdmin(admin.ModelAdmin):
    list_display = ("display_name", "created_at", "last_seen_at", "is_suspended", "migrated_to")
    list_filter = ("is_suspended",)
    search_fields = ("display_name",)
    readonly_fields = ("key", "created_at", "last_seen_at")


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "display_name", "avatar_url")
    search_fields = ("user__username", "user__email", "display_name")


@admin.register(SellerProfile)
class SellerProfileAdmin(admin.ModelAdmin):
    list_display = ("display_name", "user", "guest", "joined_at")
    search_fields = ("display_name", "user__username")


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("action", "target_type", "target_id", "actor_user", "created_at")
    list_filter = ("action", "target_type")
    search_fields = ("action", "target_id")