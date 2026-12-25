"use client";

import { AlertTriangle, Clock, FileQuestion } from "lucide-react";
import { useState } from "react";
import { CaseMessageThread } from "@/components/messaging/CaseMessageThread";
import type { AdminCasesData } from "@/lib/queries/admin";

const STAGE_OPTIONS = [
  "ALL",
  "INTAKE_PENDING",
  "ROUTED_TO_HOSPITALS",
  "QUOTED",
  "QUOTE_ACCEPTED",
  "DEPOSIT_PAID",
  "VISA_PREP",
  "VISA_APPROVED",
  "TRAVEL_CONFIRMED",
  "IN_TREATMENT",
  "RECOVERY",
  "COMPLETED",
  "CANCELLED",
];

export function AdminCasesClient({ data }: { data: AdminCasesData }) {
  const [stageFilter, setStageFilter] = useState("ALL");
  const [activeMsgCaseId, setActiveMsgCaseId] = useState<string | null>(null);

  const filtered =
    stageFilter === "ALL"
      ? data.cases
      : data.cases.filter((c) => c.status === stageFilter);

  const breachedCount = data.cases.filter((c) => c.isSlaBreached).length;
  const openDocsTotal = data.cases.reduce(
    (sum, c) => sum + c.openHospitalDocRequests,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Coordination Desk
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Active Cases
          </h1>
        </div>

        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
        >
          {STAGE_OPTIONS.map((stage) => (
            <option key={stage} value={stage}>
              {stage === "ALL" ? "All stages" : stage.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </div>

      {/* Quick Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Cases</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {data.cases.length}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
          <p className="text-xs font-medium text-rose-700">SLA Breached</p>
          <p className="mt-1 text-2xl font-bold text-rose-900">{breachedCount}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-xs font-medium text-amber-800">
            Open Hospital Doc Requests
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-950">{openDocsTotal}</p>
        </div>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No cases match the selected stage.
          </p>
        ) : (
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Case / Patient</th>
                <th className="px-5 py-3">Doctor &amp; Hospital</th>
                <th className="px-5 py-3">Stage</th>
                <th className="px-5 py-3">SLA</th>
                <th className="px-5 py-3">Travel</th>
                <th className="px-5 py-3 text-right">Open Docs</th>
                <th className="px-5 py-3 text-right">Latest Quote</th>
                <th className="px-5 py-3 text-right">Thread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.id} className="align-top">
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900">
                      {c.patientName}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        ({c.patientCountry})
                      </span>
                    </div>
                    <div className="font-mono text-xs text-slate-400">
                      {c.id.slice(0, 8)} · {c.assignedCoordinatorId ?? "Unassigned"}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-800">
                      {c.doctorName ?? "—"}
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.hospitalName ?? "—"}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                      {c.status.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    {c.isSlaBreached ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                        <AlertTriangle className="h-3 w-3" />
                        Overdue
                      </span>
                    ) : c.slaDueAt ? (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                        <Clock className="h-3 w-3" />
                        {new Date(c.slaDueAt).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    {c.travelStatus ? c.travelStatus.replaceAll("_", " ") : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {c.openHospitalDocRequests > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                        <FileQuestion className="h-3 w-3" />
                        {c.openHospitalDocRequests}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">0</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right text-xs font-medium text-slate-800">
                    {c.latestQuote
                      ? `${c.latestQuote.currency} ${c.latestQuote.indicativeCostMin.toLocaleString()}–${c.latestQuote.indicativeCostMax.toLocaleString()}`
                      : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMsgCaseId((prev) =>
                          prev === c.id ? null : c.id,
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700"
                    >
                      {activeMsgCaseId === c.id ? "Close" : "Messages"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {activeMsgCaseId && (
        <CaseMessageThread
          caseId={activeMsgCaseId}
          canPostInternal
          canPostLogistics
          title={`Coordinator Thread — Case ${activeMsgCaseId.slice(0, 8)}`}
        />
      )}
    </div>
  );
}
