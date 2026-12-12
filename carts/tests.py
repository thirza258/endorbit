from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from endorbit.testutils import (
    add_to_cart,
    login,
    make_category,
    make_product,
    make_seller,
)


@override_settings(ENDORBIT_CSRF_ENFORCE=False)
class CartTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = make_category()
        self.seller = make_seller("seller")
        self.product = make_product(
            self.seller, self.category, name="Cart Product", stock=10
        )

    def test_guest_cart_add_update_remove(self):
        added = add_to_cart(self.client, self.product, quantity=2)
        self.assertEqual(added.status_code, 201, added.data)
        item_id = added.data["items"][0]["id"]
        updated = self.client.patch(
            f"/api/v1/cart/items/{item_id}/", {"quantity": 3}, format="json"
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["summary"]["item_count"], 3)
        removed = self.client.delete(f"/api/v1/cart/items/{item_id}/")
        self.assertEqual(removed.data["summary"]["item_count"], 0)

    def test_cannot_buy_own_product(self):
        login(self.client, "seller")
        response = add_to_cart(self.client, self.product, quantity=1)
        self.assertEqual(response.status_code, 400)
        self.assertIn("own listing", str(response.data))

    def test_variant_required_and_variant_price_applied(self):
        variant_product = make_product(
            self.seller,
            self.category,
            name="Sized Shoe",
            price="500000",
            original_price="600000",
            variants=[("EU 40", 2, "0"), ("EU 41", 1, "50000")],
        )
        missing = add_to_cart(self.client, variant_product, quantity=1)
        self.assertEqual(missing.status_code, 400)
        variant = variant_product.variants.get(option_value="EU 41")
        added = add_to_cart(self.client, variant_product, quantity=1, variant=variant)
        self.assertEqual(added.status_code, 201, added.data)
        self.assertEqual(added.data["items"][0]["unit_price"], "550000.00")

    def test_quantity_cannot_exceed_stock_or_marketplace_cap(self):
        low_stock = make_product(
            self.seller,
            self.category,
            name="Low Stock",
            stock=2,
        )
        response = add_to_cart(self.client, low_stock, quantity=3)
        self.assertEqual(response.status_code, 400)
        response = add_to_cart(self.client, low_stock, quantity=2)
        self.assertEqual(response.status_code, 201)
        capped = self.client.patch(
            f"/api/v1/cart/items/{response.data['items'][0]['id']}/",
            {"quantity": 20},
            format="json",
        )
        self.assertEqual(capped.status_code, 400)

    def test_multi_seller_cart_groups(self):
        second_seller = make_seller("second")
        second_product = make_product(
            second_seller, self.category, name="Other Seller Product", stock=5
        )
        add_to_cart(self.client, self.product)
        add_to_cart(self.client, second_product)
        cart = self.client.get("/api/v1/cart/").data
        self.assertEqual(len(cart["groups"]), 2)
        self.assertEqual(cart["summary"]["estimated_shipping"], "30000")
        self.assertEqual(cart["summary"]["distinct_count"], 2)

    def test_out_of_stock_product_cannot_be_added(self):
        sold_out = make_product(
            self.seller,
            self.category,
            name="Sold Out Item",
            stock=0,
        )
        response = add_to_cart(self.client, sold_out, quantity=1)
        self.assertEqual(response.status_code, 400)