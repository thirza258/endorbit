from __future__ import annotations

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils.text import slugify

from accounts.models import Profile, SellerProfile
from marketplace.models import Category, Product, ProductImage, ProductVariant

User = get_user_model()


def make_user(username, password="TestPass123!", staff=False, display=None):
    user, created = User.objects.get_or_create(
        username=username, defaults={"email": f"{username}@example.com"}
    )
    if created:
        user.set_password(password)
    user.is_staff = staff
    user.is_superuser = staff
    user.save()
    profile, _ = Profile.objects.get_or_create(user=user)
    profile.display_name = display or username.title()
    profile.save()
    return user


def make_category(name="Test Category", slug=None, parent=None):
    slug = slug or slugify(name)
    category, _ = Category.objects.get_or_create(
        slug=slug, defaults={"name": name, "parent": parent}
    )
    return category


def make_seller(username, display=None):
    user = make_user(username, display=display)
    seller, _ = SellerProfile.objects.update_or_create(
        user=user, defaults={"display_name": display or username.title()}
    )
    return seller


def make_product(
    seller,
    category=None,
    name="Test Product",
    price="100000",
    original_price="120000",
    stock=5,
    status=Product.Status.PUBLISHED,
    variants=None,
    image_url="https://example.com/product.jpg",
):
    category = category or make_category()
    product = Product.objects.create(
        seller=seller,
        category=category,
        name=name,
        description="A detailed description for a test marketplace product.",
        brand="TestBrand",
        price=Decimal(price),
        original_price=Decimal(original_price) if original_price else None,
        stock=stock,
        status=status,
        tags=["test", "marketplace"],
    )
    ProductImage.objects.create(
        product=product, external_url=image_url, is_primary=True
    )
    if variants:
        variant_stock = 0
        for option_value, variant_qty, adjustment in variants:
            ProductVariant.objects.create(
                product=product,
                option_type=ProductVariant.OptionType.SIZE,
                option_value=option_value,
                stock=variant_qty,
                price_adjustment=Decimal(adjustment),
            )
            variant_stock += variant_qty
        Product.objects.filter(pk=product.pk).update(stock=variant_stock)
        product.refresh_from_db()
    return product


def login(client, username, password="TestPass123!"):
    response = client.post(
        "/api/v1/auth/login/",
        {"identifier": username, "password": password},
        format="json",
    )
    assert response.status_code == 200, response.data
    return response


def add_to_cart(client, product, quantity=1, variant=None):
    payload = {"product_id": product.pk, "quantity": quantity}
    if variant is not None:
        payload["variant_id"] = variant.pk
    return client.post("/api/v1/cart/items/", payload, format="json")


def checkout_payload(**overrides):
    import uuid

    data = {
        "idempotency_key": str(uuid.uuid4()),
        "delivery_method": "standard",
        "payment_method": "demo",
        "recipient_name": "Test Recipient",
        "delivery_location": "Fictional Address, Jakarta",
    }
    data.update(overrides)
    return data