from __future__ import annotations

from decimal import Decimal

from django.db.models import Avg, Count
from django.utils import timezone

from .models import Review


def recalculate_product_rating(product):
    aggregates = Review.objects.filter(product=product).aggregate(
        avg=Avg("rating"), count=Count("id")
    )
    average = Decimal(str(round(float(aggregates["avg"] or 0), 2)))
    from marketplace.models import Product

    Product.objects.filter(pk=product.pk).update(
        rating_average=average,
        review_count=aggregates["count"] or 0,
    )


def review_summary(product):
    reviews = Review.objects.filter(product=product)
    counts = {str(star): 0 for star in range(1, 6)}
    for row in reviews.values("rating").annotate(total=Count("id")):
        counts[str(row["rating"])] = row["total"]
    aggregates = reviews.aggregate(avg=Avg("rating"), count=Count("id"))
    return {
        "average": round(float(aggregates["avg"] or 0), 2),
        "count": aggregates["count"] or 0,
        "distribution": counts,
    }