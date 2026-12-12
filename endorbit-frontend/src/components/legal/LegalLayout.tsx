import type { ReactNode } from "react";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { SimulationNotice } from "../ui/SimulationNotice";

const LAST_UPDATED = "12 December 2026";

export function LegalLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="container-page py-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Endorbit
        </Link>

        <header className="mt-4 overflow-hidden rounded-3xl bg-ink-950 p-6 text-white sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-200">
            <ShieldCheck className="h-3 w-3" /> Endorbit legal
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-300">{subtitle}</p>
          <p className="mt-3 text-[10px] font-medium uppercase tracking-wide text-ink-400">
            Last updated: {LAST_UPDATED}
          </p>

          <nav
            aria-label="Legal documents"
            className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4"
          >
            {[
              ["/privacy", "Privacy Policy", ShieldCheck],
              ["/terms", "Terms of Service", FileText],
            ].map(([to, label, Icon]) => {
              const IconComponent = Icon as typeof ShieldCheck;
              return (
                <NavLink
                  key={to as string}
                  to={to as string}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                      isActive
                        ? "bg-white text-ink-900"
                        : "border border-white/15 bg-white/5 text-ink-200 hover:bg-white/10"
                    }`
                  }
                >
                  <IconComponent className="h-3.5 w-3.5" /> {label as string}
                </NavLink>
              );
            })}
          </nav>
        </header>

        <div className="mt-4">
          <SimulationNotice text="Endorbit is an educational e-commerce simulation. No real payments, financial transfers or physical shipments occur." />
        </div>

        <article className="card mt-4 px-5 py-6 sm:px-8 sm:py-8">
          <div className="legal-prose space-y-7">{children}</div>
        </article>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white px-4 py-3 text-[11px] text-ink-500">
          <p>
            This project is under{" "}
            <a
              href="https://nevatal.id"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-brand-600 hover:underline"
            >
              nevatal.id
            </a>{" "}
            for educational purposes.
          </p>
          <div className="flex gap-3 font-semibold">
            <Link to="/privacy" className="hover:text-brand-600">Privacy</Link>
            <Link to="/terms" className="hover:text-brand-600">Terms</Link>
            <Link to="/simulation-policy" className="hover:text-brand-600">Simulation policy</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h2 className="font-display text-lg font-bold tracking-tight text-ink-900">{title}</h2>
      <div className="space-y-2.5 text-[13px] leading-relaxed text-ink-600">{children}</div>
    </section>
  );
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-brand-400">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}