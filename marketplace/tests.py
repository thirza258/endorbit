import io

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from accounts.models import GuestSession
from marketplace.models import Product
from endorbit.testutils import (
    login,
    make_category,
    make_product,
    make_seller,
    make_user,
)


@override_settings(ENDORBIT_CSRF_ENFORCE=False)
class ProductMarketplaceTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = make_category()
        self.seller = make_seller("alice")
        self.product = make_product(
            self.seller, self.category, name="Public Keyboard", stock=4
        )

    def test_public_catalog_and_detail(self):
        listing = self.client.get("/api/v1/products/")
        self.assertEqual(listing.status_code, 200)
        self.assertGreaterEqual(listing.data["count"], 1)
        detail = self.client.get(f"/api/v1/products/{self.product.slug}/")
        self.assertEqual(detail.status_code, 200, detail.data)
        self.assertEqual(detail.data["name"], "Public Keyboard")
        self.assertEqual(detail.data["seller"]["display_name"], "Alice")
        self.assertIn("simulation_notice", detail.data)

    def test_draft_products_are_hidden_from_public(self):
        make_product(
            self.seller,
            self.category,
            name="Secret Draft",
            status=Product.Status.DRAFT,
        )
        listing = self.client.get("/api/v1/products/?q=Secret")
        self.assertEqual(listing.data["count"], 0)

    def test_only_owner_can_edit_or_delete(self):
        make_user("mallory")
        login(self.client, "mallory")
        response = self.client.patch(
            f"/api/v1/seller/products/{self.product.pk}/",
            {"name": "Hijacked"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)
        delete = self.client.delete(f"/api/v1/seller/products/{self.product.pk}/")
        self.assertEqual(delete.status_code, 403)

    def test_owner_can_update_own_listing(self):
        login(self.client, "alice")
        response = self.client.patch(
            f"/api/v1/seller/products/{self.product.pk}/",
            {"name": "Updated Keyboard", "price": "110000"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.product.refresh_from_db()
        self.assertEqual(self.product.name, "Updated Keyboard")

    def test_guest_listing_limits(self):
        self.client.get("/api/v1/auth/me/")
        guest = GuestSession.objects.get()
        guest_seller = _guest_seller(guest)
        for index in range(15):
            Product.objects.create(
                seller=guest_seller,
                category=self.category,
                name=f"Guest Item {index}",
                description="Guest listing for the active listing limit test.",
                price=100000,
                stock=1,
                status=Product.Status.PAUSED,
            )
        response = self.client.post(
            "/api/v1/seller/products/create/",
            {
                "name": "Guest Item Over Limit",
                "description": "This should be rejected by the listing limit.",
                "category": self.category.pk,
                "price": "100000",
                "stock": 1,
                "status": "published",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_search_and_filters(self):
        make_product(
            self.seller, self.category, name="Budget Headphones", price="200000", stock=2
        )
        make_product(
            self.seller, self.category, name="Premium Headphones", price="2000000", stock=2
        )
        response = self.client.get(
            "/api/v1/products/?q=headphones&max_price=500000"
        )
        self.assertEqual(response.status_code, 200)
        names = [row["name"] for row in response.data["results"]]
        self.assertIn("Budget Headphones", names)
        self.assertNotIn("Premium Headphones", names)

    def test_image_upload_validation_and_primary_flag(self):
        login(self.client, "alice")
        buffer = io.BytesIO()
        Image.new("RGB", (10, 10), "orange").save(buffer, format="PNG")
        buffer.seek(0)
        good = SimpleUploadedFile(
            "photo.png", buffer.read(), content_type="image/png"
        )
        response = self.client.post(
            f"/api/v1/seller/products/{self.product.pk}/images/",
            {"images": good},
            format="multipart",
        )
        self.assertEqual(response.status_code, 201, response.data)
        bad = SimpleUploadedFile(
            "malware.txt", b"not an image", content_type="text/plain"
        )
        rejected = self.client.post(
            f"/api/v1/seller/products/{self.product.pk}/images/",
            {"images": bad},
            format="multipart",
        )
        self.assertEqual(rejected.status_code, 400)

    def test_product_detail_increments_views_once_per_visitor_hour(self):
        self.client.get("/api/v1/auth/me/")
        first = self.client.get(f"/api/v1/products/{self.product.slug}/")
        self.assertEqual(first.status_code, 200)
        self.client.get(f"/api/v1/products/{self.product.slug}/")
        self.product.refresh_from_db()
        self.assertEqual(self.product.views_count, 1)


def _guest_seller(guest):
    from accounts.models import SellerProfile

    seller, _ = SellerProfile.objects.get_or_create(
        guest=guest, defaults={"display_name": guest.display_name}
    )
    return seller

@override_settings(SITE_BASE_URL="https://endorbit.example")
class SitemapTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = make_category("Sitemap Category", slug="sitemap-category")
        self.seller = make_seller("sitemap-seller")
        self.public = make_product(
            self.seller,
            self.category,
            name="Public Sitemap Product",
            stock=2,
        )
        self.draft = make_product(
            self.seller,
            self.category,
            name="Hidden Sitemap Product",
            stock=2,
            status=Product.Status.DRAFT,
        )

    def test_sitemap_lists_only_public_marketplace_urls(self):
        response = self.client.get("/sitemap.xml")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/xml")
        body = response.content.decode()
        self.assertIn("<loc>https://endorbit.example/</loc>", body)
        self.assertIn(
            f"<loc>https://endorbit.example/products/{self.public.slug}</loc>", body
        )
        self.assertNotIn(self.draft.slug, body)
        self.assertIn(
            "<loc>https://endorbit.example/category/sitemap-category</loc>", body
        )
        self.assertIn(
            f"<loc>https://endorbit.example/sellers/{self.seller.id}</loc>", body
        )
        self.assertIn("<loc>https://endorbit.example/privacy</loc>", body)
        self.assertIn("<loc>https://endorbit.example/terms</loc>", body)

    def test_robots_points_to_sitemap_and_blocks_private_paths(self):
        response = self.client.get("/robots.txt")
        self.assertEqual(response.status_code, 200)
        body = response.content.decode()
        self.assertIn("Sitemap: https://endorbit.example/sitemap.xml", body)
        self.assertIn("Disallow: /checkout", body)
        self.assertIn("Disallow: /moderation", body)
