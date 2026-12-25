"use client";

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Eye,
  FilePlus2,
  Loader2,
  Lock,
  Search,
  Send,
  Video,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CaseMessageThread } from "@/components/messaging/CaseMessageThread";
import {
  DocumentPreviewModal,
  type PreviewDocumentTarget,
} from "@/components/portal/DocumentPreviewModal";
import type {
  DoctorPortalAppointment,
  DoctorPortalData,
} from "@/lib/queries/doctor";

type TabKey = "PENDING" | "CONFIRMED" | "FOLLOW_UPS" | "COMPLETED";

const TABS: { key: TabKey; label: string }[] = [
  { key: "PENDING", label: "Pending Review & Docs" },
  { key: "CONFIRMED", label: "Confirmed Upcoming" },
  { key: "FOLLOW_UPS", label: "Post-Op Follow-Ups" },
  { key: "COMPLETED", label: "Completed (Convert to Case)" },
];

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(iso));
}

export function DoctorPortalClient({
  data,
  isAdmin = false,
}: {
  data: DoctorPortalData;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("PENDING");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Per-appointment editable drafts
  const [meetingDrafts, setMeetingDrafts] = useState<Record<string, string>>({});
  const [sharedNoteDrafts, setSharedNoteDrafts] = useState<
    Record<string, string>
  >({});
  const [privateNoteDrafts, setPrivateNoteDrafts] = useState<
    Record<string, string>
  >({});
  const [isSharedDrafts, setIsSharedDrafts] = useState<Record<string, boolean>>(
    {},
  );
  const [extraDocDrafts, setExtraDocDrafts] = useState<Record<string, string>>(
    {},
  );
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>(
    {},
  );
  const [paymentRefDrafts, setPaymentRefDrafts] = useState<
    Record<string, string>
  >({});
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [previewDoc, setPreviewDoc] = useState<PreviewDocumentTarget | null>(
    null,
  );

  // Promote modal state
  const [promoteTarget, setPromoteTarget] =
    useState<DoctorPortalAppointment | null>(null);
  const [promoteHospitalId, setPromoteHospitalId] = useState<string>(
    data.hospitals[0]?.id ?? "",
  );
  const [procSummary, setProcSummary] = useState<string>("");
  const [hospDays, setHospDays] = useState<string>("5");
  const [recovDays, setRecovDays] = useState<string>("14");
  const [costMin, setCostMin] = useState<string>("6500");
  const [costMax, setCostMax] = useState<string>("8200");
  const [depositReq, setDepositReq] = useState<string>("1500");
  const [promoteBusy, setPromoteBusy] = useState<boolean>(false);

  const tabBuckets: Record<TabKey, DoctorPortalAppointment[]> = {
    PENDING: data.appointments.filter(
      (a) =>
        a.appointmentType === "INITIAL_CONSULT" &&
        ["PENDING_REVIEW", "RESCHEDULE_PROPOSED", "DOCS_REQUESTED", "DOCS_SUBMITTED"].includes(
          a.status,
        ),
    ),
    CONFIRMED: data.appointments.filter(
      (a) => a.appointmentType === "INITIAL_CONSULT" && a.status === "CONFIRMED",
    ),
    FOLLOW_UPS: data.appointments.filter(
      (a) => a.appointmentType === "POST_OP_FOLLOW_UP",
    ),
    COMPLETED: data.appointments.filter((a) => a.status === "COMPLETED"),
  };

  const patchAppointment = async (
    appointmentId: string,
    body: Record<string, unknown>,
    successMsg: string,
  ) => {
    setBusyId(appointmentId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/doctor/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to update appointment.",
        });
        return;
      }
      setFeedback({ type: "success", text: successMsg });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error updating appointment." });
    } finally {
      setBusyId(null);
    }
  };

  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoteTarget) return;

    setPromoteBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/doctor/appointments/${promoteTarget.id}/promote`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            primaryHospitalId: promoteHospitalId || undefined,
            quote: procSummary.trim()
              ? {
                  procedureSummary: procSummary.trim(),
                  estimatedHospitalDays: Number(hospDays),
                  estimatedRecoveryDays: recovDays ? Number(recovDays) : undefined,
                  indicativeCostMin: Number(costMin),
                  indicativeCostMax: Number(costMax),
                  depositRequiredAmount: depositReq
                    ? Number(depositReq)
                    : undefined,
                  currency: "USD",
                }
              : undefined,
          }),
        },
      );
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        caseId?: string;
        carriedForwardDocs?: number;
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Could not convert appointment to case.",
        });
        return;
      }

      setPromoteTarget(null);
      setProcSummary("");
      setFeedback({
        type: "success",
        text: `Promoted to Case ${json.caseId?.slice(0, 8)} (status: QUOTED). Carried forward ${json.carriedForwardDocs ?? 0} document(s).`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error promoting appointment." });
    } finally {
      setPromoteBusy(false);
    }
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleAppointments = tabBuckets[activeTab].filter((appt) => {
    if (!normalizedSearch) return true;
    return (
      appt.patient.fullName.toLowerCase().includes(normalizedSearch) ||
      appt.patient.email.toLowerCase().includes(normalizedSearch) ||
      appt.patient.countryOfResidence.toLowerCase().includes(normalizedSearch)
    );
  });

  return (
    <div className="space-y-6">
      {/* Doctor Header + Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Clinical Workbench
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {data.doctor?.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {data.doctor?.primarySpecialty} · {data.appointments.length}{" "}
            appointments · {data.activeCases.length} active cases
          </p>
        </div>

        {isAdmin && data.availableDoctors.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
            <span>Switch:</span>
            {data.availableDoctors.map((doc) => (
              <Link
                key={doc.id}
                href={`/doctor?doctorSlug=${encodeURIComponent(doc.slug)}`}
                className={`rounded px-2 py-0.5 font-medium ${
                  doc.id === data.doctor?.id
                    ? "bg-teal-50 text-teal-800"
                    : "hover:bg-slate-100"
                }`}
              >
                {doc.fullName.replace(/^Dr\.\s*/, "")}
              </Link>
            ))}
          </div>
        )}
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

      {/* Tabs */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tabBuckets[tab.key].length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search bar on its own row so tabs never clip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by patient name, email, or country…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />
          </div>
          {normalizedSearch && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-xs font-medium text-slate-500 hover:text-teal-700"
            >
              Clear filter
            </button>
          )}
        </div>
      </div>

      {/* Appointments List */}
      {visibleAppointments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {normalizedSearch
            ? "No appointments match your search in this tab."
            : "No appointments in this queue yet."}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleAppointments.map((appt) => {
            const isBusy = busyId === appt.id;
            const meetingVal =
              meetingDrafts[appt.id] ?? appt.meetingUrl ?? "";
            const sharedNoteVal =
              sharedNoteDrafts[appt.id] ?? appt.doctorNotes ?? "";
            const privateNoteVal =
              privateNoteDrafts[appt.id] ?? appt.internalClinicalNote ?? "";
            const isSharedVal =
              isSharedDrafts[appt.id] ?? appt.isNoteSharedWithPatient;
            const extraDocVal = extraDocDrafts[appt.id] ?? "";
            const paymentRefVal =
              paymentRefDrafts[appt.id] ?? appt.paymentReference ?? "";
            const paymentCleared =
              appt.isComplimentary ||
              appt.feeAmount === 0 ||
              ["PAID", "WAIVED", "NOT_REQUIRED"].includes(appt.paymentStatus);
            const docsUploaded = appt.documents.filter((d) => d.hasFile).length;
            const isExpanded =
              expandedIds[appt.id] ?? visibleAppointments.length === 1;

            return (
              <article
                key={appt.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setExpandedIds((prev) => ({
                      ...prev,
                      [appt.id]: !isExpanded,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExpandedIds((prev) => ({
                        ...prev,
                        [appt.id]: !isExpanded,
                      }));
                    }
                  }}
                  className={`flex cursor-pointer flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                    isExpanded ? "border-b border-slate-100 bg-slate-50/40" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/15">
                        {appt.status.replaceAll("_", " ")}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {appt.appointmentType === "POST_OP_FOLLOW_UP"
                          ? `Follow-Up #${appt.followUpSequence ?? 1}`
                          : "Initial Consult"}
                      </span>
                      {appt.promotedCase && (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Case Created ({appt.promotedCase.status})
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          paymentCleared
                            ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20"
                            : "bg-amber-50 text-amber-800 ring-amber-600/20"
                        }`}
                      >
                        {appt.isComplimentary || appt.feeAmount === 0
                          ? "Included ($0)"
                          : appt.paymentStatus === "PAID"
                            ? `Paid ($${appt.feeAmount.toFixed(0)})`
                            : appt.paymentStatus === "WAIVED"
                              ? "Fee Waived"
                              : `Payment Pending ($${appt.feeAmount.toFixed(0)})`}
                      </span>
                      {appt.documents.length > 0 && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          Docs: {docsUploaded}/{appt.documents.length} uploaded
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                      {appt.patient.fullName}{" "}
                      <span className="text-sm font-normal text-slate-500">
                        ({appt.patient.countryOfResidence})
                      </span>
                    </h2>
                    <p className="mt-0.5 break-words text-xs text-slate-600 sm:text-sm">
                      {formatDateTime(appt.scheduledStartUtc)} ·{" "}
                      {appt.durationMinutes} min · {appt.patient.email}
                      {appt.patient.timezone ? ` · TZ: ${appt.patient.timezone}` : ""}
                    </p>
                    {appt.package && (
                      <p className="mt-0.5 text-xs text-teal-700">
                        Package interest: {appt.package.title}
                      </p>
                    )}
                  </div>

                  <div
                    className="flex shrink-0 flex-wrap items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {appt.status !== "CONFIRMED" &&
                      appt.status !== "COMPLETED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void patchAppointment(
                              appt.id,
                              { status: "CONFIRMED", meetingUrl: meetingVal },
                              "Appointment confirmed.",
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Confirm Slot
                        </button>
                      )}
                    {appt.status === "CONFIRMED" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void patchAppointment(
                            appt.id,
                            { status: "COMPLETED" },
                            "Marked consultation as completed.",
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Completed
                      </button>
                    )}
                    {appt.status === "COMPLETED" && !appt.promotedCase && (
                      <button
                        type="button"
                        onClick={() => {
                          setPromoteTarget(appt);
                          setPromoteHospitalId(
                            appt.package?.hospitalId ??
                              data.hospitals[0]?.id ??
                              "",
                          );
                          setProcSummary(appt.package?.title ?? "");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Convert to Case &amp; Send Quote
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({
                          ...prev,
                          [appt.id]: !isExpanded,
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
                    >
                      <span>{isExpanded ? "Hide" : "Manage"}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-5 sm:p-6">

                {/* Manual Consult Fee Payment / Waiver Control */}
                {!appt.isComplimentary && appt.feeAmount > 0 && (
                  <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Consult Fee · ${appt.feeAmount.toFixed(0)}{" "}
                        {appt.feeCurrency}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {paymentCleared
                          ? "Payment cleared — patient can join the video call link."
                          : "Video call link is locked in the Patient Portal until marked Paid or Waived."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={paymentRefVal}
                        onChange={(e) =>
                          setPaymentRefDrafts((prev) => ({
                            ...prev,
                            [appt.id]: e.target.value,
                          }))
                        }
                        placeholder="Ref (e.g. UPI / wire #)"
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:w-40 sm:flex-none"
                      />
                      {appt.paymentStatus !== "PAID" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void patchAppointment(
                              appt.id,
                              {
                                paymentStatus: "PAID",
                                paymentReference: paymentRefVal.trim() || null,
                              },
                              "Marked consult fee as PAID — video link unlocked for patient.",
                            )
                          }
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                        >
                          Mark Paid
                        </button>
                      )}
                      {appt.paymentStatus !== "WAIVED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void patchAppointment(
                              appt.id,
                              {
                                paymentStatus: "WAIVED",
                                paymentReference: paymentRefVal.trim() || null,
                              },
                              "Consult fee WAIVED — video link unlocked for patient.",
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
                        >
                          Waive Fee
                        </button>
                      )}
                      {paymentCleared && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void patchAppointment(
                              appt.id,
                              { paymentStatus: "PENDING" },
                              "Marked consult fee back to PENDING.",
                            )
                          }
                          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                        >
                          Mark Pending
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Documents Review Gate */}
                <div className="mt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Pre-Consult Documents ({appt.documents.length})
                  </h3>
                  {appt.documents.length > 0 && (
                    <ul className="mt-2 space-y-2">
                      {appt.documents.map((doc) => (
                        <li
                          key={doc.id}
                          className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 break-words">
                            <span className="font-medium text-slate-900">
                              {doc.label}
                            </span>
                            <span className="ml-2 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">
                              {doc.status}
                            </span>
                            {doc.fileName && (
                              <span className="ml-2 text-xs text-slate-500">
                                {doc.fileName}
                              </span>
                            )}
                            {doc.rejectionReason && (
                              <p className="mt-0.5 text-xs text-rose-700">
                                Rejected: {doc.rejectionReason}
                              </p>
                            )}
                          </div>
                          {doc.hasFile && (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewDoc({
                                    id: doc.id,
                                    label: doc.label,
                                    fileName: doc.fileName,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded border border-teal-600 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                              >
                                <Eye className="h-3 w-3" />
                                View
                              </button>
                              {doc.status !== "APPROVED" && (
                                <>
                                  <input
                                    type="text"
                                    value={rejectReasons[doc.id] ?? ""}
                                    onChange={(e) =>
                                      setRejectReasons((prev) => ({
                                        ...prev,
                                        [doc.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Rejection reason (if rejecting)"
                                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                  />
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void patchAppointment(
                                        appt.id,
                                        {
                                          documentReviews: [
                                            {
                                              documentId: doc.id,
                                              status: "APPROVED",
                                            },
                                          ],
                                        },
                                        `Approved "${doc.label}".`,
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void patchAppointment(
                                        appt.id,
                                        {
                                          documentReviews: [
                                            {
                                              documentId: doc.id,
                                              status: "REJECTED",
                                              rejectionReason:
                                                rejectReasons[doc.id] ||
                                                "Please upload a clearer scan.",
                                            },
                                          ],
                                        },
                                        `Rejected "${doc.label}".`,
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                                  >
                                    <XCircle className="h-3 w-3" />
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Request Extra Pre-Consult Doc */}
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={extraDocVal}
                      onChange={(e) =>
                        setExtraDocDrafts((prev) => ({
                          ...prev,
                          [appt.id]: e.target.value,
                        }))
                      }
                      placeholder="Request extra pre-consult doc (e.g. Updated HbA1c lab)"
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy || !extraDocVal.trim()}
                      onClick={() => {
                        const label = extraDocVal.trim();
                        setExtraDocDrafts((prev) => ({ ...prev, [appt.id]: "" }));
                        void patchAppointment(
                          appt.id,
                          {
                            requestDocuments: [{ label, isRequired: true }],
                          },
                          `Requested "${label}" from patient.`,
                        );
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-teal-600 hover:text-teal-700 disabled:opacity-50"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Request Doc
                    </button>
                  </div>
                </div>

                {/* Meeting Link + Shared vs Private Notes */}
                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <Video className="mr-1 inline h-3.5 w-3.5 text-teal-700" />
                      Video Call Link
                    </label>
                    <input
                      type="url"
                      value={meetingVal}
                      onChange={(e) =>
                        setMeetingDrafts((prev) => ({
                          ...prev,
                          [appt.id]: e.target.value,
                        }))
                      }
                      placeholder="https://meet.google.com/..."
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
                    />

                    <label className="mt-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Patient-Facing Summary Notes
                    </label>
                    <textarea
                      rows={2}
                      value={sharedNoteVal}
                      onChange={(e) =>
                        setSharedNoteDrafts((prev) => ({
                          ...prev,
                          [appt.id]: e.target.value,
                        }))
                      }
                      placeholder="Shared post-consult plan or guidance…"
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
                    />
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={isSharedVal}
                        onChange={(e) =>
                          setIsSharedDrafts((prev) => ({
                            ...prev,
                            [appt.id]: e.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700"
                      />
                      Share summary note with patient
                    </label>
                  </div>

                  <div className="flex flex-col justify-between space-y-2">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-amber-800">
                        <Lock className="mr-1 inline h-3.5 w-3.5" />
                        Internal Clinical Note (Private)
                      </label>
                      <textarea
                        rows={4}
                        value={privateNoteVal}
                        onChange={(e) =>
                          setPrivateNoteDrafts((prev) => ({
                            ...prev,
                            [appt.id]: e.target.value,
                          }))
                        }
                        placeholder="Visible only to Doctor, PA, and Coordinator…"
                        className="mt-1.5 w-full rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-sm focus:border-amber-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void patchAppointment(
                            appt.id,
                            {
                              meetingUrl: meetingVal,
                              doctorNotes: sharedNoteVal,
                              internalClinicalNote: privateNoteVal,
                              isNoteSharedWithPatient: isSharedVal,
                            },
                            "Saved notes and video link.",
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Save Notes &amp; Link
                      </button>
                    </div>
                  </div>
                </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Active Cases Messaging */}
      {data.activeCases.length > 0 && (
        <section className="space-y-4 pt-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Active Case Messages
          </h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.activeCases.slice(0, 4).map((c) => (
              <CaseMessageThread
                key={c.id}
                caseId={c.id}
                canPostInternal
                compact
                title={`${c.patientName} · ${c.status.replaceAll("_", " ")}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* Convert to Case & Send Quote Modal */}
      {promoteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Convert to Case &amp; Send Quote
              </h3>
              <button
                type="button"
                onClick={() => setPromoteTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Patient: <strong>{promoteTarget.patient.fullName}</strong>. All
              pre-consult documents will automatically carry forward into the
              new case.
            </p>

            <form onSubmit={handlePromoteSubmit} className="mt-5 space-y-4">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Hospital *</span>
                <select
                  required
                  value={promoteHospitalId}
                  onChange={(e) => setPromoteHospitalId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                >
                  {data.hospitals.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Procedure summary *
                </span>
                <input
                  type="text"
                  required
                  value={procSummary}
                  onChange={(e) => setProcSummary(e.target.value)}
                  placeholder="e.g. Unilateral Robotic Total Knee Replacement"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Hospital stay (days)
                  </span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={hospDays}
                    onChange={(e) => setHospDays(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Recovery (days)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={recovDays}
                    onChange={(e) => setRecovDays(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Min cost (USD)
                  </span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={costMin}
                    onChange={(e) => setCostMin(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Max cost (USD)
                  </span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={costMax}
                    onChange={(e) => setCostMax(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                  />
                </label>
              </div>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Deposit required (USD)
                </span>
                <input
                  type="number"
                  min={0}
                  value={depositReq}
                  onChange={(e) => setDepositReq(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPromoteTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={promoteBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {promoteBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Case &amp; Send Quote
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
