import { useEffect, useRef, useState } from "react";
import { Bot, Compass, Loader2, Search, Sparkles, Wand2 } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAiStatus } from "../lib/queries";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { money } from "../lib/format";
import { ProductImage } from "../components/product/ProductImage";
import { Rating } from "../components/ui/Rating";
import { SimulationNotice } from "../components/ui/SimulationNotice";
import type { AiRecommendation } from "../types";

const SUGGESTIONS = [
  "I need a mechanical keyboard under Rp1,000,000 for programming",
  "wireless headphones between Rp1,000,000 and Rp2,000,000",
  "a thoughtful novel for a slow weekend",
  "gaming accessories under Rp1,000,000",
  "a gift for someone who loves coffee",
];

export default function AiAssistantPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const initialQuery = params.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<AiRecommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { data: status } = useAiStatus();
  const hasAutoRun = useRef(false);

  const run = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 3) {
      toast.error("Describe the product or budget you have in mind.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/ai/recommend/", { query: trimmed });
      setResult(data);
      navigate(`/ai?q=${encodeURIComponent(trimmed)}`, { replace: true });
    } catch (requestError) {
      const message = errorMessage(requestError);
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery && !hasAutoRun.current) {
      hasAutoRun.current = true;
      run(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-5 text-white sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-200">
              <Bot className="h-3 w-3" /> AI product assistant
              <span className="ml-1 h-1 w-1 rounded-full bg-emerald-400" />
              {status?.provider === "rules" ? "live catalogue" : status?.provider}
            </span>
            <h1 className="mt-3 max-w-2xl font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Tell me what you need. I’ll search the real Endorbit listings.
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-300">
              The assistant understands budgets and categories, retrieves current listings
              published by the community, ranks them, and explains why each one fits.
            </p>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                run(query);
              }}
              className="mt-5 flex flex-col gap-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <textarea
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      run(query);
                    }
                  }}
                  rows={1}
                  maxLength={400}
                  placeholder="e.g. I need a mechanical keyboard under Rp1,000,000 for programming"
                  className="min-h-[46px] w-full resize-none rounded-2xl border border-white/15 bg-white py-3 pl-11 pr-4 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-400"
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary shrink-0 !rounded-2xl">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                Find products
              </button>
            </form>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => {
                    setQuery(suggestion);
                    run(suggestion);
                  }}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-ink-200 transition hover:bg-white/10"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error ? (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">{error}</div>
        ) : null}

        {loading ? (
          <div className="mt-6 space-y-3">
            <div className="skeleton h-24" />
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((index) => <div key={index} className="skeleton h-40" />)}
            </div>
          </div>
        ) : result ? (
          <div className="mt-6">
            <div className="card border-brand-100 bg-gradient-to-br from-brand-50/60 via-white to-cream p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-brand-600">
                      {result.assistant === "llm" ? "AI explanation" : "Assistant summary"}
                    </p>
                    <span className="chip">{result.products.length} matching listings</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-ink-700">{result.answer}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {result.filters.max_price ? <span className="chip">Max Rp{result.filters.max_price.toLocaleString("id-ID")}</span> : null}
                    {result.filters.min_price ? <span className="chip">Min Rp{result.filters.min_price.toLocaleString("id-ID")}</span> : null}
                    {result.filters.category ? <span className="chip">Category: {result.filters.category}</span> : null}
                    {result.filters.tokens?.slice(0, 5).map((token) => <span key={token} className="chip">“{token}”</span>)}
                  </div>
                </div>
              </div>
            </div>

            {result.products.length ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {result.products.map((product) => (
                  <Link
                    key={product.id}
                    to={`/products/${product.slug}`}
                    className="card group flex gap-3 p-3 transition hover:-translate-y-0.5 hover:shadow-lift"
                  >
                    <ProductImage src={product.cover_image} alt={product.name} className="h-28 w-28 shrink-0 rounded-xl sm:h-32 sm:w-32" />
                    <div className="min-w-0 flex-1 py-0.5">
                      <p className="text-[9px] font-bold uppercase tracking-wide text-brand-600">{product.category.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-5 text-ink-900">{product.name}</p>
                      <div className="mt-1"><Rating value={product.rating_average} count={product.review_count} size="xs" /></div>
                      <p className="mt-1 text-sm font-extrabold text-ink-900">{money(product.price)}</p>
                      <p className="mt-0.5 truncate text-[10px] text-ink-400">{product.seller.display_name} · {product.stock} in stock</p>
                      <p className="mt-1.5 line-clamp-2 rounded-lg bg-brand-50/70 px-2 py-1 text-[9px] leading-relaxed text-brand-800">
                        {product.match_reason}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="card mt-4 px-5 py-12 text-center">
                <Compass className="mx-auto h-8 w-8 text-ink-300" />
                <p className="mt-2 text-sm font-bold text-ink-800">No live listings match yet</p>
                <p className="mt-1 text-xs text-ink-400">
                  Try a broader description, a different category, or a higher budget. You can
                  also publish a listing yourself.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Link to="/products" className="btn-secondary">Browse all products</Link>
                  <Link to="/sell" className="btn-primary">Publish a listing</Link>
                </div>
              </div>
            )}

            <div className="mt-4"><SimulationNotice text={result.simulation_notice} /></div>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              ["1", "Understand the request", "Budget, category and product terms are extracted from your sentence."],
              ["2", "Retrieve live listings", "Only products currently published in the shared marketplace are considered."],
              ["3", "Rank and explain", "Results are ranked by relevance, price fit and community signals — with a reason for each."],
            ].map(([step, title, text]) => (
              <div key={step} className="card p-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-900 text-xs font-bold text-white">{step}</span>
                <p className="mt-3 text-xs font-bold text-ink-900">{title}</p>
                <p className="mt-1 text-[10px] leading-relaxed text-ink-400">{text}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink-100 bg-white px-4 py-3 text-[10px] text-ink-400">
          <span>{status?.catalogue || "Live marketplace listings"} · recommendations never change prices or inventory</span>
          <Link to="/simulation-policy" className="font-bold text-brand-600">Simulation policy</Link>
        </div>
      </div>
    </div>
  );
}