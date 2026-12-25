"use client";

import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  PlaneTakeoff,
  Plus,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PortalDashboardData } from "@/lib/queries/portal";

type ActiveCase = NonNullable<PortalDashboardData["activeCase"]>;

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function PortalCaseActionsClient({
  activeCase,
  defaultPatientName,
  defaultCountry,
}: {
  activeCase: ActiveCase;
  defaultPatientName: string;
  defaultCountry: string;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  // Add Visa / Passport modal
  const [visaModalOpen, setVisaModalOpen] = useState(false);
  const [travelerType, setTravelerType] = useState<"PATIENT" | "ATTENDANT">(
    "PATIENT",
  );
  const [travelerName, setTravelerName] = useState(defaultPatientName);
  const [nationality, setNationality] = useState(defaultCountry);
  const [passportExpiryDate, setPassportExpiryDate] = useState("");
  const [passportFile, setPassportFile] = useState<File | null>(null);
  const [visaBusy, setVisaBusy] = useState(false);

  const handleQuoteAction = async (
    quoteId: string,
    action: "ACCEPT" | "REJECT",
  ) => {
    setBusyId(quoteId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/patient/quotes/${quoteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        caseStatus?: string | null;
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to respond to quote.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text:
          action === "ACCEPT"
            ? "Quote accepted! Your case is now QUOTE_ACCEPTED and ready for hospital deposit coordination."
            : "Quote declined.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error updating quote." });
    } finally {
      setBusyId(null);
    }
  };

  const handleVisaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVisaBusy(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/patient/visas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: activeCase.id,
          travelerType,
          travelerName: travelerName.trim(),
          nationality: nationality.trim().toUpperCase(),
          passportExpiryDate: passportExpiryDate || undefined,
          ...(passportFile
            ? {
                fileName: passportFile.name,
                mimeType: passportFile.type || "application/pdf",
                fileSizeBytes: Math.max(1, passportFile.size),
              }
            : {}),
        }),
      });

      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        upload?: {
          configured: boolean;
          url: string | null;
          requiredHeaders?: Record<string, string>;
          message?: string;
        } | null;
      };

      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Could not submit visa traveler details.",
        });
        return;
      }

      if (passportFile && json.upload?.configured && json.upload.url) {
        await fetch(json.upload.url, {
          method: "PUT",
          headers: json.upload.requiredHeaders ?? {
            "Content-Type": passportFile.type || "application/pdf",
          },
          body: passportFile,
        });
      }

      setVisaModalOpen(false);
      setPassportFile(null);
      setFeedback({
        type:
          passportFile && json.upload && !json.upload.configured
            ? "warning"
            : "success",
        text:
          passportFile && json.upload && !json.upload.configured
            ? json.upload.message ??
              "Traveler added and status set to VIL_REQUESTED (local dev storage fallback)."
            : passportFile
              ? "Passport submitted and Visa Invitation Letter (VIL) requested!"
              : "Traveler saved with status PASSPORT_PENDING.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error submitting visa info." });
    } finally {
      setVisaBusy(false);
    }
  };

  const handleDownloadVil = async (visaId: string) => {
    setBusyId(visaId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/patient/visas?downloadId=${encodeURIComponent(visaId)}&kind=vil`,
        { cache: "no-store" },
      );
      const json = (await res.json()) as {
        ok?: boolean;
        configured?: boolean;
        url?: string;
        message?: string;
        error?: string;
      };
      if (res.status === 503 && json.configured === false) {
        setFeedback({
          type: "warning",
          text:
            json.message ??
            "Object storage (S3/R2) is not configured in this environment.",
        });
        return;
      }
      if (!res.ok || !json.url) {
        setFeedback({
          type: "error",
          text: json.error ?? "VIL file is not available yet.",
        });
        return;
      }
      window.open(json.url, "_blank", "noopener,noreferrer");
    } catch {
      setFeedback({ type: "error", text: "Network error downloading VIL." });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : feedback.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-950"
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

      {/* Treatment Quotes */}
      {activeCase.quotes.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <FileText className="h-5 w-5 text-teal-700" />
            Treatment Quotes
          </h2>
          {activeCase.quotes.map((quote) => {
            const isBusy = busyId === quote.id;
            return (
              <article
                key={quote.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          quote.status === "ACCEPTED"
                            ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20"
                            : quote.status === "SENT"
                              ? "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-700/20"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {quote.status}
                      </span>
                      <span className="text-xs text-slate-500">
                        {quote.hospitalName} · {quote.doctorName}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-slate-900">
                      {quote.procedureSummary}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Est. hospital stay: {quote.estimatedHospitalDays} days
                      {quote.estimatedRecoveryDays != null
                        ? ` · Recovery: ${quote.estimatedRecoveryDays} days`
                        : ""}
                      {quote.validUntil
                        ? ` · Valid until: ${formatDate(quote.validUntil)}`
                        : ""}
                    </p>
                  </div>

                  <div className="shrink-0 sm:text-right">
                    <p className="text-lg font-bold text-slate-900">
                      {quote.currency}{" "}
                      {quote.indicativeCostMin.toLocaleString()} –{" "}
                      {quote.indicativeCostMax.toLocaleString()}
                    </p>
                    {quote.depositRequiredAmount != null && (
                      <p className="text-xs font-medium text-teal-700">
                        Deposit required: {quote.currency}{" "}
                        {quote.depositRequiredAmount.toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                {(quote.inclusions.length > 0 || quote.exclusions.length > 0) && (
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                    {quote.inclusions.length > 0 && (
                      <div>
                        <p className="font-semibold uppercase text-emerald-800">
                          Inclusions
                        </p>
                        <ul className="mt-1 space-y-1 text-slate-700">
                          {quote.inclusions.map((inc) => (
                            <li key={inc} className="flex items-start gap-1.5">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {quote.exclusions.length > 0 && (
                      <div>
                        <p className="font-semibold uppercase text-slate-500">
                          Exclusions
                        </p>
                        <ul className="mt-1 space-y-1 text-slate-600">
                          {quote.exclusions.map((exc) => (
                            <li key={exc} className="flex items-start gap-1.5">
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                              <span>{exc}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {quote.status === "SENT" && (
                  <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuoteAction(quote.id, "REJECT")}
                      className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuoteAction(quote.id, "ACCEPT")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Accept Quote
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Visa & Travel Passports */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PlaneTakeoff className="h-5 w-5 text-teal-700" />
            <h2 className="text-lg font-semibold text-slate-900">
              Visa &amp; Travel Passports
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setTravelerType(
                activeCase.visas.some((v) => v.travelerType === "PATIENT")
                  ? "ATTENDANT"
                  : "PATIENT",
              );
              setTravelerName(
                activeCase.visas.some((v) => v.travelerType === "PATIENT")
                  ? ""
                  : defaultPatientName,
              );
              setVisaModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Traveler / Passport
          </button>
        </div>

        {activeCase.visas.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Add your passport (and any accompanying attendant) so the hospital
            can issue your Visa Invitation Letter (VIL).
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {activeCase.visas.map((v) => (
              <li
                key={v.id}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {v.travelerName}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {v.travelerType}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        ["VIL_ISSUED", "APPROVED"].includes(v.status)
                          ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20"
                          : "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20"
                      }`}
                    >
                      {v.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Nationality: {v.nationality}
                    {v.passportExpiryDate
                      ? ` · Passport exp: ${formatDate(v.passportExpiryDate)}`
                      : ""}
                    {v.hospitalRefNumber ? ` · VIL Ref: ${v.hospitalRefNumber}` : ""}
                  </p>
                </div>

                {v.hasVil && (
                  <button
                    type="button"
                    disabled={busyId === v.id}
                    onClick={() => void handleDownloadVil(v.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download VIL
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Add Traveler / Passport Modal */}
      {visaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Add Traveler &amp; Passport
              </h3>
              <button
                type="button"
                onClick={() => setVisaModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleVisaSubmit} className="mt-4 space-y-4">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Traveler type</span>
                <select
                  value={travelerType}
                  onChange={(e) =>
                    setTravelerType(e.target.value as "PATIENT" | "ATTENDANT")
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                >
                  <option value="PATIENT">Patient</option>
                  <option value="ATTENDANT">Attendant / Companion</option>
                </select>
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Full name (as on passport) *
                </span>
                <input
                  type="text"
                  required
                  value={travelerName}
                  onChange={(e) => setTravelerName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Nationality (ISO-2) *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={2}
                    value={nationality}
                    onChange={(e) =>
                      setNationality(e.target.value.toUpperCase())
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 uppercase"
                  />
                </label>

                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Passport expiry
                  </span>
                  <input
                    type="date"
                    value={passportExpiryDate}
                    onChange={(e) => setPassportExpiryDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                  />
                </label>
              </div>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Passport bio page scan (optional — triggers VIL request)
                </span>
                <div className="mt-1 flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
                  <Upload className="h-4 w-4 text-teal-700" />
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    onChange={(e) => setPassportFile(e.target.files?.[0] ?? null)}
                    className="w-full text-xs text-slate-700"
                  />
                </div>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVisaModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={visaBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {visaBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {passportFile ? "Upload & Request VIL" : "Save Traveler"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
