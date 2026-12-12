from rest_framework.decorators import api_view
from rest_framework.response import Response

from accounts.services import get_actor
from marketplace.services import marketplace_stats
from orders.serializers import OrderListSerializer

from .services import buyer_overview, seller_analytics, seller_overview


@api_view(["GET"])
def seller_dashboard(request):
    actor = get_actor(request)
    data = seller_overview(actor)
    data["recent_orders"] = OrderListSerializer(
        data["recent_orders"], many=True, context={"request": request}
    ).data
    return Response(data)


@api_view(["GET"])
def seller_charts(request):
    actor = get_actor(request)
    period = request.query_params.get("period") or "daily"
    if period not in {"daily", "weekly", "monthly"}:
        period = "daily"
    return Response(seller_analytics(actor, period))


@api_view(["GET"])
def buyer_dashboard(request):
    return Response(buyer_overview(get_actor(request)))


@api_view(["GET"])
def public_stats(request):
    return Response(marketplace_stats())