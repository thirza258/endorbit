import { Heart, ShoppingBag, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { Product } from "../../types";
import { useAddToCart, useToggleWishlist } from "../../lib/queries";
import { toast } from "../../store/toast";
import { errorMessage } from "../../lib/api";
import { money, relativeTime } from "../../lib/format";
import { ProductImage } from "./ProductImage";
import { Rating } from "../ui/Rating";

export function ProductCard({ product, className = "" }: { product: Product; className?: string }) {
  const navigate = useNavigate();
  const addToCart = useAddToCart();
  const toggleWishlist = useToggleWishlist();
  const disabled = product.is_owner || !product.in_stock;

  const handleAdd = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (product.is_owner) {
      toast.info("This is your own listing — you cannot buy it.");
      return;
    }
    if (!product.in_stock) return;
    if (product.has_variants) {
      navigate(`/products/${product.slug}`);
      toast.info("Choose a variant to add this product to your cart.");
      return;
    }
    addToCart.mutate(
      { product_id: product.id, quantity: 1 },
      {
        onSuccess: () => toast.success(`Added “${product.name}” to your cart.`),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  };

  const handleFavorite = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    toggleWishlist.mutate(product.id);
  };

  return (
    <Link
      to={`/products/${product.slug}`}
      className={`group card relative flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift ${className}`}
    >
      <div className="relative">
        <ProductImage
          src={product.cover_image}
          alt={product.name}
          className="aspect-[4/3] w-full"
          imgClassName="group-hover:scale-[1.04]"
        />
        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {product.discount_percent > 0 ? (
            <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
              -{product.discount_percent}%
            </span>
          ) : null}
          {product.is_featured ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink-950/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
              <Sparkles className="h-2.5 w-2.5" /> Featured
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleFavorite}
          aria-label={product.is_favorited ? "Remove from wishlist" : "Save to wishlist"}
          disabled={toggleWishlist.isPending}
          className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur transition ${
            product.is_favorited
              ? "border-brand-200 bg-white text-brand-500"
              : "border-white/60 bg-white/85 text-ink-500 hover:text-brand-500"
          }`}
        >
          <Heart className={`h-4 w-4 ${product.is_favorited ? "fill-current" : ""}`} />
        </button>
        {!product.in_stock ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
            <span className="rounded-full bg-ink-900 px-3 py-1 text-[11px] font-bold text-white">
              Out of stock
            </span>
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">
          <span className="truncate">{product.category.name}</span>
          <span className="shrink-0">{relativeTime(product.published_at || product.created_at)}</span>
        </div>
        <h3 className="line-clamp-2 min-h-[2.5rem] font-display text-sm font-bold leading-5 text-ink-900">
          {product.name}
        </h3>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <Rating value={product.rating_average} count={product.review_count} size="xs" />
          <span className="text-[10px] font-medium text-ink-400">
            {product.sales_count} sold
          </span>
        </div>
        <div className="mt-2.5 flex items-end justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-ink-900">
                {money(product.price, product.currency)}
              </span>
              {Number(product.original_price) > Number(product.price) ? (
                <span className="text-[11px] text-ink-400 line-through">
                  {money(product.original_price, product.currency)}
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 truncate text-[11px] font-medium text-ink-500">
              {product.seller.display_name}
            </div>
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={disabled || addToCart.isPending}
            aria-label={`Add ${product.name} to cart`}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
              disabled
                ? "bg-ink-100 text-ink-400"
                : "bg-brand-500 text-white hover:bg-brand-600 hover:shadow-glow"
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Link>
  );
}