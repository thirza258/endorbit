import os

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.services import get_actor
from endorbit.ratelimit import is_rate_limited, rate_limit_identity
from marketplace.serializers import ProductListSerializer
from marketplace.services import recommended_for_actor
from wishlist.models import WishlistItem

from .services import recommend


def _favorited_ids(actor):
    if actor.is_authenticated:
        return set(WishlistItem.objects.filter(user=actor.user).values_list("product_id", flat=True))
    if actor.guest:
        return set(
            WishlistItem.objects.filter(guest=actor.guest).values_list("product_id", flat=True)
        )
    return set()


@api_view(["POST"])
def ai_recommend(request):
    actor = get_actor(request)
    if is_rate_limited(f"ai:{rate_limit_identity(request)}", 60, 3600):
        return Response(
            {"detail": "The product assistant is busy. Try again in a little while."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    query = str(request.data.get("query") or "").strip()
    if len(query) > 400:
        raise ValidationError({"query": "Keep your request under 400 characters."})
    result = recommend(actor, query)
    context = {
        "request": request,
        "favorited_ids": _favorited_ids(actor),
    }
    products = [
        {
            **ProductListSerializer(row["product"], context=context).data,
            "match_reason": row["match_reason"],
            "score": row["score"],
        }
        for row in result["products"]
    ]
    return Response(
        {
            "query": result["query"],
            "answer": result["answer"],
            "filters": result["filters"],
            "products": products,
            "assistant": result["assistant"],
            "simulation_notice": (
                "Recommendations use current Endorbit listings. Every listing and "
                "purchase is simulated; no real payment is involved."
            ),
        }
    )


@api_view(["GET"])
def ai_status(request):
    provider = "rules"
    if os.getenv("OPENROUTER_API_KEY"):
        provider = "openrouter"
    elif os.getenv("DEEPSEEK_API_KEY"):
        provider = "deepseek"
    elif os.getenv("OPENAI_API_KEY"):
        provider = "openai"
    return Response(
        {
            "enabled": True,
            "provider": provider,
            "catalogue": "live marketplace listings",
            "simulation": True,
        }
    )


@api_view(["GET"])
def ai_recommended(request):
    actor = get_actor(request)
    products = recommended_for_actor(actor, limit=8)
    return Response(
        {
            "results": ProductListSerializer(
                products,
                many=True,
                context={
                    "request": request,
                    "favorited_ids": _favorited_ids(actor),
                },
            ).data
        }
    )
