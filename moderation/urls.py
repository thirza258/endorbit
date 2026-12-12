from django.urls import path

from . import views

urlpatterns = [
    path("reports/", views.submit_report, name="submit-report"),
    path("admin/stats/", views.admin_stats, name="admin-stats"),
    path("admin/products/", views.admin_products, name="admin-products"),
    path(
        "admin/products/<int:product_id>/action/",
        views.admin_product_action,
        name="admin-product-action",
    ),
    path("admin/reports/", views.admin_reports, name="admin-reports"),
    path(
        "admin/reports/<int:report_id>/resolve/",
        views.admin_resolve_report,
        name="admin-resolve-report",
    ),
    path("admin/identities/", views.admin_identities, name="admin-identities"),
    path(
        "admin/identities/suspend/",
        views.admin_suspend_identity,
        name="admin-suspend-identity",
    ),
    path("admin/categories/", views.admin_categories, name="admin-categories"),
    path(
        "admin/categories/<int:category_id>/",
        views.admin_category_detail,
        name="admin-category-detail",
    ),
    path("admin/transactions/", views.admin_transactions, name="admin-transactions"),
    path("admin/audit-log/", views.admin_audit_log, name="admin-audit-log"),
]