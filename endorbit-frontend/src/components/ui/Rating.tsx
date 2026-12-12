import { Star } from "lucide-react";

export function Rating({
  value,
  count,
  size = "sm",
  showValue = true,
}: {
  value: number | string;
  count?: number;
  size?: "xs" | "sm" | "md" | "lg";
  showValue?: boolean;
}) {
  const numeric = Number(value ?? 0);
  const starSize = {
    xs: "h-3 w-3",
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  }[size];
  const textSize = {
    xs: "text-[10px]",
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  }[size];

  return (
    <div className={`flex items-center gap-1.5 ${textSize}`}>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${starSize} ${
              star <= Math.round(numeric)
                ? "fill-amber-400 text-amber-400"
                : "fill-ink-100 text-ink-200"
            }`}
          />
        ))}
      </div>
      {showValue ? (
        <span className="font-semibold text-ink-700">
          {numeric > 0 ? numeric.toFixed(1) : "New"}
        </span>
      ) : null}
      {typeof count === "number" ? (
        <span className="text-ink-400">({count})</span>
      ) : null}
    </div>
  );
}

export function StarPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          aria-label={`${star} star${star === 1 ? "" : "s"}`}
          className="rounded-full p-0.5 transition hover:scale-110"
        >
          <Star
            className={`h-7 w-7 ${
              star <= value
                ? "fill-amber-400 text-amber-400"
                : "fill-ink-100 text-ink-200"
            }`}
          />
        </button>
      ))}
    </div>
  );
}