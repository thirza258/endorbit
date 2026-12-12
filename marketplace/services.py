from __future__ import annotations

from decimal import Decimal

from django.core.cache import cache
from django.db.models import Case, Count, IntegerField, Q, Value, When
from django.utils import timezone

from reviews.models import Review

from .models import Category, Product

SORTS = {
    "relevance",
    "price_asc",
    "price_desc",
    "newest",
    "rating",
    "popular",
    "views",
}


def public_products():
    return Product.objects.filter(
        status=Product.Status.PUBLISHED, is_removed=False
    ).select_related("category", "seller", "seller__user").prefetch_related("images", "variants")


def apply_filters(queryset, params):
    query = (params.get("q") or "").strip()
    if query:
        tokens = [token for token in query.split() if len(token) > 1][:8]
        for token in tokens:
            queryset = queryset.filter(
                Q(name__icontains=token)
                | Q(description__icontains=token)
                | Q(brand__icontains=token)
                | Q(tags_text__icontains=token)
                | Q(category__name__icontains=token)
                | Q(seller__display_name__icontains=token)
            )

    category_slug = params.get("category")
    if category_slug:
        category = Category.objects.filter(slug=category_slug).first()
        if category:
            queryset = queryset.filter(category_id__in=category.descendant_ids())

    def decimal_param(name):
        raw = params.get(name)
        if raw in (None, ""):
            return None
        try:
            return Decimal(str(raw))
        except Exception:  # noqa: BLE001
            return None

    min_price = decimal_param("min_price")
    max_price = decimal_param("max_price")
    if min_price is not None:
        queryset = queryset.filter(price__gte=min_price)
    if max_price is not None:
        queryset = queryset.filter(price__lte=max_price)

    rating = decimal_param("rating")
    if rating is not None:
        queryset = queryset.filter(rating_average__gte=rating)

    condition = params.get("condition")
    if condition:
        queryset = queryset.filter(condition=condition)

    brand = (params.get("brand") or "").strip()
    if brand:
        queryset = queryset.filter(brand__iexact=brand)

    seller = params.get("seller")
    if seller:
        queryset = queryset.filter(seller_id=seller)

    availability = params.get("availability")
    if availability == "in_stock":
        queryset = queryset.filter(stock__gt=0)
    elif availability == "out_of_stock":
        queryset = queryset.filter(stock=0)

    created_after = params.get("created_after")
    if created_after:
        queryset = queryset.filter(created_at__gte=created_after)

    sort = params.get("sort") or "relevance"
    if sort not in SORTS:
        sort = "relevance"
    if sort == "price_asc":
        queryset = queryset.order_by("price", "-created_at")
    elif sort == "price_desc":
        queryset = queryset.order_by("-price", "-created_at")
    elif sort == "newest":
        queryset = queryset.order_by("-published_at", "-created_at")
    elif sort == "rating":
        queryset = queryset.order_by("-rating_average", "-review_count", "-created_at")
    elif sort == "popular":
        queryset = queryset.order_by("-sales_count", "-favorites_count", "-created_at")
    elif sort == "views":
        queryset = queryset.order_by("-views_count", "-created_at")
    else:
        # Relevance: product-name hits first, then brand/category, then quality.
        if query:
            name_hit = Case(
                When(name__icontains=query, then=Value(4)),
                When(name__icontains=tokens[0] if tokens else query, then=Value(2)),
                default=Value(0),
                output_field=IntegerField(),
            )
            brand_hit = Case(
                When(brand__icontains=tokens[0] if tokens else query, then=Value(1)),
                default=Value(0),
                output_field=IntegerField(),
            )
            queryset = queryset.annotate(
                name_hit=name_hit, brand_hit=brand_hit
            ).order_by(
                "-name_hit", "-brand_hit", "-rating_average", "-sales_count", "-created_at"
            )
        else:
            queryset = queryset.order_by("-is_featured", "-sales_count", "-created_at")
    return queryset.distinct()


def category_with_counts():
    counts = dict(
        Product.objects.filter(status=Product.Status.PUBLISHED, is_removed=False)
        .values_list("category_id")
        .annotate(total=Count("id"))
    )
    categories = list(Category.objects.filter(is_active=True))
    by_parent: dict[int | None, list] = {}
    for category in categories:
        by_parent.setdefault(category.parent_id, []).append(category)

    def serialise(category):
        own = counts.get(category.id, 0)
        children = by_parent.get(category.id, [])
        child_payload = [serialise(child) for child in children]
        total = own + sum(item["product_count"] for item in child_payload)
        return {
            "id": category.id,
            "name": category.name,
            "slug": category.slug,
            "icon": category.icon,
            "description": category.description,
            "product_count": total,
            "children": child_payload,
        }

    return [serialise(category) for category in by_parent.get(None, [])]


def home_feed(limit=8):
    base = public_products()
    featured = base.filter(is_featured=True)[:limit]
    trending = base.filter(stock__gt=0).order_by("-views_count", "-sales_count")[:limit]
    recent = base.order_by("-published_at", "-created_at")[:limit]
    best_rated = base.filter(review_count__gt=0).order_by(
        "-rating_average", "-review_count"
    )[:limit]
    popular = base.filter(stock__gt=0).order_by("-sales_count", "-favorites_count")[:limit]

    new_sellers = (
        base.values("seller_id", "seller__display_name", "seller__avatar_url", "seller__joined_at")
        .annotate(products=Count("id"))
        .order_by("-seller__joined_at")[:6]
    )

    stats = marketplace_stats()
    return {
        "featured": featured,
        "trending": trending,
        "recent": recent,
        "best_rated": best_rated,
        "popular": popular,
        "new_sellers": list(new_sellers),
        "categories": category_with_counts(),
        "stats": stats,
        "activity": activity_feed(limit=8),
    }


def marketplace_stats():
    from django.contrib.auth import get_user_model

    from accounts.models import GuestSession, SellerProfile
    from orders.models import Order

    return {
        "products": Product.objects.filter(
            status=Product.Status.PUBLISHED, is_removed=False
        ).count(),
        "sellers": SellerProfile.objects.count(),
        "guests": GuestSession.objects.count(),
        "users": get_user_model().objects.count(),
        "simulated_orders": Order.objects.count(),
        "completed_orders": Order.objects.filter(
            status__in=[Order.Status.DELIVERED, Order.Status.COMPLETED]
        ).count(),
        "reviews": Review.objects.count(),
        "simulation": True,
    }


def activity_feed(limit=10):
    """Privacy-safe marketplace activity derived from public events."""
    events = []

    recent_products = public_products().order_by("-published_at", "-created_at")[:limit]
    for product in recent_products:
        events.append(
            {
                "type": "product_published",
                "title": f"{product.seller.display_name} published “{product.name}”",
                "subtitle": product.category.name,
                "product": {
                    "slug": product.slug,
                    "name": product.name,
                    "cover_image": product.cover_image,
                },
                "at": product.published_at or product.created_at,
            }
        )

    recent_reviews = (
        Review.objects.select_related("product", "product__seller")
        .filter(product__status=Product.Status.PUBLISHED, product__is_removed=False)
        .order_by("-created_at")[: max(2, limit // 2)]
    )
    for review in recent_reviews:
        events.append(
            {
                "type": "review",
                "title": f"“{review.product.name}” received a {review.rating}-star review",
                "subtitle": f"Sold by {review.product.seller.display_name}",
                "product": {
                    "slug": review.product.slug,
                    "name": review.product.name,
                    "cover_image": review.product.cover_image,
                },
                "at": review.created_at,
            }
        )

    events.sort(key=lambda item: item["at"], reverse=True)
    return events[:limit]


def similar_products(product, limit=8):
    qs = public_products().filter(category_id=product.category_id).exclude(pk=product.pk)
    if product.brand:
        qs = qs.filter(Q(brand__iexact=product.brand) | Q(category_id=product.category_id))
    products = list(qs.order_by("-rating_average", "-sales_count")[:limit])
    if len(products) < limit:
        extras = public_products().exclude(pk=product.pk).exclude(
            pk__in=[item.pk for item in products]
        ).order_by("-sales_count", "-created_at")[: limit - len(products)]
        products.extend(extras)
    return products


def record_view(product, request):
    """Count at most one view per visitor per product per hour."""
    marker = f"pv:{product.pk}:{request.META.get('REMOTE_ADDR', '')}:{request.COOKIES.get('endorbit_session', '')}"
    if cache.add(marker, 1, timeout=3600):
        Product.objects.filter(pk=product.pk).update(views_count=models_f_plus_one())


def models_f_plus_one():
    from django.db.models import F

    return F("views_count") + 1


def recommended_for_actor(actor, limit=8):
    """Category affinity from cart, wishlist and recent orders, then popular."""
    from carts.models import Cart
    from orders.models import OrderItem
    from wishlist.models import WishlistItem

    category_ids = []
    if actor.is_authenticated:
        cart = Cart.objects.filter(user=actor.user).first()
        wishlist = WishlistItem.objects.filter(user=actor.user)
        history = OrderItem.objects.filter(
            order__buyer_user=actor.user, product__isnull=False
        )
    elif actor.guest:
        cart = Cart.objects.filter(guest=actor.guest).first()
        wishlist = WishlistItem.objects.filter(guest=actor.guest)
        history = OrderItem.objects.filter(
            order__buyer_guest=actor.guest, product__isnull=False
        )
    else:
        cart = None
        wishlist = WishlistItem.objects.none()
        history = OrderItem.objects.none()

    if cart:
        category_ids += list(
            cart.items.values_list("product__category_id", flat=True)
        )
    category_ids += list(wishlist.values_list("product__category_id", flat=True))
    category_ids += list(history.values_list("product__category_id", flat=True))
    category_ids = [cid for cid in category_ids if cid]

    base = public_products().filter(stock__gt=0)
    if category_ids:
        preferred = list(
            base.filter(category_id__in=set(category_ids))
            .order_by("-rating_average", "-sales_count")[:limit]
        )
        if len(preferred) < limit:
            preferred += list(
                base.exclude(pk__in=[p.pk for p in preferred]).order_by(
                    "-sales_count", "-created_at"
                )[: limit - len(preferred)]
            )
        return preferred
    return list(base.order_by("-is_featured", "-sales_count", "-created_at")[:limit])