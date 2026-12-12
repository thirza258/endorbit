import { Minus, Plus } from "lucide-react";

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 20,
  disabled = false,
  compact = false,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  compact?: boolean;
}) {
  const size = compact ? "h-8 w-8" : "h-6 w-6";
  return (
    <div className="inline-flex items-center rounded-full border border-ink-200 bg-white">
      <button
        type="button"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        aria-label="Decrease quantity"
        className={`${compact ? "p-2" : "p-2"} rounded-full text-ink-500 transition hover:text-ink-900 disabled:opacity-30`}
      >
        <Minus className={size} />
      </button>
      <span className="min-w-8 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button
        type="button"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        aria-label="Increase quantity"
        className="rounded-full p-2 text-ink-500 transition hover:text-ink-900 disabled:opacity-30"
      >
        <Plus className={size} />
      </button>
    </div>
  );
}