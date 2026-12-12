import { ArrowUpRight, FlaskConical, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { OrbitMark } from "./Logo";
import { useAuth } from "../../store/auth";

export function Footer() {
  const { isAuthenticated } = useAuth();
  return (
    <footer className="mt-16 border-t border-ink-100 bg-cream">
      <div className="container-page py-12">
        <div className="mb-10 overflow-hidden rounded-3xl bg-ink-900 px-6 py-8 text-white sm:px-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="eyebrow !text-brand-300">Community-driven commerce</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Anyone can open a shop here.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">
                Publish a listing in minutes, no registration required. Every order is a
                simulation — the marketplace is real, the money is not.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/sell" className="btn-primary">
                Start selling <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link to={isAuthenticated ? "/account" : "/register"} className="btn border border-white/20 text-white hover:bg-white/10">
                {isAuthenticated ? "My account" : "Create an account"}
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <OrbitMark className="h-9 w-9" />
              <span className="font-display text-xl font-extrabold">Endorbit</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-500">
              A public social e-commerce simulator. Create listings, shop from other
              people, and experience the full marketplace lifecycle without any real
              financial transaction.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="chip"><FlaskConical className="h-3 w-3" /> 100% simulated</span>
              <span className="chip"><ShieldCheck className="h-3 w-3" /> No card details</span>
              <span className="chip"><Users className="h-3 w-3" /> Guest friendly</span>
            </div>
          </div>
          <FooterColumn title="Marketplace" links={[
            ["Explore products", "/products"],
            ["Categories", "/products"],
            ["AI product assistant", "/ai"],
            ["Wishlist", "/wishlist"],
            ["Reviews", "/reviews"],
            ["Recently viewed", "/products"],
          ]} />
          <FooterColumn title="Selling" links={[
            ["Publish a listing", "/sell"],
            ["Seller dashboard", "/seller/dashboard"],
            ["Seller orders", "/seller/orders"],
            ["Analytics", "/seller/analytics"],
            ["Reports & safety", "/simulation-policy"],
          ]} />
          <FooterColumn title="Account" links={[
            ["My identity", "/account"],
            ["My orders", "/orders"],
            ["Notifications", "/notifications"],
            ["Sign in", "/login"],
            ["Register", "/register"],
            ["Privacy Policy", "/privacy"],
            ["Terms of Service", "/terms"],
          ]} />
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-ink-100 pt-6 text-[11px] leading-relaxed text-ink-400 sm:flex-row sm:items-start sm:justify-between">
          <p className="max-w-2xl">
            © {new Date().getFullYear()} Endorbit. A demonstration marketplace. No real money moves.
            {" "}This project is under{" "}
            <a
              href="https://nevatal.id"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-brand-600 underline decoration-brand-200 underline-offset-2 hover:text-brand-700"
            >
              nevatal.id
            </a>{" "}
            for educational purposes.
          </p>
          <div className="flex flex-wrap items-center gap-4 sm:justify-end">
            <Link to="/about" className="hover:text-ink-700">About</Link>
            <Link to="/privacy" className="hover:text-ink-700">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-ink-700">Terms of Service</Link>
            <Link to="/simulation-policy" className="hover:text-ink-700">Simulation policy</Link>
            <span className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3" /> Crafted for the community</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-400">{title}</h3>
      <ul className="mt-3 space-y-2.5">
        {links.map(([label, to]) => (
          <li key={label}>
            <Link to={to} className="text-sm font-medium text-ink-600 transition hover:text-brand-600">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}