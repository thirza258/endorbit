import type { ReactNode } from "react";
import { CheckCircle2, FlaskConical, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { OrbitMark } from "./Logo";

export function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="container-page py-6 sm:py-10">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-soft lg:grid-cols-[0.95fr_1.05fr]">
        <aside className="relative hidden overflow-hidden bg-ink-950 p-9 text-white lg:block">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-teal-500/10 blur-3xl" />
          <div className="relative flex h-full flex-col">
            <Link to="/" className="flex items-center gap-2.5">
              <OrbitMark className="h-10 w-10" />
              <span className="font-display text-xl font-extrabold">Endorbit</span>
            </Link>
            <div className="mt-12">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-300">The social marketplace simulator</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight">
                One shared marketplace.<br />Zero real transactions.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-300">
                Publish listings, shop from other people, and follow orders through a
                realistic lifecycle. No card details, no shipping, no risk.
              </p>
            </div>
            <ul className="mt-7 space-y-2.5">
              {[
                [CheckCircle2, "Guest checkout and guest selling"],
                [ShieldCheck, "Moderated, rate-limited marketplace"],
                [Sparkles, "AI-assisted discovery on live listings"],
              ].map(([Icon, label]) => {
                const IconComponent = Icon as typeof CheckCircle2;
                return (
                  <li key={label as string} className="flex items-center gap-2.5 text-xs text-ink-200">
                    <IconComponent className="h-4 w-4 text-emerald-400" /> {label as string}
                  </li>
                );
              })}
            </ul>
            <div className="mt-auto flex items-start gap-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-[10px] leading-relaxed text-ink-300">
              <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
              Endorbit is a simulation. Every order, payment and delivery is fictional.
            </div>
          </div>
        </aside>

        <main className="p-6 sm:p-9">
          <div className="mb-6 lg:hidden">
            <Link to="/" className="flex items-center gap-2">
              <OrbitMark className="h-9 w-9" />
              <span className="font-display text-lg font-extrabold">Endorbit</span>
            </Link>
          </div>
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink-900">{title}</h1>
          <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
          <div className="mt-6">{children}</div>
          <div className="mt-6 border-t border-ink-100 pt-4 text-xs text-ink-500">{footer}</div>
        </main>
      </div>
    </div>
  );
}