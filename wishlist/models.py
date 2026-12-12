from __future__ import annotations

from django.conf import settings
from django.db import models
from django.db.models import Q

User = settings.AUTH_USER_MODEL


class WishlistItem(models.Model):
    user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="wishlist_items",
    )
    guest = models.ForeignKey(
        "accounts.GuestSession",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="wishlist_items",
    )
    product = models.ForeignKey(
        "marketplace.Product", on_delete=models.CASCADE, related_name="favorited_by"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "product"],
                condition=Q(user__isnull=False),
                name="unique_user_wishlist_item",
            ),
            models.UniqueConstraint(
                fields=["guest", "product"],
                condition=Q(guest__isnull=False),
                name="unique_guest_wishlist_item",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(user__isnull=False, guest__isnull=True)
                    | models.Q(user__isnull=True, guest__isnull=False)
                ),
                name="wishlist_exactly_one_identity",
            ),
        ]

    def __str__(self):
        return f"Wishlist #{self.pk}"