from django.urls import path

from . import views

urlpatterns = [
    path("seller/overview/", views.seller_dashboard, name="seller-overview"),
    path("seller/analytics/", views.seller_charts, name="seller-analytics"),
    path("buyer/overview/", views.buyer_dashboard, name="buyer-overview"),
    path("stats/", views.public_stats, name="public-stats"),
]