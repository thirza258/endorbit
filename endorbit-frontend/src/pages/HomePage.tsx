import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  ChevronRight,
  FlaskConical,
  Heart,
  PackageCheck,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useHome } from "../lib/queries";
import { money, relativeTime } from "../lib/format";
import { ProductGrid } from "../components/product/ProductGrid";
import { ProductImage } from "../components/product/ProductImage";
import { ProductGridSkeleton } from "../components/ui/Spinner";
import { Rating } from "../components/ui/Rating";
import { SimulationPill } from "../components/ui/SimulationNotice";
import { Avatar } from "../components/ui/Avatar";
import { CategoryIcon } from "../components/marketplace/CategoryIcon";

export default function HomePage() {
  const { data, isLoading } = useHome();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    navigate(`/products${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
  };

  const featured = data?.featured?.[0];
  const secondary = data?.featured?.[1];
  const tertiary = data?.featured?.[2];

  return (
    <div>
      <section className="container-page pt-5 sm:pt-7">
        <div className="relative overflow-hidden rounded-[1.75rem] bg-ink-950 text-white sm:rounded-[2.25rem]">
          <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 h-96 w-96 rounded-full bg-teal-500/10 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:56px_56px]" />

          <div className="relative grid min-w-0 items-center gap-10 px-5 pb-10 pt-10 sm:px-9 sm:pb-14 sm:pt-14 lg:grid-cols-[1.02fr_0.98fr] lg:px-14 lg:py-16">
            <div className="min-w-0">
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <SimulationPill />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-ink-200">
                  <Users className="h-3 w-3 text-brand-300" /> {data?.stats.sellers ?? "—"} community sellers
                </span>
              </div>

              <motion.h1
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="max-w-xl text-balance font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]"
              >
                A marketplace built by{" "}
                <span className="relative whitespace-nowrap text-brand-400">
                  everyone
                  <svg className="absolute -bottom-1 left-0 w-full" height="8" viewBox="0 0 200 8" preserveAspectRatio="none">
                    <path d="M1 6C40 2 100 1 199 5" stroke="#f57438" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                  </svg>
                </span>
                .
              </motion.h1>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-ink-300 sm:text-base">
                Discover listings from real people, publish your own in minutes, and
                experience checkout end-to-end. Endorbit is a shared e-commerce
                simulation — no registration wall, no real payments.
              </p>

              <form onSubmit={submit} className="mt-7 flex w-full min-w-0 max-w-lg items-center gap-2 rounded-full bg-white p-1.5 shadow-lift">
                <Search className="ml-3 h-4 w-4 shrink-0 text-ink-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Try “mechanical keyboard under Rp1,000,000”"
                  aria-label="Search products"
                  className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
                />
                <button type="submit" className="btn-primary !px-4 !py-2 text-xs">
                  Explore
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <Link to="/sell" className="btn border border-white/15 bg-white/5 text-white hover:bg-white/10">
                  <Store className="h-4 w-4" /> Start selling
                </Link>
                <Link to="/ai" className="btn border border-brand-400/30 bg-brand-500/10 text-brand-200 hover:bg-brand-500/20">
                  <Bot className="h-4 w-4" /> Ask the AI assistant
                </Link>
              </div>

              <dl className="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-white/10 pt-5">
                {[
                  ["Live listings", data?.stats.products ?? "—"],
                  ["Simulated orders", data?.stats.simulated_orders ?? "—"],
                  ["Verified reviews", data?.stats.reviews ?? "—"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">{label}</dt>
                    <dd className="mt-1 font-display text-xl font-extrabold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative mx-auto hidden w-full max-w-md lg:block">
              <div className="absolute inset-8 rotate-6 rounded-[2rem] border border-white/10 bg-white/5" />
              {featured ? (
                <Link
                  to={`/products/${featured.slug}`}
                  className="relative block overflow-hidden rounded-[1.75rem] border border-white/15 bg-white p-3 shadow-2xl transition hover:-translate-y-1"
                >
                  <ProductImage
                    src={featured.cover_image}
                    alt={featured.name}
                    className="aspect-[4/3] w-full rounded-[1.2rem]"
                  />
                  <div className="flex items-end justify-between gap-3 px-1.5 pb-1 pt-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-brand-600">Featured listing</p>
                      <p className="mt-0.5 line-clamp-1 font-display text-sm font-bold text-ink-900">{featured.name}</p>
                      <p className="mt-0.5 text-xs font-semibold text-ink-900">{money(featured.price)}</p>
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-900 text-white">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              ) : (
                <div className="skeleton relative aspect-[4/3] w-full rounded-[1.75rem]" />
              )}

              {secondary ? (
                <Link
                  to={`/products/${secondary.slug}`}
                  className="absolute -bottom-8 -left-6 w-44 -rotate-3 overflow-hidden rounded-2xl border border-white/20 bg-white p-2 shadow-2xl transition hover:rotate-0"
                >
                  <ProductImage src={secondary.cover_image} alt={secondary.name} className="aspect-square w-full rounded-xl" />
                  <p className="mt-2 line-clamp-1 px-1 pb-0.5 text-[11px] font-bold text-ink-900">{secondary.name}</p>
                </Link>
              ) : null}
              {tertiary ? (
                <Link
                  to={`/products/${tertiary.slug}`}
                  className="absolute -right-4 -top-8 w-36 rotate-6 overflow-hidden rounded-2xl border border-white/20 bg-white p-2 shadow-2xl transition hover:rotate-0"
                >
                  <ProductImage src={tertiary.cover_image} alt={tertiary.name} className="aspect-square w-full rounded-xl" />
                  <p className="mt-2 line-clamp-1 px-1 pb-0.5 text-[11px] font-bold text-ink-900">{tertiary.name}</p>
                </Link>
              ) : null}

              <div className="absolute -bottom-10 right-2 flex items-center gap-2 rounded-2xl border border-white/15 bg-ink-900/90 px-3 py-2 text-[10px] font-semibold text-white shadow-xl backdrop-blur">
                <BadgeCheck className="h-4 w-4 text-emerald-400" />
                Guest-friendly checkout
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category rail */}
      <section className="container-page mt-8 sm:mt-10">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Browse the aisles</p>
            <h2 className="section-title mt-1">Shop by category</h2>
          </div>
          <Link to="/products" className="hidden items-center gap-1 text-xs font-bold text-ink-500 hover:text-brand-600 sm:flex">
            All categories <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {isLoading || !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="skeleton h-[104px]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {data.categories.slice(0, 12).map((category) => (
              <Link
                key={category.id}
                to={`/category/${category.slug}`}
                className="group card flex items-center gap-3 px-3.5 py-3 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 transition group-hover:bg-brand-100">
                  <CategoryIcon slug={category.slug} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-xs font-bold leading-4 text-ink-900">{category.name}</span>
                  <span className="mt-0.5 block text-[10px] font-medium text-ink-400">
                    {category.product_count} listings
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Trending */}
      <ProductSection
        eyebrow="Moving fast"
        title="Trending right now"
        subtitle="The listings the community is viewing and buying the most this week."
        products={data?.trending}
        loading={isLoading}
        icon={TrendingUp}
        actionTo="/products?sort=views"
      />

      {/* Sell promo */}
      <section className="container-page mt-12">
        <div className="relative overflow-hidden rounded-3xl border border-ink-100 bg-gradient-to-br from-brand-50 via-white to-cream p-6 sm:p-9">
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-brand-200/50 blur-2xl" />
          <div className="relative grid items-center gap-6 md:grid-cols-[1.3fr_0.7fr]">
            <div>
              <p className="eyebrow">Zero registration required</p>
              <h2 className="mt-2 max-w-xl font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">
                Turn something you own into a listing in under two minutes.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-500">
                Guest sellers can publish up to 15 active listings. Your storefront,
                variants, stock and incoming orders are all managed from one dashboard.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to="/sell" className="btn-primary">Publish a listing <ArrowRight className="h-4 w-4" /></Link>
                <Link to="/about" className="btn-secondary">How Endorbit works</Link>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center md:grid-cols-1 md:text-left">
              {[
                [Sparkles, "AI-assisted discovery"],
                [ShieldCheck, "Moderated marketplace"],
                [PackageCheck, "Full order lifecycle"],
              ].map(([Icon, label]) => {
                const IconComponent = Icon as typeof Sparkles;
                return (
                  <div key={label as string} className="rounded-2xl border border-ink-100 bg-white/80 px-3 py-3 md:flex md:items-center md:gap-3">
                    <IconComponent className="mx-auto h-4 w-4 text-brand-500 md:mx-0" />
                    <span className="mt-1 block text-[11px] font-bold text-ink-700 md:mt-0">{label as string}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Recently added */}
      <ProductSection
        eyebrow="Fresh from the community"
        title="Recently added"
        subtitle="New listings published by guests and registered sellers."
        products={data?.recent}
        loading={isLoading}
        icon={Sparkles}
        actionTo="/products?sort=newest"
      />

      {/* Best rated + recommended */}
      <section className="container-page mt-12 grid gap-8 lg:grid-cols-2">
        <div>
          <SectionHeading eyebrow="Community favourites" title="Best rated" icon={Star} actionTo="/products?sort=rating" />
          {isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {data?.best_rated.slice(0, 4).map((product) => (
                <MiniProduct key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
        <div>
          <SectionHeading eyebrow="Picked for this browser" title="Recommended for you" icon={Heart} actionTo="/ai/recommended" />
          {isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {data?.recommended.slice(0, 4).map((product) => (
                <MiniProduct key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* New sellers */}
      <section className="container-page mt-12">
        <SectionHeading eyebrow="Meet the community" title="New sellers to watch" icon={Store} actionTo="/products" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.new_sellers ?? []).map((seller) => (
            <div key={seller.seller_id} className="card flex items-center gap-3 p-4">
              <Avatar name={seller.seller__display_name} src={seller.seller__avatar_url} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink-900">{seller.seller__display_name}</p>
                <p className="mt-0.5 text-[11px] text-ink-500">
                  {seller.products} listing{seller.products === 1 ? "" : "s"} · joined {relativeTime(seller.seller__joined_at)}
                </p>
              </div>
              <Link to={`/sellers/${seller.seller_id}`} className="btn-secondary btn-sm">Visit</Link>
            </div>
          ))}
        </div>
      </section>

      {/* Activity + AI */}
      <section className="container-page mt-12 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <div>
              <p className="eyebrow">Privacy-safe</p>
              <h2 className="font-display text-lg font-bold text-ink-900">Marketplace activity</h2>
            </div>
            <span className="chip"><Users className="h-3 w-3" /> Live</span>
          </div>
          <ul className="divide-y divide-ink-50">
            {(data?.activity ?? []).slice(0, 6).map((event, index) => (
              <li key={`${event.type}-${index}`}>
                <Link to={`/products/${event.product.slug}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-cream/70">
                  <ProductImage src={event.product.cover_image} alt={event.product.name} className="h-11 w-11 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-xs font-semibold text-ink-800">{event.title}</p>
                    <p className="mt-0.5 text-[10px] font-medium text-ink-400">{event.subtitle} · {relativeTime(event.at)}</p>
                  </div>
                  {event.type === "review" ? <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" /> : <Sparkles className="h-4 w-4 shrink-0 text-brand-400" />}
                </Link>
              </li>
            ))}
            {!isLoading && !data?.activity.length ? (
              <li className="px-5 py-8 text-center text-xs text-ink-400">No activity yet. Publish the first listing.</li>
            ) : null}
          </ul>
        </div>

        <div className="relative overflow-hidden rounded-3xl bg-ink-900 p-6 text-white">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-500/30 blur-2xl" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-200">
            <Bot className="h-3 w-3" /> AI discovery
          </span>
          <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight">Describe what you need. We’ll search the live catalogue.</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">
            The assistant extracts your budget and category, ranks real listings, and
            explains why each one matches. No invented products, no imaginary prices.
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {["gaming under Rp1,000,000", "books for a slow weekend", "wireless headphones"].map((text) => (
              <Link key={text} to={`/ai?q=${encodeURIComponent(text)}`} className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-ink-200 hover:bg-white/10">
                {text}
              </Link>
            ))}
          </div>
          <Link to="/ai" className="btn mt-5 bg-white text-ink-900 hover:bg-ink-100">
            Open the assistant <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="container-page mt-12">
        <div className="grid gap-3 rounded-3xl border border-ink-100 bg-white p-5 sm:grid-cols-3 sm:p-6">
          {[
            [FlaskConical, "Every transaction is simulated", "Prices, payments and delivery are fictional by design."],
            [ShieldCheck, "Built for safe participation", "Rate limits, moderation and verified-purchase reviews."],
            [Users, "One shared marketplace", "A listing created by one visitor is discoverable by everyone."],
          ].map(([Icon, title, text]) => {
            const IconComponent = Icon as typeof FlaskConical;
            return (
              <div key={title as string} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                  <IconComponent className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-ink-900">{title as string}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-500">{text as string}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  icon: Icon,
  actionTo,
}: {
  eyebrow: string;
  title: string;
  icon: typeof Sparkles;
  actionTo: string;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="section-title mt-1 flex items-center gap-2">
          <Icon className="h-5 w-5 text-brand-500" /> {title}
        </h2>
      </div>
      <Link to={actionTo} className="flex items-center gap-1 text-xs font-bold text-ink-500 hover:text-brand-600">
        See all <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

function ProductSection({
  eyebrow,
  title,
  subtitle,
  products,
  loading,
  icon,
  actionTo,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  products?: import("../types").Product[];
  loading: boolean;
  icon: typeof Sparkles;
  actionTo: string;
}) {
  const Icon = icon;
  return (
    <section className="container-page mt-12">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="section-title mt-1 flex items-center gap-2">
            <Icon className="h-5 w-5 text-brand-500" />
            {title}
          </h2>
          <p className="mt-1 text-xs text-ink-500">{subtitle}</p>
        </div>
        <Link to={actionTo} className="flex items-center gap-1 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-xs font-bold text-ink-600 hover:border-ink-300">
          View all <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {loading ? <ProductGridSkeleton count={8} /> : <ProductGrid products={products ?? []} />}
    </section>
  );
}

function MiniProduct({ product }: { product: import("../types").Product }) {
  return (
    <Link to={`/products/${product.slug}`} className="card group flex gap-3 p-2.5 transition hover:-translate-y-0.5 hover:shadow-lift">
      <ProductImage src={product.cover_image} alt={product.name} className="h-20 w-20 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 py-0.5">
        <p className="line-clamp-2 text-xs font-bold leading-4 text-ink-900">{product.name}</p>
        <div className="mt-1"><Rating value={product.rating_average} count={product.review_count} size="xs" /></div>
        <p className="mt-1 text-sm font-extrabold text-ink-900">{money(product.price)}</p>
        <p className="truncate text-[10px] text-ink-400">{product.seller.display_name}</p>
      </div>
    </Link>
  );
}