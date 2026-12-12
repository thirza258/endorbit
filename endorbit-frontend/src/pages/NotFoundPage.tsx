import { Compass, Home, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { OrbitMark } from "../components/layout/Logo";

export default function NotFoundPage() {
  return (
    <div className="container-page flex min-h-[65vh] items-center justify-center py-12">
      <div className="max-w-lg text-center">
        <div className="relative mx-auto flex h-32 w-32 items-center justify-center">
          <div className="absolute inset-0 animate-pulse rounded-full bg-brand-100/60 blur-xl" />
          <OrbitMark className="relative h-20 w-20" />
        </div>
        <p className="mt-4 font-display text-6xl font-extrabold tracking-tight text-ink-900">404</p>
        <h1 className="mt-1 font-display text-xl font-bold text-ink-900">This orbit is empty.</h1>
        <p className="mt-2 text-sm text-ink-500">
          The page drifted away or never existed. Head back to the shared marketplace and
          find something else to explore.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/" className="btn-primary"><Home className="h-4 w-4" /> Home</Link>
          <Link to="/products" className="btn-secondary"><Search className="h-4 w-4" /> Browse products</Link>
          <Link to="/ai" className="btn-ghost"><Compass className="h-4 w-4" /> Ask the assistant</Link>
        </div>
      </div>
    </div>
  );
}