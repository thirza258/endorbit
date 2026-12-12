from django.conf import settings
from django.db import models

User = settings.AUTH_USER_MODEL


class ProductReport(models.Model):
    class Reason(models.TextChoices):
        PROHIBITED = "prohibited", "Prohibited item"
        MISLEADING = "misleading", "Misleading listing"
        OFFENSIVE = "offensive", "Offensive content"
        SPAM = "spam", "Spam or duplicate"
        COUNTERFEIT = "counterfeit", "Counterfeit"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending review"
        REVIEWED = "reviewed", "Reviewed"
        ACTIONED = "actioned", "Action taken"
        DISMISSED = "dismissed", "Dismissed"

    reporter_user = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="product_reports",
    )
    reporter_guest = models.ForeignKey(
        "accounts.GuestSession",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="product_reports",
    )
    product = models.ForeignKey(
        "marketplace.Product",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reports",
    )
    product_name = models.CharField(max_length=200)
    seller = models.ForeignKey(
        "accounts.SellerProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reports",
    )
    seller_name = models.CharField(max_length=120, blank=True)
    reason = models.CharField(max_length=30, choices=Reason.choices)
    details = models.TextField(max_length=1000, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    reviewer = models.ForeignKey(
        User,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_reports",
    )
    resolution_note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "-created_at"]),
            models.Index(fields=["product"]),
        ]

    def __str__(self):
        return f"Report #{self.pk} — {self.product_name}"