import { Check, CheckCircle2, Copy, Package, ShoppingBag, Truck } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useCheckout } from "../lib/queries";
import { dateTimeLabel, money } from "../lib/format";
import { StatusBadge } from "../components/ui/StatusBadge";
import { SimulationNotice } from "../components/ui/SimulationNotice";
import { Spinner } from "../components/ui/Spinner";
import { toast } from "../store/toast";
import { Avatar } from "../components/ui/Avatar";

export default function CheckoutSuccessPage() {
  const { reference } = useParams();
  const { data: checkout, isLoading, error } = useCheckout(reference);

  if (isLoading) {
    return (
      <div className="container-page flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-500" />
      </div>
    );
  }

  if (error || !checkout) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Checkout not found</h1>
        <p className="mt-2 text-sm text-ink-500">This reference may belong to another visitor.</p>
        <Link to="/orders" className="btn-primary mt-6">View my orders</Link>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="mx-auto max-w-4xl">
        <div className="relative overflow-hidden rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-cream p-6 text-center sm:p-10">
          <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-emerald-200/40 blur-2xl" />
          <div className="relative">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
              <Check className="h-8 w-8" />
            </span>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">
              Simulated purchase complete
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
              Your order is in orbit.
            </h1>
            <p className="mx-auto mt-2 max-w-xl text-sm text-ink-500">
              {checkout.orders.length} seller order{checkout.orders.length === 1 ? "" : "s"} created under
              checkout <span className="font-semibold text-ink-800">{checkout.reference}</span>.
              Open any order to follow its simulated timeline.
            </p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(checkout.reference);
                  toast.success("Checkout reference copied.");
                } catch {
                  toast.info(checkout.reference);
                }
              }}
              className="btn-secondary mt-4"
            >
              <Copy className="h-4 w-4" /> {checkout.reference}
            </button>
          </div>
        </div>

        <div className="mt-4">
          <SimulationNotice text={checkout.simulation_notice} />
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-3">
            {checkout.orders.map((order) => (
              <div key={order.number} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Avatar name={order.seller.display_name} src={order.seller.avatar_url} size="sm" />
                    <div>
                      <p className="text-xs font-bold text-ink-900">{order.seller.display_name}</p>
                      <p className="text-[10px] text-ink-400">Seller order {order.number}</p>
                    </div>
                  </div>
                  <StatusBadge status={order.status} label={order.status_label} />
                </div>
                <div className="mt-3 flex items-center gap-3 rounded-xl bg-cream p-2.5">
                  {order.preview_image ? (
                    <img src={order.preview_image} alt={order.first_item_name} className="h-12 w-12 rounded-lg object-cover" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-xs font-semibold text-ink-800">{order.first_item_name}</p>
                    <p className="text-[10px] text-ink-400">
                      {order.item_count} item(s) · {order.delivery_method.replace("_", " ")} · simulated
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-ink-900">{money(order.total)}</p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="text-[10px] text-ink-400">Placed {dateTimeLabel(order.created_at)}</p>
                  <Link to={`/orders/${order.number}`} className="btn-secondary btn-sm">
                    Track order
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <aside className="space-y-3">
            <div className="card p-5">
              <h2 className="font-display text-base font-bold">Simulated receipt</h2>
              <dl className="mt-3 space-y-2 text-xs">
                <Row label="Subtotal" value={money(checkout.subtotal)} />
                <Row label="Savings (included)" value={money(checkout.discount_total)} />
                <Row label="Shipping" value={money(checkout.shipping_total)} />
                <div className="border-t border-ink-100 pt-2">
                  <Row label="Total" value={money(checkout.grand_total)} bold />
                </div>
              </dl>
              <div className="mt-4 space-y-2 rounded-xl bg-cream p-3 text-[10px] text-ink-500">
                <p className="flex items-center gap-1.5"><Truck className="h-3.5 w-3.5 text-brand-500" /> {checkout.delivery_method.replace("_", " ")} · no real shipment</p>
                <p className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {checkout.payment?.method_label ?? "Simulated payment"} · {checkout.payment?.status?.replace(/_/g, " ")}</p>
                <p className="flex items-center gap-1.5"><Package className="h-3.5 w-3.5 text-brand-500" /> {checkout.item_count} item(s) reserved</p>
              </div>
            </div>
            <Link to="/orders" className="btn-primary w-full">
              <Package className="h-4 w-4" /> View all orders
            </Link>
            <Link to="/products" className="btn-secondary w-full">
              <ShoppingBag className="h-4 w-4" /> Keep exploring
            </Link>
          </aside>
        </div>

        <p className="mt-6 text-center text-[10px] text-ink-400">
          The seller can now manage this simulated order from their dashboard. You can cancel
          eligible orders within the 24-hour simulated window.
        </p>
      </div>
    </div>
  );
}

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className={bold ? "font-bold text-ink-900" : "text-ink-500"}>{label}</dt>
      <dd className={bold ? "font-extrabold text-ink-900" : "font-semibold text-ink-800"}>{value}</dd>
    </div>
  );
}