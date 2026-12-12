import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  ImageOff,
  Loader2,
  Minus,
  Package,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  useAddToCart,
  useEligibleReviews,
  useProduct,
  useProductReviews,
  useToggleWishlist,
} from "../lib/queries";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { CONDITION_LABELS, dateLabel, money, relativeTime } from "../lib/format";
import { ProductGrid } from "../components/product/ProductGrid";
import { Rating } from "../components/ui/Rating";
import { Avatar } from "../components/ui/Avatar";
import { Modal } from "../components/ui/Modal";
import { Pagination } from "../components/ui/Pagination";
import { SimulationNotice } from "../components/ui/SimulationNotice";
import { Spinner } from "../components/ui/Spinner";
import { ReviewModal } from "../components/review/ReviewModal";
import { RecentlyViewed } from "../components/product/RecentlyViewed";
import type { EligibleReviewItem, ProductImage as ProductImageType, SellerPublic } from "../types";

const REPORT_REASONS = [
  ["prohibited", "Prohibited item"],
  ["misleading", "Misleading listing"],
  ["offensive", "Offensive content"],
  ["spam", "Spam or duplicate"],
  ["counterfeit", "Counterfeit"],
  ["other", "Other"],
];

const RECENT_KEY = "endorbit_recently_viewed";

function trackRecent(product: { slug: string; name: string; cover_image: string; price: string }) {
  try {
    const existing = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") as typeof product[];
    const next = [product, ...existing.filter((item) => item.slug !== product.slug)].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // localStorage may be unavailable; recently viewed is a convenience only.
  }
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data: product, isLoading, error } = useProduct(slug);
  const [imageIndex, setImageIndex] = useState(0);
  const [variantId, setVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [tab, setTab] = useState<"description" | "reviews" | "similar">("description");
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewFilter, setReviewFilter] = useState("");
  const [reviewSort, setReviewSort] = useState("newest");
  const [reportOpen, setReportOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [activeReviewItem, setActiveReviewItem] = useState<EligibleReviewItem | null>(null);

  const addToCart = useAddToCart();
  const toggleWishlist = useToggleWishlist();
  const { data: reviews, isLoading: reviewsLoading } = useProductReviews(slug, {
    page: reviewPage,
    rating: reviewFilter || undefined,
    sort: reviewSort,
  });
  const { data: eligible } = useEligibleReviews();

  const images: ProductImageType[] =
    product?.images && product.images.length > 0
      ? product.images
      : product
        ? [{ id: 0, url: product.cover_image, alt: product.name, is_primary: true, sort_order: 0 }]
        : [];

  const selectedVariant = product?.variants?.find((variant) => variant.id === variantId) || null;
  const effectiveStock = selectedVariant ? selectedVariant.stock : product?.stock ?? 0;
  const effectivePrice = selectedVariant
    ? String(Number(product?.price ?? 0) + Number(selectedVariant.price_adjustment))
    : product?.price ?? "0";
  const maxQuantity = Math.min(product?.max_per_purchase ?? 10, effectiveStock || 1, 20);

  useEffect(() => {
    if (product) {
      setImageIndex(0);
      setQuantity(1);
      const firstVariant = product.variants?.find((variant) => variant.in_stock) || product.variants?.[0];
      setVariantId(firstVariant?.id ?? null);
      trackRecent({
        slug: product.slug,
        name: product.name,
        cover_image: product.cover_image,
        price: product.price,
      });
    }
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setReviewPage(1);
  }, [reviewFilter, reviewSort]);

  const eligibleForProduct = useMemo(
    () => (eligible?.results || []).filter((item) => item.product.id === product?.id),
    [eligible, product?.id],
  );

  const handleAdd = (buyNow = false) => {
    if (!product) return;
    if (product.is_owner) {
      toast.info("You cannot buy your own listing.");
      return;
    }
    if (product.has_variants && !variantId) {
      toast.info("Choose a variant first.");
      return;
    }
    addToCart.mutate(
      { product_id: product.id, variant_id: variantId, quantity },
      {
        onSuccess: () => {
          toast.success(`Added ${quantity} × “${product.name}” to your cart.`);
          if (buyNow) navigate("/checkout");
        },
        onError: (mutationError) => toast.error(errorMessage(mutationError)),
      },
    );
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Listing link copied to your clipboard.");
    } catch {
      toast.info(window.location.href);
    }
  };

  if (isLoading) {
    return (
      <div className="container-page flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-500" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Listing not found</h1>
        <p className="mt-2 text-sm text-ink-500">It may have been removed or archived by its seller.</p>
        <Link to="/products" className="btn-primary mt-6">Browse the marketplace</Link>
      </div>
    );
  }

  const seller = product.seller as SellerPublic;
  const discountable = Number(product.original_price || 0) > Number(product.price);
  const reviewSummary = reviews?.summary;

  return (
    <div className="container-page py-5 sm:py-8">
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-ink-400">
        <Link to="/" className="hover:text-brand-600">Home</Link>
        <span>/</span>
        <Link to={`/category/${product.category.slug}`} className="hover:text-brand-600">{product.category.name}</Link>
        <span>/</span>
        <span className="line-clamp-1 text-ink-600">{product.name}</span>
      </nav>

      {product.is_owner ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs font-semibold text-brand-800">
          <span>You are viewing your own listing. Buyers cannot purchase their own products.</span>
          <Link to={`/seller/products/${product.id}/edit`} className="btn-secondary btn-sm">Manage listing</Link>
        </div>
      ) : null}
      {product.is_removed || product.status !== "published" ? (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          This listing is not public right now ({product.status}). Only you can see this preview.
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[1.02fr_0.98fr]">
        {/* Gallery */}
        <div>
          <div className="group relative overflow-hidden rounded-3xl border border-ink-100 bg-white">
            <div className="relative aspect-square w-full sm:aspect-[4/3]">
              {images[imageIndex] ? (
                <img
                  src={images[imageIndex].url}
                  alt={images[imageIndex].alt || product.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-ink-50 text-ink-300">
                  <ImageOff className="h-10 w-10" />
                </div>
              )}
              <div className="absolute left-3 top-3 flex gap-1.5">
                {product.discount_percent > 0 ? (
                  <span className="rounded-full bg-red-500 px-2.5 py-1 text-[11px] font-bold text-white">
                    -{product.discount_percent}% off
                  </span>
                ) : null}
                <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-ink-700 backdrop-blur">
                  {CONDITION_LABELS[product.condition] || product.condition}
                </span>
              </div>
              {images.length > 1 ? (
                <>
                  <button
                    aria-label="Previous image"
                    onClick={() => setImageIndex((index) => (index - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink-700 shadow-sm backdrop-blur hover:bg-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    aria-label="Next image"
                    onClick={() => setImageIndex((index) => (index + 1) % images.length)}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink-700 shadow-sm backdrop-blur hover:bg-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              ) : null}
            </div>
          </div>
          {images.length > 1 ? (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {images.map((image, index) => (
                <button
                  key={image.id}
                  onClick={() => setImageIndex(index)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    index === imageIndex ? "border-brand-500" : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                  aria-label={`View image ${index + 1}`}
                >
                  <img src={image.url} alt={`${product.name} thumbnail ${index + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              [Truck, "Simulated delivery", "No shipment occurs"],
              [ShieldCheck, "Marketplace protected", "Moderated listings"],
              [Package, "Realistic inventory", "Reserved atomically"],
            ].map(([Icon, title, text]) => {
              const IconComponent = Icon as typeof Truck;
              return (
                <div key={title as string} className="rounded-xl border border-ink-100 bg-white px-2.5 py-2.5 text-center">
                  <IconComponent className="mx-auto h-4 w-4 text-brand-500" />
                  <p className="mt-1 text-[10px] font-bold text-ink-800">{title as string}</p>
                  <p className="mt-0.5 text-[9px] text-ink-400">{text as string}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Buy box */}
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">
                {product.category.name} · {product.brand || "Independent seller"}
              </p>
              <h1 className="mt-1.5 font-display text-2xl font-extrabold leading-tight tracking-tight text-ink-900 sm:text-3xl">
                {product.name}
              </h1>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button onClick={share} aria-label="Share listing" className="btn-secondary h-9 w-9 !px-0">
                <Share2 className="h-4 w-4" />
              </button>
              <button
                onClick={() => toggleWishlist.mutate(product.id)}
                aria-label="Toggle wishlist"
                className={`btn h-9 w-9 !px-0 ${product.is_favorited ? "border border-brand-200 bg-brand-50 text-brand-600" : "btn-secondary"}`}
              >
                <Heart className={`h-4 w-4 ${product.is_favorited ? "fill-current" : ""}`} />
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
            <Rating value={product.rating_average} count={product.review_count} size="sm" />
            <span className="text-ink-300">•</span>
            <span className="font-medium text-ink-500">{product.sales_count} simulated sales</span>
            <span className="text-ink-300">•</span>
            <span className="font-medium text-ink-500">{product.views_count} views</span>
          </div>

          <div className="mt-4 rounded-2xl border border-ink-100 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-2">
              <span className="font-display text-3xl font-extrabold tracking-tight text-ink-900">
                {money(effectivePrice, product.currency)}
              </span>
              {discountable ? (
                <>
                  <span className="pb-1 text-sm text-ink-400 line-through">
                    {money(product.original_price, product.currency)}
                  </span>
                  <span className="mb-1 rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-600">
                    Save {product.discount_percent}%
                  </span>
                </>
              ) : null}
            </div>
            <p className="mt-1 text-[11px] text-ink-400">Simulated price · no real payment is processed</p>

            {product.variants && product.variants.length > 0 ? (
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Choose an option</span>
                  <span className="text-[10px] text-ink-400">{selectedVariant?.option_type}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      onClick={() => {
                        setVariantId(variant.id);
                        setQuantity(1);
                      }}
                      disabled={!variant.in_stock}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        variantId === variant.id
                          ? "border-brand-500 bg-brand-50 text-brand-700"
                          : "border-ink-200 bg-white text-ink-600 hover:border-ink-300"
                      } ${!variant.in_stock ? "cursor-not-allowed opacity-40 line-through" : ""}`}
                    >
                      {variant.option_value}
                      {Number(variant.price_adjustment) > 0 ? (
                        <span className="ml-1 text-[9px] font-medium text-ink-400">
                          +{money(variant.price_adjustment)}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-full border border-ink-200 bg-white px-1.5 py-1">
                <button
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  disabled={quantity <= 1}
                  className="rounded-full p-1.5 text-ink-500 hover:bg-ink-50 disabled:opacity-30"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-6 text-center text-sm font-bold tabular-nums">{quantity}</span>
                <button
                  onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
                  disabled={quantity >= maxQuantity}
                  className="rounded-full p-1.5 text-ink-500 hover:bg-ink-50 disabled:opacity-30"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className={`text-xs font-semibold ${effectiveStock > 0 ? (effectiveStock <= 3 ? "text-amber-600" : "text-emerald-600") : "text-red-600"}`}>
                {effectiveStock > 0 ? `${effectiveStock} available` : "Out of stock"}
              </span>
              {product.has_variants && selectedVariant ? (
                <span className="text-[10px] text-ink-400">Variant stock: {selectedVariant.stock}</span>
              ) : null}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => handleAdd(false)}
                disabled={!effectiveStock || product.is_owner || addToCart.isPending}
                className="btn-primary flex-1"
              >
                {addToCart.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
                Add to cart
              </button>
              <button
                onClick={() => handleAdd(true)}
                disabled={!effectiveStock || product.is_owner || addToCart.isPending}
                className="btn-dark flex-1"
              >
                Buy now
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-medium text-ink-400">
              <span className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3" /> Max {product.max_per_purchase} per simulated order</span>
              <span className="inline-flex items-center gap-1"><BadgeCheck className="h-3 w-3" /> {CONDITION_LABELS[product.condition] || product.condition}</span>
            </div>
          </div>

          {/* Seller card */}
          <div className="mt-4 rounded-2xl border border-ink-100 bg-white p-4">
            <div className="flex items-center gap-3">
              <Avatar name={seller.display_name} src={seller.avatar_url} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-bold text-ink-900">{seller.display_name}</p>
                  <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" />
                </div>
                <p className="mt-0.5 text-[11px] text-ink-500">
                  {seller.rating_average > 0 ? `${seller.rating_average.toFixed(1)}★ seller rating` : "New seller"} · joined {dateLabel(seller.joined_at)}
                </p>
              </div>
              <Link to={`/sellers/${seller.id}`} className="btn-secondary btn-sm">
                <Store className="h-3.5 w-3.5" /> Store
              </Link>
            </div>
            <div className="mt-3 grid grid-cols-3 divide-x divide-ink-100 rounded-xl bg-cream py-2 text-center">
              <div>
                <p className="text-sm font-extrabold text-ink-900">{seller.products_count}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wide text-ink-400">Listings</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-ink-900">{seller.completed_orders}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wide text-ink-400">Completed orders</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-ink-900">{seller.review_count}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wide text-ink-400">Reviews</p>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <SimulationNotice
              compact
              text="Every purchase on Endorbit is simulated. No real payment is processed and no physical shipment will occur."
            />
          </div>

          {eligibleForProduct.length > 0 ? (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <div>
                <p className="text-xs font-bold text-emerald-900">You purchased this item.</p>
                <p className="text-[10px] text-emerald-700">Share a verified review with the community.</p>
              </div>
              <button
                onClick={() => {
                  setActiveReviewItem(eligibleForProduct[0]);
                  setReviewOpen(true);
                }}
                className="btn-primary btn-sm"
              >
                Write review
              </button>
            </div>
          ) : null}

          <button onClick={() => setReportOpen(true)} className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-semibold text-ink-400 hover:text-red-600">
            <Flag className="h-3 w-3" /> Report this listing
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-10">
        <div className="flex gap-1 border-b border-ink-100">
          {[
            ["description", "Description"],
            ["reviews", `Reviews (${product.review_count})`],
            ["similar", "Similar products"],
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setTab(value as typeof tab)}
              className={`border-b-2 px-4 py-3 text-sm font-semibold transition ${
                tab === value
                  ? "border-brand-500 text-ink-900"
                  : "border-transparent text-ink-400 hover:text-ink-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "description" ? (
          <div className="grid gap-6 py-6 lg:grid-cols-[1.3fr_0.7fr]">
            <div>
              <h2 className="font-display text-lg font-bold text-ink-900">About this listing</h2>
              <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600">{product.description}</div>
              {product.tags?.length ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {product.tags.map((tag) => <span key={tag} className="chip">#{tag}</span>)}
                </div>
              ) : null}
              <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-wide text-ink-400">Marketplace context</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-500">
                  This is a user-generated listing. The seller is responsible for its accuracy.
                  Stock, prices and delivery are simulated. Use the report button if something
                  looks misleading or prohibited.
                </p>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-ink-400">Specifications</h3>
              <dl className="mt-2 overflow-hidden rounded-2xl border border-ink-100 bg-white">
                {[
                  ["Brand", product.brand || "—"],
                  ["Condition", CONDITION_LABELS[product.condition] || product.condition],
                  ["SKU", product.sku || "Not provided"],
                  ["Category", product.category.name],
                  ["Listed", dateLabel(product.published_at || product.created_at)],
                  ...Object.entries(product.specs || {}),
                ].map(([key, value], index) => (
                  <div key={`${key}-${index}`} className="flex justify-between gap-4 border-b border-ink-50 px-4 py-2.5 last:border-b-0">
                    <dt className="text-[11px] font-semibold text-ink-400">{key}</dt>
                    <dd className="text-right text-[11px] font-medium text-ink-800">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        ) : null}

        {tab === "reviews" ? (
          <div className="grid gap-6 py-6 lg:grid-cols-[280px_1fr]">
            <div>
              <div className="card p-5 text-center">
                <p className="font-display text-4xl font-extrabold text-ink-900">
                  {reviewSummary?.average?.toFixed(1) ?? "0.0"}
                </p>
                <div className="mt-1 flex justify-center">
                  <Rating value={reviewSummary?.average ?? 0} showValue={false} size="md" />
                </div>
                <p className="mt-1 text-[11px] text-ink-400">{reviewSummary?.count ?? 0} verified reviews</p>
                <div className="mt-4 space-y-1.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = reviewSummary?.distribution?.[String(star)] ?? 0;
                    const total = reviewSummary?.count || 1;
                    return (
                      <div key={star} className="flex items-center gap-2 text-[10px]">
                        <span className="w-3 font-bold text-ink-500">{star}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100">
                          <div className="h-full rounded-full bg-amber-400" style={{ width: `${(count / total) * 100}%` }} />
                        </div>
                        <span className="w-4 text-right text-ink-400">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              {eligibleForProduct.length > 0 ? (
                <button onClick={() => { setActiveReviewItem(eligibleForProduct[0]); setReviewOpen(true); }} className="btn-primary mt-3 w-full">
                  Review your purchase
                </button>
              ) : null}
            </div>
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {["", "5", "4", "3", "2", "1"].map((value) => (
                    <button
                      key={value || "all"}
                      onClick={() => setReviewFilter(value)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                        reviewFilter === value ? "bg-ink-900 text-white" : "border border-ink-200 bg-white text-ink-500"
                      }`}
                    >
                      {value ? `${value}★` : "All"}
                    </button>
                  ))}
                </div>
                <select
                  value={reviewSort}
                  onChange={(event) => setReviewSort(event.target.value)}
                  className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-[10px] font-semibold text-ink-600"
                  aria-label="Sort reviews"
                >
                  <option value="newest">Newest</option>
                  <option value="highest">Highest rating</option>
                  <option value="lowest">Lowest rating</option>
                </select>
              </div>
              {reviewsLoading ? (
                <div className="space-y-2">
                  {[0, 1].map((index) => <div key={index} className="skeleton h-32" />)}
                </div>
              ) : reviews?.results.length ? (
                <div className="space-y-3">
                  {reviews.results.map((review) => (
                    <article key={review.id} className="card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={review.reviewer.display_name} size="sm" />
                          <div>
                            <p className="text-xs font-bold text-ink-900">{review.reviewer.display_name}</p>
                            <p className="text-[10px] text-ink-400">{relativeTime(review.created_at)}</p>
                          </div>
                        </div>
                        <Rating value={review.rating} showValue={false} size="sm" />
                      </div>
                      {review.is_verified ? (
                        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                          <BadgeCheck className="h-2.5 w-2.5" /> Verified simulated purchase
                        </p>
                      ) : null}
                      {review.title ? <h3 className="mt-2 text-sm font-bold text-ink-900">{review.title}</h3> : null}
                      <p className="mt-1 text-xs leading-relaxed text-ink-600">{review.body}</p>
                    </article>
                  ))}
                  <Pagination page={reviews.page} totalPages={reviews.total_pages} onChange={setReviewPage} />
                </div>
              ) : (
                <div className="card px-5 py-12 text-center">
                  <p className="text-sm font-bold text-ink-800">No reviews yet</p>
                  <p className="mt-1 text-xs text-ink-400">Reviews appear after a simulated delivery completes.</p>
                </div>
              )}
            </div>
          </div>
        ) : null}

        {tab === "similar" ? (
          <div className="py-6">
            <ProductGrid products={product.similar ?? []} />
          </div>
        ) : null}
      </div>

      <RecentlyViewed currentSlug={product.slug} />

      <ReviewModal item={activeReviewItem} open={reviewOpen} onClose={() => setReviewOpen(false)} />
      <ReportModal productId={product.id} open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}

function ReportModal({
  productId,
  open,
  onClose,
}: {
  productId: number;
  open: boolean;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("misleading");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    try {
      await api.post("/reports/", { product_id: productId, reason, details });
      toast.success("Report submitted. Moderators will review this listing.");
      setDetails("");
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Report this listing" description="Moderators review every report. Abuse of reporting may be suspended.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="report-reason" className="label">Reason</label>
          <select id="report-reason" value={reason} onChange={(event) => setReason(event.target.value)} className="input">
            {REPORT_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="report-details" className="label">Details (optional)</label>
          <textarea id="report-details" value={details} onChange={(event) => setDetails(event.target.value)} rows={3} maxLength={1000} className="input resize-none" placeholder="What is wrong with this listing?" />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
          <button type="submit" disabled={sending} className="btn-primary flex-1">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />} Submit report
          </button>
        </div>
      </form>
    </Modal>
  );
}