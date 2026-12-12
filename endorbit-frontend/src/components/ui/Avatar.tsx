import { initials } from "../../lib/format";

export function Avatar({
  name,
  src,
  size = "md",
  className = "",
}: {
  name?: string;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const dimensions = {
    xs: "h-7 w-7 text-[10px]",
    sm: "h-9 w-9 text-xs",
    md: "h-11 w-11 text-sm",
    lg: "h-14 w-14 text-lg",
    xl: "h-20 w-20 text-2xl",
  }[size];

  if (src) {
    return (
      <img
        src={src}
        alt={name || "Seller avatar"}
        className={`${dimensions} shrink-0 rounded-full border border-white object-cover shadow-sm ${className}`}
      />
    );
  }

  return (
    <div
      className={`${dimensions} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 font-bold text-white shadow-sm ${className}`}
    >
      {initials(name)}
    </div>
  );
}