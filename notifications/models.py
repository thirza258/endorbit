from django.conf import settings
from django.db import models

User = settings.AUTH_USER_MODEL


class Notification(models.Model):
    class Kind(models.TextChoices):
        PRODUCT_PUBLISHED = "product_published", "Product published"
        ORDER_RECEIVED = "order_received", "New order received"
        ORDER_PLACED = "order_placed", "Order placed"
        ORDER_STATUS = "order_status", "Order status changed"
        ORDER_CANCELLED = "order_cancelled", "Order cancelled"
        REVIEW_RECEIVED = "review_received", "Review received"
        FAVORITE = "favorite", "Product favorited"
        STOCK_LOW = "stock_low", "Stock running low"
        MODERATION = "moderation", "Moderation update"
        SYSTEM = "system", "System"

    recipient_user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    recipient_guest = models.ForeignKey(
        "accounts.GuestSession",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    kind = models.CharField(max_length=40, choices=Kind.choices, default=Kind.SYSTEM)
    title = models.CharField(max_length=160)
    message = models.CharField(max_length=500, blank=True)
    url = models.CharField(max_length=300, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient_user", "is_read", "-created_at"]),
            models.Index(fields=["recipient_guest", "is_read", "-created_at"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(recipient_user__isnull=False, recipient_guest__isnull=True)
                    | models.Q(recipient_user__isnull=True, recipient_guest__isnull=False)
                ),
                name="notification_exactly_one_recipient",
            )
        ]

    def __str__(self):
        return self.title