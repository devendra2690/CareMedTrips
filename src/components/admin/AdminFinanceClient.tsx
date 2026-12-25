"use client";

import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  DollarSign,
  Loader2,
  Receipt,
  TrendingUp,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { AdminFinanceData } from "@/lib/queries/admin";

function formatMoney(amount: number, currency = "USD"): string {
  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminFinanceClient({ data }: { data: AdminFinanceData }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Payment modal state
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(
    data.hospitalSummaries[0]?.hospitalId ?? "",
  );
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("WIRE");
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [paymentBusy, setPaymentBusy] = useState(false);

  const hospitalOpenInvoices = useMemo(
    () =>
      data.invoices.filter(
        (inv) =>
          inv.hospitalId === selectedHospitalId &&
          ["DUE", "PARTIALLY_PAID", "DISPUTED"].includes(inv.status),
      ),
    [data.invoices, selectedHospitalId],
  );

  const totalAllocated = useMemo(
    () =>
      hospitalOpenInvoices.reduce((sum, inv) => {
        const val = Number(allocations[inv.id] ?? 0);
        return sum + (Number.isFinite(val) && val > 0 ? val : 0);
      }, 0),
    [hospitalOpenInvoices, allocations],
  );

  const handleInvoiceAction = async (
    invoiceId: string,
    status: "DUE" | "DISPUTED" | "WAIVED",
  ) => {
    setBusyId(invoiceId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/finance/invoices/${invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to update invoice.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: `Invoice marked ${status} and logged to Audit Trail.`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error updating invoice." });
    } finally {
      setBusyId(null);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeAllocs = hospitalOpenInvoices
      .map((inv) => ({
        invoiceId: inv.id,
        allocatedAmount: Number(allocations[inv.id] ?? 0),
      }))
      .filter((a) => Number.isFinite(a.allocatedAmount) && a.allocatedAmount > 0);

    if (activeAllocs.length === 0) {
      setFeedback({
        type: "error",
        text: "Enter an allocation amount for at least one open invoice.",
      });
      return;
    }

    setPaymentBusy(true);
    setFeedback(null);
    try {
      const currency = hospitalOpenInvoices[0]?.billCurrency ?? "INR";
      const res = await fetch("/api/admin/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospitalId: selectedHospitalId,
          amountReceived: Math.round(totalAllocated * 100) / 100,
          currency,
          paymentMethod,
          paymentReference: paymentRef.trim(),
          allocations: activeAllocs,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        agentPayoutsUnlocked?: number;
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to record payment.",
        });
        return;
      }

      setPaymentModalOpen(false);
      setPaymentRef("");
      setAllocations({});
      setFeedback({
        type: "success",
        text: `Payment recorded across ${activeAllocs.length} invoice(s). Unlocked ${json.agentPayoutsUnlocked ?? 0} agent payout(s) to DUE.`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error recording payment." });
    } finally {
      setPaymentBusy(false);
    }
  };

  const pendingQueue = data.invoices.filter((inv) =>
    ["DRAFT", "DUE", "PARTIALLY_PAID", "DISPUTED"].includes(inv.status),
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Revenue &amp; Reconciliation
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Finance &amp; Agent Payouts
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setPaymentModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <Banknote className="h-4 w-4" />
          Record Payment (Single / Batch)
        </button>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
            <DollarSign className="h-4 w-4" />
            Total Collected
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data.kpis.totalCollected.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-700">
            <Receipt className="h-4 w-4" />
            Total Receivable
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data.kpis.totalReceivable.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-sky-700">
            <TrendingUp className="h-4 w-4" />
            Pipeline Estimated
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {data.kpis.pipelineEstimated.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
      </div>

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

      {/* Per-Hospital Summary */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Per-Hospital Earnings &amp; Pending
          </h2>
        </div>
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3">Hospital</th>
              <th className="px-5 py-3 text-right">Billed Cases</th>
              <th className="px-5 py-3 text-right">Total Earned</th>
              <th className="px-5 py-3 text-right">Total Pending</th>
              <th className="px-5 py-3 text-right">Projected Pipeline</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.hospitalSummaries.map((h) => (
              <tr key={h.hospitalId}>
                <td className="px-5 py-3.5 font-medium text-slate-900">
                  {h.hospitalName}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    ({h.city})
                  </span>
                </td>
                <td className="px-5 py-3.5 text-right">{h.billedCases}</td>
                <td className="px-5 py-3.5 text-right font-semibold text-emerald-700">
                  {h.totalEarned.toFixed(2)}
                </td>
                <td className="px-5 py-3.5 text-right font-semibold text-amber-700">
                  {h.totalPending.toFixed(2)}
                </td>
                <td className="px-5 py-3.5 text-right text-slate-700">
                  {h.projectedPipeline.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Pending / Overdue Invoices Queue */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Pending &amp; Overdue Invoices Queue
          </h2>
        </div>
        {pendingQueue.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No pending or overdue invoices.
          </p>
        ) : (
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Invoice</th>
                <th className="px-5 py-3">Hospital / Patient</th>
                <th className="px-5 py-3 text-right">Due</th>
                <th className="px-5 py-3 text-right">Received</th>
                <th className="px-5 py-3 text-right">Overdue</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingQueue.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold">
                    {inv.invoiceNumber ?? inv.id.slice(0, 8)}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-900">
                      {inv.hospitalName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {inv.patientName}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right font-medium">
                    {formatMoney(inv.commissionAmountDue, inv.billCurrency)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-slate-600">
                    {formatMoney(inv.amountReceived, inv.billCurrency)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {inv.daysOverdue > 0 ? (
                      <span className="rounded bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                        {inv.daysOverdue}d
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex gap-1.5">
                      {inv.status === "DRAFT" && (
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() => void handleInvoiceAction(inv.id, "DUE")}
                          className="rounded bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Finalize DUE
                        </button>
                      )}
                      {inv.status !== "DISPUTED" && (
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() =>
                            void handleInvoiceAction(inv.id, "DISPUTED")
                          }
                          className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900"
                        >
                          Dispute
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === inv.id}
                        onClick={() =>
                          void handleInvoiceAction(inv.id, "WAIVED")
                        }
                        className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600"
                      >
                        Waive
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Agent Payouts */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Agent Payouts
          </h2>
        </div>
        {data.agentPayouts.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No agent payouts created yet.
          </p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Agent</th>
                <th className="px-5 py-3">Hospital Invoice</th>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3 text-right">Amount Due</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.agentPayouts.map((ap) => (
                <tr key={ap.id}>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-900">
                      {ap.agentName}
                    </div>
                    <div className="font-mono text-xs text-slate-500">
                      {ap.referralCode}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                    {ap.invoiceNumber ?? "—"}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    {ap.appliedModel.replaceAll("_", " ")} ({ap.appliedRateValue})
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold">
                    {formatMoney(ap.amountDue, ap.currency)}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {ap.status.replaceAll("_", " ")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Recent Batch Payments */}
      {data.payments.length > 0 && (
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Commission Payments
            </h2>
          </div>
          <ul className="divide-y divide-slate-100">
            {data.payments.map((p) => (
              <li key={p.id} className="px-5 py-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-900">
                      {p.hospitalName}
                    </span>
                    <span className="ml-2 font-mono text-xs text-slate-500">
                      Ref: {p.paymentReference}
                    </span>
                  </div>
                  <span className="font-bold text-emerald-700">
                    {formatMoney(p.amountReceived, p.currency)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Allocated across{" "}
                  {p.allocations
                    .map(
                      (a) =>
                        `${a.invoiceNumber ?? a.invoiceId.slice(0, 8)} (${a.allocatedAmount.toFixed(2)})`,
                    )
                    .join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Record Payment Modal */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Record Commission Payment
              </h3>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Hospital</span>
                  <select
                    value={selectedHospitalId}
                    onChange={(e) => {
                      setSelectedHospitalId(e.target.value);
                      setAllocations({});
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                  >
                    {data.hospitalSummaries.map((h) => (
                      <option key={h.hospitalId} value={h.hospitalId}>
                        {h.hospitalName} ({h.city})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Bank / Wire Reference *
                  </span>
                  <input
                    type="text"
                    required
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="UTR / SWIFT ref"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                  />
                </label>
              </div>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Method</span>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                >
                  <option value="WIRE">SWIFT Wire</option>
                  <option value="NEFT">NEFT / RTGS</option>
                  <option value="ACH">ACH</option>
                </select>
              </label>

              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">
                  Allocate to Open Invoices
                </p>
                {hospitalOpenInvoices.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                    No DUE / PARTIALLY_PAID / DISPUTED invoices for this
                    hospital. Finalize a DRAFT invoice first.
                  </p>
                ) : (
                  <div className="max-h-56 space-y-2 overflow-y-auto">
                    {hospitalOpenInvoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold">
                            {inv.invoiceNumber ?? inv.id.slice(0, 8)}
                          </div>
                          <div className="text-xs text-slate-500">
                            Balance: {formatMoney(inv.balanceDue, inv.billCurrency)}
                          </div>
                        </div>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max={inv.balanceDue}
                          value={allocations[inv.id] ?? ""}
                          onChange={(e) =>
                            setAllocations((prev) => ({
                              ...prev,
                              [inv.id]: e.target.value,
                            }))
                          }
                          placeholder={String(inv.balanceDue)}
                          className="w-28 rounded border border-slate-300 px-2 py-1 text-right text-sm sm:w-32"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-sm font-semibold text-slate-900">
                  Batch Total: {totalAllocated.toFixed(2)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={paymentBusy || hospitalOpenInvoices.length === 0}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {paymentBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    Record Payment
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
