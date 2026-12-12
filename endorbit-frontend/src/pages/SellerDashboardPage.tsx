import {
  ArrowRight,
  BarChart3,
  Boxes,
  Eye,
  Package,
  Plus,
  ShoppingBag,
  Star,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useSellerOverview } from "../lib/queries";
import { money } from "../lib/format";
import { StatusBadge } from "../components/ui/StatusBadge";
import { SimulationNotice } from "../components/ui/SimulationNotice";
import { Avatar } from "../components/ui/Avatar";

export default function SellerDashboardPage() {
  const { data, isLoading } = useSellerOverview();

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Seller studio</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            Your marketplace dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Manage listings, respond to simulated orders, and understand what the community is browsing.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/seller/analytics" className="btn-secondary">
            <BarChart3 className="h-4 w-4" /> Analytics
          </Link>
          <Link to="/seller/products/new" className="btn-primary">
            <Plus className="h-4 w-4" /> New listing
          </Link>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => <div key={index} className="skeleton h-28" />)}
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={Package} label="Active listings" value={data.active_listings} hint={`${data.products} total products`} tone="brand" />
            <StatCard icon={ShoppingBag} label="Simulated orders" value={data.total_orders} hint={`${data.pending_orders} awaiting confirmation`} tone="ink" />
            <StatCard icon={Wallet} label="Simulated gross sales" value={money(data.simulated_gross_sales)} hint="Fictional revenue only" tone="emerald" />
            <StatCard icon={Eye} label="Product views" value={data.product_views.toLocaleString("id-ID")} hint={`${data.conversion_rate}% order conversion`} tone="amber" />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
                <div>
                  <h2 className="font-display text-base font-bold">Recent simulated orders</h2>
                  <p className="mt-0.5 text-[11px] text-ink-400">Accept, process and complete incoming orders.</p>
                </div>
                <Link to="/seller/orders" className="btn-secondary btn-sm">All orders <ArrowRight className="h-3 w-3" /></Link>
              </div>
              <div className="divide-y divide-ink-50">
                {data.recent_orders.length ? (
                  data.recent_orders.map((order) => (
                    <div key={order.number} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                      {order.preview_image ? (
                        <img src={order.preview_image} alt={order.first_item_name} className="h-11 w-11 rounded-xl object-cover" />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-50 text-ink-300"><Package className="h-4 w-4" /></div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-xs font-bold text-ink-900">{order.first_item_name}</p>
                        <p className="mt-0.5 text-[10px] text-ink-400">
                          {order.number} · {order.buyer.display_name} · {order.item_count} item(s)
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-extrabold text-ink-900">{money(order.total)}</p>
                        <StatusBadge status={order.status} label={order.status_label} />
                      </div>
                      <Link to={`/seller/orders?q=${order.number}`} className="btn-secondary btn-sm">Manage</Link>
                    </div>
                  ))
                ) : (
                  <div className="px-5 py-12 text-center">
                    <p className="text-sm font-bold text-ink-700">No orders yet</p>
                    <p className="mt-1 text-xs text-ink-400">Publish a listing and share it with the community.</p>
                  </div>
                )}
              </div>
            </section>

            <div className="space-y-4">
              <section className="card p-5">
                <h2 className="font-display text-base font-bold">Store health</h2>
                <div className="mt-3 space-y-3">
                  <HealthRow icon={Star} label="Average rating" value={`${data.average_rating.toFixed(1)} / 5`} />
                  <HealthRow icon={Boxes} label="Completed orders" value={String(data.completed_orders)} />
                  <HealthRow icon={Package} label="Out of stock" value={String(data.out_of_stock)} />
                  <HealthRow icon={BarChart3} label="Draft listings" value={String(data.draft_products)} />
                  <HealthRow icon={Eye} label="Reviews" value={String(data.review_count)} />
                </div>
              </section>

              <section className="card p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold">Low stock</h2>
                  <Link to="/seller/products?status=published" className="text-[10px] font-bold text-brand-600">View all</Link>
                </div>
                <div className="mt-2 space-y-2">
                  {data.low_stock.length ? (
                    data.low_stock.map((product) => (
                      <Link key={product.id} to={`/seller/products/${product.id}/edit`} className="flex items-center justify-between gap-2 rounded-xl bg-cream px-3 py-2">
                        <span className="truncate text-[11px] font-semibold text-ink-700">{product.name}</span>
                        <span className={`shrink-0 text-[10px] font-bold ${product.stock === 0 ? "text-red-600" : "text-amber-600"}`}>
                          {product.stock} left
                        </span>
                      </Link>
                    ))
                  ) : (
                    <p className="rounded-xl bg-cream px-3 py-4 text-center text-[10px] text-ink-400">Stock levels look healthy.</p>
                  )}
                </div>
              </section>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              ["/seller/products/new", "Publish another listing", "Add variants, images and inventory.", Plus],
              ["/seller/orders", "Respond to orders", "Confirm, process and complete simulated orders.", ShoppingBag],
              ["/seller/analytics", "Read the signals", "Views, conversion and best-performing products.", TrendingUp],
            ].map(([to, title, text, Icon]) => {
              const IconComponent = Icon as typeof Plus;
              return (
                <Link key={title as string} to={to as string} className="card group flex gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                    <IconComponent className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-xs font-bold text-ink-900">{title as string}</span>
                    <span className="mt-0.5 block text-[10px] leading-relaxed text-ink-400">{text as string}</span>
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-ink-100 bg-white px-4 py-3">
            <Avatar name="EO" size="xs" />
            <p className="text-[10px] text-ink-400">
              All sales figures are fictional simulation metrics. Endorbit never moves real money.
            </p>
          </div>
        </>
      )}

      <div className="mt-4"><SimulationNotice compact /></div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof Package;
  label: string;
  value: string | number;
  hint: string;
  tone: "brand" | "ink" | "emerald" | "amber";
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-600",
    ink: "bg-ink-50 text-ink-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
  };
  return (
    <div className="card p-4">
      <span className={`flex h-9 w-9 items-center justify-center rounded-full ${tones[tone]}`}>
        <Icon className="h-4 w-4" />
      </span>
      <p className="mt-3 font-display text-xl font-extrabold leading-none text-ink-900">{value}</p>
      <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink-400">{label}</p>
      <p className="mt-1 text-[10px] text-ink-400">{hint}</p>
    </div>
  );
}

function HealthRow({ icon: Icon, label, value }: { icon: typeof Star; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="flex items-center gap-2 text-ink-500"><Icon className="h-3.5 w-3.5 text-brand-500" /> {label}</span>
      <span className="font-bold text-ink-900">{value}</span>
    </div>
  );
}