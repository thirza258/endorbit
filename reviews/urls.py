from django.urls import path

from . import views

urlpatterns = [
    path("products/<slug:slug>/reviews/", views.product_reviews, name="product-reviews"),
    path("reviews/eligible/", views.eligible_reviews, name="eligible-reviews"),
    path("reviews/mine/", views.my_reviews, name="my-reviews"),
    path("reviews/", views.create_review, name="create-review"),
    path("reviews/<int:review_id>/", views.review_detail, name="review-detail"),
    path("seller/reviews/", views.seller_reviews, name="seller-reviews"),
]