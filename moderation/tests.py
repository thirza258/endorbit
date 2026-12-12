from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from accounts.models import GuestSession
from endorbit.testutils import (
    add_to_cart,
    login,
    make_category,
    make_product,
    make_seller,
    make_user,
)
from marketplace.models import Product
from moderation.models import ProductReport


@override_settings(ENDORBIT_CSRF_ENFORCE=False)
class ModerationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = make_category()
        self.seller = make_seller("alice")
        self.product = make_product(
            self.seller, self.category, name="Reportable Product", stock=3
        )

    def test_guest_can_report_a_product(self):
        self.client.get("/api/v1/auth/me/")
        response = self.client.post(
            "/api/v1/reports/",
            {
                "product_id": self.product.pk,
                "reason": "misleading",
                "details": "The photos do not match the description.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        report = ProductReport.objects.get()
        self.assertEqual(report.status, ProductReport.Status.PENDING)
        self.assertIsNotNone(report.reporter_guest_id)

    def test_admin_endpoints_require_staff(self):
        make_user("ordinary")
        login(self.client, "ordinary")
        forbidden = self.client.get("/api/v1/admin/stats/")
        self.assertEqual(forbidden.status_code, 403)

        make_user("root", staff=True)
        login(self.client, "root")
        allowed = self.client.get("/api/v1/admin/stats/")
        self.assertEqual(allowed.status_code, 200)
        self.assertIn("published_products", allowed.data)

    def test_admin_can_hide_and_restore_listing(self):
        make_user("root", staff=True)
        login(self.client, "root")
        hidden = self.client.post(
            f"/api/v1/admin/products/{self.product.pk}/action/",
            {"action": "hide", "note": "Misleading photos."},
            format="json",
        )
        self.assertEqual(hidden.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.status, Product.Status.PAUSED)

        restored = self.client.post(
            f"/api/v1/admin/products/{self.product.pk}/action/",
            {"action": "restore"},
            format="json",
        )
        self.assertEqual(restored.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.status, Product.Status.PUBLISHED)

    def test_report_resolution_requires_valid_status(self):
        ProductReport.objects.create(
            product=self.product,
            product_name=self.product.name,
            seller=self.seller,
            seller_name=self.seller.display_name,
            reason=ProductReport.Reason.SPAM,
        )
        report = ProductReport.objects.get()
        make_user("root", staff=True)
        login(self.client, "root")
        invalid = self.client.post(
            f"/api/v1/admin/reports/{report.pk}/resolve/",
            {"status": "banana"},
            format="json",
        )
        self.assertEqual(invalid.status_code, 400)
        valid = self.client.post(
            f"/api/v1/admin/reports/{report.pk}/resolve/",
            {"status": "actioned", "note": "Listing hidden."},
            format="json",
        )
        self.assertEqual(valid.status_code, 200)
        report.refresh_from_db()
        self.assertEqual(report.status, ProductReport.Status.ACTIONED)

    def test_suspending_a_guest_blocks_new_mutations(self):
        guest_client = APIClient()
        guest_client.get("/api/v1/auth/me/")
        guest = GuestSession.objects.get()
        from accounts.models import SellerProfile

        guest_seller, _ = SellerProfile.objects.get_or_create(
            guest=guest, defaults={"display_name": guest.display_name}
        )
        product = make_product(
            guest_seller, self.category, name="Guest Report Product", stock=2
        )
        # A separate product owned by another seller is used for the cart add.
        add_to_cart(guest_client, self.product, quantity=1)

        make_user("root", staff=True)
        login(self.client, "root")
        response = self.client.post(
            "/api/v1/admin/identities/suspend/",
            {"kind": "guest", "id": guest.pk, "suspend": True, "reason": "Spam"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        blocked = add_to_cart(guest_client, self.product, quantity=1)
        self.assertEqual(blocked.status_code, 403)

    def test_admin_can_manage_categories(self):
        make_user("root", staff=True)
        login(self.client, "root")
        created = self.client.post(
            "/api/v1/admin/categories/",
            {"name": "Collectibles", "icon": "🏺"},
            format="json",
        )
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(created.data["slug"], "collectibles")
        category_id = created.data["id"]
        updated = self.client.patch(
            f"/api/v1/admin/categories/{category_id}/",
            {"description": "Rare and handmade collectibles"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        deleted = self.client.delete(f"/api/v1/admin/categories/{category_id}/")
        self.assertEqual(deleted.status_code, 204)