"use client";

import { AlertCircle, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { CountrySelect } from "@/components/ui/CountrySelect";
import { isSafeRedirectPath } from "@/lib/auth-roles";

export function SignupForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = isSafeRedirectPath(searchParams.get("next"));

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [countryOfResidence, setCountryOfResidence] = useState("US");
  const [phoneE164, setPhoneE164] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consentToContact, setConsentToContact] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!consentToContact) {
      setError("Please agree to be contacted about your care.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          countryOfResidence,
          phoneE164: phoneE164.trim() || undefined,
          consentToContact: true,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Unable to create your account.");
        return;
      }

      // Sign the newly created patient straight in.
      const signInRes = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (!signInRes || signInRes.error) {
        router.push(
          safeNext
            ? `/login?next=${encodeURIComponent(safeNext)}`
            : "/login",
        );
        return;
      }

      router.push(safeNext ?? "/portal");
      router.refresh();
    } catch {
      setError("Network error while creating your account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-6">
      <div className="text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-slate-900"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span className="text-xl font-bold tracking-tight">
            CareMed<span className="text-teal-700">Trips</span>
          </span>
        </Link>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          Create your patient account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Book video consults, upload scans securely, and track your care
          journey.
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
            <span className="font-medium text-slate-700">Full Name *</span>
            <input
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jane Doe"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-slate-700">Email *</span>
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">Country *</span>
              <CountrySelect
                required
                value={countryOfResidence}
                onChange={setCountryOfResidence}
              />
            </label>

            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">
                WhatsApp / Phone
              </span>
              <input
                type="tel"
                value={phoneE164}
                onChange={(e) => setPhoneE164(e.target.value)}
                placeholder="+14155550199"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">Password *</span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 characters"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </label>

            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">
                Confirm Password *
              </span>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </label>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-600">
            <input
              type="checkbox"
              required
              checked={consentToContact}
              onChange={(e) => setConsentToContact(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span>
              I agree to the{" "}
              <Link
                href="/terms"
                target="_blank"
                className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800"
              >
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                target="_blank"
                className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800"
              >
                Privacy Policy
              </Link>
              , and to CareMedTrips contacting me regarding consultations,
              document requests, and care coordination.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Create Account
          </button>
        </form>

        {googleEnabled && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>OR</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
            <button
              type="button"
              onClick={() =>
                void signIn("google", { callbackUrl: safeNext ?? "/portal" })
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              Continue with Google
            </button>
          </>
        )}
      </div>

      <p className="text-center text-xs text-slate-600">
        Already have an account?{" "}
        <Link
          href={
            safeNext
              ? `/login?next=${encodeURIComponent(safeNext)}`
              : "/login"
          }
          className="font-semibold text-teal-700 hover:underline"
        >
          Sign in
        </Link>
      </p>
      <p className="text-center text-[11px] text-slate-500">
        Doctors, hospitals, and partner agents are onboarded by our admin team.
      </p>
    </div>
  );
}
