import { Heart } from "lucide-react";
import { useWishlist } from "../lib/queries";
import { ProductGrid } from "../components/product/ProductGrid";
import { ProductGridSkeleton } from "../components/ui/Spinner";
import { EmptyState } from "../components/ui/EmptyState";

export default function WishlistPage() {
  const { data, isLoading } = useWishlist();

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Saved for later</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Your wishlist</h1>
          <p className="mt-1 text-sm text-ink-500">
            Favourites are stored against your guest or account identity, and never shared publicly.
          </p>
        </div>
        <span className="chip"><Heart className="h-3 w-3" /> {data?.count ?? 0} saved</span>
      </div>

      <div className="mt-6">
        {isLoading ? (
          <ProductGridSkeleton count={8} />
        ) : data && data.results.length ? (
          <ProductGrid products={data.results} />
        ) : (
          <EmptyState
            icon={Heart}
            title="Nothing saved yet"
            description="Tap the heart on any listing to keep it here. Your wishlist follows your guest identity and survives refreshes."
            actionLabel="Discover listings"
            actionTo="/products"
          />
        )}
      </div>
    </div>
  );
}