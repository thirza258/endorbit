"""URL configuration for Endorbit."""

import os

from django.conf import settings
from django.contrib import admin
from django.http import Http404, HttpResponse, JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve as serve_media
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from .sitemap import robots, sitemap

admin.site.site_header = "Endorbit Administration"
admin.site.site_title = "Endorbit Admin"
admin.site.index_title = "Marketplace moderation and operations"


def serve_spa(request, path=None):
    index_path = os.path.join(settings.BASE_DIR, "frontend-dist", "index.html")
    if os.path.exists(index_path):
        with open(index_path, "r", encoding="utf-8") as handle:
            return HttpResponse(handle.read(), content_type="text/html")
    if path and "." in path:
        raise Http404("Asset not found.")
    return JsonResponse(
        {
            "name": "Endorbit API",
            "version": "2.0.0",
            "detail": (
                "The API is running. Start the React dev server with "
                "`cd endorbit-frontend && npm run dev`, or build the frontend "
                "into frontend-dist for Django to serve it."
            ),
            "docs": "/docs/",
            "simulation": True,
        }
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("accounts.urls")),
    path("api/v1/", include("marketplace.urls")),
    path("api/v1/", include("carts.urls")),
    path("api/v1/", include("orders.urls")),
    path("api/v1/", include("reviews.urls")),
    path("api/v1/", include("wishlist.urls")),
    path("api/v1/", include("notifications.urls")),
    path("api/v1/", include("moderation.urls")),
    path("api/v1/", include("analytics.urls")),
    path("api/v1/", include("recommendations.urls")),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "docs/",
        SpectacularSwaggerView.as_view(
            template_name="swagger-ui.html", url_name="schema"
        ),
        name="swagger-ui",
    ),
]

# User-uploaded product images. A standalone Docker deployment needs these
# served by Django; for higher-traffic production use Nginx or S3-compatible
# object storage and point MEDIA_URL at it.
urlpatterns += [
    path("sitemap.xml", sitemap, name="sitemap"),
    path("robots.txt", robots, name="robots"),
    re_path(
        r"^media/(?P<path>.*)$",
        serve_media,
        {"document_root": settings.MEDIA_ROOT},
        name="media",
    ),
]

urlpatterns += [
    re_path(
        r"^(?!api/|admin/|schema/|docs/|static/|media/|sitemap\.xml|robots\.txt).*$",
        serve_spa,
        name="spa",
    ),
]