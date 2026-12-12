from __future__ import annotations

from datetime import timedelta

from django.db.models import Count, Sum
from django.db.models.functions import TruncDate, TruncMonth, TruncWeek
from django.utils import timezone

from accounts.services import Actor, seller_for_actor
from carts.services import cart_count
from marketplace.models import Product
from orders.models import Order, OrderItem
from orders.services import buyer_orders
from reviews.models import Review
from wishlist.models import WishlistItem


def seller_overview(actor: Actor):
    seller = seller_for_actor(actor, create=False)
    if seller is None:
        return {
            "products": 0,
            "active_listings": 0,
            "total_orders": 0,
            "pending_orders": 0,
            "completed_orders": 0,
            "simulated_gross_sales": 0,
            "product_views": 0,
            "conversion_rate": 0,
            "average_rating": 0,
            "review_count": 0,
            "recent_orders": [],
            "low_stock": [],
        }
    products = Product.objects.filter(seller=seller)
    orders = Order.objects.filter(seller=seller)
    active_orders = orders.exclude(
        status__in=[Order.Status.CANCELLED, Order.Status.REFUNDED]
    )
    aggregates = products.aggregate(views=Sum("views_count"), rating=Sum("rating_average"))
    reviews = Review.objects.filter(product__seller=seller)
    review_stats = reviews.aggregate(count=Count("id"), avg=Sum("rating"))
    total_orders = orders.count()
    views = aggregates["views"] or 0
    return {
        "products": products.count(),
        "active_listings": products.filter(
            status=Product.Status.PUBLISHED, is_removed=False
        ).count(),
        "draft_products": products.filter(status=Product.Status.DRAFT).count(),
        "out_of_stock": products.filter(stock=0).count(),
        "total_orders": total_orders,
        "pending_orders": orders.filter(status=Order.Status.PENDING).count(),
        "processing_orders": orders.filter(
            status__in=[
                Order.Status.CONFIRMED,
                Order.Status.PROCESSING,
                Order.Status.READY_FOR_SHIPMENT,
                Order.Status.SHIPPED,
            ]
        ).count(),
        "completed_orders": orders.filter(
            status__in=[Order.Status.DELIVERED, Order.Status.COMPLETED]
        ).count(),
        "simulated_gross_sales": float(
            active_orders.aggregate(total=Sum("total"))["total"] or 0
        ),
        "product_views": views,
        "conversion_rate": round(
            (total_orders / views * 100) if views else 0, 2
        ),
        "average_rating": round(
            float(reviews.aggregate(avg=Sum("rating"))["avg"] or 0)
            / max(reviews.count(), 1),
            2,
        ),
        "review_count": reviews.count(),
        "recent_orders": list(
            orders.select_related("seller", "checkout")
            .prefetch_related("items")
            .order_by("-created_at")[:5]
        ),
        "low_stock": list(
            products.filter(stock__lte=3, is_removed=False)
            .order_by("stock")[:5]
            .values("id", "name", "stock", "slug", "status")
        ),
        "simulation": True,
    }


def seller_analytics(actor: Actor, period="daily"):
    seller = seller_for_actor(actor, create=False)
    if seller is None:
        return {"series": [], "status_distribution": [], "top_products": [], "top_viewed": []}
    orders = Order.objects.filter(seller=seller)
    active = orders.exclude(
        status__in=[Order.Status.CANCELLED, Order.Status.REFUNDED]
    )
    now = timezone.now()
    if period == "weekly":
        start = now - timedelta(weeks=12)
        trunc = TruncWeek("created_at")
    elif period == "monthly":
        start = now - timedelta(days=365)
        trunc = TruncMonth("created_at")
    else:
        period = "daily"
        start = now - timedelta(days=30)
        trunc = TruncDate("created_at")

    series_rows = (
        active.filter(created_at__gte=start)
        .annotate(bucket=trunc)
        .values("bucket")
        .annotate(orders=Count("id"), sales=Sum("total"))
        .order_by("bucket")
    )
    series = [
        {
            "bucket": row["bucket"],
            "orders": row["orders"],
            "sales": float(row["sales"] or 0),
        }
        for row in series_rows
    ]
    status_distribution = [
        {"status": row["status"], "count": row["count"]}
        for row in orders.values("status").annotate(count=Count("id")).order_by("-count")
    ]
    top_products = [
        {
            "name": row["product_name"],
            "quantity": row["quantity"],
            "sales": float(row["sales"] or 0),
        }
        for row in OrderItem.objects.filter(order__seller=seller)
        .exclude(order__status__in=[Order.Status.CANCELLED, Order.Status.REFUNDED])
        .values("product_name")
        .annotate(quantity=Sum("quantity"), sales=Sum("line_total"))
        .order_by("-quantity")[:6]
    ]
    top_viewed = list(
        Product.objects.filter(seller=seller)
        .order_by("-views_count")
        .values("id", "name", "slug", "views_count", "sales_count", "stock")[:6]
    )
    return {
        "period": period,
        "series": series,
        "status_distribution": status_distribution,
        "top_products": top_products,
        "top_viewed": top_viewed,
        "totals": {
            "orders": orders.count(),
            "sales": float(active.aggregate(total=Sum("total"))["total"] or 0),
            "views": Product.objects.filter(seller=seller).aggregate(
                total=Sum("views_count")
            )["total"]
            or 0,
        },
        "simulation": True,
    }


def buyer_overview(actor: Actor):
    orders = buyer_orders(actor)
    active = orders.exclude(
        status__in=[Order.Status.CANCELLED, Order.Status.REFUNDED]
    )
    if actor.is_authenticated:
        reviews = Review.objects.filter(buyer_user=actor.user)
        wishlist = WishlistItem.objects.filter(user=actor.user)
    elif actor.guest:
        reviews = Review.objects.filter(buyer_guest=actor.guest)
        wishlist = WishlistItem.objects.filter(guest=actor.guest)
    else:
        reviews = Review.objects.none()
        wishlist = WishlistItem.objects.none()
    return {
        "orders": orders.count(),
        "pending_orders": orders.filter(
            status__in=[
                Order.Status.PENDING,
                Order.Status.CONFIRMED,
                Order.Status.PROCESSING,
                Order.Status.READY_FOR_SHIPMENT,
                Order.Status.SHIPPED,
            ]
        ).count(),
        "completed_orders": orders.filter(
            status__in=[Order.Status.DELIVERED, Order.Status.COMPLETED]
        ).count(),
        "cancelled_orders": orders.filter(
            status__in=[Order.Status.CANCELLED, Order.Status.REFUNDED]
        ).count(),
        "simulated_spend": float(
            active.aggregate(total=Sum("total"))["total"] or 0
        ),
        "reviews": reviews.count(),
        "wishlist": wishlist.count(),
        "cart_items": cart_count(actor),
        "simulation": True,
    }