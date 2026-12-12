import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Check,
  CircleSlash,
  CreditCard,
  MapPin,
  Package,
  Star,
  Truck,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useCancelOrder, useEligibleReviews, useOrder } from "../lib/queries";
import { ORDER_STAGES, dateTimeLabel, money, orderProgress } from "../lib/format";
import { StatusBadge } from "../components/ui/StatusBadge";
import { SimulationNotice } from "../components/ui/SimulationNotice";
import { Spinner } from "../components/ui/Spinner";
import { Avatar } from "../components/ui/Avatar";
import { Modal } from "../components/ui/Modal";
import { ReviewModal } from "../components/review/ReviewModal";
import type { EligibleReviewItem } from "../types";
import { toast } from "../store/toast";
import { errorMessage } from "../lib/api";

export default function OrderDetailPage() {
  const { number } = useParams();
  const { data: order, isLoading, error } = useOrder(number);
  const { data: eligible } = useEligibleReviews();
  const cancelOrder = useCancelOrder();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reviewItem, setReviewItem] = useState<EligibleReviewItem | null>(null);

  if (isLoading) {
    return (
      <div className="container-page flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-500" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Order not found</h1>
        <p className="mt-2 text-sm text-ink-500">It may belong to another visitor or has been removed.</p>
        <Link to="/orders" className="btn-primary mt-6">Back to my orders</Link>
      </div>
    );
  }

  const eligibleByItem = new Map(
    (eligible?.results ?? [])
      .filter((item) => item.order_number === order.number)
      .map((item) => [item.order_item_id, item]),
  );
  const currentIndex = ORDER_STAGES.indexOf(order.status as (typeof ORDER_STAGES)[number]);
  const terminated = order.status === "cancelled" || order.status === "refunded";
  const progress = orderProgress(order.status);

  return (
    <div className="container-page py-6 sm:py-8">
      <Link to="/orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All orders
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold tracking-tight">Order {order.number}</h1>
            <StatusBadge status={order.status} label={order.status_label} />
          </div>
          <p className="mt-1 text-xs text-ink-500">
            Checkout {order.checkout_reference} · placed {dateTimeLabel(order.created_at)} · {order.seller.display_name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {order.can_cancel ? (
            <button onClick={() => setCancelOpen(true)} className="btn-danger btn-sm">
              Cancel order
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-5">
        <SimulationNotice text={order.simulation_notice} />
      </div>

      <section className="card mt-5 p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">Simulated fulfilment journey</h2>
            <p className="mt-0.5 text-[11px] text-ink-400">
              {terminated ? "This order ended before completion." : `${progress}% through the simulated lifecycle.`}
            </p>
          </div>
          {order.can_cancel ? <span className="chip">Cancellation window open</span> : null}
        </div>

        {terminated ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50/60 p-4">
            <CircleSlash className="h-5 w-5 text-red-500" />
            <div>
              <p className="text-xs font-bold text-red-800">{order.status_label}</p>
              <p className="text-[11px] text-red-600">
                Inventory has been restored where applicable. This is a simulated outcome.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto pb-1">
            <div className="flex min-w-[620px] items-start">
              {ORDER_STAGES.map((stage, index) => {
                const complete = index <= currentIndex;
                const current = index === currentIndex;
                return (
                  <div key={stage} className="relative flex flex-1 flex-col items-center">
                    {index > 0 ? (
                      <span
                        className={`absolute right-1/2 top-4 h-0.5 w-full ${index <= currentIndex ? "bg-brand-500" : "bg-ink-100"}`}
                      />
                    ) : null}
                    <span
                      className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                        complete
                          ? "border-brand-500 bg-brand-500 text-white"
                          : "border-ink-200 bg-white text-ink-400"
                      } ${current ? "ring-4 ring-brand-100" : ""}`}
                    >
                      {complete ? <Check className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    <span className={`mt-2 max-w-[90px] text-center text-[9px] font-semibold leading-3 ${complete ? "text-ink-800" : "text-ink-400"}`}>
                      {stage.replace(/_/g, " ")}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_330px]">
        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-3.5">
              <h2 className="font-display text-base font-bold">Items</h2>
              <span className="text-[10px] font-semibold text-ink-400">{order.item_count} total</span>
            </div>
            <div className="divide-y divide-ink-50">
              {order.items?.map((item) => {
                const eligibleItem = eligibleByItem.get(item.id);
                return (
                  <div key={item.id} className="flex gap-3 p-4">
                    {item.image ? (
                      <img src={item.image} alt={item.product_name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-ink-300">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          {item.product_slug ? (
                            <Link to={`/products/${item.product_slug}`} className="line-clamp-2 text-sm font-bold text-ink-900 hover:text-brand-600">
                              {item.product_name}
                            </Link>
                          ) : (
                            <p className="line-clamp-2 text-sm font-bold text-ink-900">{item.product_name}</p>
                          )}
                          <p className="mt-0.5 text-[11px] text-ink-400">
                            {item.variant || "Standard option"} · sold by {item.seller_name}
                          </p>
                        </div>
                        <p className="text-sm font-extrabold text-ink-900">{money(item.line_total)}</p>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] text-ink-400">
                          {money(item.unit_price)} × {item.quantity}
                        </p>
                        {eligibleItem ? (
                          <button onClick={() => setReviewItem(eligibleItem)} className="btn-secondary btn-sm">
                            <Star className="h-3 w-3" /> Write review
                          </button>
                        ) : item.reviewed ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                            <BadgeCheck className="h-3 w-3" /> Reviewed
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-base font-bold">Delivery simulation</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <InfoRow icon={Truck} label="Method" value={`${order.delivery_method.replace(/_/g, " ")} · simulated`} />
              <InfoRow icon={MapPin} label="Fictional location" value={order.delivery_location} />
              <InfoRow icon={Package} label="Recipient" value={order.recipient_name} />
              <InfoRow icon={Calendar} label="Cancellation deadline" value={dateTimeLabel(order.cancellation_deadline)} />
            </div>
            {order.seller_note ? (
              <p className="mt-3 rounded-xl bg-cream px-3 py-2 text-[11px] text-ink-600">
                <span className="font-bold">Seller note:</span> {order.seller_note}
              </p>
            ) : null}
          </section>

          <section className="card p-5">
            <h2 className="font-display text-base font-bold">Status history</h2>
            <ol className="mt-3 space-y-3">
              {(order.history ?? []).map((entry, index) => (
                <li key={entry.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`mt-1 h-2.5 w-2.5 rounded-full ${index === (order.history?.length ?? 0) - 1 ? "bg-brand-500" : "bg-ink-200"}`} />
                    {index < (order.history?.length ?? 0) - 1 ? <span className="mt-1 h-full w-px flex-1 bg-ink-100" /> : null}
                  </div>
                  <div className="pb-2">
                    <p className="text-xs font-bold text-ink-800">{entry.status_label}</p>
                    <p className="text-[10px] text-ink-400">
                      {dateTimeLabel(entry.created_at)} · by {entry.actor_role}
                    </p>
                    {entry.note ? <p className="mt-0.5 text-[11px] text-ink-500">{entry.note}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-32">
          <div className="card p-5">
            <h2 className="font-display text-base font-bold">Receipt</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd className="font-semibold">{money(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">Savings (included)</dt><dd className="font-semibold text-emerald-600">{money(order.discount)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-500">Shipping</dt><dd className="font-semibold">{money(order.shipping_fee)}</dd></div>
              <div className="flex justify-between border-t border-ink-100 pt-2 text-sm"><dt className="font-bold">Total</dt><dd className="font-extrabold">{money(order.total)}</dd></div>
            </dl>
            <div className="mt-4 rounded-xl bg-cream p-3 text-[10px] text-ink-500">
              <p className="flex items-center gap-1.5 font-semibold text-ink-700">
                <CreditCard className="h-3.5 w-3.5 text-brand-500" /> {order.payment?.method_label ?? "Simulated payment"}
              </p>
              <p className="mt-1">{order.payment?.reference ?? "No payment reference"}</p>
              <p className="mt-0.5 uppercase tracking-wide text-emerald-600">{order.payment?.status?.replace(/_/g, " ")}</p>
            </div>
          </div>

          <div className="card p-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-ink-400">Seller</p>
            <div className="flex items-center gap-2.5">
              <Avatar name={order.seller.display_name} src={order.seller.avatar_url} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-ink-900">{order.seller.display_name}</p>
                <p className="text-[10px] text-ink-400">
                  {order.seller.is_registered ? "Registered seller" : "Guest seller"}
                </p>
              </div>
              <Link to={`/sellers/${order.seller.id}`} className="btn-secondary btn-sm">Store</Link>
            </div>
          </div>

          <div className="card p-4">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-ink-400">Buyer</p>
            <p className="text-xs font-bold text-ink-900">{order.buyer.display_name}</p>
            <p className="text-[10px] text-ink-400">{order.buyer.is_guest ? "Guest identity" : "Registered account"}</p>
          </div>
        </aside>
      </div>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this simulated order?"
        description="Eligible inventory will be restored and the simulated payment marked refunded if every seller order is cancelled."
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="cancel-reason" className="label">Reason (optional)</label>
            <textarea id="cancel-reason" value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={300} className="input resize-none" placeholder="Why are you cancelling?" />
          </div>
          <div className="flex gap-2">
            <button onClick={() => setCancelOpen(false)} className="btn-secondary flex-1">Keep order</button>
            <button
              onClick={() =>
                cancelOrder.mutate(order.number, {
                  onSuccess: () => {
                    setCancelOpen(false);
                    setReason("");
                  },
                  onError: (mutationError) => toast.error(errorMessage(mutationError)),
                })
              }
              disabled={cancelOrder.isPending}
              className="btn-danger flex-1"
            >
              {cancelOrder.isPending ? <Spinner className="h-4 w-4" /> : null} Cancel order
            </button>
          </div>
        </div>
      </Modal>

      <ReviewModal item={reviewItem} open={Boolean(reviewItem)} onClose={() => setReviewItem(null)} />
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: typeof Truck; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-ink-100 p-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wide text-ink-400">{label}</p>
        <p className="mt-0.5 text-xs font-semibold text-ink-800">{value}</p>
      </div>
    </div>
  );
}