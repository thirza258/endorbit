import { STATUS_LABELS, STATUS_TONES } from "../../lib/format";

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = STATUS_TONES[status] || "bg-ink-50 text-ink-600 border-ink-200";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${tone}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label || STATUS_LABELS[status] || status}
    </span>
  );
}