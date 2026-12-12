import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  FlaskConical,
  Landmark,
  Loader2,
  MapPin,
  Package,
  ShieldCheck,
  Smartphone,
  Truck,
  Wallet,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCart,
  useCheckoutPreview,
} from "../lib/queries";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { money } from "../lib/format";
import { useAuth } from "../store/auth";
import { ProductImage } from "../components/product/ProductImage";
import { SimulationNotice } from "../components/ui/SimulationNotice";
import { Spinner } from "../components/ui/Spinner";
import { Avatar } from "../components/ui/Avatar";
import type { CheckoutPreview } from "../types";

const STEPS = [
  { id: 1, label: "Review", icon: Package },
  { id: 2, label: "Delivery", icon: Truck },
  { id: 3, label: "Payment", icon: CreditCard },
  { id: 4, label: "Confirm", icon: Check },
];

const PAYMENT_ICONS: Record<string, typeof Wallet> = {
  ewallet: Smartphone,
  bank_transfer: Landmark,
  cod: Truck,
  demo: Wallet,
};

export default function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { me, isAuthenticated } = useAuth();
  const { data: cart, isLoading } = useCart();
  const previewMutation = useCheckoutPreview();
  const [step, setStep] = useState(1);
  const [deliveryMethod, setDeliveryMethod] = useState("standard");
  const [paymentMethod, setPaymentMethod] = useState("demo");
  const [recipientName, setRecipientName] = useState("");
  const [deliveryLocation, setDeliveryLocation] = useState("Fictional address, Jakarta");
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [placing, setPlacing] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [placedError, setPlacedError] = useState("");
  const idempotencyKey = useRef<string>(
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  useEffect(() => {
    if (me?.user?.display_name) setRecipientName((current) => current || me.user!.display_name);
    else if (me?.guest?.display_name) setRecipientName((current) => current || me.guest!.display_name);
  }, [me]);

  useEffect(() => {
    if (step >= 2 && cart && cart.items.length > 0) {
      previewMutation.mutate(
        { delivery_method: deliveryMethod },
        {
          onSuccess: setPreview,
          onError: (error) => toast.error(errorMessage(error)),
        },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, deliveryMethod]);

  const summary = useMemo(() => {
    if (preview) return preview.summary;
    return {
      subtotal: cart?.summary.subtotal ?? "0",
      discount_total: cart?.summary.discount_total ?? "0",
      shipping_total: cart?.summary.estimated_shipping ?? "0",
      grand_total: cart?.summary.estimated_total ?? "0",
      item_count: cart?.summary.item_count ?? 0,
      seller_count: cart?.groups.length ?? 0,
      currency: "IDR",
    };
  }, [preview, cart]);

  if (isLoading) {
    return (
      <div className="container-page flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-500" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container-page py-20 text-center">
        <Package className="mx-auto h-10 w-10 text-ink-300" />
        <h1 className="mt-3 font-display text-2xl font-bold">Your cart is empty</h1>
        <p className="mt-2 text-sm text-ink-500">Add a listing before starting the simulated checkout.</p>
        <Link to="/products" className="btn-primary mt-6">Explore products</Link>
      </div>
    );
  }

  const continueTo = (next: number) => {
    if (next >= 2 && recipientName.trim().length < 2) {
      toast.error("Enter a fictional recipient name to continue.");
      return;
    }
    if (next >= 2 && deliveryLocation.trim().length < 3) {
      toast.error("Enter a fictional delivery location to continue.");
      return;
    }
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const placeOrder = async () => {
    if (!understood) {
      toast.error("Confirm that you understand this is a simulation.");
      return;
    }
    setPlacing(true);
    setPlacedError("");
    try {
      const { data } = await api.post("/checkout/", {
        idempotency_key: idempotencyKey.current,
        delivery_method: deliveryMethod,
        payment_method: paymentMethod,
        recipient_name: recipientName,
        delivery_location: deliveryLocation,
      });
      await queryClient.invalidateQueries({ queryKey: ["cart"] });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      await queryClient.invalidateQueries({ queryKey: ["buyer-overview"] });
      navigate(`/checkout/${data.reference}`, { replace: true });
    } catch (error) {
      const message = errorMessage(error);
      setPlacedError(message);
      toast.error(message);
    } finally {
      setPlacing(false);
    }
  };

  const selectedPayment = preview?.payment_methods.find((method) => method.id === paymentMethod);
  const selectedDelivery = cart.shipping_methods.find((method) => method.id === deliveryMethod);

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Simulated checkout</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            Complete your purchase
          </h1>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-semibold text-ink-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          {isAuthenticated ? "Account checkout" : "Guest checkout"} · no real money
        </div>
      </div>

      <ol className="mt-5 grid grid-cols-4 gap-1 rounded-2xl border border-ink-100 bg-white p-1.5">
        {STEPS.map(({ id, label, icon: Icon }) => (
          <li key={id} className="min-w-0">
            <button
              onClick={() => id < step && setStep(id)}
              className={`flex w-full items-center justify-center gap-1 rounded-xl px-1 py-2 text-[9px] font-bold transition sm:gap-1.5 sm:px-2 sm:text-xs ${
                step === id
                  ? "bg-ink-900 text-white"
                  : step > id
                    ? "bg-brand-50 text-brand-700"
                    : "text-ink-400"
              }`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] ${step > id ? "bg-brand-500 text-white" : step === id ? "bg-white/20" : "bg-ink-100"}`}>
                {step > id ? <Check className="h-3 w-3" /> : id}
              </span>
              <Icon className="hidden h-3.5 w-3.5 sm:block" />
              {label}
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_350px]">
        <div className="space-y-4">
          {step === 1 ? (
            <section className="card overflow-hidden">
              <div className="border-b border-ink-100 px-5 py-4">
                <h2 className="font-display text-lg font-bold">1 · Review your items</h2>
                <p className="mt-0.5 text-xs text-ink-500">Check quantities and variants before continuing.</p>
              </div>
              <div className="divide-y divide-ink-50">
                {cart.groups.map((group) => (
                  <div key={group.seller.id} className="p-4">
                    <div className="mb-2 flex items-center gap-2">
                      <Avatar name={group.seller.display_name} src={group.seller.avatar_url} size="xs" />
                      <p className="text-[11px] font-bold text-ink-700">{group.seller.display_name}</p>
                      <span className="chip">{group.items.length} item{group.items.length === 1 ? "" : "s"}</span>
                    </div>
                    <ul className="space-y-2">
                      {group.items.map((item) => (
                        <li key={item.id} className="flex items-center gap-3">
                          <ProductImage src={item.product.cover_image} alt={item.product.name} className="h-14 w-14 shrink-0 rounded-lg" />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-1 text-xs font-semibold text-ink-900">{item.product.name}</p>
                            <p className="text-[10px] text-ink-400">{item.variant ? item.variant.label : "Standard"} · Qty {item.quantity}</p>
                          </div>
                          <p className="text-xs font-bold text-ink-900">{money(item.line_total)}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="card p-5">
              <h2 className="font-display text-lg font-bold">2 · Simulated delivery</h2>
              <p className="mt-0.5 text-xs text-ink-500">
                Nothing will be shipped. These options only shape the fictional totals.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {cart.shipping_methods.map((method) => (
                  <button
                    key={method.id}
                    onClick={() => setDeliveryMethod(method.id)}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                      deliveryMethod === method.id
                        ? "border-brand-500 bg-brand-50/60"
                        : "border-ink-200 bg-white hover:border-ink-300"
                    }`}
                  >
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${deliveryMethod === method.id ? "bg-brand-500 text-white" : "bg-ink-50 text-ink-500"}`}>
                      <Truck className="h-4 w-4" />
                    </span>
                    <span className="flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-ink-900">{method.label}</span>
                        <span className="text-xs font-bold text-ink-900">{method.fee === 0 ? "Free" : money(method.fee)}</span>
                      </span>
                      <span className="mt-0.5 block text-[10px] text-ink-400">{method.eta} · simulated</span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="recipient" className="label">Fictional recipient name</label>
                  <input id="recipient" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} maxLength={100} className="input" placeholder="e.g. Alex Demo" />
                </div>
                <div>
                  <label htmlFor="location" className="label">Fictional delivery location</label>
                  <input id="location" value={deliveryLocation} onChange={(event) => setDeliveryLocation(event.target.value)} maxLength={200} className="input" placeholder="e.g. Fictional address, Jakarta" />
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-cream px-3 py-2 text-[10px] text-ink-500">
                <MapPin className="h-3.5 w-3.5 text-brand-500" />
                This address is never used for a real shipment.
              </div>
            </section>
          ) : null}

          {step === 3 ? (
            <section className="card p-5">
              <h2 className="font-display text-lg font-bold">3 · Simulated payment</h2>
              <p className="mt-0.5 text-xs text-ink-500">
                Choose a fictional payment method. Endorbit never collects card numbers,
                bank accounts, CVVs or OTPs.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {(preview?.payment_methods ?? [
                  { id: "demo", label: "Demo payment" },
                  { id: "ewallet", label: "Simulated e-wallet" },
                  { id: "bank_transfer", label: "Simulated bank transfer" },
                  { id: "cod", label: "Cash on delivery simulation" },
                ]).map((method) => {
                  const Icon = PAYMENT_ICONS[method.id] || Wallet;
                  return (
                    <button
                      key={method.id}
                      onClick={() => setPaymentMethod(method.id)}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                        paymentMethod === method.id
                          ? "border-brand-500 bg-brand-50/60"
                          : "border-ink-200 bg-white hover:border-ink-300"
                      }`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${paymentMethod === method.id ? "bg-brand-500 text-white" : "bg-ink-50 text-ink-500"}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span>
                        <span className="block text-xs font-bold text-ink-900">{method.label}</span>
                        <span className="mt-0.5 block text-[10px] text-ink-400">No credentials required</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4">
                <SimulationNotice compact text="No real payment method is charged. Do not enter any real financial information — the form never asks for it." />
              </div>
            </section>
          ) : null}

          {step === 4 ? (
            <section className="card p-5">
              <h2 className="font-display text-lg font-bold">4 · Confirm the simulation</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <ReviewRow icon={Truck} label="Delivery" value={`${selectedDelivery?.label ?? deliveryMethod} · ${selectedDelivery?.eta ?? ""}`} />
                <ReviewRow icon={CreditCard} label="Payment" value={selectedPayment?.label ?? "Simulated payment"} />
                <ReviewRow icon={MapPin} label="Recipient" value={recipientName} />
                <ReviewRow icon={MapPin} label="Location" value={deliveryLocation} />
              </div>
              <div className="mt-4 space-y-2 rounded-2xl bg-cream p-4">
                {cart.groups.map((group) => (
                  <div key={group.seller.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-ink-500">{group.seller.display_name} · {group.items.length} item(s)</span>
                    <span className="font-bold text-ink-900">{money(group.subtotal)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <SimulationNotice />
              </div>
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-ink-200 bg-white p-3.5 text-xs text-ink-600">
                <input type="checkbox" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-500" />
                <span>
                  I understand this is a simulation. No real payment will be made, no
                  shipment will occur, and the products are user-generated listings.
                </span>
              </label>
              {placedError ? (
                <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{placedError}</p>
              ) : null}
              <button onClick={placeOrder} disabled={placing || !understood} className="btn-primary mt-4 w-full">
                {placing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />}
                Place simulated order · {money(summary.grand_total)}
              </button>
            </section>
          ) : null}

          <div className="flex items-center justify-between gap-3">
            <button onClick={() => (step === 1 ? navigate("/cart") : setStep(step - 1))} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> {step === 1 ? "Back to cart" : "Back"}
            </button>
            {step < 4 ? (
              <button onClick={() => continueTo(step + 1)} className="btn-primary">
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>

        <aside className="lg:sticky lg:top-32">
          <div className="card p-5">
            <h2 className="font-display text-lg font-bold">Summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-ink-500"><dt>Subtotal</dt><dd className="font-semibold text-ink-900">{money(summary.subtotal)}</dd></div>
              <div className="flex justify-between text-ink-500"><dt>You save</dt><dd className="font-semibold text-emerald-600">{money(summary.discount_total)}</dd></div>
              <div className="flex justify-between text-ink-500"><dt>Simulated shipping</dt><dd className="font-semibold text-ink-900">{money(summary.shipping_total)}</dd></div>
              <div className="flex justify-between border-t border-ink-100 pt-3 text-base">
                <dt className="font-bold">Total</dt>
                <dd className="font-extrabold">{money(summary.grand_total)}</dd>
              </div>
            </dl>
            <div className="mt-3 flex items-center justify-between text-[10px] text-ink-400">
              <span>{summary.item_count} item(s)</span>
              <span>{summary.seller_count} seller order(s)</span>
            </div>
            <Link to="/cart" className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-bold text-ink-500 hover:text-brand-600">
              Edit cart
            </Link>
          </div>
          <div className="mt-3">
            <SimulationNotice compact />
          </div>
        </aside>
      </div>
    </div>
  );
}

function ReviewRow({ icon: Icon, label, value }: { icon: typeof Truck; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-ink-100 p-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wide text-ink-400">{label}</p>
        <p className="mt-0.5 text-xs font-semibold text-ink-800">{value || "—"}</p>
      </div>
    </div>
  );
}