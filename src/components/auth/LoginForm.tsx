"use client";

import { AlertCircle, Loader2, LogIn, ShieldCheck } from "lucide-react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  getDefaultHomeForRole,
  isSafeRedirectPath,
  type AppRole,
} from "@/lib/auth-roles";

const DEV_LOGIN_SHORTCUTS = [
  { role: "Patient", email: "patient@fullcircle.dev" },
  { role: "Doctor", email: "dr.mehta@fullcircle.dev" },
  { role: "Hospital", email: "intl.desk@sahyadri-med.example.com" },
  { role: "Referral Agent", email: "dr.kamau@nairobi-clinic.example.com" },
  { role: "Travel Partner", email: "ops@medway-travels.example.com" },
  { role: "Admin", email: "admin@fullcircle.dev" },
];

export function LoginForm({
  googleEnabled,
  showDevAccounts = false,
}: {
  googleEnabled: boolean;
  showDevAccounts?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = isSafeRedirectPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError("Invalid email or password.");
        return;
      }

      if (safeNext) {
        router.push(safeNext);
        router.refresh();
        return;
      }

      // Resolve the newly issued session to redirect to the user's role portal.
      const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
      const sessionData = (await sessionRes.json()) as {
        user?: { role?: AppRole };
      } | null;
      const role = sessionData?.user?.role ?? "PATIENT";
      router.push(getDefaultHomeForRole(role));
      router.refresh();
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = () => {
    void signIn("google", { callbackUrl: safeNext ?? "/portal" });
  };

  return (
    <div className="w-full max-w-md space-y-6">
      <div className="text-center">
        <Link href="/" className="inline-flex items-center gap-2.5 text-slate-900">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">
            CareMed<span className="text-teal-700">Trips</span>
          </span>
        </Link>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          Sign in to your portal
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Secure access for patients, clinicians, hospitals, partners, and ops.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            Sign In
          </button>
        </form>

        {googleEnabled && (
          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>OR</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>
        )}

        {googleEnabled && (
          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
          >
            Continue with Google
          </button>
        )}
      </div>

      {/* Subtle local dev quick-fill helper (disabled in production) */}
      {showDevAccounts && (
        <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-4 text-xs text-slate-600">
          <p className="font-semibold text-slate-800">
            Local dev accounts (password:{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-900">
              devpass123
            </code>
            )
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {DEV_LOGIN_SHORTCUTS.map((item) => (
              <button
                key={item.email}
                type="button"
                onClick={() => {
                  setEmail(item.email);
                  setPassword("devpass123");
                  setError(null);
                }}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 font-medium text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-800"
              >
                {item.role}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-center text-xs text-slate-600">
        New patient?{" "}
        <Link
          href={
            safeNext
              ? `/signup?next=${encodeURIComponent(safeNext)}`
              : "/signup"
          }
          className="font-semibold text-teal-700 hover:underline"
        >
          Create an account
        </Link>
        {" · "}
        <Link href="/doctors" className="font-medium text-slate-600 hover:text-teal-700 hover:underline">
          Browse directory
        </Link>
      </p>
    </div>
  );
}
