from django.urls import path

from . import views

urlpatterns = [
    path("products/", views.ProductListView.as_view(), name="product-list"),
    path("products/<slug:slug>/", views.ProductDetailView.as_view(), name="product-detail"),
    path("categories/", views.categories, name="categories"),
    path("home/", views.home, name="home"),
    path("activity/", views.activity, name="activity"),
    path("sellers/<int:seller_id>/", views.seller_profile, name="seller-profile"),
    path(
        "sellers/<int:seller_id>/products/",
        views.simulate_public_seller_products,
        name="seller-public-products",
    ),
    path("seller/products/", views.SellerProductsListView.as_view(), name="seller-products"),
    path("seller/products/create/", views.SellerProductCreateView.as_view(), name="seller-product-create"),
    path("seller/products/<int:pk>/", views.SellerProductDetailView.as_view(), name="seller-product-detail"),
    path(
        "seller/products/<int:pk>/images/",
        views.SellerProductImageUploadView.as_view(),
        name="seller-product-images",
    ),
    path(
        "seller/products/<int:pk>/images/<int:image_id>/",
        views.SellerProductImageDetailView.as_view(),
        name="seller-product-image-detail",
    ),
]