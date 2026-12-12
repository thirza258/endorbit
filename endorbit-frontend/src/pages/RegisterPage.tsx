import { useState } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../store/auth";
import { errorMessage } from "../lib/api";
import { toast } from "../store/toast";
import { AuthLayout } from "../components/layout/AuthLayout";

export default function RegisterPage() {
  const { register, me } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setSubmitting(true);
    try {
      await register({
        username: username.trim(),
        email: email.trim(),
        password,
        display_name: displayName.trim() || undefined,
      });
      toast.success("Account created. Your guest activity has been migrated.");
      navigate("/account");
    } catch (registerError) {
      setError(errorMessage(registerError));
    } finally {
      setSubmitting(false);
    }
  };

  const passwordChecks = [
    [password.length >= 8, "At least 8 characters"],
    [/[A-Za-z]/.test(password), "Contains a letter"],
    [/\d/.test(password), "Contains a number"],
  ] as const;

  return (
    <AuthLayout
      eyebrow="Join the community"
      title="Create your Endorbit account"
      subtitle="Registration is optional — but it keeps your marketplace identity, listings and history permanent."
      footer={
        <p>
          Already have an account?{" "}
          <Link to="/login" className="link">Sign in</Link>{" "}
          or <Link to="/products" className="link">keep browsing as a guest</Link>.
        </p>
      }
    >
      {me?.guest ? (
        <div className="mb-4 rounded-2xl border border-emerald-100 bg-emerald-50/70 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" /> Your guest activity will move with you
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-emerald-700">
            We will migrate your cart, listings, orders, reviews, wishlist and notifications
            from guest <span className="font-semibold">{me.guest.display_name}</span> to your
            new account. The transfer is verified through your guest session cookie.
          </p>
        </div>
      ) : null}

      <form onSubmit={submit} className="space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="username" className="label">Username</label>
            <input id="username" value={username} onChange={(event) => setUsername(event.target.value)} required minLength={3} maxLength={40} autoComplete="username" className="input" placeholder="orbit_seller" />
          </div>
          <div>
            <label htmlFor="display-name" className="label">Display name (optional)</label>
            <input id="display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} className="input" placeholder="Your public name" />
          </div>
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" className="input" placeholder="you@example.com" />
          <p className="mt-1 text-[9px] text-ink-400">Never shown publicly. We do not send real marketplace email in this simulation.</p>
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <div className="relative">
            <input id="password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="new-password" className="input pr-11" placeholder="At least 8 characters" />
            <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-700" aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {passwordChecks.map(([ok, label]) => (
              <span key={label} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold ${ok ? "bg-emerald-50 text-emerald-700" : "bg-ink-50 text-ink-400"}`}>
                <CheckCircle2 className="h-2.5 w-2.5" /> {label}
              </span>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="confirm" className="label">Confirm password</label>
          <input id="confirm" type={showPassword ? "text" : "password"} value={confirm} onChange={(event) => setConfirm(event.target.value)} required autoComplete="new-password" className="input" placeholder="Repeat your password" />
        </div>
        {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p> : null}
        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          Create account
        </button>
        <p className="text-center text-[9px] leading-relaxed text-ink-400">
          By creating an account you agree to the simulation policy. No real purchases,
          payments or shipments occur on Endorbit.
        </p>
      </form>

      <Link to="/login" className="mt-4 flex items-center justify-center gap-1 text-[11px] font-bold text-ink-500 hover:text-brand-600">
        Already registered? Sign in <ArrowRight className="h-3 w-3" />
      </Link>
    </AuthLayout>
  );
}