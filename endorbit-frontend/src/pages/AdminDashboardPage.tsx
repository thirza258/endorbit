import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  ChevronRight,
  EyeOff,
  Flag,
  FolderTree,
  History,
  LayoutDashboard,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../store/auth";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { dateTimeLabel, money, relativeTime } from "../lib/format";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Spinner } from "../components/ui/Spinner";
import { Modal } from "../components/ui/Modal";
import { Avatar } from "../components/ui/Avatar";
import { CategoryIcon } from "../components/marketplace/CategoryIcon";
import type {
  AdminIdentity,
  AdminReport,
  AdminStats,
  AdminTransaction,
  FlatCategory,
  Product,
  SellerMini,
} from "../types";

interface AdminProduct extends Omit<Product, "seller"> {
  report_count: number;
  seller: SellerMini & { is_suspended: boolean };
}

interface AuditEntry {
  id: number;
  action: string;
  target_type: string;
  target_id: string;
  actor: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

const TABS = [
  ["overview", "Overview", LayoutDashboard],
  ["products", "Products", Package],
  ["reports", "Reports", Flag],
  ["identities", "Identities", Users],
  ["categories", "Categories", FolderTree],
  ["transactions", "Transactions", Wallet],
  ["audit", "Audit log", History],
] as const;

export default function AdminDashboardPage() {
  const { isAdmin, loading } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("overview");

  if (loading) {
    return <div className="container-page flex min-h-[50vh] items-center justify-center"><Spinner className="h-8 w-8 text-brand-500" /></div>;
  }

  if (!isAdmin) {
    return (
      <div className="container-page py-20 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-ink-300" />
        <h1 className="mt-3 font-display text-2xl font-bold">Administrator access required</h1>
        <p className="mt-2 text-sm text-ink-500">This dashboard uses staff authentication and role-based access control.</p>
        <Link to="/login?next=/moderation" className="btn-primary mt-6">Sign in as an administrator</Link>
        <p className="mt-3 text-[10px] text-ink-400">Seeded local admin: admin / EndorbitAdmin123!</p>
      </div>
    );
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Staff only</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Admin moderation</h1>
          <p className="mt-1 text-sm text-ink-500">Review listings, resolve reports, manage categories and monitor simulated activity.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" /> Staff session
        </span>
      </div>

      <div className="no-scrollbar mt-5 flex gap-1 overflow-x-auto rounded-full border border-ink-100 bg-white p-1">
        {TABS.map(([value, label, Icon]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              tab === value ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-50"
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab === "overview" ? <OverviewTab /> : null}
        {tab === "products" ? <ProductsTab /> : null}
        {tab === "reports" ? <ReportsTab /> : null}
        {tab === "identities" ? <IdentitiesTab /> : null}
        {tab === "categories" ? <CategoriesTab /> : null}
        {tab === "transactions" ? <TransactionsTab /> : null}
        {tab === "audit" ? <AuditTab /> : null}
      </div>
    </div>
  );
}

function useAdminQuery<T>(key: string, url: string, enabled = true) {
  return useQuery<T>({
    queryKey: ["admin", key],
    queryFn: async () => (await api.get(url)).data,
    enabled,
  });
}

function OverviewTab() {
  const stats = useAdminQuery<AdminStats>("stats", "/admin/stats/");
  const reports = useAdminQuery<{ results: AdminReport[] }>("pending-reports", "/admin/reports/?status=pending", true);
  const audit = useAdminQuery<{ results: AuditEntry[] }>("audit-overview", "/admin/audit-log/", true);

  if (stats.isLoading) return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((index) => <div key={index} className="skeleton h-28" />)}</div>;
  const data = stats.data;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [Users, "Identities", data.users + data.guests, `${data.users} users · ${data.guests} guests`, "bg-brand-50 text-brand-600"],
          [Package, "Listings", data.products, `${data.published_products} published`, "bg-ink-50 text-ink-600"],
          [Store, "Simulated orders", data.orders, `${data.pending_orders} pending`, "bg-emerald-50 text-emerald-600"],
          [Wallet, "Simulated GMV", money(data.simulated_gmv), "Fictional value", "bg-amber-50 text-amber-600"],
        ].map(([Icon, label, value, hint, tone]) => {
          const IconComponent = Icon as typeof Users;
          return (
            <div key={label as string} className="card p-4">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full ${tone as string}`}><IconComponent className="h-4 w-4" /></span>
              <p className="mt-3 font-display text-xl font-extrabold leading-none text-ink-900">{value as string}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink-400">{label as string}</p>
              <p className="mt-0.5 text-[10px] text-ink-400">{hint as string}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Pending reports", data.pending_reports],
          ["Checkouts", data.checkouts],
          ["Reviews", data.reviews],
          ["Categories", data.categories],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-2xl border border-ink-100 bg-white px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">{label as string}</p>
            <p className="mt-1 text-lg font-extrabold text-ink-900">{value as number}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <h2 className="font-display text-sm font-bold">Reports awaiting review</h2>
            <span className="chip">{reports.data?.results.length ?? 0}</span>
          </div>
          <div className="divide-y divide-ink-50">
            {(reports.data?.results ?? []).slice(0, 5).map((report) => (
              <div key={report.id} className="flex items-center gap-3 px-4 py-3">
                <Flag className="h-4 w-4 shrink-0 text-amber-500" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-ink-900">{report.product_name}</p>
                  <p className="text-[10px] text-ink-400">{report.reason_label} · {report.seller_name} · {relativeTime(report.created_at)}</p>
                </div>
                <StatusBadge status={report.status} label={report.status_label} />
              </div>
            ))}
            {!reports.data?.results.length ? <p className="px-4 py-8 text-center text-xs text-ink-400">The moderation queue is clear.</p> : null}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <h2 className="font-display text-sm font-bold">Recent audit events</h2>
            <span className="chip">Immutable</span>
          </div>
          <div className="divide-y divide-ink-50">
            {(audit.data?.results ?? []).slice(0, 5).map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-3">
                <History className="h-4 w-4 shrink-0 text-ink-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink-800">{entry.action}</p>
                  <p className="text-[10px] text-ink-400">{entry.actor} · {entry.target_type} {entry.target_id} · {relativeTime(entry.created_at)}</p>
                </div>
              </div>
            ))}
            {!audit.data?.results.length ? <p className="px-4 py-8 text-center text-xs text-ink-400">No audit events yet.</p> : null}
          </div>
        </section>
      </div>
      <p className="text-center text-[10px] text-ink-400">All monetary values are simulated. No real financial transaction occurs on Endorbit.</p>
    </div>
  );
}

function ProductsTab() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reportedOnly, setReportedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<number | null>(null);
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (statusFilter) params.set("status", statusFilter);
  if (reportedOnly) params.set("reported", "1");
  params.set("page", String(page));
  const { data, isLoading, refetch } = useAdminQuery<{ count: number; results: AdminProduct[] }>(`products?${params.toString()}`, `/admin/products/?${params}`, true);

  const act = async (productId: number, action: string) => {
    setBusy(productId);
    try {
      await api.post(`/admin/products/${productId}/action/`, { action, note: "" });
      toast.success(`Moderation action “${action}” applied.`);
      refetch();
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={(event) => { event.preventDefault(); setPage(1); refetch(); }} className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products or sellers" className="h-9 w-full rounded-full border border-ink-200 bg-white pl-9 pr-3 text-xs focus:border-brand-400 focus:outline-none" />
        </form>
        <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} className="h-9 rounded-full border border-ink-200 bg-white px-3 text-xs font-semibold">
          <option value="">All statuses</option>
          {["published", "draft", "paused", "archived"].map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
        <button onClick={() => setReportedOnly((value) => !value)} className={`btn btn-sm ${reportedOnly ? "bg-amber-100 text-amber-800" : "btn-secondary"}`}>
          <Flag className="h-3 w-3" /> Reported only
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-ink-100 bg-cream/60 text-[10px] uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-4 py-2.5 font-bold">Listing</th>
                <th className="px-4 py-2.5 font-bold">Seller</th>
                <th className="px-4 py-2.5 text-right font-bold">Price</th>
                <th className="px-4 py-2.5 text-center font-bold">Status</th>
                <th className="px-4 py-2.5 text-center font-bold">Reports</th>
                <th className="px-4 py-2.5 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center"><Spinner className="mx-auto h-5 w-5 text-brand-500" /></td></tr>
              ) : data?.results.length ? (
                data.results.map((product) => (
                  <tr key={product.id} className="border-b border-ink-50 last:border-0 align-middle">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        {product.cover_image ? <img src={product.cover_image} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <div className="h-9 w-9 rounded-lg bg-ink-50" />}
                        <div className="min-w-0">
                          <Link to={`/products/${product.slug}`} className="line-clamp-1 font-semibold text-ink-800 hover:text-brand-600">{product.name}</Link>
                          <p className="text-[9px] text-ink-400">{product.category.name} · {product.views_count} views</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-[11px] text-ink-600">
                      {product.seller.display_name}
                      {product.seller.is_suspended ? <span className="ml-1 text-red-600">(suspended)</span> : null}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-ink-800">{money(product.price)}</td>
                    <td className="px-4 py-2.5 text-center"><StatusBadge status={product.status} /></td>
                    <td className={`px-4 py-2.5 text-center font-bold ${product.report_count ? "text-red-600" : "text-ink-300"}`}>{product.report_count}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap justify-end gap-1">
                        {product.status === "published" ? (
                          <button onClick={() => act(product.id, "hide")} disabled={busy === product.id} className="btn-secondary btn-sm" title="Hide"><EyeOff className="h-3 w-3" /></button>
                        ) : (
                          <button onClick={() => act(product.id, "restore")} disabled={busy === product.id} className="btn-secondary btn-sm" title="Restore"><RotateCcw className="h-3 w-3" /></button>
                        )}
                        <button onClick={() => act(product.id, "feature")} disabled={busy === product.id} className="btn-secondary btn-sm" title="Toggle featured"><Sparkles className="h-3 w-3" /></button>
                        <button onClick={() => act(product.id, "remove")} disabled={busy === product.id} className="btn-danger btn-sm" title="Remove"><Ban className="h-3 w-3" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-xs text-ink-400">No products match those filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {data ? <AdminPager page={page} total={data.count} pageSize={20} onChange={setPage} /> : null}
    </div>
  );
}

function ReportsTab() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("pending");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<{ report: AdminReport; status: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, isLoading, refetch } = useAdminQuery<{ count: number; results: AdminReport[] }>(`reports-${statusFilter}-${page}`, `/admin/reports/?status=${statusFilter}&page=${page}`, true);

  const resolve = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await api.post(`/admin/reports/${target.report.id}/resolve/`, { status: target.status, note });
      toast.success("Report resolved.");
      setTarget(null);
      setNote("");
      refetch();
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {["pending", "reviewed", "actioned", "dismissed"].map((status) => (
          <button key={status} onClick={() => { setStatusFilter(status); setPage(1); }} className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${statusFilter === status ? "bg-ink-900 text-white" : "border border-ink-200 bg-white text-ink-500"}`}>
            {status}
          </button>
        ))}
      </div>
      {isLoading ? <div className="space-y-2">{[0, 1].map((index) => <div key={index} className="skeleton h-28" />)}</div> : data?.results.length ? (
        <div className="space-y-2">
          {data.results.map((report) => (
            <article key={report.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-ink-900">
                    <Flag className="h-4 w-4 text-amber-500" /> {report.product_name}
                  </p>
                  <p className="mt-0.5 text-[10px] text-ink-400">
                    {report.reason_label} · by {report.reporter.display_name} ({report.reporter.is_guest ? "guest" : "registered"}) · {dateTimeLabel(report.created_at)}
                  </p>
                  <p className="text-[10px] text-ink-400">Seller: {report.seller_name}</p>
                </div>
                <StatusBadge status={report.status} label={report.status_label} />
              </div>
              {report.details ? <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-[11px] text-ink-600">{report.details}</p> : null}
              {report.status === "pending" ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => { setTarget({ report, status: "actioned" }); setNote(""); }} className="btn-primary btn-sm"><CheckCircle2 className="h-3 w-3" /> Action taken</button>
                  <button onClick={() => { setTarget({ report, status: "dismissed" }); setNote(""); }} className="btn-secondary btn-sm">Dismiss</button>
                  <button onClick={() => { setTarget({ report, status: "reviewed" }); setNote(""); }} className="btn-ghost btn-sm">Mark reviewed</button>
                  {report.product_slug ? <Link to={`/products/${report.product_slug}`} className="btn-ghost btn-sm">View listing <ChevronRight className="h-3 w-3" /></Link> : null}
                </div>
              ) : report.resolution_note ? (
                <p className="mt-2 text-[10px] italic text-ink-400">Resolution: {report.resolution_note}</p>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="card px-5 py-12 text-center text-xs text-ink-400">No reports with this status.</div>
      )}
      {data ? <AdminPager page={page} total={data.count} pageSize={20} onChange={setPage} /> : null}

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title="Resolve report" description="Add a short internal note. The reporter is not exposed publicly.">
        <div className="space-y-4">
          <p className="rounded-xl bg-cream px-3 py-2 text-xs font-semibold text-ink-700">
            {target?.report.product_name} — {target?.report.reason_label}
          </p>
          <div>
            <label htmlFor="resolution" className="label">Resolution note</label>
            <textarea id="resolution" value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={300} className="input resize-none" />
          </div>
          <div className="flex gap-2">
            <button onClick={() => setTarget(null)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={resolve} disabled={busy} className="btn-primary flex-1">{busy ? <Spinner className="h-4 w-4" /> : null} Mark {target?.status}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function IdentitiesTab() {
  const [kind, setKind] = useState("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { data, isLoading, refetch } = useAdminQuery<{ results: AdminIdentity[] }>(`identities-${kind}-${search}`, `/admin/identities/?kind=${kind}&q=${encodeURIComponent(search)}`, true);

  const toggle = async (identity: AdminIdentity) => {
    const key = `${identity.kind}-${identity.id}`;
    setBusy(key);
    try {
      await api.post("/admin/identities/suspend/", {
        kind: identity.kind,
        id: identity.id,
        suspend: !identity.is_suspended,
        reason: identity.is_suspended ? "" : "Marketplace policy violation.",
      });
      toast.success(`${identity.is_suspended ? "Restored" : "Suspended"} ${identity.display_name}.`);
      refetch();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-ink-200 bg-white p-1">
          {["all", "users", "guests"].map((value) => (
            <button key={value} onClick={() => setKind(value)} className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${kind === value ? "bg-ink-900 text-white" : "text-ink-500"}`}>{value}</button>
          ))}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); refetch(); }} className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search identities" className="h-9 w-full rounded-full border border-ink-200 bg-white pl-9 pr-3 text-xs focus:border-brand-400 focus:outline-none" />
        </form>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-ink-100 bg-cream/60 text-[10px] uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-4 py-2.5 font-bold">Identity</th>
                <th className="px-4 py-2.5 font-bold">Type</th>
                <th className="px-4 py-2.5 text-center font-bold">Listings</th>
                <th className="px-4 py-2.5 text-center font-bold">Orders</th>
                <th className="px-4 py-2.5 font-bold">Joined</th>
                <th className="px-4 py-2.5 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? <tr><td colSpan={6} className="px-4 py-12 text-center"><Spinner className="mx-auto h-5 w-5 text-brand-500" /></td></tr> : (data?.results ?? []).map((identity) => (
                <tr key={`${identity.kind}-${identity.id}`} className="border-b border-ink-50 last:border-0">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <Avatar name={identity.display_name} size="sm" />
                      <div>
                        <p className="font-semibold text-ink-800">{identity.display_name}</p>
                        <p className="text-[9px] text-ink-400">{identity.email || (identity.migrated ? "migrated guest" : "anonymous guest")}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5"><span className="chip">{identity.kind === "guest" ? <UserRound className="h-3 w-3" /> : <Users className="h-3 w-3" />} {identity.kind}</span></td>
                  <td className="px-4 py-2.5 text-center">{identity.products_count}</td>
                  <td className="px-4 py-2.5 text-center">{identity.orders_count}</td>
                  <td className="px-4 py-2.5 text-[10px] text-ink-500">{relativeTime(identity.joined_at)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => toggle(identity)} disabled={busy === `${identity.kind}-${identity.id}`} className={identity.is_suspended ? "btn-secondary btn-sm" : "btn-danger btn-sm"}>
                      {identity.is_suspended ? <RotateCcw className="h-3 w-3" /> : <Ban className="h-3 w-3" />}
                      {identity.is_suspended ? "Restore" : "Suspend"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-[10px] text-ink-400">Suspending an identity pauses their published listings and blocks new marketplace actions. Guest identifiers themselves are never exposed.</p>
    </div>
  );
}

function CategoriesTab() {
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useAdminQuery<{ results: FlatCategory[] }>("categories", "/admin/categories/", true);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.post("/admin/categories/", { name, icon, description });
      toast.success("Category created.");
      setName("");
      setIcon("");
      setDescription("");
      refetch();
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (category: FlatCategory) => {
    if (!confirm(`Delete “${category.name}”? Categories with products cannot be deleted.`)) return;
    try {
      await api.delete(`/admin/categories/${category.id}/`);
      toast.success("Category deleted.");
      refetch();
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
      <div className="card overflow-hidden">
        <div className="border-b border-ink-100 px-4 py-3">
          <h2 className="font-display text-sm font-bold">Marketplace categories</h2>
          <p className="mt-0.5 text-[10px] text-ink-400">Only active categories appear in the storefront navigation.</p>
        </div>
        {isLoading ? <div className="p-4"><div className="skeleton h-32" /></div> : (
          <ul className="divide-y divide-ink-50">
            {(data?.results ?? []).map((category) => (
              <li key={category.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cream text-brand-500"><CategoryIcon slug={category.slug} className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-ink-900">{category.name}</p>
                  <p className="text-[9px] text-ink-400">/{category.slug}{category.parent ? ` · child of #${category.parent}` : ""}</p>
                </div>
                <span className={`chip ${category.is_active ? "bg-emerald-50 text-emerald-700" : "bg-ink-100 text-ink-500"}`}>{category.is_active ? "active" : "hidden"}</span>
                <button onClick={() => remove(category)} className="rounded-full p-1.5 text-ink-300 hover:bg-red-50 hover:text-red-600" aria-label="Delete category"><Trash2 className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={create} className="card space-y-3 p-4">
        <div>
          <h2 className="font-display text-sm font-bold">Add a category</h2>
          <p className="mt-0.5 text-[10px] text-ink-400">The slug is generated automatically.</p>
        </div>
        <div>
          <label htmlFor="cat-name" className="label">Name</label>
          <input id="cat-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} className="input" placeholder="Collectibles" />
        </div>
        <div>
          <label htmlFor="cat-icon" className="label">Icon (emoji)</label>
          <input id="cat-icon" value={icon} onChange={(event) => setIcon(event.target.value)} maxLength={8} className="input" placeholder="🏺" />
        </div>
        <div>
          <label htmlFor="cat-desc" className="label">Description</label>
          <input id="cat-desc" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={300} className="input" placeholder="Rare and handmade collectibles" />
        </div>
        <button type="submit" disabled={saving} className="btn-primary w-full">{saving ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />} Create category</button>
      </form>
    </div>
  );
}

function TransactionsTab() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdminQuery<{ count: number; results: AdminTransaction[] }>(`transactions-${page}`, `/admin/transactions/?page=${page}`, true);
  return (
    <div className="space-y-3">
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-ink-100 bg-cream/60 text-[10px] uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-4 py-2.5 font-bold">Checkout</th>
                <th className="px-4 py-2.5 font-bold">Buyer</th>
                <th className="px-4 py-2.5 text-right font-bold">Amount</th>
                <th className="px-4 py-2.5 font-bold">Payment</th>
                <th className="px-4 py-2.5 text-center font-bold">Seller orders</th>
                <th className="px-4 py-2.5 font-bold">Created</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? <tr><td colSpan={6} className="px-4 py-12 text-center"><Spinner className="mx-auto h-5 w-5 text-brand-500" /></td></tr> : (data?.results ?? []).map((transaction) => (
                <tr key={transaction.reference} className="border-b border-ink-50 last:border-0">
                  <td className="px-4 py-2.5 font-semibold text-ink-800">{transaction.reference}</td>
                  <td className="px-4 py-2.5">{transaction.buyer} <span className="chip ml-1">{transaction.buyer_type}</span></td>
                  <td className="px-4 py-2.5 text-right font-bold text-ink-900">{money(transaction.grand_total)}</td>
                  <td className="px-4 py-2.5"><span className="chip">{transaction.payment_method.replace(/_/g, " ")}</span><p className="mt-0.5 text-[9px] text-emerald-600">{transaction.payment_status.replace(/_/g, " ")}</p></td>
                  <td className="px-4 py-2.5 text-center">{transaction.order_count}</td>
                  <td className="px-4 py-2.5 text-[10px] text-ink-500">{dateTimeLabel(transaction.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {data ? <AdminPager page={page} total={data.count} pageSize={20} onChange={setPage} /> : null}
      <p className="text-center text-[10px] text-ink-400">This is an audit view of simulated transactions. No real financial data exists.</p>
    </div>
  );
}

function AuditTab() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdminQuery<{ count: number; results: AuditEntry[] }>(`audit-${page}`, `/admin/audit-log/?page=${page}`, true);
  return (
    <div className="space-y-3">
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-ink-100 bg-cream/60 text-[10px] uppercase tracking-wide text-ink-400">
              <tr>
                <th className="px-4 py-2.5 font-bold">Action</th>
                <th className="px-4 py-2.5 font-bold">Actor</th>
                <th className="px-4 py-2.5 font-bold">Target</th>
                <th className="px-4 py-2.5 font-bold">Metadata</th>
                <th className="px-4 py-2.5 font-bold">When</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? <tr><td colSpan={5} className="px-4 py-12 text-center"><Spinner className="mx-auto h-5 w-5 text-brand-500" /></td></tr> : (data?.results ?? []).map((entry) => (
                <tr key={entry.id} className="border-b border-ink-50 last:border-0">
                  <td className="px-4 py-2.5 font-semibold text-ink-800">{entry.action}</td>
                  <td className="px-4 py-2.5 text-ink-600">{entry.actor}</td>
                  <td className="px-4 py-2.5 text-[10px] text-ink-500">{entry.target_type} {entry.target_id}</td>
                  <td className="max-w-[240px] truncate px-4 py-2.5 text-[10px] text-ink-400">{JSON.stringify(entry.metadata)}</td>
                  <td className="px-4 py-2.5 text-[10px] text-ink-500">{dateTimeLabel(entry.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {data ? <AdminPager page={page} total={data.count} pageSize={20} onChange={setPage} /> : null}
    </div>
  );
}

function AdminPager({
  page,
  total,
  pageSize,
  onChange,
}: {
  page: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between gap-3 text-[10px] text-ink-400">
      <span>{total} record{total === 1 ? "" : "s"} · page {page} of {pages}</span>
      <div className="flex gap-1">
        <button onClick={() => onChange(Math.max(1, page - 1))} disabled={page <= 1} className="btn-secondary btn-sm">Previous</button>
        <button onClick={() => onChange(Math.min(pages, page + 1))} disabled={page >= pages} className="btn-secondary btn-sm">Next</button>
      </div>
    </div>
  );
}