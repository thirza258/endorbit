import { Link } from "react-router-dom";

export function OrbitMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="17" fill="#162422" />
      <circle cx="32" cy="32" r="12.5" fill="none" stroke="#ec5a1a" strokeWidth="5" />
      <ellipse
        cx="32"
        cy="32"
        rx="23"
        ry="8.5"
        fill="none"
        stroke="#fdcaab"
        strokeWidth="2.6"
        transform="rotate(-28 32 32)"
      />
      <circle cx="46.5" cy="17.5" r="4" fill="#f57438" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group flex items-center gap-2.5" aria-label="Endorbit home">
      <OrbitMark className="h-9 w-9 transition group-hover:rotate-6" />
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-xl font-extrabold tracking-tight text-ink-900">
            Endorbit
          </span>
          <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.2em] text-ink-400">
            Social marketplace
          </span>
        </span>
      ) : null}
    </Link>
  );
}