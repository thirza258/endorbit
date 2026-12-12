import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Package,
  Search,
  Truck,
  XCircle,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useSellerOrders } from "../lib/queries";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { dateTimeLabel, money } from "../lib/format";
import { StatusBadge } from "../components/ui/StatusBadge";
import { EmptyState } from "../components/ui/EmptyState";
import { Pagination } from "../components/ui/Pagination";
import { Modal } from "../components/ui/Modal";
import { Spinner } from "../components/ui/Spinner";
import { Avatar } from "../components/ui/Avatar";

const TABS = [
  ["all", "All"],
  ["pending", "Pending"],
  ["confirmed", "Confirmed"],
  ["processing", "Processing"],
  ["ready_for_shipment", "Ready"],
  ["shipped", "Shipped"],
  ["delivered", "Delivered"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
];

const ACTIONS: Record<string, { status: string; label: string; tone?: "danger" | "primary" }[]> = {
  pending: [
    { status: "confirmed", label: "Accept order", tone: "primary" },
    { status: "cancelled", label: "Reject", tone: "danger" },
  ],
  confirmed: [
    { status: "processing", label: "Start processing", tone: "primary" },
    { status: "cancelled", label: "Cancel", tone: "danger" },
  ],
  processing: [{ status: "ready_for_shipment", label: "Mark ready", tone: "primary" }],
  ready_for_shipment: [{ status: "shipped", label: "Mark shipped", tone: "primary" }],
  shipped: [{ status: "delivered", label: "Mark delivered", tone: "primary" }],
  delivered: [{ status: "completed", label: "Complete order", tone: "primary" }],
  cancelled: [{ status: "refunded", label: "Mark refunded" }],
};

export default function SellerOrdersPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const status = params.get("status") || "all";
  const page = Number(params.get("page") || 1);
  const q = params.get("q") || "";
  const [search, setSearch] = useState(q);
  const [noteTarget, setNoteTarget] = useState<{ number: string; status: string; label: string } | null>(null);
  const [note, setNote] = useState("");
  const { data, isLoading } = useSellerOrders({ status, page, q });

  const transition = useMutation({
    mutationFn: async (payload: { number: string; status: string; note?: string }) =>
      (await api.post(`/seller/orders/${payload.number}/transition/`, { status: payload.status, note: payload.note || "" })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-orders"] });
      queryClient.invalidateQueries({ queryKey: ["seller-overview"] });
      queryClient.invalidateQueries({ queryKey: ["order"] });
      toast.success("Order status updated.");
      setNoteTarget(null);
      setNote("");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const update = (key: string, value?: string | number) => {
    const next = new URLSearchParams(params);
    if (value === undefined || value === "") next.delete(key);
    else next.set(key, String(value));
    if (key !== "page") next.delete("page");
    setParams(next);
  };

  const runAction = (number: string, nextStatus: string, label: string) => {
    if (["cancelled", "refunded"].includes(nextStatus)) {
      setNoteTarget({ number, status: nextStatus, label });
      setNote("");
      return;
    }
    transition.mutate({ number, status: nextStatus });
  };

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Seller studio</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Incoming orders</h1>
          <p className="mt-1 text-sm text-ink-500">
            Move each simulated order through the marketplace lifecycle. Only valid transitions are accepted.
          </p>
        </div>
        <Link to="/seller/dashboard" className="btn-secondary">Dashboard</Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-ink-100 bg-white p-1">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              onClick={() => update("status", value === "all" ? "" : value)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                status === value ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); update("q", search.trim()); }} className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order, buyer or product" className="h-9 w-full rounded-full border border-ink-200 bg-white pl-9 pr-3 text-xs focus:border-brand-400 focus:outline-none" />
        </form>
      </div>

      <div className="mt-4 space-y-3">
        {isLoading ? (
          [0, 1, 2].map((index) => <div key={index} className="skeleton h-48" />)
        ) : data && data.results.length ? (
          data.results.map((order) => (
            <article key={order.number} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 bg-cream/50 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={order.buyer.display_name} size="xs" />
                  <div>
                    <p className="text-xs font-bold text-ink-900">{order.buyer.display_name}</p>
                    <p className="text-[10px] text-ink-400">
                      {order.buyer.is_guest ? "Guest buyer" : "Registered buyer"} · order {order.number}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-ink-400">{dateTimeLabel(order.created_at)}</span>
                  <StatusBadge status={order.status} label={order.status_label} />
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-3 p-4">
                {order.preview_image ? (
                  <img src={order.preview_image} alt={order.first_item_name} className="h-16 w-16 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-ink-50 text-ink-300"><Package className="h-5 w-5" /></div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-bold text-ink-900">{order.first_item_name}</p>
                  <p className="mt-0.5 text-[11px] text-ink-500">
                    {order.item_count} item(s) · {order.delivery_method.replace(/_/g, " ")} · recipient {order.recipient_name}
                  </p>
                  <p className="mt-0.5 text-[10px] text-ink-400">{order.delivery_location}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-ink-400">
                    <span className="font-bold text-ink-900">{money(order.total)}</span>
                    <span>Checkout {order.checkout_reference}</span>
                    <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> cancel by {dateTimeLabel(order.cancellation_deadline)}</span>
                  </div>
                </div>
                <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:flex-col sm:items-stretch">
                  {(ACTIONS[order.status] || []).map((action) => (
                    <button
                      key={action.status}
                      onClick={() => runAction(order.number, action.status, action.label)}
                      disabled={transition.isPending}
                      className={action.tone === "danger" ? "btn-danger btn-sm" : action.tone === "primary" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                    >
                      {action.status === "cancelled" ? <XCircle className="h-3 w-3" /> : action.status === "confirmed" ? <Check className="h-3 w-3" /> : action.status === "completed" ? <CheckCircle2 className="h-3 w-3" /> : <Truck className="h-3 w-3" />}
                      {action.label}
                    </button>
                  ))}
                  <Link to={`/orders/${order.number}`} className="btn-ghost btn-sm">
                    Details <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </article>
          ))
        ) : (
          <EmptyState
            icon={Package}
            title="No orders here yet"
            description="When someone buys one of your listings, it appears here with the next valid actions."
            actionLabel="View my listings"
            actionTo="/seller/products"
          />
        )}
      </div>

      {data ? <Pagination page={data.page} totalPages={data.total_pages} onChange={(next) => update("page", next)} /> : null}

      <Modal
        open={Boolean(noteTarget)}
        onClose={() => setNoteTarget(null)}
        title={noteTarget?.status === "refunded" ? "Mark this order refunded?" : "Cancel this simulated order?"}
        description={
          noteTarget?.status === "refunded"
            ? "This completes the simulated refund flow. No real money moves."
            : "The buyer will see your reason. Reserved inventory is restored automatically."
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="seller-note" className="label">Note to the buyer {noteTarget?.status === "cancelled" ? "(required)" : "(optional)"}</label>
            <textarea id="seller-note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={300} className="input resize-none" placeholder="e.g. The item is no longer available." />
          </div>
          <div className="flex gap-2">
            <button onClick={() => setNoteTarget(null)} className="btn-secondary flex-1">Keep order</button>
            <button
              onClick={() => noteTarget && transition.mutate({ number: noteTarget.number, status: noteTarget.status, note })}
              disabled={transition.isPending || (noteTarget?.status === "cancelled" && note.trim().length === 0)}
              className={noteTarget?.status === "refunded" ? "btn-primary flex-1" : "btn-danger flex-1"}
            >
              {transition.isPending ? <Spinner className="h-4 w-4" /> : null}
              {noteTarget?.label}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}