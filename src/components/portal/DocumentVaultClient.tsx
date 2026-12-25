"use client";

import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Database,
  Download,
  Eye,
  FileText,
  Loader2,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  DocumentPreviewModal,
  type PreviewDocumentTarget,
} from "@/components/portal/DocumentPreviewModal";

type DocStageKey =
  | "PRE_CONSULT"
  | "VISA_TRAVEL"
  | "INPATIENT"
  | "POST_DISCHARGE";

interface DocumentItem {
  id: string;
  appointmentId?: string | null;
  caseId?: string | null;
  stage: DocStageKey;
  direction:
    | "REQUESTED_FROM_PATIENT"
    | "REQUESTED_FROM_HOSPITAL"
    | "PROACTIVE_UPLOAD";
  docType: string;
  label: string;
  notes: string | null;
  fileName: string | null;
  mimeType: string | null;
  fileSizeBytes: number | null;
  isRequired: boolean;
  status: "REQUESTED" | "UPLOADED" | "APPROVED" | "REJECTED" | "NOT_APPLICABLE";
  rejectionReason: string | null;
  hasFile: boolean;
  requestedAt: string;
  uploadedAt: string | null;
  appointment?: {
    id: string;
    appointmentType: string;
    scheduledStartUtc: string;
    doctorName: string;
    doctorSpecialty: string;
  } | null;
  caseContext?: {
    id: string;
    doctorName: string | null;
    hospitalName: string | null;
    hospitalCity: string | null;
  } | null;
}

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

interface DocumentsApiResponse {
  dbConnected: boolean;
  patient: { id: string; fullName: string; email: string } | null;
  documents: DocumentItem[];
  counts: {
    total: number;
    requested: number;
    uploaded: number;
    approved: number;
    rejected: number;
    notApplicable: number;
  };
  stageCounts: Record<DocStageKey, number>;
  contexts?: {
    appointments: {
      id: string;
      status: string;
      appointmentType: string;
      scheduledStartUtc: string;
      doctorName: string;
      doctorSpecialty: string;
      hospitalName: string | null;
      hospitalCity: string | null;
    }[];
    cases: {
      id: string;
      status: string;
      doctorName: string | null;
      hospitalName: string | null;
      hospitalCity: string | null;
      quoteSummary: string | null;
    }[];
  };
}

const STAGES: { key: DocStageKey; label: string; description: string }[] = [
  {
    key: "PRE_CONSULT",
    label: "Pre-Consult",
    description: "Scans, blood work, and medical history before your video call.",
  },
  {
    key: "VISA_TRAVEL",
    label: "Visa & Travel",
    description: "Passports, Visa Invitation Letter (VIL), tickets, and e-Visa.",
  },
  {
    key: "INPATIENT",
    label: "Hospital Stay",
    description: "Admission letters, consent forms, and interim hospital updates.",
  },
  {
    key: "POST_DISCHARGE",
    label: "After Discharge",
    description: "Discharge summary, final invoice, prescriptions, and fit-to-fly.",
  },
];

const STATUS_BADGE_STYLES: Record<DocumentItem["status"], string> = {
  REQUESTED: "bg-amber-50 text-amber-800 ring-amber-600/20",
  UPLOADED: "bg-sky-50 text-sky-800 ring-sky-600/20",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  REJECTED: "bg-rose-50 text-rose-800 ring-rose-600/20",
  NOT_APPLICABLE: "bg-slate-100 text-slate-600 ring-slate-400/20",
};

const DIRECTION_LABELS: Record<DocumentItem["direction"], string> = {
  REQUESTED_FROM_PATIENT: "Requested from you",
  REQUESTED_FROM_HOSPITAL: "Requested from hospital",
  PROACTIVE_UPLOAD: "Uploaded by you",
};

export function DocumentVaultClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientEmail = searchParams.get("patientEmail") ?? "";
  const filterAppointmentId = searchParams.get("appointmentId") ?? "";

  const [activeStage, setActiveStage] = useState<DocStageKey>("PRE_CONSULT");
  const [data, setData] = useState<DocumentsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewDocumentTarget | null>(
    null,
  );

  // Request Missing Document modal state
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqStage, setReqStage] = useState<DocStageKey>("PRE_CONSULT");
  const [reqContextKey, setReqContextKey] = useState<string>("");
  const [reqLabel, setReqLabel] = useState("");
  const [reqType, setReqType] = useState("DISCHARGE_SUMMARY");
  const [reqNotes, setReqNotes] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [selectedContextFilter, setSelectedContextFilter] = useState<string>(
    filterAppointmentId ? `appt:${filterAppointmentId}` : "ALL",
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadDocRef = useRef<DocumentItem | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const qs = patientEmail
      ? `?patientEmail=${encodeURIComponent(patientEmail)}`
      : "";

    fetch(`/api/documents${qs}`, { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as DocumentsApiResponse;
        if (!cancelled) setData(json);
      })
      .catch(() => {
        if (!cancelled) {
          setFeedback({
            type: "error",
            text: "Could not load document vault right now.",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [patientEmail, reloadTick]);

  const handleUploadClick = (doc: DocumentItem) => {
    pendingUploadDocRef.current = doc;
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    const targetDoc = pendingUploadDocRef.current;
    event.target.value = "";
    if (!file || !targetDoc) return;

    setBusyDocId(targetDoc.id);
    setFeedback(null);

    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPLOAD_INIT",
          documentId: targetDoc.id,
          patientEmail: patientEmail || undefined,
          stage: targetDoc.stage,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          fileSizeBytes: Math.max(1, file.size),
          confirmUpload: true,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        upload?: {
          configured: boolean;
          url: string | null;
          requiredHeaders?: Record<string, string>;
          message?: string;
        };
      };

      if (!res.ok || !payload.ok) {
        setFeedback({
          type: "error",
          text: payload.error ?? "Upload failed.",
        });
        return;
      }

      if (payload.upload?.configured && payload.upload.url) {
        const putRes = await fetch(payload.upload.url, {
          method: "PUT",
          headers: payload.upload.requiredHeaders ?? {
            "Content-Type": file.type || "application/octet-stream",
          },
          body: file,
        });
        if (!putRes.ok) {
          setFeedback({
            type: "error",
            text: "Signed URL created, but uploading bytes to storage failed.",
          });
          return;
        }
        setFeedback({
          type: "success",
          text: `Uploaded "${file.name}" securely.`,
        });
      } else {
        setFeedback({
          type: "warning",
          text:
            payload.upload?.message ??
            `Recorded "${file.name}" in local dev mode (S3/R2 not configured).`,
        });
      }

      setReloadTick((t) => t + 1);
    } catch {
      setFeedback({ type: "error", text: "Network error during upload." });
    } finally {
      setBusyDocId(null);
      pendingUploadDocRef.current = null;
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    setBusyDocId(doc.id);
    setFeedback(null);

    try {
      const res = await fetch(`/api/documents/${doc.id}/download`, {
        cache: "no-store",
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        configured?: boolean;
        url?: string;
        message?: string;
        error?: string;
      };

      if (res.status === 503 && payload.configured === false) {
        setFeedback({
          type: "warning",
          text:
            payload.message ??
            "S3/R2 storage is not configured in this environment yet.",
        });
        return;
      }

      if (!res.ok || !payload.url) {
        setFeedback({
          type: "error",
          text: payload.error ?? "Could not generate download link.",
        });
        return;
      }

      window.open(payload.url, "_blank", "noopener,noreferrer");
    } catch {
      setFeedback({ type: "error", text: "Network error fetching download URL." });
    } finally {
      setBusyDocId(null);
    }
  };

  const handleRequestMissing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqLabel.trim() || !reqContextKey) return;

    setReqSubmitting(true);
    setFeedback(null);

    const appointmentId = reqContextKey.startsWith("appt:")
      ? reqContextKey.slice(5)
      : undefined;
    const caseId = reqContextKey.startsWith("case:")
      ? reqContextKey.slice(5)
      : undefined;

    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REQUEST",
          patientEmail: patientEmail || undefined,
          appointmentId,
          caseId,
          stage: reqStage,
          docType: reqType,
          label: reqLabel.trim(),
          notes: reqNotes.trim() || undefined,
        }),
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        setFeedback({
          type: "error",
          text: payload.error ?? "Could not submit document request.",
        });
        return;
      }

      setActiveStage(reqStage);
      setRequestOpen(false);
      setReqLabel("");
      setReqNotes("");
      setFeedback({
        type: "success",
        text: "Document request sent to the hospital coordinator.",
      });
      setReloadTick((t) => t + 1);
    } catch {
      setFeedback({ type: "error", text: "Network error submitting request." });
    } finally {
      setReqSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
        Loading document vault…
      </div>
    );
  }

  if (!data?.dbConnected) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <h2 className="text-base font-semibold">Database not connected</h2>
            <p className="mt-1 text-sm text-amber-900/90">
              Start PostgreSQL and run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                npx prisma migrate deploy &amp;&amp; npx prisma db seed
              </code>{" "}
              to inspect and upload vault documents.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!data.patient) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-slate-900">
          No patient record selected
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Book a video consultation first or append{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
            ?patientEmail=you@example.com
          </code>{" "}
          to preview a patient&apos;s vault.
        </p>
      </div>
    );
  }

  const stageDocs = data.documents.filter((d) => d.stage === activeStage);
  const currentStageMeta = STAGES.find((s) => s.key === activeStage)!;

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Summary Counts */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Items</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {data.counts.total}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-xs font-medium text-amber-800">Requested</p>
          <p className="mt-1 text-2xl font-bold text-amber-900">
            {data.counts.requested}
          </p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
          <p className="text-xs font-medium text-sky-800">Uploaded</p>
          <p className="mt-1 text-2xl font-bold text-sky-900">
            {data.counts.uploaded}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-xs font-medium text-emerald-800">Approved</p>
          <p className="mt-1 text-2xl font-bold text-emerald-900">
            {data.counts.approved}
          </p>
        </div>
      </div>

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

      {/* Stage Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
          {STAGES.map((stage) => {
            const active = activeStage === stage.key;
            const count = data.stageCounts[stage.key] ?? 0;
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => setActiveStage(stage.key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-teal-700 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>{stage.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setReqStage(activeStage);
            const firstCase = data.contexts?.cases[0];
            const firstAppt = data.contexts?.appointments[0];
            const defaultCtx =
              selectedContextFilter !== "ALL" &&
              selectedContextFilter !== "GENERAL"
                ? selectedContextFilter
                : firstCase
                  ? `case:${firstCase.id}`
                  : firstAppt
                    ? `appt:${firstAppt.id}`
                    : "";
            setReqContextKey(defaultCtx);
            setRequestOpen(true);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Request Missing Document
        </button>
      </div>

      {/* Filter by Consultation / Case */}
      {((data.contexts?.appointments.length ?? 0) > 0 ||
        (data.contexts?.cases.length ?? 0) > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Folder:
          </span>
          <select
            value={selectedContextFilter}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedContextFilter(val);
              if (!val.startsWith("appt:") && filterAppointmentId) {
                const next = new URLSearchParams(searchParams.toString());
                next.delete("appointmentId");
                const qs = next.toString();
                router.replace(
                  qs ? `/portal/documents?${qs}` : "/portal/documents",
                );
              }
            }}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none sm:max-w-md sm:flex-none"
          >
            <option value="ALL">All Consultations &amp; Cases</option>
            {data.contexts?.cases.map((c) => (
              <option key={`case:${c.id}`} value={`case:${c.id}`}>
                Case: {c.quoteSummary ?? c.hospitalName ?? "Treatment Case"}
                {c.hospitalName && c.quoteSummary ? ` (${c.hospitalName})` : ""}
              </option>
            ))}
            {data.contexts?.appointments.map((a) => (
              <option key={`appt:${a.id}`} value={`appt:${a.id}`}>
                Consult: {a.doctorName} · {a.doctorSpecialty} ·{" "}
                {formatShortDate(a.scheduledStartUtc)}
              </option>
            ))}
            <option value="GENERAL">General / Unlinked Records</option>
          </select>
        </div>
      )}

      {/* Active Stage List (Grouped by Consultation / Case) */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {currentStageMeta.label}
              </h2>
              <p className="text-sm text-slate-600">
                {currentStageMeta.description}
              </p>
            </div>
            {selectedContextFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => {
                  setSelectedContextFilter("ALL");
                  if (filterAppointmentId) {
                    const next = new URLSearchParams(searchParams.toString());
                    next.delete("appointmentId");
                    const qs = next.toString();
                    router.replace(
                      qs ? `/portal/documents?${qs}` : "/portal/documents",
                    );
                  }
                }}
                className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/20 hover:bg-teal-100"
              >
                Show all folders
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {(() => {
          const visibleDocs = stageDocs.filter((d) => {
            if (selectedContextFilter === "ALL") return true;
            if (selectedContextFilter === "GENERAL") {
              return !d.appointmentId && !d.caseId;
            }
            if (selectedContextFilter.startsWith("appt:")) {
              return d.appointmentId === selectedContextFilter.slice(5);
            }
            if (selectedContextFilter.startsWith("case:")) {
              return d.caseId === selectedContextFilter.slice(5);
            }
            return true;
          });

          if (visibleDocs.length === 0) {
            return (
              <div className="p-10 text-center text-sm text-slate-500">
                No documents in <strong>{currentStageMeta.label}</strong>
                {selectedContextFilter !== "ALL" ? " for this folder" : ""} yet.
              </div>
            );
          }

          const groups: {
            key: string;
            title: string;
            subtitle: string | null;
            docs: DocumentItem[];
          }[] = [];
          const groupMap = new Map<string, (typeof groups)[number]>();

          for (const doc of visibleDocs) {
            const groupKey = doc.caseId
              ? `case:${doc.caseId}`
              : doc.appointmentId
                ? `appt:${doc.appointmentId}`
                : "general";
            let group = groupMap.get(groupKey);
            if (!group) {
              const title = doc.caseContext?.hospitalName
                ? `Case · ${doc.caseContext.hospitalName}`
                : doc.appointment
                  ? `${doc.appointment.doctorName} · ${doc.appointment.doctorSpecialty}`
                  : "General / Unlinked Records";
              const subtitle = doc.caseContext?.doctorName
                ? `Surgeon: ${doc.caseContext.doctorName}`
                : doc.appointment
                  ? `Consultation on ${formatShortDate(doc.appointment.scheduledStartUtc)}`
                  : null;
              group = { key: groupKey, title, subtitle, docs: [] };
              groupMap.set(groupKey, group);
              groups.push(group);
            }
            group.docs.push(doc);
          }

          return (
            <div className="divide-y divide-slate-200">
              {groups.map((group) => (
                <div key={group.key}>
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-6 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-teal-700" />
                      <span className="font-semibold text-slate-800">
                        {group.title}
                      </span>
                      {group.subtitle && (
                        <span className="text-slate-500">
                          · {group.subtitle}
                        </span>
                      )}
                    </div>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                      {group.docs.length}{" "}
                      {group.docs.length === 1 ? "item" : "items"}
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {group.docs.map((doc) => {
                      const isBusy = busyDocId === doc.id;
                      return (
                        <li
                          key={doc.id}
                          className="flex flex-col gap-4 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                              <FileText className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-slate-900">
                                  {doc.label}
                                </span>
                                {doc.isRequired && (
                                  <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                                    Required
                                  </span>
                                )}
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_BADGE_STYLES[doc.status]}`}
                                >
                                  {doc.status.replace("_", " ")}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500">
                                {DIRECTION_LABELS[doc.direction]}
                                {doc.fileName ? ` · ${doc.fileName}` : ""}
                              </p>
                              {doc.notes && (
                                <p className="mt-1 text-xs text-slate-600">
                                  {doc.notes}
                                </p>
                              )}
                              {doc.rejectionReason && (
                                <p className="mt-1 text-xs font-medium text-rose-700">
                                  Re-upload requested: {doc.rejectionReason}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {doc.direction !== "REQUESTED_FROM_HOSPITAL" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUploadClick(doc)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-teal-600 hover:text-teal-700 disabled:opacity-60"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Upload className="h-3.5 w-3.5" />
                                )}
                                {doc.hasFile ? "Replace" : "Upload"}
                              </button>
                            )}

                            {doc.hasFile && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    setPreviewDoc({
                                      id: doc.id,
                                      label: doc.label,
                                      fileName: doc.fileName,
                                      mimeType: doc.mimeType,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-60"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  View
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDownload(doc)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  Download
                                </button>
                              </>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          );
        })()}
      </section>

      {/* Request Missing Document Modal */}
      {requestOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Request Missing Document
              </h3>
              <button
                type="button"
                onClick={() => setRequestOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Our care coordinator will route this request to the right doctor
              or hospital desk.
            </p>

            <form onSubmit={handleRequestMissing} className="mt-5 space-y-4">
              {(() => {
                const cases = data.contexts?.cases ?? [];
                const appts = data.contexts?.appointments ?? [];
                const hasContexts = cases.length > 0 || appts.length > 0;
                const matchedCase = reqContextKey.startsWith("case:")
                  ? cases.find((c) => c.id === reqContextKey.slice(5))
                  : null;
                const matchedAppt = reqContextKey.startsWith("appt:")
                  ? appts.find((a) => a.id === reqContextKey.slice(5))
                  : null;
                const targetHospital = matchedCase?.hospitalName
                  ? `${matchedCase.hospitalName}${matchedCase.hospitalCity ? `, ${matchedCase.hospitalCity}` : ""}`
                  : matchedAppt?.hospitalName
                    ? `${matchedAppt.hospitalName}${matchedAppt.hospitalCity ? `, ${matchedAppt.hospitalCity}` : ""}`
                    : null;

                return (
                  <div className="space-y-1.5">
                    <label className="block text-sm">
                      <span className="font-medium text-slate-700">
                        Link to Consultation / Case *
                      </span>
                      <select
                        required
                        disabled={!hasContexts}
                        value={reqContextKey}
                        onChange={(e) => setReqContextKey(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none disabled:opacity-60"
                      >
                        {!hasContexts && (
                          <option value="">
                            No consultations or cases yet
                          </option>
                        )}
                        {cases.map((c) => (
                          <option key={`case:${c.id}`} value={`case:${c.id}`}>
                            Case: {c.quoteSummary ?? c.hospitalName ?? "Treatment Case"}
                          </option>
                        ))}
                        {appts.map((a) => (
                          <option key={`appt:${a.id}`} value={`appt:${a.id}`}>
                            Consult: {a.doctorName} ·{" "}
                            {formatShortDate(a.scheduledStartUtc)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {targetHospital ? (
                      <p className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800">
                        Will be sent to: <strong>{targetHospital}</strong>
                      </p>
                    ) : !hasContexts ? (
                      <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
                        Book a consultation or start a case first so we know
                        which hospital desk should receive this request.
                      </p>
                    ) : null}
                  </div>
                );
              })()}

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Stage</span>
                <select
                  value={reqStage}
                  onChange={(e) => setReqStage(e.target.value as DocStageKey)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  {STAGES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Document type</span>
                <select
                  value={reqType}
                  onChange={(e) => {
                    const next = e.target.value;
                    setReqType(next);
                    if (next === "VIL") setReqStage("VISA_TRAVEL");
                    if (
                      next === "DISCHARGE_SUMMARY" ||
                      next === "FINAL_INVOICE" ||
                      next === "FIT_TO_FLY"
                    ) {
                      setReqStage("POST_DISCHARGE");
                    }
                    if (next === "LAB_REPORT") setReqStage("PRE_CONSULT");
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  <option value="DISCHARGE_SUMMARY">Discharge Summary</option>
                  <option value="VIL">Visa Invitation Letter (VIL)</option>
                  <option value="FINAL_INVOICE">Final Hospital Invoice</option>
                  <option value="FIT_TO_FLY">Fit-to-Fly Certificate</option>
                  <option value="LAB_REPORT">Lab / Pathology Report</option>
                  <option value="OTHER">Other Document</option>
                </select>
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Label *</span>
                <input
                  type="text"
                  required
                  value={reqLabel}
                  onChange={(e) => setReqLabel(e.target.value)}
                  placeholder="e.g. Signed Fit-to-Fly letter for airline"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Notes (optional)
                </span>
                <textarea
                  rows={3}
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  placeholder="Any helpful context or deadline…"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRequestOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reqSubmitting || !reqContextKey}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {reqSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit Request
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
