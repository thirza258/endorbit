import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, MessageSquare, Star, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useEligibleReviews, useMyReviews } from "../lib/queries";
import { api, errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { dateLabel, relativeTime } from "../lib/format";
import { Rating } from "../components/ui/Rating";
import { ProductImage } from "../components/product/ProductImage";
import { EmptyState } from "../components/ui/EmptyState";
import { Spinner } from "../components/ui/Spinner";
import { ReviewModal } from "../components/review/ReviewModal";
import type { EligibleReviewItem } from "../types";

export default function ReviewsPage() {
  const queryClient = useQueryClient();
  const { data: eligible, isLoading: eligibleLoading } = useEligibleReviews();
  const { data: mine, isLoading: mineLoading } = useMyReviews();
  const [reviewItem, setReviewItem] = useState<EligibleReviewItem | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  const deleteReview = async (id: number) => {
    if (!confirm("Delete this review? You can write a new one only if the purchase remains eligible.")) return;
    setDeleting(id);
    try {
      await api.delete(`/reviews/${id}/`);
      toast.success("Review deleted.");
      queryClient.invalidateQueries({ queryKey: ["my-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["eligible-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["product"] });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Community voice</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Reviews</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">
            Only buyers with a delivered or completed simulated purchase can review an item.
            Every review below is tied to a real marketplace order.
          </p>
        </div>
        <span className="chip"><MessageSquare className="h-3 w-3" /> {mine?.results.length ?? 0} written</span>
      </div>

      <section className="mt-6">
        <h2 className="font-display text-lg font-bold">Waiting for your review</h2>
        <p className="mt-0.5 text-xs text-ink-400">Delivered purchases that you have not reviewed yet.</p>
        <div className="mt-3">
          {eligibleLoading ? (
            <div className="skeleton h-28" />
          ) : eligible && eligible.results.length ? (
            <div className="space-y-2">
              {eligible.results.map((item) => (
                <div key={item.order_item_id} className="card flex flex-wrap items-center gap-3 p-3.5">
                  <ProductImage src={item.product.image} alt={item.product.name} className="h-14 w-14 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/products/${item.product.slug}`} className="line-clamp-1 text-sm font-bold text-ink-900 hover:text-brand-600">
                      {item.product.name}
                    </Link>
                    <p className="mt-0.5 text-[10px] text-ink-400">
                      Order {item.order_number} · {item.variant || "Standard"} · qty {item.quantity}
                    </p>
                  </div>
                  <button onClick={() => setReviewItem(item)} className="btn-primary btn-sm">
                    <Star className="h-3 w-3" /> Write review
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-ink-100 bg-white px-4 py-6 text-center text-xs text-ink-400">
              Nothing waiting. Reviews open after a simulated delivery completes.
            </div>
          )}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg font-bold">My published reviews</h2>
        <p className="mt-0.5 text-xs text-ink-400">Verified simulated purchases only.</p>
        <div className="mt-3">
          {mineLoading ? (
            <div className="space-y-2">{[0, 1].map((index) => <div key={index} className="skeleton h-32" />)}</div>
          ) : mine && mine.results.length ? (
            <div className="space-y-3">
              {mine.results.map((review) => (
                <article key={review.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div>
                        <Link to={`/products/${review.product.slug}`} className="text-sm font-bold text-ink-900 hover:text-brand-600">
                          {review.product.name}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-ink-400">
                          <span>Order {review.order_number}</span>
                          <span>·</span>
                          <span>{dateLabel(review.created_at)}</span>
                          {review.is_verified ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">
                              <BadgeCheck className="h-2.5 w-2.5" /> Verified
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Rating value={review.rating} showValue={false} size="sm" />
                      <button
                        onClick={() => deleteReview(review.id)}
                        disabled={deleting === review.id}
                        className="rounded-full p-1.5 text-ink-300 hover:bg-red-50 hover:text-red-600"
                        aria-label="Delete review"
                      >
                        {deleting === review.id ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                  {review.title ? <h3 className="mt-2 text-sm font-bold text-ink-900">{review.title}</h3> : null}
                  <p className="mt-1 text-xs leading-relaxed text-ink-600">{review.body}</p>
                  <p className="mt-2 text-[9px] text-ink-400">Published {relativeTime(review.created_at)}</p>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={MessageSquare}
              title="You haven't written any reviews"
              description="Complete a simulated purchase, wait for delivery, and share what you thought. Reviews help the whole community."
              actionLabel="Browse your orders"
              actionTo="/orders"
            />
          )}
        </div>
      </section>

      <ReviewModal item={reviewItem} open={Boolean(reviewItem)} onClose={() => setReviewItem(null)} />
    </div>
  );
}