import { useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Store,
  UserRound,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth, useActorName } from "../../store/auth";
import { useCart, useCategories, useUnreadCount } from "../../lib/queries";
import { useUiStore } from "../../store/ui";
import { Avatar } from "../ui/Avatar";
import { Logo } from "./Logo";
import { CategoryIcon } from "../marketplace/CategoryIcon";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
    isActive ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-ink-50 hover:text-ink-900"
  }`;

export function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const { me, isAuthenticated, isAdmin, logout } = useAuth();
  const name = useActorName();
  const { data: categories } = useCategories();
  const { data: cart } = useCart();
  const { data: unread } = useUnreadCount();
  const mobileMenuOpen = useUiStore((state) => state.mobileMenuOpen);
  const setMobileMenu = useUiStore((state) => state.setMobileMenu);
  const [query, setQuery] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (location.pathname === "/products") setQuery(params.get("q") || "");
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    setMobileMenu(false);
    setAccountOpen(false);
  }, [location.pathname, setMobileMenu]);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    navigate(`/products${params.toString() ? `?${params}` : ""}`);
  };

  const cartCount = cart?.summary.item_count ?? me?.cart_count ?? 0;
  const unreadCount = unread?.unread_count ?? 0;

  return (
    <>
      <div className="bg-ink-950 text-ink-100">
        <div className="container-page flex h-8 items-center justify-between gap-4 text-[10px] font-medium tracking-wide">
          <p className="flex items-center gap-2 truncate">
            <span className="inline-flex h-1.5 w-1.5 rounded-full bg-brand-400" />
            Endorbit is a simulation — every price, order and delivery is fictional.
          </p>
          <div className="hidden items-center gap-4 sm:flex">
            <Link to="/about" className="hover:text-white">
              About
            </Link>
            <Link to="/simulation-policy" className="hover:text-white">
              Simulation policy
            </Link>
            <Link to="/ai" className="text-brand-300 hover:text-brand-200">
              AI product assistant
            </Link>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-50 border-b border-ink-100 bg-cream/95 backdrop-blur-xl">
        <div className="container-page flex h-[68px] items-center gap-3">
          <button
            className="btn-ghost -ml-2 p-2 md:hidden"
            onClick={() => setMobileMenu(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Logo />

          <form onSubmit={submitSearch} className="relative mx-2 hidden flex-1 md:block lg:mx-6">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search keyboards, cameras, books, sellers…"
              aria-label="Search the marketplace"
              className="h-11 w-full rounded-full border border-ink-200 bg-white pl-11 pr-28 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-ink-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-ink-800"
            >
              Search
            </button>
          </form>

          <nav className="hidden items-center gap-1 lg:flex">
            <NavLink to="/products" className={navLinkClass}>
              Explore
            </NavLink>
            <Link to="/ai" className="rounded-full px-3 py-1.5 text-xs font-semibold text-ink-600 hover:bg-ink-50">
              AI assistant
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            <Link
              to="/wishlist"
              className="relative hidden rounded-full p-2.5 text-ink-600 transition hover:bg-ink-50 hover:text-brand-600 sm:flex"
              aria-label="Wishlist"
            >
              <Heart className="h-5 w-5" />
            </Link>
            <Link
              to="/cart"
              className="relative rounded-full p-2.5 text-ink-600 transition hover:bg-ink-50 hover:text-brand-600"
              aria-label="Shopping cart"
            >
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[9px] font-bold text-white">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              ) : null}
            </Link>
            <Link
              to="/notifications"
              className="relative hidden rounded-full p-2.5 text-ink-600 transition hover:bg-ink-50 hover:text-brand-600 sm:flex"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 ? (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-cream" />
              ) : null}
            </Link>

            <Link to="/sell" className="btn-primary ml-1 hidden !px-4 !py-2 text-xs sm:inline-flex">
              <Store className="h-4 w-4" />
              Sell
            </Link>

            <div className="relative ml-1" ref={accountRef}>
              <button
                onClick={() => setAccountOpen((open) => !open)}
                className="flex items-center gap-1.5 rounded-full border border-ink-200 bg-white py-1 pl-1 pr-2.5 transition hover:border-ink-300"
                aria-expanded={accountOpen}
                aria-label="Account menu"
              >
                <Avatar name={name} src={me?.user?.avatar_url} size="xs" />
                <span className="hidden max-w-[90px] truncate text-xs font-semibold text-ink-700 sm:block">
                  {isAuthenticated ? name : "Guest"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-ink-400" />
              </button>

              {accountOpen ? (
                <div className="absolute right-0 mt-2 w-64 animate-fade-up overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-lift">
                  <div className="border-b border-ink-100 bg-cream/60 px-4 py-3">
                    <p className="text-sm font-bold text-ink-900">
                      {isAuthenticated ? name : me?.guest?.display_name || "Guest visitor"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      {isAuthenticated
                        ? me?.user?.email
                        : "Browsing with a temporary guest identity"}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <MenuLink to="/account" icon={UserRound} label="My identity" />
                    <MenuLink to="/orders" icon={Package} label="My orders" />
                    <MenuLink to="/wishlist" icon={Heart} label="Wishlist" />
                    <MenuLink to="/reviews" icon={MessageSquare} label="My reviews" />
                    <MenuLink to="/seller/dashboard" icon={LayoutDashboard} label="Seller dashboard" />
                    {isAdmin ? (
                      <MenuLink to="/moderation" icon={Settings} label="Admin moderation" />
                    ) : null}
                  </div>
                  <div className="border-t border-ink-100 p-1.5">
                    {isAuthenticated ? (
                      <button
                        onClick={async () => {
                          await logout();
                          navigate("/");
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-600 transition hover:bg-red-50 hover:text-red-700"
                      >
                        <LogOut className="h-4 w-4" /> Sign out
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5 p-1">
                        <Link to="/login" className="btn-secondary !px-2 !py-2 text-xs">
                          Sign in
                        </Link>
                        <Link to="/register" className="btn-primary !px-2 !py-2 text-xs">
                          Create account
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="border-t border-ink-100/80">
          <div className="container-page no-scrollbar flex h-10 items-center gap-1 overflow-x-auto text-xs">
            <NavLink to="/products" end className={navLinkClass}>
              All products
            </NavLink>
            {categories?.categories?.map((category) => (
              <NavLink
                key={category.id}
                to={`/category/${category.slug}`}
                className={navLinkClass}
              >
                <CategoryIcon slug={category.slug} className="mr-1.5 h-3.5 w-3.5" />
                {category.name}
              </NavLink>
            ))}
          </div>
        </div>

        <form onSubmit={submitSearch} className="container-page pb-3 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the simulated marketplace…"
              aria-label="Search the marketplace"
              className="h-10 w-full rounded-full border border-ink-200 bg-white pl-10 pr-4 text-sm focus:border-brand-400 focus:outline-none"
            />
          </div>
        </form>
      </header>

      {mobileMenuOpen ? <MobileMenu isAuthenticated={isAuthenticated} onClose={() => setMobileMenu(false)} /> : null}
    </>
  );
}

function MenuLink({
  to,
  icon: Icon,
  label,
}: {
  to: string;
  icon: typeof UserRound;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-600 transition hover:bg-ink-50 hover:text-ink-900"
    >
      <Icon className="h-4 w-4" /> {label}
    </Link>
  );
}

function MobileMenu({
  isAuthenticated,
  onClose,
}: {
  isAuthenticated: boolean;
  onClose: () => void;
}) {
  const { categories } = useCategories().data ?? { categories: [] };
  const { me } = useAuth();
  return (
    <div className="fixed inset-0 z-[60] flex md:hidden">
      <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-[86%] max-w-sm animate-fade-up flex-col overflow-y-auto bg-cream p-5">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <button onClick={onClose} className="btn-ghost p-2" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mb-4 rounded-2xl bg-ink-900 p-4 text-white">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-300">
            {isAuthenticated ? "Signed in" : "Guest mode"}
          </p>
          <p className="mt-1 font-display text-lg font-bold">
            {me?.user?.display_name || me?.guest?.display_name || "Welcome"}
          </p>
          <p className="mt-1 text-xs text-ink-300">
            {isAuthenticated
              ? "Your guest activity has been migrated to this account."
              : "Browse, sell and check out without registering."}
          </p>
        </div>
        <nav className="space-y-1">
          {[
            ["/products", "Explore marketplace"],
            ["/sell", "Publish a listing"],
            ["/seller/dashboard", "Seller dashboard"],
            ["/orders", "My orders"],
            ["/wishlist", "Wishlist"],
            ["/reviews", "My reviews"],
            ["/notifications", "Notifications"],
            ["/account", "My identity"],
            ["/ai", "AI product assistant"],
          ].map(([to, label]) => (
            <Link
              key={to}
              to={to}
              onClick={onClose}
              className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-700 hover:bg-white"
            >
              {label}
              <ChevronDown className="h-4 w-4 -rotate-90 text-ink-300" />
            </Link>
          ))}
        </nav>
        <div className="mt-6 border-t border-ink-100 pt-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-400">
            Categories
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/category/${category.slug}`}
                onClick={onClose}
                className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-ink-600"
              >
                <CategoryIcon slug={category.slug} className="mr-1 h-3 w-3" /> {category.name}
              </Link>
            ))}
          </div>
        </div>
        <div className="mt-auto pt-6">
          {!isAuthenticated ? (
            <div className="grid grid-cols-2 gap-2">
              <Link to="/login" onClick={onClose} className="btn-secondary">
                Sign in
              </Link>
              <Link to="/register" onClick={onClose} className="btn-primary">
                Register
              </Link>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}