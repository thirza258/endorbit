from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from accounts.models import GuestSession, SellerProfile
from carts.models import Cart
from marketplace.models import Product
from endorbit.testutils import add_to_cart, make_category, make_product, make_seller


@override_settings(ENDORBIT_CSRF_ENFORCE=False)
class GuestIdentityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = make_category()
        self.seller = make_seller("seller")
        self.product = make_product(self.seller, self.category, stock=5)

    def test_guest_identity_cookie_is_secure_and_persistent(self):
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["authenticated"])
        cookie = response.cookies.get("endorbit_session")
        self.assertIsNotNone(cookie)
        self.assertTrue(cookie["httponly"])
        first_guest = GuestSession.objects.get()
        self.assertIn(first_guest.display_name, response.data["guest"]["display_name"])

        again = self.client.get("/api/v1/auth/me/")
        self.assertEqual(again.status_code, 200)
        self.assertEqual(GuestSession.objects.count(), 1)
        self.assertEqual(again.data["guest"]["display_name"], first_guest.display_name)

    def test_guest_can_publish_a_listing(self):
        self.client.get("/api/v1/auth/me/")
        response = self.client.post(
            "/api/v1/seller/products/create/",
            {
                "name": "Guest Made Lamp",
                "description": "A lamp published by an anonymous guest seller.",
                "category": self.category.pk,
                "price": "150000",
                "original_price": "190000",
                "stock": 3,
                "status": "published",
                "tags": ["lamp", "guest"],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        product = Product.objects.get(name="Guest Made Lamp")
        self.assertIsNotNone(product.seller.guest_id)
        self.assertEqual(product.seller.user_id, None)

    def test_guest_cart_persists_between_requests(self):
        self.client.get("/api/v1/auth/me/")
        response = add_to_cart(self.client, self.product, quantity=2)
        self.assertEqual(response.status_code, 201, response.data)
        listing = self.client.get("/api/v1/cart/")
        self.assertEqual(listing.data["summary"]["item_count"], 2)
        self.assertEqual(Cart.objects.count(), 1)

    def test_register_migrates_guest_listing_and_cart(self):
        self.client.get("/api/v1/auth/me/")
        guest = GuestSession.objects.get()
        guest_listing = self.client.post(
            "/api/v1/seller/products/create/",
            {
                "name": "Guest Chair",
                "description": "A chair listed before the guest created an account.",
                "category": self.category.pk,
                "price": "250000",
                "stock": 2,
                "status": "published",
            },
            format="json",
        )
        self.assertEqual(guest_listing.status_code, 201, guest_listing.data)
        add_to_cart(self.client, self.product, quantity=1)

        response = self.client.post(
            "/api/v1/auth/register/",
            {
                "username": "newaccount",
                "email": "newaccount@example.com",
                "password": "StrongPass123!",
                "display_name": "New Account",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(response.data["authenticated"])
        self.assertTrue(response.data["migration"]["migrated"])

        chair = Product.objects.get(name="Guest Chair")
        self.assertEqual(chair.seller.user.username, "newaccount")
        guest.refresh_from_db()
        self.assertIsNotNone(guest.migrated_to_id)
        new_user = response.data["user"]
        self.assertEqual(Cart.objects.filter(user_id=new_user["id"]).count(), 1)

    def test_guest_cannot_claim_another_listing(self):
        other = make_product(
            self.seller, self.category, name="Other Product", stock=2
        )
        self.client.get("/api/v1/auth/me/")
        response = self.client.patch(
            f"/api/v1/seller/products/{other.pk}/",
            {"name": "Stolen"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_suspended_guest_cannot_mutate(self):
        self.client.get("/api/v1/auth/me/")
        guest = GuestSession.objects.get()
        guest.is_suspended = True
        guest.save(update_fields=["is_suspended"])
        response = add_to_cart(self.client, self.product, quantity=1)
        self.assertEqual(response.status_code, 403)

    def test_login_migrates_guest_cart(self):
        self.client.get("/api/v1/auth/me/")
        add_to_cart(self.client, self.product, quantity=1)
        response = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "seller", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        seller_user = SellerProfile.objects.get(pk=self.seller.pk).user
        self.assertEqual(Cart.objects.filter(user=seller_user).count(), 1)


@override_settings(ENDORBIT_CSRF_ENFORCE=True)
class CSRFProtectionTests(APITestCase):
    def setUp(self):
        cache.clear()
        from endorbit.testutils import make_user

        make_user("csrfuser")

    def test_api_mutation_without_csrf_header_is_rejected(self):
        self.client.get("/api/v1/auth/me/")
        response = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "csrfuser", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_api_mutation_with_matching_csrf_header_succeeds(self):
        self.client.get("/api/v1/auth/me/")
        token = self.client.cookies["endorbit_csrf"].value
        response = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "csrfuser", "password": "TestPass123!"},
            format="json",
            HTTP_X_CSRF_TOKEN=token,
        )
        self.assertEqual(response.status_code, 200, response.data)