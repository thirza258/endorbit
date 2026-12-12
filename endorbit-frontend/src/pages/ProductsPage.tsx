import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Filter, PackageSearch, Search, SlidersHorizontal, X } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCategories, useProducts } from "../lib/queries";
import { ProductGrid } from "../components/product/ProductGrid";
import { ProductGridSkeleton } from "../components/ui/Spinner";
import { Pagination } from "../components/ui/Pagination";
import { EmptyState } from "../components/ui/EmptyState";
import { CONDITION_LABELS } from "../lib/format";

const SORT_OPTIONS = [
  ["relevance", "Relevance"],
  ["newest", "Newest first"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
  ["rating", "Best rated"],
  ["popular", "Most popular"],
  ["views", "Most viewed"],
];

const RATING_OPTIONS = [4, 3, 2];

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data: categoryData } = useCategories();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [minPrice, setMinPrice] = useState(params.get("min_price") || "");
  const [maxPrice, setMaxPrice] = useState(params.get("max_price") || "");
  const [brand, setBrand] = useState(params.get("brand") || "");

  const category = slug || params.get("category") || "";
  const q = params.get("q") || "";
  const [searchInput, setSearchInput] = useState(q);
  const sort = params.get("sort") || "relevance";
  const page = Number(params.get("page") || 1);
  const rating = params.get("rating") || "";
  const condition = params.get("condition") || "";
  const availability = params.get("availability") || "";

  const query = useMemo(
    () => ({
      q: q || undefined,
      category: category || undefined,
      sort,
      page,
      min_price: params.get("min_price") || undefined,
      max_price: params.get("max_price") || undefined,
      rating: rating || undefined,
      condition: condition || undefined,
      availability: availability || undefined,
      brand: params.get("brand") || undefined,
    }),
    [q, category, sort, page, params, rating, condition, availability],
  );

  const { data, isLoading, isFetching } = useProducts(query);

  useEffect(() => {
    setMinPrice(params.get("min_price") || "");
    setMaxPrice(params.get("max_price") || "");
    setBrand(params.get("brand") || "");
  }, [params]);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput.trim() === q) return;
      const next = new URLSearchParams(params);
      if (searchInput.trim()) next.set("q", searchInput.trim());
      else next.delete("q");
      next.delete("page");
      setParams(next);
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const update = (key: string, value?: string | number | null) => {
    const next = new URLSearchParams(params);
    if (value === undefined || value === null || value === "") next.delete(key);
    else next.set(key, String(value));
    next.delete("page");
    setParams(next);
  };

  const updateCategory = (nextCategory: string) => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (nextCategory) next.set("category", nextCategory);
    if (sort !== "relevance") next.set("sort", sort);
    setParams(next);
    if (slug) navigate(`/products${next.toString() ? `?${next}` : ""}`);
  };

  const applyPrice = () => {
    const next = new URLSearchParams(params);
    if (minPrice) next.set("min_price", minPrice);
    else next.delete("min_price");
    if (maxPrice) next.set("max_price", maxPrice);
    else next.delete("max_price");
    if (brand.trim()) next.set("brand", brand.trim());
    else next.delete("brand");
    next.delete("page");
    setParams(next);
  };

  const clearAll = () => {
    setParams(new URLSearchParams());
    if (slug) navigate("/products");
  };

  const activeFilters = [
    category ? ["category", "Category"] : null,
    rating ? ["rating", `${rating}★ & up`] : null,
    condition ? ["condition", CONDITION_LABELS[condition] || condition] : null,
    availability ? ["availability", availability === "in_stock" ? "In stock" : "Out of stock"] : null,
    params.get("min_price") ? ["min_price", `Min Rp${params.get("min_price")}`] : null,
    params.get("max_price") ? ["max_price", `Max Rp${params.get("max_price")}`] : null,
    params.get("brand") ? ["brand", `Brand: ${params.get("brand")}`] : null,
  ].filter(Boolean) as [string, string][];
  const activeFilterCount = activeFilters.length;

  const topCategories = categoryData?.categories ?? [];
  const activeCategory = categoryData?.flat?.find((item) => item.slug === category);
  const heading = activeCategory?.name || (q ? `Results for “${q}”` : "Discover the marketplace");
  const subtitle = q
    ? "Live listings from guest and registered sellers across Endorbit."
    : "A shared catalogue built by the community. Filter by price, condition and rating.";

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold text-ink-400">
            <Link to="/" className="hover:text-brand-600">Home</Link>
            <span>/</span>
            <span className="text-ink-600">{activeCategory?.name || "Products"}</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
            {heading}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative order-first w-full sm:order-none sm:w-60">
            <SearchIcon />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search this marketplace…"
              aria-label="Debounced product search"
              className="h-10 w-full rounded-full border border-ink-200 bg-white pl-9 pr-3 text-xs text-ink-800 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none"
            />
          </div>
          <button
            onClick={() => setFiltersOpen(true)}
            className="btn-secondary relative lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters
            {activeFilterCount ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
          <div className="relative">
            <select
              value={sort}
              onChange={(event) => update("sort", event.target.value === "relevance" ? "" : event.target.value)}
              aria-label="Sort products"
              className="h-10 appearance-none rounded-full border border-ink-200 bg-white pl-4 pr-9 text-xs font-semibold text-ink-700 focus:border-brand-400 focus:outline-none"
            >
              {SORT_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">
          <FilterPanel
            topCategories={topCategories}
            category={category}
            rating={rating}
            condition={condition}
            availability={availability}
            minPrice={minPrice}
            maxPrice={maxPrice}
            brand={brand}
            onCategory={updateCategory}
            onUpdate={update}
            onMinPrice={setMinPrice}
            onMaxPrice={setMaxPrice}
            onBrand={setBrand}
            onApplyPrice={applyPrice}
            onClear={clearAll}
          />
        </aside>

        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-ink-500">
              {isLoading ? "Loading listings…" : `${data?.count ?? 0} listing${data?.count === 1 ? "" : "s"}`}
              {isFetching && !isLoading ? <span className="ml-2 text-ink-300">updating…</span> : null}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {activeFilters.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => {
                    if (key === "category") updateCategory("");
                    else update(key);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-ink-900 px-2.5 py-1 text-[10px] font-semibold text-white"
                >
                  {label} <X className="h-2.5 w-2.5" />
                </button>
              ))}
              {activeFilterCount ? (
                <button onClick={clearAll} className="text-[10px] font-bold text-brand-600 hover:underline">
                  Clear all
                </button>
              ) : null}
            </div>
          </div>

          {isLoading ? (
            <ProductGridSkeleton count={8} />
          ) : data && data.results.length > 0 ? (
            <>
              <ProductGrid products={data.results} />
              <Pagination
                page={data.page}
                totalPages={data.total_pages}
                onChange={(next) => {
                  update("page", next > 1 ? next : "");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            </>
          ) : (
            <EmptyState
              icon={PackageSearch}
              title="No listings match those filters"
              description="Try a broader search, remove a filter, or publish a listing of your own. The marketplace is built by its visitors."
              actionLabel="Clear filters"
              actionTo="/products"
            />
          )}
        </div>
      </div>

      {filtersOpen ? (
        <div className="fixed inset-0 z-[65] flex justify-end lg:hidden">
          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" onClick={() => setFiltersOpen(false)} />
          <aside className="relative z-10 h-full w-[88%] max-w-sm overflow-y-auto bg-cream p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Refine results</h2>
              <button onClick={() => setFiltersOpen(false)} className="btn-ghost p-2" aria-label="Close filters">
                <X className="h-5 w-5" />
              </button>
            </div>
            <FilterPanel
              topCategories={topCategories}
              category={category}
              rating={rating}
              condition={condition}
              availability={availability}
              minPrice={minPrice}
              maxPrice={maxPrice}
              brand={brand}
              onCategory={updateCategory}
              onUpdate={update}
              onMinPrice={setMinPrice}
              onMaxPrice={setMaxPrice}
              onBrand={setBrand}
              onApplyPrice={applyPrice}
              onClear={clearAll}
            />
            <button onClick={() => setFiltersOpen(false)} className="btn-primary mt-5 w-full">
              Show {data?.count ?? 0} results
            </button>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function SearchIcon() {
  return <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400" />;
}

function FilterPanel({
  topCategories,
  category,
  rating,
  condition,
  availability,
  minPrice,
  maxPrice,
  brand,
  onCategory,
  onUpdate,
  onMinPrice,
  onMaxPrice,
  onBrand,
  onApplyPrice,
  onClear,
}: {
  topCategories: import("../types").Category[];
  category: string;
  rating: string;
  condition: string;
  availability: string;
  minPrice: string;
  maxPrice: string;
  brand: string;
  onCategory: (slug: string) => void;
  onUpdate: (key: string, value?: string | number | null) => void;
  onMinPrice: (value: string) => void;
  onMaxPrice: (value: string) => void;
  onBrand: (value: string) => void;
  onApplyPrice: () => void;
  onClear: () => void;
}) {
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-500">
          <Filter className="h-3.5 w-3.5" /> Filters
        </p>
        <button onClick={onClear} className="text-[10px] font-bold text-brand-600 hover:underline">
          Reset
        </button>
      </div>

      <FilterSection title="Category">
        <button
          onClick={() => onCategory("")}
          className={`block w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium transition ${
            !category ? "bg-brand-50 text-brand-700" : "text-ink-600 hover:bg-ink-50"
          }`}
        >
          All categories
        </button>
        {topCategories.map((item) => (
          <button
            key={item.id}
            onClick={() => onCategory(item.slug)}
            className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium transition ${
              category === item.slug ? "bg-brand-50 text-brand-700" : "text-ink-600 hover:bg-ink-50"
            }`}
          >
            <span className="truncate">{item.icon} {item.name}</span>
            <span className="ml-2 text-[10px] text-ink-400">{item.product_count}</span>
          </button>
        ))}
      </FilterSection>

      <FilterSection title="Price (IDR)">
        <div className="flex items-center gap-2">
          <input value={minPrice} onChange={(event) => onMinPrice(event.target.value)} inputMode="numeric" placeholder="Min" className="input !px-2.5 !py-1.5 text-xs" />
          <span className="text-ink-300">–</span>
          <input value={maxPrice} onChange={(event) => onMaxPrice(event.target.value)} inputMode="numeric" placeholder="Max" className="input !px-2.5 !py-1.5 text-xs" />
        </div>
        <button onClick={onApplyPrice} className="btn-secondary mt-2 w-full !py-1.5 text-xs">Apply price</button>
      </FilterSection>

      <FilterSection title="Rating">
        {RATING_OPTIONS.map((value) => (
          <label key={value} className="flex cursor-pointer items-center gap-2 py-1 text-xs text-ink-600">
            <input
              type="radio"
              name="rating"
              checked={rating === String(value)}
              onChange={() => onUpdate("rating", value)}
              className="accent-brand-500"
            />
            {value}★ & up
          </label>
        ))}
        {rating ? (
          <button onClick={() => onUpdate("rating")} className="text-[10px] font-bold text-brand-600">Clear rating</button>
        ) : null}
      </FilterSection>

      <FilterSection title="Condition">
        {Object.entries(CONDITION_LABELS).map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-2 py-1 text-xs text-ink-600">
            <input
              type="radio"
              name="condition"
              checked={condition === value}
              onChange={() => onUpdate("condition", value)}
              className="accent-brand-500"
            />
            {label}
          </label>
        ))}
        {condition ? (
          <button onClick={() => onUpdate("condition")} className="text-[10px] font-bold text-brand-600">Clear condition</button>
        ) : null}
      </FilterSection>

      <FilterSection title="Availability">
        {[
          ["in_stock", "In stock"],
          ["out_of_stock", "Out of stock"],
        ].map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-2 py-1 text-xs text-ink-600">
            <input
              type="radio"
              name="availability"
              checked={availability === value}
              onChange={() => onUpdate("availability", value)}
              className="accent-brand-500"
            />
            {label}
          </label>
        ))}
      </FilterSection>

      <FilterSection title="Brand">
        <input
          value={brand}
          onChange={(event) => onBrand(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && onApplyPrice()}
          placeholder="e.g. Aurora"
          className="input !px-2.5 !py-1.5 text-xs"
        />
        <button onClick={onApplyPrice} className="btn-secondary mt-2 w-full !py-1.5 text-xs">Apply brand</button>
      </FilterSection>
    </div>
  );
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-ink-100 py-3 first:border-t-0 first:pt-0">
      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-400">{title}</p>
      {children}
    </div>
  );
}