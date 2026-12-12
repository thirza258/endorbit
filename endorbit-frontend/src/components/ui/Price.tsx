import { money } from "../../lib/format";

export function Price({
  value,
  original,
  currency = "IDR",
  size = "md",
  discount = false,
}: {
  value: string | number;
  original?: string | number | null;
  currency?: string;
  size?: "sm" | "md" | "lg" | "xl";
  discount?: boolean;
}) {
  const priceClass = {
    sm: "text-sm font-bold",
    md: "text-base font-bold",
    lg: "text-xl font-extrabold",
    xl: "text-2xl font-extrabold sm:text-3xl",
  }[size];
  const originalNumber = Number(original ?? 0);
  const numeric = Number(value ?? 0);
  const percent =
    originalNumber > numeric ? Math.round(((originalNumber - numeric) / originalNumber) * 100) : 0;

  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span className={`${priceClass} tracking-tight text-ink-900`}>
        {money(value, currency)}
      </span>
      {originalNumber > numeric ? (
        <span className="text-xs font-medium text-ink-400 line-through">
          {money(original, currency)}
        </span>
      ) : null}
      {discount && percent > 0 ? (
        <span className="rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-600">
          -{percent}%
        </span>
      ) : null}
    </div>
  );
}