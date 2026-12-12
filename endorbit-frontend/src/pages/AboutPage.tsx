import {
  ArrowRight,
  Bot,
  FlaskConical,
  HeartHandshake,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { SimulationNotice } from "../components/ui/SimulationNotice";

const STEPS = [
  {
    icon: Store,
    title: "Publish a listing",
    text: "Guests and registered members can add products with images, variants, stock and pricing. No registration wall.",
  },
  {
    icon: ShoppingBag,
    title: "Discover and cart",
    text: "Browse a shared catalogue, filter by price and condition, save favourites, and build a multi-seller cart.",
  },
  {
    icon: PackageCheck,
    title: "Simulated checkout",
    text: "Choose fictional delivery and payment methods. The backend reserves inventory atomically and creates seller orders.",
  },
  {
    icon: HeartHandshake,
    title: "Manage and review",
    text: "Sellers move orders through a realistic lifecycle. Buyers track them, cancel eligible ones, and leave verified reviews.",
  },
];

export default function AboutPage() {
  return (
    <div className="container-page py-6 sm:py-10">
      <section className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-teal-500/10 blur-3xl" />
        <div className="relative max-w-3xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-300">About Endorbit</p>
          <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            A shared marketplace where commerce is the simulation.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-ink-300 sm:text-base">
            Endorbit is a public, community-driven e-commerce simulator. Anyone can publish
            a product, anyone can discover it, and anyone can complete a realistic checkout —
            all without a real payment, a real shipment, or a registration barrier.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/products" className="btn-primary">Explore the marketplace <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/sell" className="btn border border-white/20 text-white hover:bg-white/10">Publish a listing</Link>
          </div>
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          [Users, "Public first", "Access is immediate. Guests can browse, sell, cart and check out."],
          [FlaskConical, "Simulation by design", "No real payments, bank data, shipping or financial transfers exist."],
          [HeartHandshake, "Community supplied", "Every listing comes from a visitor. The catalogue is the community."],
        ].map(([Icon, title, text]) => {
          const IconComponent = Icon as typeof Users;
          return (
            <div key={title as string} className="card p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                <IconComponent className="h-5 w-5" />
              </span>
              <h2 className="mt-3 font-display text-base font-bold text-ink-900">{title as string}</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-500">{text as string}</p>
            </div>
          );
        })}
      </section>

      <section className="mt-12">
        <p className="eyebrow">The full loop</p>
        <h2 className="section-title mt-1">How Endorbit works</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <div key={title} className="relative card p-5">
              <span className="absolute right-4 top-4 font-display text-3xl font-extrabold text-ink-100">0{index + 1}</span>
              <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-ink-900 text-white">
                <Icon className="h-4 w-4" />
              </span>
              <h3 className="relative mt-3 font-display text-sm font-bold text-ink-900">{title}</h3>
              <p className="relative mt-1 text-[11px] leading-relaxed text-ink-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="card p-6">
          <p className="eyebrow">Product principles</p>
          <h2 className="mt-1 font-display text-xl font-bold">Designed to feel real, built to stay safe</h2>
          <div className="mt-4 space-y-3">
            {[
              [ShieldCheck, "Zero real financial transactions", "No payment credentials are requested, stored or processed. Payment methods are fictional labels."],
              [Users, "Guest-friendly by default", "A secure random guest session powers listings, carts, orders and reviews. Registration is optional."],
              [Sparkles, "AI that respects the catalogue", "The assistant reads live listings; it never invents products or changes prices and inventory."],
              [Bot, "Transparent automation", "Simulated statuses, delivery options and totals are labelled throughout the interface."],
            ].map(([Icon, title, text]) => {
              const IconComponent = Icon as typeof ShieldCheck;
              return (
                <div key={title as string} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                    <IconComponent className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-ink-900">{title as string}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">{text as string}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <SimulationNotice />
          <div className="card p-5">
            <h2 className="font-display text-base font-bold">Built with</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {["Django", "Django REST Framework", "PostgreSQL-ready", "FAISS", "LangChain", "React", "TypeScript", "Tailwind CSS", "TanStack Query", "Zustand", "Recharts"].map((tech) => (
                <span key={tech} className="chip">{tech}</span>
              ))}
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-ink-400">
              The repository ships as a production-shaped full-stack demonstration. The AI
              layer is optional and uses live marketplace retrieval before any explanation.
            </p>
          </div>
          <div className="card p-5">
            <h2 className="font-display text-base font-bold">Questions</h2>
            <div className="mt-2 space-y-2 text-xs">
              <details className="rounded-xl bg-cream px-3 py-2">
                <summary className="cursor-pointer font-semibold text-ink-700">Do I need an account?</summary>
                <p className="mt-1 text-[11px] text-ink-500">No. Guests can browse, publish listings, cart, check out and review. An account makes the identity portable.</p>
              </details>
              <details className="rounded-xl bg-cream px-3 py-2">
                <summary className="cursor-pointer font-semibold text-ink-700">Is any money involved?</summary>
                <p className="mt-1 text-[11px] text-ink-500">No. Prices, discounts, payments and shipping are fictional. Endorbit never collects card, bank or OTP data.</p>
              </details>
              <details className="rounded-xl bg-cream px-3 py-2">
                <summary className="cursor-pointer font-semibold text-ink-700">Who owns the listings?</summary>
                <p className="mt-1 text-[11px] text-ink-500">Each listing belongs to the guest identity or account that created it. Only the owner can edit it, and sellers cannot buy their own products.</p>
              </details>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-12 rounded-3xl border border-ink-100 bg-gradient-to-br from-brand-50 via-white to-cream p-6 text-center sm:p-10">
        <p className="eyebrow">Ready to participate?</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Open a shop. Fill a cart. Simulate the whole thing.</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink-500">No registration wall, no real payment, no shipping. Just a shared marketplace built by its visitors.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link to="/sell" className="btn-primary">Start selling</Link>
          <Link to="/products" className="btn-secondary">Explore products</Link>
          <Link to="/simulation-policy" className="btn-ghost">Read the simulation policy</Link>
        </div>
      </section>
    </div>
  );
}