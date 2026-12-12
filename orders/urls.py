from django.urls import path

from . import views

urlpatterns = [
    path("checkout/preview/", views.checkout_preview, name="checkout-preview"),
    path("checkout/", views.checkout_create, name="checkout-create"),
    path("checkout/<str:reference>/", views.checkout_detail, name="checkout-detail"),
    path("orders/", views.BuyerOrdersView.as_view(), name="buyer-orders"),
    path("orders/<str:number>/", views.buyer_order_detail, name="buyer-order-detail"),
    path("orders/<str:number>/cancel/", views.buyer_order_cancel, name="buyer-order-cancel"),
    path("seller/orders/", views.SellerOrdersView.as_view(), name="seller-orders"),
    path(
        "seller/orders/<str:number>/transition/",
        views.seller_order_transition,
        name="seller-order-transition",
    ),
]