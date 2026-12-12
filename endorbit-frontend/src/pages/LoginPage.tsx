import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../store/auth";
import { errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { AuthLayout } from "../components/layout/AuthLayout";

export default function LoginPage() {
  const { login, me } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const next = params.get("next");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      toast.success("Signed in. Welcome back to Endorbit.");
      navigate(next || "/account");
    } catch (loginError) {
      setError(errorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to Endorbit"
      subtitle="Your account keeps your listings, cart, orders and reviews together across devices."
      footer={
        <p>
          New here?{" "}
          <Link to="/register" className="link">Create a free account</Link>{" "}
          or keep browsing as a guest.
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="identifier" className="label">Username or email</label>
          <input
            id="identifier"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            autoComplete="username"
            required
            className="input"
            placeholder="alice or alice@example.com"
          />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              className="input pr-11"
              placeholder="Your password"
            />
            <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700" aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p> : null}
        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          Sign in
        </button>
      </form>

      {me?.guest ? (
        <p className="mt-4 rounded-xl bg-cream px-3 py-2 text-[10px] leading-relaxed text-ink-500">
          Guest activity on this browser — including your cart and listings — will be
          carried into the account you sign into.
        </p>
      ) : null}

      <div className="mt-5 rounded-2xl border border-dashed border-ink-200 bg-cream/60 p-3.5">
        <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Demo accounts (seeded locally)</p>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {["alice", "bob"].map((username) => (
            <button
              key={username}
              type="button"
              onClick={() => {
                setIdentifier(username);
                setPassword("Endorbit123!");
              }}
              className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-left text-[11px] font-semibold text-ink-600 shadow-sm hover:text-brand-600"
            >
              <span>@{username}</span>
              <span className="text-[9px] text-ink-400">fill credentials</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[9px] text-ink-400">Password for all demo users: Endorbit123!</p>
      </div>

      <Link to="/register" className="mt-4 flex items-center justify-center gap-1 text-[11px] font-bold text-ink-500 hover:text-brand-600">
        No account yet? Register and keep your guest activity <ArrowRight className="h-3 w-3" />
      </Link>
    </AuthLayout>
  );
}