import { useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Package,
  Search,
  ShoppingBag,
  Star,
  XCircle,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useBuyerOverview, useCancelOrder, useOrders } from "../lib/queries";
import { dateLabel, money } from "../lib/format";
import { StatusBadge } from "../components/ui/StatusBadge";
import { EmptyState } from "../components/ui/EmptyState";
import { Pagination } from "../components/ui/Pagination";
import { Spinner } from "../components/ui/Spinner";
import { SimulationPill } from "../components/ui/SimulationNotice";
import { toast } from "../store/toast";
import { errorMessage } from "../lib/api";

const TABS = [
  ["all", "All"],
  ["active", "Active"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
];

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "all";
  const page = Number(params.get("page") || 1);
  const q = params.get("q") || "";
  const [search, setSearch] = useState(q);
  const { data, isLoading, isFetching } = useOrders({ status, page, q });
  const { data: overview } = useBuyerOverview();
  const cancelOrder = useCancelOrder();

  const update = (key: string, value?: string | number) => {
    const next = new URLSearchParams(params);
    if (value === undefined || value === "") next.delete(key);
    else next.set(key, String(value));
    if (key !== "page") next.delete("page");
    setParams(next);
  };

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Buyer dashboard</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            My simulated orders
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Track purchases from every seller. Nothing here reflects a real transaction.
          </p>
        </div>
        <SimulationPill />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          [Package, "Total orders", overview?.orders ?? 0, "text-ink-700"],
          [Clock, "Active", overview?.pending_orders ?? 0, "text-amber-600"],
          [CheckCircle2, "Completed", overview?.completed_orders ?? 0, "text-emerald-600"],
          [XCircle, "Cancelled", overview?.cancelled_orders ?? 0, "text-red-600"],
        ].map(([Icon, label, value, tone]) => {
          const IconComponent = Icon as typeof Package;
          return (
            <div key={label as string} className="card flex items-center gap-3 p-3.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cream">
                <IconComponent className={`h-4 w-4 ${tone as string}`} />
              </span>
              <div>
                <p className="text-lg font-extrabold leading-none text-ink-900">{value as number}</p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-ink-400">{label as string}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-ink-100 bg-white p-1">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              onClick={() => update("status", value === "all" ? "" : value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                status === value ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            update("q", search.trim());
          }}
          className="relative w-full sm:w-64"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search order or product"
            className="h-9 w-full rounded-full border border-ink-200 bg-white pl-9 pr-3 text-xs focus:border-brand-400 focus:outline-none"
          />
        </form>
      </div>

      <div className="mt-4 space-y-3">
        {isLoading ? (
          [0, 1, 2].map((index) => <div key={index} className="skeleton h-44" />)
        ) : data && data.results.length > 0 ? (
          data.results.map((order) => (
            <article key={order.number} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 bg-cream/50 px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-ink-500">Order {order.number}</p>
                  <span className="text-[10px] text-ink-400">placed {dateLabel(order.created_at)}</span>
                  <span className="text-[10px] text-ink-400">checkout {order.checkout_reference}</span>
                </div>
                <StatusBadge status={order.status} label={order.status_label} />
              </div>
              <div className="flex gap-3 p-4">
                {order.preview_image ? (
                  <img src={order.preview_image} alt={order.first_item_name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-ink-300">
                    <Package className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-sm font-bold text-ink-900">{order.first_item_name}</p>
                      <p className="mt-0.5 text-[11px] text-ink-500">
                        {order.item_count} item(s) · sold by {order.seller.display_name}
                      </p>
                      <p className="mt-1 text-[10px] text-ink-400">
                        {order.delivery_method.replace("_", " ")} · recipient {order.recipient_name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-ink-900">{money(order.total)}</p>
                      <p className="text-[10px] text-ink-400">simulated total</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link to={`/orders/${order.number}`} className="btn-secondary btn-sm">
                      View details <ChevronRight className="h-3 w-3" />
                    </Link>
                    {order.can_cancel ? (
                      <button
                        onClick={() => {
                          if (confirm(`Cancel simulated order ${order.number}? Inventory will be restored.`)) {
                            cancelOrder.mutate(order.number, {
                              onError: (error) => toast.error(errorMessage(error)),
                            });
                          }
                        }}
                        className="btn-ghost btn-sm text-red-600 hover:bg-red-50"
                      >
                        Cancel order
                      </button>
                    ) : null}
                    {["delivered", "completed"].includes(order.status) ? (
                      <Link to={`/orders/${order.number}`} className="btn-ghost btn-sm text-emerald-700">
                        <Star className="h-3 w-3" /> Review items
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          ))
        ) : (
          <EmptyState
            icon={ShoppingBag}
            title="No orders in this view"
            description="Your simulated purchases will show up here. Add something to the cart and complete checkout to see the full lifecycle."
            actionLabel="Start shopping"
            actionTo="/products"
          />
        )}
      </div>

      {data ? (
        <Pagination
          page={data.page}
          totalPages={data.total_pages}
          onChange={(next) => update("page", next)}
        />
      ) : null}
      {isFetching && !isLoading ? (
        <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-ink-400">
          <Spinner className="h-3 w-3" /> Refreshing orders…
        </div>
      ) : null}
    </div>
  );
}