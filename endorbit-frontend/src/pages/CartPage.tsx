import { ArrowRight, AlertTriangle, Package, ShieldCheck, ShoppingBag, Store, Trash2, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import {
  useCart,
  useClearCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from "../lib/queries";
import { errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { money } from "../lib/format";
import { ProductImage } from "../components/product/ProductImage";
import { QuantityStepper } from "../components/ui/QuantityStepper";
import { EmptyState } from "../components/ui/EmptyState";
import { SimulationNotice, SimulationPill } from "../components/ui/SimulationNotice";
import { Spinner } from "../components/ui/Spinner";
import { Avatar } from "../components/ui/Avatar";

export default function CartPage() {
  const { data: cart, isLoading } = useCart();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const clearCart = useClearCart();

  if (isLoading) {
    return (
      <div className="container-page py-16">
        <div className="skeleton mx-auto h-10 w-56" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            {[0, 1].map((index) => <div key={index} className="skeleton h-40" />)}
          </div>
          <div className="skeleton h-72" />
        </div>
      </div>
    );
  }

  const empty = !cart || cart.items.length === 0;

  if (empty) {
    return (
      <div className="container-page py-10">
        <h1 className="font-display text-2xl font-extrabold">Shopping cart</h1>
        <div className="mt-6">
          <EmptyState
            icon={ShoppingBag}
            title="Your cart is empty"
            description="Discover listings from the community, add a few items, and complete a fully simulated checkout. No real payment is ever requested."
            actionLabel="Explore the marketplace"
            actionTo="/products"
          />
        </div>
      </div>
    );
  }

  const { summary } = cart;
  const unavailable = cart.items.filter((item) => !item.is_available);

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Almost there</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            Shopping cart
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            {summary.item_count} item{summary.item_count === 1 ? "" : "s"} from {cart.groups.length} seller
            {cart.groups.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SimulationPill />
          <button
            onClick={() => {
              if (confirm("Clear every item from your cart?")) {
                clearCart.mutate();
              }
            }}
            className="btn-ghost text-xs text-ink-400 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear cart
          </button>
        </div>
      </div>

      {unavailable.length > 0 ? (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {unavailable.length} item{unavailable.length === 1 ? " is" : "s are"} no longer
            available in the requested quantity. Update or remove them to continue.
          </p>
        </div>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_350px]">
        <div className="space-y-4">
          {cart.groups.map((group) => (
            <section key={group.seller.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 bg-cream/50 px-4 py-3">
                <Link to={`/sellers/${group.seller.id}`} className="flex items-center gap-2.5">
                  <Avatar name={group.seller.display_name} src={group.seller.avatar_url} size="sm" />
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold text-ink-900">
                      <Store className="h-3.5 w-3.5 text-brand-500" /> {group.seller.display_name}
                    </p>
                    <p className="text-[10px] text-ink-400">
                      {group.seller.is_registered ? "Registered seller" : "Guest seller"} · seller order created at checkout
                    </p>
                  </div>
                </Link>
                <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-ink-500">
                  Subtotal {money(group.subtotal)}
                </span>
              </div>

              <ul className="divide-y divide-ink-50">
                {group.items.map((item) => (
                  <li key={item.id} className="flex gap-3 p-4">
                    <Link to={`/products/${item.product.slug}`} className="shrink-0">
                      <ProductImage
                        src={item.product.cover_image}
                        alt={item.product.name}
                        className="h-20 w-20 rounded-xl sm:h-24 sm:w-24"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/products/${item.product.slug}`}
                            className="line-clamp-2 text-sm font-bold leading-5 text-ink-900 hover:text-brand-600"
                          >
                            {item.product.name}
                          </Link>
                          <p className="mt-1 text-[11px] text-ink-400">
                            {item.variant ? item.variant.label : "Standard option"}
                          </p>
                          {!item.is_available ? (
                            <p className="mt-1.5 text-[10px] font-bold text-red-600">
                              Unavailable — only {item.available_stock} left
                            </p>
                          ) : null}
                        </div>
                        <button
                          onClick={() =>
                            removeItem.mutate(item.id, {
                              onError: (error) => toast.error(errorMessage(error)),
                            })
                          }
                          disabled={removeItem.isPending}
                          aria-label={`Remove ${item.product.name}`}
                          className="rounded-full p-1.5 text-ink-300 transition hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-ink-900">{money(item.line_total)}</p>
                          <p className="text-[10px] text-ink-400">{money(item.unit_price)} each</p>
                        </div>
                        <QuantityStepper
                          value={item.quantity}
                          max={Math.max(1, item.max_quantity)}
                          disabled={updateItem.isPending}
                          compact
                          onChange={(quantity) =>
                            updateItem.mutate(
                              { itemId: item.id, quantity },
                              { onError: (error) => toast.error(errorMessage(error)) },
                            )
                          }
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white p-4 text-xs">
            <div className="flex items-center gap-2 text-ink-500">
              <Truck className="h-4 w-4 text-brand-500" />
              Multi-seller cart: checkout creates one simulated order per seller.
            </div>
            <Link to="/products" className="font-bold text-brand-600 hover:underline">
              Continue shopping
            </Link>
          </div>
        </div>

        <aside className="lg:sticky lg:top-32">
          <div className="card p-5">
            <h2 className="font-display text-lg font-bold text-ink-900">Order summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-ink-500">
                <dt>Subtotal</dt>
                <dd className="font-semibold text-ink-900">{money(summary.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-ink-500">
                <dt>You save</dt>
                <dd className="font-semibold text-emerald-600">{money(summary.discount_total)}</dd>
              </div>
              <div className="flex justify-between text-ink-500">
                <dt>Estimated shipping</dt>
                <dd className="font-semibold text-ink-900">{money(summary.estimated_shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-ink-100 pt-3 text-base">
                <dt className="font-bold text-ink-900">Estimated total</dt>
                <dd className="font-extrabold text-ink-900">{money(summary.estimated_total)}</dd>
              </div>
            </dl>
            <p className="mt-1 text-[10px] text-ink-400">
              Savings are already reflected in the listed prices. Shipping is calculated on
              the next step from your simulated delivery choice.
            </p>

            <Link
              to="/checkout"
              className={`btn-primary mt-4 w-full ${!summary.all_available ? "pointer-events-none opacity-50" : ""}`}
            >
              Continue to checkout <ArrowRight className="h-4 w-4" />
            </Link>

            <div className="mt-4 space-y-2 text-[10px] text-ink-500">
              <p className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> No card details are ever requested.</p>
              <p className="flex items-center gap-2"><Package className="h-3.5 w-3.5 text-emerald-500" /> Inventory is reserved atomically.</p>
              <p className="flex items-center gap-2"><ShoppingBag className="h-3.5 w-3.5 text-emerald-500" /> Cancel within 24 hours if eligible.</p>
            </div>
          </div>
          <div className="mt-3">
            <SimulationNotice compact />
          </div>
          {updateItem.isPending || removeItem.isPending ? (
            <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-ink-400">
              <Spinner className="h-3 w-3" /> Updating cart…
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}