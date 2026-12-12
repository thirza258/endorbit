import { useEffect, useState } from "react";
import { Clock, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { money } from "../../lib/format";
import { ProductImage } from "./ProductImage";

interface RecentProduct {
  slug: string;
  name: string;
  cover_image: string;
  price: string;
}

export function RecentlyViewed({
  currentSlug,
  limit = 6,
}: {
  currentSlug?: string;
  limit?: number;
}) {
  const [items, setItems] = useState<RecentProduct[]>([]);

  useEffect(() => {
    try {
      const parsed = JSON.parse(
        localStorage.getItem("endorbit_recently_viewed") || "[]",
      ) as RecentProduct[];
      setItems(
        parsed
          .filter((item) => item.slug && item.slug !== currentSlug)
          .slice(0, limit),
      );
    } catch {
      setItems([]);
    }
  }, [currentSlug, limit]);

  if (items.length === 0) return null;

  return (
    <section className="mt-10">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">On this browser</p>
          <h2 className="section-title mt-1 flex items-center gap-2">
            <Clock className="h-5 w-5 text-brand-500" /> Recently viewed
          </h2>
        </div>
        <Link to="/products" className="flex items-center gap-1 text-xs font-bold text-ink-500 hover:text-brand-600">
          Keep exploring <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        {items.map((item) => (
          <Link
            key={item.slug}
            to={`/products/${item.slug}`}
            className="card flex w-52 shrink-0 gap-2.5 p-2.5 transition hover:-translate-y-0.5 hover:shadow-lift"
          >
            <ProductImage
              src={item.cover_image}
              alt={item.name}
              className="h-16 w-16 shrink-0 rounded-lg"
            />
            <div className="min-w-0 py-0.5">
              <p className="line-clamp-2 text-[11px] font-bold leading-4 text-ink-900">
                {item.name}
              </p>
              <p className="mt-1 text-xs font-extrabold text-ink-900">
                {money(item.price)}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}