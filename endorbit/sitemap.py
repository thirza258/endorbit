"""SEO endpoints: a live sitemap and robots.txt.

The sitemap is generated from current public marketplace data, so newly
published listings, categories and seller storefronts appear automatically.
"""

from __future__ import annotations

from xml.sax.saxutils import escape

from django.conf import settings
from django.http import HttpResponse

from accounts.models import SellerProfile
from marketplace.models import Category, Product


def _base_url(request) -> str:
    configured = getattr(settings, "SITE_BASE_URL", "").rstrip("/")
    if configured:
        return configured
    return request.build_absolute_uri("/").rstrip("/")


def _lastmod(value) -> str:
    if not value:
        return ""
    return value.strftime("%Y-%m-%d")


def sitemap(request):
    base = _base_url(request)
    entries: list[dict] = []

    def add(path, *, lastmod=None, changefreq="weekly", priority="0.5"):
        entries.append(
            {
                "loc": escape(f"{base}{path}"),
                "lastmod": _lastmod(lastmod),
                "changefreq": changefreq,
                "priority": priority,
            }
        )

    add("/", changefreq="daily", priority="1.0")
    add("/products", changefreq="daily", priority="0.9")
    add("/ai", changefreq="weekly", priority="0.6")
    add("/about", changefreq="monthly", priority="0.4")
    add("/simulation-policy", changefreq="monthly", priority="0.3")
    add("/privacy", changefreq="yearly", priority="0.3")
    add("/terms", changefreq="yearly", priority="0.3")

    for category in Category.objects.filter(is_active=True).order_by("sort_order", "name"):
        add(f"/category/{category.slug}", changefreq="weekly", priority="0.8")

    products = (
        Product.objects.filter(
            status=Product.Status.PUBLISHED, is_removed=False
        )
        .only("slug", "updated_at", "published_at")
        .order_by("-published_at", "-updated_at")
    )
    for product in products:
        add(
            f"/products/{product.slug}",
            lastmod=product.published_at or product.updated_at,
            changefreq="weekly",
            priority="0.7",
        )

    for seller in SellerProfile.objects.only("id", "joined_at").order_by("-joined_at"):
        add(
            f"/sellers/{seller.id}",
            lastmod=seller.joined_at,
            changefreq="weekly",
            priority="0.5",
        )

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for entry in entries:
        lines.append("  <url>")
        lines.append(f"    <loc>{entry['loc']}</loc>")
        if entry["lastmod"]:
            lines.append(f"    <lastmod>{entry['lastmod']}</lastmod>")
        lines.append(f"    <changefreq>{entry['changefreq']}</changefreq>")
        lines.append(f"    <priority>{entry['priority']}</priority>")
        lines.append("  </url>")
    lines.append("</urlset>")

    return HttpResponse("\n".join(lines), content_type="application/xml")


def robots(request):
    base = _base_url(request)
    body = "\n".join(
        [
            "User-agent: *",
            "Allow: /",
            "Disallow: /api/",
            "Disallow: /admin/",
            "Disallow: /moderation",
            "Disallow: /cart",
            "Disallow: /checkout",
            "Disallow: /orders",
            "Disallow: /account",
            "Disallow: /notifications",
            "",
            f"Sitemap: {base}/sitemap.xml",
            "",
        ]
    )
    return HttpResponse(body, content_type="text/plain")