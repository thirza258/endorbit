from __future__ import annotations

from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError

from accounts.models import AuditLog, GuestSession, SellerProfile
from accounts.permissions import ensure_not_suspended
from accounts.services import audit, get_actor, display_name_for_user
from endorbit.pagination import StandardPagination
from endorbit.ratelimit import is_rate_limited, rate_limit_identity
from marketplace.models import Category, Product
from marketplace.serializers import SellerProductSerializer
from notifications.services import notify_seller_actor
from orders.models import Checkout, Order
from reviews.models import Review

from .models import ProductReport
from .serializers import (
    AdminCategorySerializer,
    AdminProductSerializer,
    ReportCreateSerializer,
    ReportSerializer,
)

User = get_user_model()


@api_view(["POST"])
def submit_report(request):
    actor = get_actor(request)
    ensure_not_suspended(actor)
    if is_rate_limited(f"report:{rate_limit_identity(request)}", settings.ENDORBIT["REPORTS_PER_HOUR"], 3600):
        return Response(
            {"detail": "Too many reports. Please wait a little."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    serializer = ReportCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    product = get_object_or_404(Product, pk=data["product_id"])
    if actor.is_authenticated and product.seller.user_id == actor.user.pk:
        raise ValidationError({"detail": "You cannot report your own listing."})
    if actor.guest and product.seller.guest_id == actor.guest.pk:
        raise ValidationError({"detail": "You cannot report your own listing."})

    report = ProductReport.objects.create(
        reporter_user=actor.user if actor.is_authenticated else None,
        reporter_guest=None if actor.is_authenticated else actor.guest,
        product=product,
        product_name=product.name,
        seller=product.seller,
        seller_name=product.seller.display_name,
        reason=data["reason"],
        details=data.get("details", ""),
    )
    audit(
        request,
        "report.created",
        target_type="product_report",
        target_id=report.pk,
        metadata={"product": product.pk, "reason": report.reason},
    )
    return Response(
        {"id": report.pk, "detail": "Report received. Our moderators will review it."},
        status=status.HTTP_201_CREATED,
    )


# ---------------------------------------------------------------------------
# Admin API
# ---------------------------------------------------------------------------


def _admin_product_queryset(request):
    queryset = Product.objects.select_related(
        "category", "seller", "seller__user", "seller__guest"
    ).prefetch_related("images", "variants").annotate(report_count=Count("reports"))
    status_filter = request.query_params.get("status")
    if status_filter:
        queryset = queryset.filter(status=status_filter)
    if request.query_params.get("removed") == "1":
        queryset = queryset.filter(is_removed=True)
    if request.query_params.get("reported") == "1":
        queryset = queryset.filter(report_count__gt=0)
    q = (request.query_params.get("q") or "").strip()
    if q:
        queryset = queryset.filter(
            Q(name__icontains=q)
            | Q(brand__icontains=q)
            | Q(seller__display_name__icontains=q)
        )
    return queryset.order_by("-created_at")


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_stats(request):
    active_orders = Order.objects.exclude(
        status__in=[Order.Status.CANCELLED, Order.Status.REFUNDED]
    )
    return Response(
        {
            "users": User.objects.count(),
            "guests": GuestSession.objects.count(),
            "sellers": SellerProfile.objects.count(),
            "products": Product.objects.count(),
            "published_products": Product.objects.filter(
                status=Product.Status.PUBLISHED, is_removed=False
            ).count(),
            "orders": Order.objects.count(),
            "pending_orders": Order.objects.filter(
                status=Order.Status.PENDING
            ).count(),
            "completed_orders": Order.objects.filter(
                status__in=[Order.Status.DELIVERED, Order.Status.COMPLETED]
            ).count(),
            "checkouts": Checkout.objects.count(),
            "simulated_gmv": float(active_orders.aggregate(total=Sum("total"))["total"] or 0),
            "reviews": Review.objects.count(),
            "pending_reports": ProductReport.objects.filter(
                status=ProductReport.Status.PENDING
            ).count(),
            "categories": Category.objects.filter(is_active=True).count(),
            "simulation": True,
        }
    )


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_products(request):
    queryset = _admin_product_queryset(request)
    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    payload = paginator.get_paginated_response(
        AdminProductSerializer(
            page, many=True, context={"request": request}
        ).data
    ).data
    return Response(payload)


@api_view(["POST"])
@permission_classes([IsAdminUser])
def admin_product_action(request, product_id):
    product = get_object_or_404(
        Product.objects.select_related("seller"), pk=product_id
    )
    action = request.data.get("action")
    note = str(request.data.get("note") or "")[:300]
    seller = product.seller
    if action == "hide":
        product.status = Product.Status.PAUSED
        product.moderation_note = note or "Hidden by moderation."
        message = "Your listing was temporarily hidden by moderation."
    elif action == "remove":
        product.is_removed = True
        product.status = Product.Status.ARCHIVED
        product.moderation_note = note or "Removed for marketplace policy violations."
        message = "Your listing was removed from the marketplace by moderation."
    elif action == "restore":
        product.is_removed = False
        product.moderation_note = ""
        if product.status in {Product.Status.ARCHIVED, Product.Status.PAUSED}:
            product.status = Product.Status.PUBLISHED
        message = "Your listing was restored by moderation."
    elif action == "feature":
        product.is_featured = not product.is_featured
        product.save(update_fields=["is_featured"])
        return Response({"detail": "Featured status updated.", "is_featured": product.is_featured})
    else:
        raise ValidationError({"action": "Unknown moderation action."})

    product.save()
    audit(
        request,
        f"product.{action}",
        target_type="product",
        target_id=product.pk,
        metadata={"note": note},
    )
    notify_seller_actor(
        seller,
        kind="moderation",
        title="Listing moderation update",
        message=f"“{product.name}”: {message}",
        url="/seller/products",
    )
    return Response(
        {
            "detail": message,
            "product": AdminProductSerializer(
                product, context={"request": request}
            ).data,
        }
    )


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_reports(request):
    queryset = ProductReport.objects.select_related(
        "product", "seller", "reporter_user", "reporter_guest"
    )
    status_filter = request.query_params.get("status")
    if status_filter:
        queryset = queryset.filter(status=status_filter)
    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    return Response(
        paginator.get_paginated_response(
            ReportSerializer(page, many=True, context={"request": request}).data
        ).data
    )


@api_view(["POST"])
@permission_classes([IsAdminUser])
def admin_resolve_report(request, report_id):
    report = get_object_or_404(ProductReport, pk=report_id)
    new_status = request.data.get("status")
    if new_status not in {
        ProductReport.Status.REVIEWED,
        ProductReport.Status.ACTIONED,
        ProductReport.Status.DISMISSED,
    }:
        raise ValidationError({"status": "Choose reviewed, actioned or dismissed."})
    report.status = new_status
    report.resolution_note = str(request.data.get("note") or "")[:300]
    report.reviewer = request.user
    report.reviewed_at = timezone.now()
    report.save()
    audit(
        request,
        "report.resolved",
        target_type="product_report",
        target_id=report.pk,
        metadata={"status": new_status},
    )
    return Response(ReportSerializer(report, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_identities(request):
    kind = request.query_params.get("kind") or "all"
    q = (request.query_params.get("q") or "").strip()
    rows = []
    if kind in {"all", "users"}:
        users = User.objects.select_related("profile", "seller_profile").all()
        if q:
            users = users.filter(
                Q(username__icontains=q)
                | Q(email__icontains=q)
                | Q(profile__display_name__icontains=q)
            )
        for user in users[:200]:
            seller = getattr(user, "seller_profile", None)
            rows.append(
                {
                    "id": user.pk,
                    "kind": "user",
                    "display_name": display_name_for_user(user),
                    "username": user.username,
                    "email": user.email,
                    "joined_at": user.date_joined,
                    "is_suspended": not user.is_active,
                    "products_count": seller.products.count() if seller else 0,
                    "orders_count": seller.orders.count() if seller else 0,
                    "migrated": False,
                }
            )
    if kind in {"all", "guests"}:
        guests = GuestSession.objects.all()
        if q:
            guests = guests.filter(display_name__icontains=q)
        for guest in guests[:200]:
            seller = getattr(guest, "seller_profile", None)
            rows.append(
                {
                    "id": guest.pk,
                    "kind": "guest",
                    "display_name": guest.display_name,
                    "username": "",
                    "email": "",
                    "joined_at": guest.created_at,
                    "is_suspended": guest.is_suspended,
                    "products_count": seller.products.count() if seller else 0,
                    "orders_count": seller.orders.count() if seller else 0,
                    "migrated": guest.migrated_to_id is not None,
                }
            )
    return Response({"results": rows})


@api_view(["POST"])
@permission_classes([IsAdminUser])
def admin_suspend_identity(request):
    kind = request.data.get("kind")
    identity_id = request.data.get("id")
    suspend = bool(request.data.get("suspend", True))
    reason = str(request.data.get("reason") or "")[:255]
    if kind == "user":
        identity = get_object_or_404(User, pk=identity_id)
        identity.is_active = not suspend
        identity.save(update_fields=["is_active"])
        label = identity.get_username()
    elif kind == "guest":
        identity = get_object_or_404(GuestSession, pk=identity_id)
        identity.is_suspended = suspend
        identity.suspended_reason = reason
        identity.save(update_fields=["is_suspended", "suspended_reason"])
        label = identity.display_name
    else:
        raise ValidationError({"kind": "Choose user or guest."})

    if suspend:
        if kind == "guest":
            Product.objects.filter(seller__guest=identity).exclude(
                status=Product.Status.ARCHIVED
            ).update(status=Product.Status.PAUSED)
        else:
            Product.objects.filter(
                seller__user=identity, status=Product.Status.PUBLISHED
            ).update(status=Product.Status.PAUSED)
    audit(
        request,
        "identity.suspended" if suspend else "identity.restored",
        target_type=kind,
        target_id=identity_id,
        metadata={"reason": reason},
    )
    return Response(
        {
            "detail": f"{'Suspended' if suspend else 'Restored'} {label}.",
            "kind": kind,
            "id": identity_id,
            "suspended": suspend,
        }
    )


@api_view(["GET", "POST"])
@permission_classes([IsAdminUser])
def admin_categories(request):
    if request.method == "GET":
        categories = Category.objects.all().order_by("sort_order", "name")
        return Response(
            {"results": AdminCategorySerializer(categories, many=True).data}
        )
    serializer = AdminCategorySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    category = serializer.save()
    audit(
        request,
        "category.created",
        target_type="category",
        target_id=category.pk,
        metadata={"name": category.name},
    )
    return Response(
        AdminCategorySerializer(category).data, status=status.HTTP_201_CREATED
    )


@api_view(["PATCH", "DELETE"])
@permission_classes([IsAdminUser])
def admin_category_detail(request, category_id):
    category = get_object_or_404(Category, pk=category_id)
    if request.method == "DELETE":
        if category.products.exists():
            raise ValidationError(
                {"detail": "Move or delete the products in this category first."}
            )
        category.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    serializer = AdminCategorySerializer(category, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    category = serializer.save()
    audit(
        request,
        "category.updated",
        target_type="category",
        target_id=category.pk,
        metadata={"name": category.name},
    )
    return Response(AdminCategorySerializer(category).data)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_transactions(request):
    queryset = Checkout.objects.select_related("payment").prefetch_related("orders")
    q = (request.query_params.get("q") or "").strip()
    if q:
        queryset = queryset.filter(
            Q(reference__icontains=q) | Q(recipient_name__icontains=q)
        )
    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    rows = []
    for checkout in page:
        buyer = "Deleted identity"
        if checkout.buyer_user_id:
            buyer = display_name_for_user(checkout.buyer_user)
        elif checkout.buyer_guest_id:
            buyer = checkout.buyer_guest.display_name
        rows.append(
            {
                "reference": checkout.reference,
                "buyer": buyer,
                "buyer_type": "registered" if checkout.buyer_user_id else "guest",
                "grand_total": str(checkout.grand_total),
                "currency": checkout.currency,
                "payment_method": checkout.payment_method,
                "payment_status": checkout.payment_status,
                "order_count": len(checkout.orders.all()),
                "orders": [order.number for order in checkout.orders.all()],
                "created_at": checkout.created_at,
            }
        )
    return Response(paginator.get_paginated_response(rows).data)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def admin_audit_log(request):
    queryset = AuditLog.objects.select_related("actor_user", "actor_guest")
    action = request.query_params.get("action")
    if action:
        queryset = queryset.filter(action=action)
    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    rows = [
        {
            "id": log.pk,
            "action": log.action,
            "target_type": log.target_type,
            "target_id": log.target_id,
            "actor": (
                log.actor_user.get_username()
                if log.actor_user_id
                else (log.actor_guest.display_name if log.actor_guest_id else "system")
            ),
            "metadata": log.metadata,
            "created_at": log.created_at,
        }
        for log in page
    ]
    return Response(paginator.get_paginated_response(rows).data)