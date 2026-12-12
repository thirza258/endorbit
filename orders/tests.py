from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from endorbit.testutils import (
    add_to_cart,
    checkout_payload,
    login,
    make_category,
    make_product,
    make_seller,
    make_user,
)
from marketplace.models import Product
from notifications.models import Notification
from orders.models import Order, OrderItem, SimulatedPayment


@override_settings(ENDORBIT_CSRF_ENFORCE=False)
class CheckoutTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = make_category()
        self.seller = make_seller("alice")
        self.buyer = make_user("bob")
        self.product = make_product(
            self.seller,
            self.category,
            name="Checkout Keyboard",
            price="850000",
            original_price="1100000",
            stock=5,
        )
        login(self.client, "bob")

    def _checkout(self, **overrides):
        add_to_cart(self.client, self.product, quantity=1)
        payload = checkout_payload(**overrides)
        response = self.client.post("/api/v1/checkout/", payload, format="json")
        return response, payload

    def test_successful_simulated_checkout(self):
        response, payload = self._checkout()
        self.assertEqual(response.status_code, 201, response.data)
        self.assertIn("CHK-", response.data["reference"])
        self.assertEqual(len(response.data["orders"]), 1)
        order = Order.objects.get()
        self.assertEqual(order.status, Order.Status.PENDING)
        self.assertEqual(order.buyer_user, self.buyer)
        self.assertEqual(order.seller, self.seller)
        item = OrderItem.objects.get()
        self.assertEqual(item.product_name, "Checkout Keyboard")
        self.assertEqual(item.unit_price, Decimal("850000"))
        self.assertEqual(item.seller_name, "Alice")
        payment = SimulatedPayment.objects.get()
        self.assertEqual(payment.status, "simulated_paid")
        self.assertIn("simulated", payment.reference.lower())
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 4)
        self.assertTrue(
            Notification.objects.filter(
                recipient_user=self.seller.user, kind="order_received"
            ).exists()
        )

    def test_duplicate_checkout_is_idempotent(self):
        add_to_cart(self.client, self.product, quantity=1)
        payload = checkout_payload()
        first = self.client.post("/api/v1/checkout/", payload, format="json")
        second = self.client.post("/api/v1/checkout/", payload, format="json")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertTrue(second.data["duplicate_submission"])
        self.assertEqual(first.data["reference"], second.data["reference"])
        self.assertEqual(Order.objects.count(), 1)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 4)

    def test_multi_seller_checkout_creates_seller_orders(self):
        second_seller = make_seller("charlie")
        second_product = make_product(
            second_seller,
            self.category,
            name="Second Seller Mouse",
            price="300000",
            original_price="400000",
            stock=3,
        )
        add_to_cart(self.client, self.product, quantity=1)
        add_to_cart(self.client, second_product, quantity=2)
        response = self.client.post(
            "/api/v1/checkout/", checkout_payload(), format="json"
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(len(response.data["orders"]), 2)
        self.assertEqual(Order.objects.count(), 2)
        self.assertEqual(
            set(Order.objects.values_list("seller__display_name", flat=True)),
            {"Alice", "Charlie"},
        )
        totals = {
            order.seller.display_name: order.total for order in Order.objects.all()
        }
        self.assertEqual(totals["Alice"], Decimal("865000"))
        self.assertEqual(totals["Charlie"], Decimal("615000"))
        self.product.refresh_from_db()
        second_product.refresh_from_db()
        self.assertEqual(self.product.stock, 4)
        self.assertEqual(second_product.stock, 1)

    def test_insufficient_stock_is_rejected(self):
        add_to_cart(self.client, self.product, quantity=2)
        Product.objects.filter(pk=self.product.pk).update(stock=1)
        response = self.client.post(
            "/api/v1/checkout/", checkout_payload(), format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Order.objects.count(), 0)
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock, 1)

    def test_buyer_cancellation_restores_inventory(self):
        response, _ = self._checkout()
        number = response.data["orders"][0]["number"]
        cancel = self.client.post(f"/api/v1/orders/{number}/cancel/", {}, format="json")
        self.assertEqual(cancel.status_code, 200, cancel.data)
        self.assertEqual(cancel.data["status"], "cancelled")
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)
        order = Order.objects.get()
        self.assertTrue(order.inventory_restored)
        self.assertEqual(order.checkout.payment_status, "simulated_refunded")

    def test_cancellation_window_is_enforced(self):
        response, _ = self._checkout()
        number = response.data["orders"][0]["number"]
        Order.objects.filter(number=number).update(
            cancellation_deadline=timezone.now() - timedelta(minutes=1)
        )
        cancel = self.client.post(f"/api/v1/orders/{number}/cancel/", {}, format="json")
        self.assertEqual(cancel.status_code, 400)

    def test_seller_order_transitions_are_validated(self):
        response, _ = self._checkout()
        number = response.data["orders"][0]["number"]
        login(self.client, "alice")
        invalid = self.client.post(
            f"/api/v1/seller/orders/{number}/transition/",
            {"status": "shipped"},
            format="json",
        )
        self.assertEqual(invalid.status_code, 400)
        confirmed = self.client.post(
            f"/api/v1/seller/orders/{number}/transition/",
            {"status": "confirmed"},
            format="json",
        )
        self.assertEqual(confirmed.status_code, 200, confirmed.data)
        self.assertEqual(confirmed.data["status"], "confirmed")
        processing = self.client.post(
            f"/api/v1/seller/orders/{number}/transition/",
            {"status": "processing"},
            format="json",
        )
        self.assertEqual(processing.status_code, 200)

    def test_non_seller_cannot_update_order(self):
        response, _ = self._checkout()
        number = response.data["orders"][0]["number"]
        make_user("mallory")
        login(self.client, "mallory")
        forbidden = self.client.post(
            f"/api/v1/seller/orders/{number}/transition/",
            {"status": "confirmed"},
            format="json",
        )
        self.assertEqual(forbidden.status_code, 403)

    def test_buyer_cannot_read_other_peoples_orders(self):
        response, _ = self._checkout()
        number = response.data["orders"][0]["number"]
        make_user("eve")
        login(self.client, "eve")
        result = self.client.get(f"/api/v1/orders/{number}/")
        self.assertEqual(result.status_code, 404)

    def test_guest_checkout_and_order_history(self):
        self.client.post("/api/v1/auth/logout/", {}, format="json")
        # A fresh guest cookie is issued on the next request.
        self.client.get("/api/v1/auth/me/")
        add_to_cart(self.client, self.product, quantity=1)
        response = self.client.post(
            "/api/v1/checkout/", checkout_payload(), format="json"
        )
        self.assertEqual(response.status_code, 201, response.data)
        orders = self.client.get("/api/v1/orders/")
        self.assertEqual(orders.data["count"], 1)

    def test_real_payment_credentials_are_rejected(self):
        add_to_cart(self.client, self.product, quantity=1)
        response = self.client.post(
            "/api/v1/checkout/",
            checkout_payload(card_number="4111111111111111", cvv="123"),
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Order.objects.count(), 0)

    def test_checkout_requires_recipient_details(self):
        add_to_cart(self.client, self.product, quantity=1)
        response = self.client.post(
            "/api/v1/checkout/",
            checkout_payload(recipient_name="", delivery_location=""),
            format="json",
        )
        self.assertEqual(response.status_code, 400)