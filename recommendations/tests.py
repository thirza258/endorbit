from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from endorbit.testutils import make_category, make_product, make_seller
from recommendations.services import parse_query


@override_settings(ENDORBIT_CSRF_ENFORCE=False)
class RecommendationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.category = make_category(
            "Computers and Accessories", slug="computers-and-accessories"
        )
        self.other = make_category("Electronics", slug="electronics")
        self.seller = make_seller("alice")
        self.keyboard = make_product(
            self.seller,
            self.category,
            name="Aurora Mechanical Keyboard",
            price="850000",
            original_price="1100000",
            stock=5,
        )
        self.keyboard.description = (
            "A wireless mechanical keyboard for programming with hot-swap switches."
        )
        self.keyboard.save()
        self.expensive = make_product(
            self.seller,
            self.category,
            name="Luxury Mechanical Keyboard Pro",
            price="2500000",
            original_price="3000000",
            stock=2,
        )
        self.headphones = make_product(
            self.seller,
            self.other,
            name="Nimbus Headphones",
            price="1500000",
            original_price="1900000",
            stock=4,
        )
        self.decoy_mouse = make_product(
            self.seller,
            self.category,
            name="Glide Wireless Mouse",
            price="320000",
            original_price="450000",
            stock=4,
        )

    def test_price_and_category_parsing(self):
        parsed = parse_query(
            "I need a mechanical keyboard under Rp1,000,000 for programming"
        )
        self.assertEqual(parsed["max_price"], 1000000)
        self.assertEqual(parsed["category"], "computers-and-accessories")

    def test_between_price_parsing(self):
        parsed = parse_query("headphones between 1,000,000 and 2,000,000")
        self.assertEqual(parsed["min_price"], 1000000)
        self.assertEqual(parsed["max_price"], 2000000)

    def test_ai_recommendation_uses_live_marketplace_and_respects_budget(self):
        response = self.client.post(
            "/api/v1/ai/recommend/",
            {"query": "I need a mechanical keyboard under Rp1,000,000 for programming"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(response.data["products"])
        prices = [float(row["price"]) for row in response.data["products"]]
        self.assertTrue(all(price <= 1_000_000 for price in prices))
        names = [row["name"] for row in response.data["products"]]
        self.assertIn("Aurora Mechanical Keyboard", names)
        self.assertNotIn("Luxury Mechanical Keyboard Pro", names)
        # A shared category alone must not make an unrelated mouse relevant.
        self.assertNotIn("Glide Wireless Mouse", names)
        first = response.data["products"][0]
        self.assertIn("match_reason", first)
        self.assertIn("simulated", response.data["simulation_notice"].lower())
        self.assertEqual(response.data["filters"]["max_price"], 1000000)

    def test_empty_query_returns_personalised_recommendations(self):
        response = self.client.post(
            "/api/v1/ai/recommend/", {"query": ""}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["products"]), 4)

    def test_no_match_returns_helpful_answer(self):
        response = self.client.post(
            "/api/v1/ai/recommend/",
            {"query": "a submarine under Rp100"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["products"], [])
        self.assertIn("couldn't find", response.data["answer"])