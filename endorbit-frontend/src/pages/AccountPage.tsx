import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  CalendarDays,
  Heart,
  LogIn,
  MessageSquare,
  LogOut,
  Mail,
  Package,
  Save,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  UserRound,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../store/auth";
import { useBuyerOverview } from "../lib/queries";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { dateLabel } from "../lib/format";
import { Avatar } from "../components/ui/Avatar";
import { SimulationNotice } from "../components/ui/SimulationNotice";
import { Spinner } from "../components/ui/Spinner";
import { RecentlyViewed } from "../components/product/RecentlyViewed";

export default function AccountPage() {
  const { me, loading, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: overview } = useBuyerOverview();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (me?.user) {
      setDisplayName(me.user.display_name || "");
      setBio(me.user.bio || "");
      setAvatarUrl(me.user.avatar_url || "");
    }
  }, [me?.user]);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.patch("/auth/profile/", {
        display_name: displayName,
        bio,
        avatar_url: avatarUrl,
      });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Profile updated.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container-page flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-500" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="container-page py-6 sm:py-8">
        <div className="mx-auto max-w-3xl">
          <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white sm:p-9">
            <div className="pointer-events-none absolute -right-14 -top-16 h-52 w-52 rounded-full bg-brand-500/25 blur-3xl" />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-200">
                <UserRound className="h-3 w-3" /> Guest identity
              </span>
              <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                {me?.guest?.display_name || "Guest visitor"}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-300">
                You are browsing with a secure, temporary identity. No email or password
                required — but everything you do is remembered on this browser.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-[10px] text-ink-300">
                <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" /> Created {dateLabel(me?.guest?.created_at)}</span>
                <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-emerald-400" /> HttpOnly session cookie</span>
                <span className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3 text-brand-300" /> {me?.guest?.migrated ? "Activity migrated to an account" : "Guest-owned listings enabled"}</span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to="/register" className="btn-primary">Keep this identity permanently <BadgeCheck className="h-4 w-4" /></Link>
                <Link to="/login" className="btn border border-white/20 text-white hover:bg-white/10"><LogIn className="h-4 w-4" /> Sign in</Link>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [Package, "Orders", overview?.orders ?? 0],
              [ShoppingBag, "Cart items", overview?.cart_items ?? 0],
              [Heart, "Wishlist", overview?.wishlist ?? 0],
              [Store, "Reviews", overview?.reviews ?? 0],
            ].map(([Icon, label, value]) => {
              const IconComponent = Icon as typeof Package;
              return (
                <div key={label as string} className="card p-4">
                  <IconComponent className="h-4 w-4 text-brand-500" />
                  <p className="mt-2 text-lg font-extrabold text-ink-900">{value as number}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">{label as string}</p>
                </div>
              );
            })}
          </div>

          <div className="card mt-4 p-5">
            <h2 className="font-display text-base font-bold">What your guest identity holds</h2>
            <ul className="mt-3 grid gap-2 text-xs text-ink-600 sm:grid-cols-2">
              {[
                "Products you publish and manage",
                "Your shopping cart and wishlist",
                "Simulated orders and their history",
                "Verified reviews after delivery",
                "In-app notifications",
                "Seller dashboard and analytics",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2 rounded-xl bg-cream px-3 py-2">
                  <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" /> {item}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[10px] leading-relaxed text-ink-400">
              Registering carries all of this over automatically. The migration is verified
              through your original guest session — never a browser fingerprint.
            </p>
          </div>

          <div className="mt-4"><SimulationNotice compact /></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Your identity</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">My account</h1>
          <p className="mt-1 text-sm text-ink-500">Manage your public profile and review your marketplace activity.</p>
        </div>
        <button
          onClick={async () => {
            await logout();
            navigate("/");
            toast.info("Signed out. A new guest identity was created for this browser.");
          }}
          className="btn-secondary"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="flex flex-col gap-4 bg-gradient-to-r from-ink-900 to-ink-800 p-5 text-white sm:flex-row sm:items-center">
              <Avatar name={me?.user?.display_name} src={me?.user?.avatar_url} size="lg" className="ring-4 ring-white/15" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-extrabold">{me?.user?.display_name}</h2>
                  <BadgeCheck className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-0.5 text-xs text-ink-300">@{me?.user?.username}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[10px] text-ink-300"><Mail className="h-3 w-3" /> {me?.user?.email}</p>
              </div>
              <div className="text-right text-[10px] text-ink-300">
                <p className="font-bold text-white">{me?.user?.is_staff ? "Administrator" : "Community member"}</p>
                <p className="mt-0.5">joined {dateLabel(me?.user?.joined_at)}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 divide-x divide-ink-100 sm:grid-cols-4">
              {[
                ["Orders", overview?.orders ?? 0],
                ["Active", overview?.pending_orders ?? 0],
                ["Completed", overview?.completed_orders ?? 0],
                ["Reviews", overview?.reviews ?? 0],
              ].map(([label, value]) => (
                <div key={label as string} className="px-4 py-3 text-center">
                  <p className="text-base font-extrabold text-ink-900">{value as number}</p>
                  <p className="text-[9px] font-bold uppercase tracking-wide text-ink-400">{label as string}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-base font-bold">Public profile</h2>
            <p className="mt-0.5 text-[11px] text-ink-400">Your display name and avatar appear on listings, reviews and seller pages. Your email is private.</p>
            <form onSubmit={saveProfile} className="mt-4 space-y-3">
              <div>
                <label htmlFor="display-name" className="label">Display name</label>
                <input id="display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} className="input" />
              </div>
              <div>
                <label htmlFor="bio" className="label">Short biography</label>
                <textarea id="bio" value={bio} onChange={(event) => setBio(event.target.value)} rows={3} maxLength={500} className="input resize-none" placeholder="Tell buyers a little about what you sell." />
              </div>
              <div>
                <label htmlFor="avatar" className="label">Avatar image URL (optional)</label>
                <input id="avatar" value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} className="input" placeholder="https://…" />
              </div>
              <div className="flex items-center gap-2">
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Save profile
                </button>
                <span className="text-[10px] text-ink-400">Changes update your seller storefront too.</span>
              </div>
            </form>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-base font-bold">Guest identity on this browser</h2>
            {me?.guest ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream p-3">
                <div>
                  <p className="text-xs font-bold text-ink-900">{me.guest.display_name}</p>
                  <p className="text-[10px] text-ink-400">
                    created {dateLabel(me.guest.created_at)} · {me.guest.migrated ? "activity migrated to this account" : "linked to this browser"}
                  </p>
                </div>
                <span className="chip"><ShieldCheck className="h-3 w-3" /> Protected cookie</span>
              </div>
            ) : (
              <p className="mt-2 text-xs text-ink-500">No guest identity is linked to this browser session.</p>
            )}
            <p className="mt-2 text-[10px] leading-relaxed text-ink-400">
              Guest identities are random server-side sessions. Endorbit never derives them
              from a device fingerprint and never shows the underlying identifier publicly.
            </p>
          </section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-32">
          <div className="card p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Quick links</p>
            <div className="mt-2 space-y-1">
              {[
                ["/orders", Package, "My orders"],
                ["/sell", Store, "Publish a listing"],
                ["/seller/dashboard", Store, "Seller dashboard"],
                ["/wishlist", Heart, "Wishlist"],
                ["/reviews", MessageSquare, "My reviews"],
                ["/notifications", Sparkles, "Notifications"],
                ...(me?.user?.is_staff ? [["/moderation", ShieldCheck, "Admin moderation"]] : []),
              ].map(([to, Icon, label]) => {
                const IconComponent = Icon as typeof Package;
                return (
                  <Link key={to as string} to={to as string} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink-600 hover:bg-cream">
                    <IconComponent className="h-4 w-4 text-brand-500" /> {label as string}
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="card p-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Simulated spend</p>
            <p className="mt-1 font-display text-xl font-extrabold text-ink-900">
              Rp{(overview?.simulated_spend ?? 0).toLocaleString("id-ID")}
            </p>
            <p className="mt-1 text-[10px] text-ink-400">Not a real financial total. No money has moved.</p>
          </div>
          <SimulationNotice compact />
        </aside>
      </div>

      <RecentlyViewed limit={5} />
    </div>
  );
}