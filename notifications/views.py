from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from accounts.services import get_actor

from .models import Notification
from .serializers import NotificationSerializer


def _queryset(actor):
    if actor.is_authenticated:
        return Notification.objects.filter(recipient_user=actor.user)
    if actor.guest:
        return Notification.objects.filter(recipient_guest=actor.guest)
    return Notification.objects.none()


@api_view(["GET"])
def notification_list(request):
    actor = get_actor(request)
    queryset = _queryset(actor)
    only_unread = request.query_params.get("unread") in {"1", "true", "yes"}
    if only_unread:
        queryset = queryset.filter(is_read=False)
    limit = min(int(request.query_params.get("limit") or 30), 100)
    unread = _queryset(actor).filter(is_read=False).count()
    return Response(
        {
            "results": NotificationSerializer(queryset[:limit], many=True).data,
            "unread_count": unread,
        }
    )


@api_view(["GET"])
def unread_count(request):
    actor = get_actor(request)
    return Response({"unread_count": _queryset(actor).filter(is_read=False).count()})


@api_view(["POST"])
def mark_read(request, notification_id):
    actor = get_actor(request)
    item = _queryset(actor).filter(pk=notification_id).first()
    if item is None:
        raise NotFound("Notification not found.")
    item.is_read = True
    item.save(update_fields=["is_read"])
    return Response(NotificationSerializer(item).data)


@api_view(["POST"])
def mark_all_read(request):
    actor = get_actor(request)
    updated = _queryset(actor).filter(is_read=False).update(is_read=True)
    return Response({"updated": updated, "unread_count": 0})