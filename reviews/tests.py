import uuid
from decimal import Decimal

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from endorbit.testutils import (
    login,
    make_category,
    make_product,
    make_seller,
    make_user,
)
from orders.models import Checkout, Order, OrderItem
from reviews.models import Review


def make_purchased_order(buyer, seller, product, status=Order.Status.DELIVERED, qty=1):
    checkout = Checkout.objects.create(
        idempotency_key=str(uuid.uuid4()),
        buyer_user=buyer,
        recipient_name="Fictional Buyer",
        delivery_location="Fictional Address",
    )
    order = Order.objects.create(
        checkout=checkout,
        seller=seller,
        buyer_user=buyer,
        status=status,
        subtotal=product.price * qty,
        shipping_fee=Decimal("15000"),
        total=product.price * qty + Decimal("15000"),
        delivery_method=Checkout.DeliveryMethod.STANDARD,
        recipient_name="Fictional Buyer",
        delivery_location="Fictional Address",
    )
    item = OrderItem.objects.create(
        order=order,
        product=product,
        product_name=product.name,
        product_slug=product.slug,
        image_url="https://example.com/image.jpg",
        seller_name=seller.display_name,
        unit_price=product.price,
        quantity=qty,
        line_total=product.price * qty,
    )
    return order, item


@override_settings(ENDORBIT_CSRF_ENFORCE=False)
class ReviewTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = make_category()
        self.seller = make_seller("alice")
        self.buyer = make_user("bob")
        self.product = make_product(
            self.seller, self.category, name="Reviewable Product", stock=5
        )
        self.order, self.item = make_purchased_order(
            self.buyer, self.seller, self.product
        )
        login(self.client, "bob")

    def test_verified_review_updates_rating(self):
        response = self.client.post(
            "/api/v1/reviews/",
            {
                "order_item": self.item.pk,
                "rating": 5,
                "title": "Great product",
                "body": "Exactly as described and delivered quickly in the simulation.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(response.data["is_verified"])
        self.product.refresh_from_db()
        self.assertEqual(self.product.review_count, 1)
        self.assertEqual(self.product.rating_average, Decimal("5.00"))
        self.item.refresh_from_db()
        self.assertTrue(self.item.reviewed)
        self.assertTrue(
            Review.objects.filter(product=self.product, buyer_user=self.buyer).exists()
        )

    def test_duplicate_review_is_rejected(self):
        payload = {
            "order_item": self.item.pk,
            "rating": 4,
            "body": "A perfectly reasonable review body.",
        }
        first = self.client.post("/api/v1/reviews/", payload, format="json")
        second = self.client.post("/api/v1/reviews/", payload, format="json")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 400)

    def test_review_requires_delivered_or_completed_purchase(self):
        pending_order, pending_item = make_purchased_order(
            self.buyer,
            self.seller,
            self.product,
            status=Order.Status.PENDING,
        )
        response = self.client.post(
            "/api/v1/reviews/",
            {
                "order_item": pending_item.pk,
                "rating": 5,
                "body": "Trying to review before delivery should not work.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_other_users_cannot_review_someone_elses_purchase(self):
        make_user("mallory")
        login(self.client, "mallory")
        response = self.client.post(
            "/api/v1/reviews/",
            {
                "order_item": self.item.pk,
                "rating": 1,
                "body": "This is not my purchase at all.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_owner_can_edit_and_delete_review(self):
        created = self.client.post(
            "/api/v1/reviews/",
            {
                "order_item": self.item.pk,
                "rating": 3,
                "body": "It works, but the description could be clearer.",
            },
            format="json",
        )
        review_id = created.data["id"]
        updated = self.client.patch(
            f"/api/v1/reviews/{review_id}/", {"rating": 5}, format="json"
        )
        self.assertEqual(updated.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.rating_average, Decimal("5.00"))
        deleted = self.client.delete(f"/api/v1/reviews/{review_id}/")
        self.assertEqual(deleted.status_code, 204)
        self.product.refresh_from_db()
        self.assertEqual(self.product.review_count, 0)
        self.item.refresh_from_db()
        self.assertFalse(self.item.reviewed)

    def test_eligible_reviews_endpoint(self):
        response = self.client.get("/api/v1/reviews/eligible/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["order_item_id"], self.item.pk)

    def test_product_review_listing_includes_summary(self):
        Review.objects.create(
            product=self.product,
            order_item=self.item,
            buyer_user=self.buyer,
            rating=4,
            body="A solid four-star experience with this product.",
        )
        response = self.client.get(f"/api/v1/products/{self.product.slug}/reviews/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["summary"]["count"], 1)
        self.assertEqual(response.data["summary"]["average"], 4.0)