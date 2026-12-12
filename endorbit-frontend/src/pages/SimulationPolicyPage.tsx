import { AlertTriangle, Bell, Cookie, CreditCard, Database, Flag, FlaskConical, Package, ShieldCheck, Truck, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { SimulationNotice } from "../components/ui/SimulationNotice";

const SECTIONS = [
  {
    icon: CreditCard,
    title: "No real payments",
    body:
      "Endorbit does not process money. Payment methods such as “Simulated e-wallet” or “Demo payment” are labels used to shape a fictional checkout. The platform never asks for card numbers, CVVs, bank account details, OTPs or wallet credentials. Any attempt to submit those fields is rejected by the API.",
  },
  {
    icon: Truck,
    title: "No real shipments",
    body:
      "Delivery methods and delivery addresses are fictional. Nothing is dispatched, and no third-party logistics provider is involved. The statuses “Shipped (simulated)” and “Delivered (simulated)” describe an in-app story, not physical events.",
  },
  {
    icon: Package,
    title: "User-generated listings",
    body:
      "Every product is published by a visitor. Endorbit does not verify ownership, authenticity, legality or condition. Listings, stock and prices may be inaccurate. Use the report action if something appears prohibited, misleading or offensive; moderators can hide or remove listings.",
  },
  {
    icon: UserRound,
    title: "Guest identity & privacy",
    body:
      "Guests receive a random server-side session referenced by an HttpOnly cookie. The identifier is never derived from a device fingerprint and is not shown publicly. It holds your cart, listings, orders, wishlist, reviews and notifications. Registering migrates that activity after the guest session is verified. You can clear it by clearing browser cookies.",
  },
  {
    icon: Database,
    title: "What we store",
    body:
      "The simulation stores listing content, cart contents, order snapshots, status history, reviews, notifications, moderation reports and audit events. Order items keep a snapshot of product names, prices, variants and sellers so historical records survive listing edits or deletion. Payment records contain only a fictional method and amount.",
  },
  {
    icon: ShieldCheck,
    title: "Safety & moderation",
    body:
      "Guest listings, checkout attempts, reports and reviews are rate limited. Suspicious activity can trigger restrictions. Administrators can hide listings, suspend guest identities or accounts, resolve reports and add categories. Every moderation action is recorded in an audit log.",
  },
  {
    icon: Flag,
    title: "Reporting",
    body:
      "Any visitor can report a listing. Reports go to the moderation queue and are never shown publicly. Abuse of reporting can itself be restricted. You cannot report your own listing.",
  },
  {
    icon: Bell,
    title: "Notifications",
    body:
      "In-app notifications are tied to your guest or account identity. No real email, SMS or push notification is sent in this simulation. Notifications may include order events, reviews, favourites, moderation outcomes and low-stock warnings.",
  },
  {
    icon: Cookie,
    title: "Cookies used",
    body:
      "Two first-party cookies are used: an HttpOnly guest-session cookie and a CSRF token cookie used by the frontend to protect state-changing requests. Registered sessions use Django's standard session cookie. No advertising or cross-site tracking cookies are used.",
  },
  {
    icon: FlaskConical,
    title: "No warranty",
    body:
      "Endorbit is a demonstration platform. It is provided as-is. Simulated totals, ratings, sales counts and analytics are illustrative and must not be relied on for financial, commercial or legal decisions.",
  },
];

export default function SimulationPolicyPage() {
  return (
    <div className="container-page py-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-cream p-6 sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-800">
            <AlertTriangle className="h-3 w-3" /> Simulation policy
          </span>
          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
            Nothing on Endorbit is real commerce.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
            Endorbit exists to explore the experience of a shared marketplace: discovery,
            listing creation, checkout, fulfilment and reviews. It is not a shop, a payment
            processor, a delivery service or a financial record. This page explains exactly
            what that means.
          </p>
        </div>

        <div className="mt-4"><SimulationNotice /></div>

        <div className="mt-6 space-y-3">
          {SECTIONS.map(({ icon: Icon, title, body }) => (
            <section key={title} className="card flex gap-3 p-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-ink-900">{title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">{body}</p>
              </div>
            </section>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-ink-100 bg-white p-5 text-center">
          <p className="text-xs text-ink-500">
            By using Endorbit you acknowledge that all products, prices, orders, payments and
            deliveries are simulated and that listings are user-generated.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Link to="/about" className="btn-secondary btn-sm">About Endorbit</Link>
            <Link to="/products" className="btn-primary btn-sm">Explore the marketplace</Link>
          </div>
        </div>
      </div>
    </div>
  );
}