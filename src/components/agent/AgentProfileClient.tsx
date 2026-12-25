"use client";

import { AlertCircle, CheckCircle2, Loader2, Lock, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { AdminEditLockBanner } from "@/components/admin/AdminEditLockBanner";
import { CountrySelect } from "@/components/ui/CountrySelect";
import { PageLoader } from "@/components/ui/PageLoader";

interface AgentProfile {
  id: string;
  referralCode: string;
  agentType: string;
  fullName: string;
  companyName: string;
  email: string;
  phoneE164: string;
  countryCode: string;
  defaultCommissionModel: string;
  defaultRateValue: number;
  payoutCurrency: string;
  payoutDetailsJson: Record<string, unknown>;
  isVerified: boolean;
}

export function AgentProfileClient({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {
  const [adminEditUnlocked, setAdminEditUnlocked] = useState(false);
  const isReadOnly = isAdmin && !adminEditUnlocked;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [referralCode, setReferralCode] = useState("");
  const [commissionSummary, setCommissionSummary] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phoneE164, setPhoneE164] = useState("");
  const [countryCode, setCountryCode] = useState("IN");
  const [payoutJsonText, setPayoutJsonText] = useState("{}");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/agent/profile", { cache: "no-store" });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          profile?: AgentProfile;
        };
        if (cancelled) return;
        if (!res.ok || !json.profile) {
          setError(json.error ?? "Unable to load partner profile.");
          return;
        }
        const p = json.profile;
        setReferralCode(p.referralCode);
        setCommissionSummary(
          p.defaultCommissionModel === "FIXED_FEE"
            ? `${p.payoutCurrency} ${p.defaultRateValue.toFixed(2)} (Fixed)`
            : `${p.defaultRateValue}% (${p.defaultCommissionModel})`,
        );
        setEmail(p.email);
        setFullName(p.fullName);
        setCompanyName(p.companyName);
        setPhoneE164(p.phoneE164);
        setCountryCode(p.countryCode);
        setPayoutJsonText(JSON.stringify(p.payoutDetailsJson ?? {}, null, 2));
      } catch {
        if (!cancelled) setError("Unable to load partner profile right now.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    let parsedPayout: Record<string, unknown>;
    try {
      const val = JSON.parse(payoutJsonText || "{}") as unknown;
      if (!val || typeof val !== "object" || Array.isArray(val)) {
        setError("Payout details must be a JSON object.");
        setSaving(false);
        return;
      }
      parsedPayout = val as Record<string, unknown>;
    } catch {
      setError("Payout details contains invalid JSON.");
      setSaving(false);
      return;
    }

    try {
      const res = await fetch("/api/agent/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          companyName: companyName.trim() || null,
          phoneE164: phoneE164.trim() || null,
          countryCode: countryCode.trim().toUpperCase(),
          payoutDetailsJson: parsedPayout,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Failed to update partner profile.");
        return;
      }
      setSavedMsg("Partner profile saved.");
    } catch {
      setError("Network error while saving partner profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageLoader />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {isAdmin && (
        <AdminEditLockBanner
          unlocked={adminEditUnlocked}
          onToggle={() => setAdminEditUnlocked((prev) => !prev)}
          entityLabel={fullName || "this partner's profile"}
        />
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {savedMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Admin-locked referral code & commission */}
      <section className="rounded-2xl border border-slate-200 bg-slate-100/70 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-800">
            Referral Code &amp; Commission Terms (Admin-only)
          </h2>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-500">Referral Code</p>
            <p className="font-mono font-semibold text-slate-900">
              {referralCode}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Commission Rate</p>
            <p className="font-medium text-slate-900">{commissionSummary}</p>
          </div>
        </div>
      </section>

      <fieldset
        disabled={isReadOnly}
        className="space-y-6 disabled:opacity-90"
      >
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Contact &amp; Organization
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Full Name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">
              Company / Clinic Name
            </span>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">
              Email{" "}
              <span className="text-xs font-normal text-slate-400">(read-only)</span>
            </span>
            <input
              type="email"
              value={email}
              disabled
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-slate-500"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Phone (E.164)</span>
            <input
              type="tel"
              value={phoneE164}
              onChange={(e) => setPhoneE164(e.target.value)}
              placeholder="+254700123456"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Country</span>
            <CountrySelect
              required
              value={countryCode}
              onChange={setCountryCode}
            />
          </label>
          <label className="block min-w-0 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">
              Payout Details (JSON)
            </span>
            <textarea
              rows={5}
              value={payoutJsonText}
              onChange={(e) => setPayoutJsonText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
        </div>
      </section>

      </fieldset>

      {!isReadOnly && (
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Profile
          </button>
        </div>
      )}
    </form>
  );
}
