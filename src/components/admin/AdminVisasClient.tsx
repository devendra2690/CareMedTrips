"use client";

import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminVisasData } from "@/lib/queries/admin";

const VISA_STATUSES = [
  "PASSPORT_PENDING",
  "VIL_REQUESTED",
  "VIL_ISSUED",
  "APPLIED_BY_PATIENT",
  "APPROVED",
  "REJECTED",
];

export function AdminVisasClient({ data }: { data: AdminVisasData }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refDrafts, setRefDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSave = async (visaId: string, fallbackStatus: string) => {
    setBusyId(visaId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/visas/${visaId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: statusDrafts[visaId] ?? fallbackStatus,
          ...(refDrafts[visaId] !== undefined
            ? { hospitalRefNumber: refDrafts[visaId] }
            : {}),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to update visa status.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: "Visa status updated and recorded in Audit Log.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error updating visa." });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Medical Visa &amp; VIL Tracker
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Visa Applications
        </h1>
      </div>

      {/* Status Counts */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {VISA_STATUSES.map((status) => (
          <div
            key={status}
            className="rounded-xl border border-slate-200 bg-white p-3.5"
          >
            <p className="truncate text-[11px] font-medium text-slate-500">
              {status.replaceAll("_", " ")}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {data.statusCounts[status] ?? 0}
            </p>
          </div>
        ))}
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

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        {data.visas.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No visa applications created yet.
          </p>
        ) : (
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Traveler</th>
                <th className="px-5 py-3">Patient / Hospital</th>
                <th className="px-5 py-3">Hospital VIL Ref</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.visas.map((v) => (
                <tr key={v.id}>
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900">
                      {v.travelerName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {v.travelerType} · {v.nationality}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-800">
                      {v.patientName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {v.hospitalName ?? "—"}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <input
                      type="text"
                      value={refDrafts[v.id] ?? v.hospitalRefNumber ?? ""}
                      onChange={(e) =>
                        setRefDrafts((prev) => ({
                          ...prev,
                          [v.id]: e.target.value,
                        }))
                      }
                      placeholder="VIL ref #"
                      className="w-36 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-mono"
                    />
                  </td>
                  <td className="px-5 py-3.5">
                    <select
                      value={statusDrafts[v.id] ?? v.status}
                      onChange={(e) =>
                        setStatusDrafts((prev) => ({
                          ...prev,
                          [v.id]: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                    >
                      {VISA_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      disabled={busyId === v.id}
                      onClick={() => void handleSave(v.id, v.status)}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      {busyId === v.id && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
