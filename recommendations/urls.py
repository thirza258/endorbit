from django.urls import path

from . import views

urlpatterns = [
    path("ai/recommend/", views.ai_recommend, name="ai-recommend"),
    path("ai/status/", views.ai_status, name="ai-status"),
    path("ai/recommended/", views.ai_recommended, name="ai-recommended"),
]