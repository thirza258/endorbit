import { useState } from "react";
import { BadgeCheck, Loader2 } from "lucide-react";
import { Modal } from "../ui/Modal";
import { StarPicker } from "../ui/Rating";
import { ProductImage } from "../product/ProductImage";
import { useCreateReview } from "../../lib/queries";
import type { EligibleReviewItem } from "../../types";

export function ReviewModal({
  item,
  open,
  onClose,
}: {
  item: EligibleReviewItem | null;
  open: boolean;
  onClose: () => void;
}) {
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const createReview = useCreateReview();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!item) return;
    createReview.mutate(
      {
        order_item: item.order_item_id,
        rating,
        title: title.trim() || undefined,
        body: body.trim(),
      },
      {
        onSuccess: () => {
          setRating(5);
          setTitle("");
          setBody("");
          onClose();
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Write a verified review"
      description="Only buyers with a delivered or completed simulated purchase can review."
    >
      {item ? (
        <form onSubmit={submit} className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-cream p-3">
            <ProductImage
              src={item.product.image}
              alt={item.product.name}
              className="h-14 w-14 shrink-0 rounded-xl"
            />
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm font-bold text-ink-900">{item.product.name}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                <BadgeCheck className="h-3 w-3" /> Verified simulated purchase · {item.order_number}
              </p>
            </div>
          </div>

          <div>
            <span className="label">Your rating</span>
            <StarPicker value={rating} onChange={setRating} />
          </div>
          <div>
            <label htmlFor="review-title" className="label">Headline (optional)</label>
            <input
              id="review-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              placeholder="Sum it up in a few words"
              className="input"
            />
          </div>
          <div>
            <label htmlFor="review-body" className="label">Your review</label>
            <textarea
              id="review-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              required
              minLength={5}
              maxLength={2000}
              rows={4}
              placeholder="How was the product, the packaging, and the simulated delivery?"
              className="input resize-none"
            />
            <p className="mt-1 text-right text-[10px] text-ink-400">{body.length}/2000</p>
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={createReview.isPending || body.trim().length < 5} className="btn-primary flex-1">
              {createReview.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Publish review
            </button>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}