import { useState } from "react";
import { BadgeCheck, CalendarDays, PackageCheck, PackageSearch, Star, Store } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useSellerPublic, useSellerProducts } from "../lib/queries";
import { dateLabel } from "../lib/format";
import { ProductGrid } from "../components/product/ProductGrid";
import { ProductGridSkeleton, Spinner } from "../components/ui/Spinner";
import { EmptyState } from "../components/ui/EmptyState";
import { Avatar } from "../components/ui/Avatar";
import { Pagination } from "../components/ui/Pagination";
import { SimulationPill } from "../components/ui/SimulationNotice";

export default function SellerProfilePage() {
  const { id } = useParams();
  const sellerId = Number(id);
  const [page, setPage] = useState(1);
  const { data: seller, isLoading } = useSellerPublic(sellerId);
  const { data: products, isLoading: productsLoading } = useSellerProducts(
    sellerId,
    `page=${page}`,
  );

  if (isLoading) {
    return (
      <div className="container-page flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-500" />
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Seller not found</h1>
        <Link to="/products" className="btn-primary mt-6">Browse the marketplace</Link>
      </div>
    );
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="relative overflow-hidden rounded-3xl border border-ink-100 bg-gradient-to-br from-ink-900 via-ink-800 to-ink-900 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar name={seller.display_name} src={seller.avatar_url} size="xl" className="ring-4 ring-white/15" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{seller.display_name}</h1>
              <BadgeCheck className="h-5 w-5 text-emerald-400" />
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-200">
                {seller.is_registered ? "Registered seller" : "Guest seller"}
              </span>
              <SimulationPill />
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-300">
              {seller.bio || "This seller has not added a biography yet. Their listings are part of the Endorbit community marketplace."}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-ink-300">
              <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-brand-300" /> Joined {dateLabel(seller.joined_at)}</span>
              <span className="flex items-center gap-1.5"><Store className="h-3.5 w-3.5 text-brand-300" /> {seller.products_count} listings</span>
              <span className="flex items-center gap-1.5"><PackageCheck className="h-3.5 w-3.5 text-brand-300" /> {seller.completed_orders} completed simulated orders</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-center sm:grid-cols-1 sm:text-left">
            <div>
              <p className="flex items-center justify-center gap-1 font-display text-lg font-extrabold sm:justify-start">
                {seller.rating_average > 0 ? seller.rating_average.toFixed(1) : "New"} <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              </p>
              <p className="text-[9px] uppercase tracking-wide text-ink-400">Seller rating</p>
            </div>
            <div className="sm:mt-2">
              <p className="font-display text-lg font-extrabold">{seller.review_count}</p>
              <p className="text-[9px] uppercase tracking-wide text-ink-400">Reviews</p>
            </div>
            <div className="sm:mt-2">
              <p className="font-display text-lg font-extrabold">{seller.products_count}</p>
              <p className="text-[9px] uppercase tracking-wide text-ink-400">Products</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-7 flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Storefront</p>
          <h2 className="section-title mt-1">Listings from {seller.display_name}</h2>
        </div>
        <Link to="/products" className="text-xs font-bold text-brand-600">Browse all sellers</Link>
      </div>

      <div className="mt-4">
        {productsLoading ? (
          <ProductGridSkeleton count={8} />
        ) : products && products.results.length ? (
          <>
            <ProductGrid products={products.results} />
            <Pagination page={products.page} totalPages={products.total_pages} onChange={setPage} />
          </>
        ) : (
          <EmptyState
            icon={PackageSearch}
            title="No public listings right now"
            description="This seller may have paused or archived their products. Check the wider marketplace instead."
            actionLabel="Explore products"
            actionTo="/products"
          />
        )}
      </div>
    </div>
  );
}