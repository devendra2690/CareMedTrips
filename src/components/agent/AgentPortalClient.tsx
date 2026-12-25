"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Plus,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReferralAgentData } from "@/lib/queries/agent";

export function AgentPortalClient({ data }: { data: ReferralAgentData }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneE164, setPhoneE164] = useState("");
  const [countryOfResidence, setCountryOfResidence] = useState("KE");
  const [agentNotes, setAgentNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const agent = data.agent!;
  const referralUrl = `${data.appUrl}/doctors?ref=${encodeURIComponent(agent.referralCode)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ type: "error", text: "Could not copy link automatically." });
    }
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/agent/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentCode: agent.referralCode,
          fullName,
          email,
          phoneE164: phoneE164.trim() || undefined,
          countryOfResidence,
          agentNotes: agentNotes.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to submit patient lead.",
        });
        return;
      }

      setLeadOpen(false);
      setFullName("");
      setEmail("");
      setPhoneE164("");
      setAgentNotes("");
      setFeedback({
        type: "success",
        text: "Patient lead registered with a 9-month attribution window.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error submitting lead." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              Referral Agent Hub
            </span>
            {agent.isVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                <ShieldCheck className="h-3 w-3" />
                Verified Partner
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {agent.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {agent.organizationName ?? agent.agentType} · Code:{" "}
            <span className="font-mono font-semibold text-slate-900">
              {agent.referralCode}
            </span>{" "}
            · Model: {agent.defaultCommissionModel.replaceAll("_", " ")} (
            {agent.defaultRateValue})
          </p>
        </div>

        <button
          type="button"
          onClick={() => setLeadOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Submit New Patient Lead
        </button>
      </div>

      {/* Personal Referral Link */}
      <section className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50 to-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-teal-900">
          <Share2 className="h-4 w-4 text-teal-700" />
          Your Personal Referral Link (9-month first-touch attribution)
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            readOnly
            value={referralUrl}
            className="min-w-0 flex-1 rounded-lg border border-teal-200 bg-white px-3 py-2 font-mono text-xs text-slate-800"
          />
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Link
              </>
            )}
          </button>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Referrals</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {data.kpis.totalReferrals}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Active Cases</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {data.kpis.activeCases}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-xs font-medium text-emerald-800">Paid Out</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950">
            {agent.payoutCurrency} {data.kpis.totalEarned.toFixed(2)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-xs font-medium text-amber-800">Pending Payout</p>
          <p className="mt-1 text-2xl font-bold text-amber-950">
            {agent.payoutCurrency} {data.kpis.pendingPayout.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Referred Patients Pipeline */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Referred Patients Pipeline
          </h2>
          <p className="text-xs text-slate-500">
            High-level status only — clinical records and hospital billing stay
            private.
          </p>
        </div>
        {data.referrals.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No referred patients yet. Share your referral link or submit a lead.
          </p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Patient</th>
                <th className="px-5 py-3">Source</th>
                <th className="px-5 py-3">Referral Status</th>
                <th className="px-5 py-3">Case Stage</th>
                <th className="px-5 py-3">Attribution Expires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.referrals.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    {r.patientName ?? "Pending"}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      {r.patientCountry ? `(${r.patientCountry})` : ""}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    {r.sourceChannel}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                      {r.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    {r.caseStatus ? r.caseStatus.replaceAll("_", " ") : "Pre-Case"}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    {r.attributionExpiresAt
                      ? new Date(r.attributionExpiresAt).toLocaleDateString()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* My Payouts */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">My Payouts</h2>
        </div>
        {data.payouts.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No payouts generated yet. Payouts unlock to DUE once the hospital
            settles its commission invoice.
          </p>
        ) : (
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Case</th>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3 text-right">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.payouts.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                    {p.caseId.slice(0, 8)}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    {p.appliedModel.replaceAll("_", " ")} ({p.appliedRateValue})
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                    {p.currency} {p.amountDue.toFixed(2)}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {p.status.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-500">
                    {p.paymentReference ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Submit Lead Modal */}
      {leadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Submit New Patient Lead
              </h3>
              <button
                type="button"
                onClick={() => setLeadOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Do not paste sensitive medical files here. Our care team collects
              records securely inside the patient vault.
            </p>

            <form onSubmit={handleSubmitLead} className="mt-5 space-y-4">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Full name *</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Email *</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Country (ISO-2) *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={2}
                    value={countryOfResidence}
                    onChange={(e) =>
                      setCountryOfResidence(e.target.value.toUpperCase())
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 uppercase"
                  />
                </label>

                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Phone (E.164)
                  </span>
                  <input
                    type="tel"
                    value={phoneE164}
                    onChange={(e) => setPhoneE164(e.target.value)}
                    placeholder="+254700123456"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                  />
                </label>
              </div>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Coordination notes (optional)
                </span>
                <textarea
                  rows={2}
                  value={agentNotes}
                  onChange={(e) => setAgentNotes(e.target.value)}
                  placeholder="Preferred language, best time to contact…"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLeadOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit Lead
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
