import { FlaskConical } from "lucide-react";

export function SimulationNotice({
  text = "This is a simulated purchase. No real payment has been made and no physical shipment will occur.",
  compact = false,
}: {
  text?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 text-amber-900 ${
        compact ? "px-3 py-2" : "px-4 py-3"
      }`}
    >
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
      <p className={`${compact ? "text-[11px]" : "text-xs"} font-medium leading-5`}>{text}</p>
    </div>
  );
}

export function SimulationPill() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-800">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      Simulated
    </span>
  );
}