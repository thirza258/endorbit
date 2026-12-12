import { Home, Search, ShoppingBag, Store, UserRound } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useCart } from "../../lib/queries";
import { useAuth } from "../../store/auth";

const items = [
  { to: "/", label: "Home", icon: Home, match: (path: string) => path === "/" },
  {
    to: "/products",
    label: "Explore",
    icon: Search,
    match: (path: string) => path.startsWith("/products") || path.startsWith("/category"),
  },
  { to: "/sell", label: "Sell", icon: Store, match: (path: string) => path === "/sell", accent: true },
  {
    to: "/cart",
    label: "Cart",
    icon: ShoppingBag,
    match: (path: string) => path === "/cart" || path.startsWith("/checkout"),
  },
  {
    to: "/account",
    label: "Account",
    icon: UserRound,
    match: (path: string) => ["/account", "/orders", "/login", "/register"].some((prefix) => path.startsWith(prefix)),
  },
];

export function BottomNav() {
  const location = useLocation();
  const { data: cart } = useCart();
  const { isAuthenticated } = useAuth();
  const cartCount = cart?.summary.item_count ?? 0;

  // Checkout is a focused flow: keep the mobile bottom nav out of the way so it
  // cannot obscure the order summary or invite accidental navigation.
  if (location.pathname.startsWith("/checkout")) return null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="grid grid-cols-5">
        {items.map(({ to, label, icon: Icon, match, accent }) => {
          const active = match(location.pathname);
          if (accent) {
            return (
              <Link key={to} to={to} className="flex flex-col items-center justify-center py-2">
                <span className={`flex h-9 w-9 items-center justify-center rounded-full shadow-sm ${active ? "bg-brand-600" : "bg-brand-500"} text-white`}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="mt-0.5 text-[9px] font-bold text-brand-600">{label}</span>
              </Link>
            );
          }
          return (
            <Link
              key={to}
              to={label === "Account" && !isAuthenticated ? "/account" : to}
              className={`relative flex flex-col items-center justify-center py-2.5 ${
                active ? "text-brand-600" : "text-ink-400"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="mt-0.5 text-[9px] font-bold">{label}</span>
              {label === "Cart" && cartCount > 0 ? (
                <span className="absolute right-4 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[8px] font-bold text-white">
                  {cartCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}