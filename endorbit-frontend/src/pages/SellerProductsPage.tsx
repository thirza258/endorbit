import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useSellerDashboardProducts } from "../lib/queries";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { money } from "../lib/format";
import { StatusBadge } from "../components/ui/StatusBadge";
import { EmptyState } from "../components/ui/EmptyState";
import { Pagination } from "../components/ui/Pagination";
import { ProductImage } from "../components/product/ProductImage";
import { Spinner } from "../components/ui/Spinner";

const TABS = [
  ["", "All"],
  ["published", "Published"],
  ["draft", "Drafts"],
  ["paused", "Paused"],
  ["out_of_stock", "Out of stock"],
  ["archived", "Archived"],
];

export default function SellerProductsPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const status = params.get("status") || "";
  const page = Number(params.get("page") || 1);
  const q = params.get("q") || "";
  const [search, setSearch] = useState(q);
  const [busyId, setBusyId] = useState<number | null>(null);
  const stockFilter = status === "out_of_stock" ? "out" : undefined;
  const { data, isLoading } = useSellerDashboardProducts({
    status: status === "out_of_stock" ? "" : status,
    stock: stockFilter,
    page,
    q,
  });

  const update = (key: string, value?: string | number) => {
    const next = new URLSearchParams(params);
    if (value === undefined || value === "") next.delete(key);
    else next.set(key, String(value));
    if (key !== "page") next.delete("page");
    setParams(next);
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["seller-dashboard-products"] });
    queryClient.invalidateQueries({ queryKey: ["seller-overview"] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["home"] });
  };

  const changeStatus = async (productId: number, nextStatus: string) => {
    setBusyId(productId);
    try {
      await api.patch(`/seller/products/${productId}/`, { status: nextStatus });
      toast.success(`Listing marked ${nextStatus}.`);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (productId: number, name: string) => {
    if (!confirm(`Delete “${name}”? Historical order snapshots are preserved.`)) return;
    setBusyId(productId);
    try {
      await api.delete(`/seller/products/${productId}/`);
      toast.success("Listing deleted.");
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Seller studio</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">My products</h1>
          <p className="mt-1 text-sm text-ink-500">Drafts, live listings and archived products in one place.</p>
        </div>
        <Link to="/seller/products/new" className="btn-primary">
          <Plus className="h-4 w-4" /> New listing
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-ink-100 bg-white p-1">
          {TABS.map(([value, label]) => (
            <button
              key={value || "all"}
              onClick={() => update("status", value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                status === value ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); update("q", search.trim()); }} className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your listings" className="h-9 w-full rounded-full border border-ink-200 bg-white pl-9 pr-3 text-xs focus:border-brand-400 focus:outline-none" />
        </form>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <div className="space-y-2">{[0, 1, 2].map((index) => <div key={index} className="skeleton h-24" />)}</div>
        ) : data && data.results.length ? (
          <div className="space-y-2">
            {data.results.map((product) => (
              <article key={product.id} className="card flex flex-wrap items-center gap-3 p-3.5 sm:flex-nowrap">
                <ProductImage src={product.cover_image} alt={product.name} className="h-16 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/products/${product.slug}`} className="line-clamp-1 text-sm font-bold text-ink-900 hover:text-brand-600">
                      {product.name}
                    </Link>
                    <StatusBadge status={product.status} />
                    {product.is_removed ? <span className="chip bg-red-50 text-red-700">Removed</span> : null}
                  </div>
                  <p className="mt-0.5 text-[10px] text-ink-400">
                    {product.category.name} · {product.views_count} views · {product.sales_count} simulated sales
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px]">
                    <span className="font-extrabold text-ink-900">{money(product.price)}</span>
                    <span className={product.stock === 0 ? "font-semibold text-red-600" : "text-ink-500"}>
                      {product.stock} in stock
                    </span>
                    {Number(product.rating_average) > 0 ? (
                      <span className="text-amber-600">{Number(product.rating_average).toFixed(1)}★ ({product.review_count})</span>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link to={`/products/${product.slug}`} className="btn-secondary btn-sm" title="View public page">
                    <Eye className="h-3.5 w-3.5" />
                  </Link>
                  <Link to={`/seller/products/${product.id}/edit`} className="btn-secondary btn-sm">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                  {product.status === "published" ? (
                    <button onClick={() => changeStatus(product.id, "paused")} disabled={busyId === product.id} className="btn-ghost btn-sm">
                      {busyId === product.id ? <Spinner className="h-3 w-3" /> : <MoreHorizontal className="h-3.5 w-3.5" />} Pause
                    </button>
                  ) : product.status !== "archived" ? (
                    <button onClick={() => changeStatus(product.id, "published")} disabled={busyId === product.id} className="btn-ghost btn-sm text-emerald-700">
                      <MoreHorizontal className="h-3.5 w-3.5" /> Publish
                    </button>
                  ) : null}
                  <button onClick={() => remove(product.id, product.name)} disabled={busyId === product.id} className="rounded-full p-2 text-ink-300 hover:bg-red-50 hover:text-red-600" aria-label="Delete listing">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Package}
            title="No listings in this view"
            description="Publish your first listing — it takes about two minutes. Guests can sell up to 15 active products."
            actionLabel="Create a listing"
            actionTo="/seller/products/new"
          />
        )}
      </div>

      {data ? <Pagination page={data.page} totalPages={data.total_pages} onChange={(next) => update("page", next)} /> : null}
    </div>
  );
}