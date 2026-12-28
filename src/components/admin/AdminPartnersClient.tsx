"use client";

import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Save,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageLoader } from "@/components/ui/PageLoader";

type InquiryStatus = "NEW" | "CONTACTED" | "APPROVED" | "REJECTED";
type PartnerType =
  | "HOSPITAL"
  | "DOCTOR"
  | "REFERRAL_AGENT"
  | "TRAVEL_PARTNER";

interface PartnerInquiryRow {
  id: string;
  partnerType: PartnerType;
  fullName: string;
  organizationName: string | null;
  email: string;
  phoneE164: string | null;
  countryCode: string;
  city: string | null;
  specialty: string | null;
  accreditations: string | null;
  websiteUrl: string | null;
  message: string | null;
  status: InquiryStatus;
  adminNotes: string | null;
  createdAt: string;
}

const STATUS_OPTIONS: InquiryStatus[] = [
  "NEW",
  "CONTACTED",
  "APPROVED",
  "REJECTED",
];

const STATUS_BADGE: Record<InquiryStatus, string> = {
  NEW: "bg-sky-50 text-sky-800 ring-sky-600/20",
  CONTACTED: "bg-amber-50 text-amber-800 ring-amber-600/20",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  REJECTED: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

const TYPE_BADGE: Record<PartnerType, string> = {
  HOSPITAL: "bg-indigo-50 text-indigo-800 ring-indigo-600/20",
  DOCTOR: "bg-teal-50 text-teal-800 ring-teal-700/20",
  REFERRAL_AGENT: "bg-amber-50 text-amber-800 ring-amber-600/20",
  TRAVEL_PARTNER: "bg-purple-50 text-purple-800 ring-purple-600/20",
};

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function AdminPartnersClient() {
  const [loading, setLoading] = useState(true);
  const [inquiries, setInquiries] = useState<PartnerInquiryRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<"ALL" | InquiryStatus>("ALL");
  const [statusDrafts, setStatusDrafts] = useState<Record<string, InquiryStatus>>({});
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/partners", { cache: "no-store" });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          inquiries?: PartnerInquiryRow[];
        };
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setFeedback({
            type: "error",
            text: json.error ?? "Failed to load partner inquiries.",
          });
          return;
        }
        setInquiries(json.inquiries ?? []);
      } catch {
        if (!cancelled) {
          setFeedback({
            type: "error",
            text: "Network error loading partner inquiries.",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return inquiries;
    return inquiries.filter((i) => i.status === statusFilter);
  }, [inquiries, statusFilter]);

  const handleSave = async (row: PartnerInquiryRow) => {
    setBusyId(row.id);
    setFeedback(null);
    const nextStatus = statusDrafts[row.id] ?? row.status;
    const nextNotes = notesDrafts[row.id] ?? row.adminNotes ?? "";
    try {
      const res = await fetch("/api/admin/partners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          status: nextStatus,
          adminNotes: nextNotes.trim() || null,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to update inquiry.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: `Updated ${row.fullName} to ${nextStatus}.`,
      });
      setReloadTick((t) => t + 1);
    } catch {
      setFeedback({ type: "error", text: "Network error updating inquiry." });
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <PageLoader label="Loading partner inquiries…" />;
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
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

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
        {(["ALL", ...STATUS_OPTIONS] as const).map((status) => {
          const active = statusFilter === status;
          const count =
            status === "ALL"
              ? inquiries.length
              : inquiries.filter((i) => i.status === status).length;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span>{status}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No partner inquiries in this status yet.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((row) => {
            const isBusy = busyId === row.id;
            const statusVal = statusDrafts[row.id] ?? row.status;
            const notesVal = notesDrafts[row.id] ?? row.adminNotes ?? "";

            return (
              <article
                key={row.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${TYPE_BADGE[row.partnerType]}`}
                      >
                        {row.partnerType.replaceAll("_", " ")}
                      </span>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_BADGE[row.status]}`}
                      >
                        {row.status}
                      </span>
                      <span className="text-xs text-slate-400">
                        {formatDate(row.createdAt)}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-semibold text-slate-900">
                      {row.fullName}
                      {row.organizationName && (
                        <span className="font-normal text-slate-600">
                          {" "}
                          · {row.organizationName}
                        </span>
                      )}
                    </h2>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      <a
                        href={`mailto:${row.email}`}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {row.email}
                      </a>
                      {row.phoneE164 && (
                        <a
                          href={`tel:${row.phoneE164}`}
                          className="hover:text-teal-700"
                        >
                          {row.phoneE164}
                        </a>
                      )}
                      <span>
                        {[row.city, row.countryCode].filter(Boolean).join(", ")}
                      </span>
                      {row.specialty && <span>Specialty: {row.specialty}</span>}
                      {row.accreditations && (
                        <span>Accreditations: {row.accreditations}</span>
                      )}
                      {row.websiteUrl && (
                        <a
                          href={row.websiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                        >
                          Website
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {row.status === "APPROVED" && (
                    <Link
                      href="/admin/users"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      Invite User
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {row.message && (
                  <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                    {row.message}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12 sm:items-end">
                  <label className="block min-w-0 text-xs sm:col-span-3">
                    <span className="font-medium text-slate-600">Status</span>
                    <select
                      value={statusVal}
                      onChange={(e) =>
                        setStatusDrafts((prev) => ({
                          ...prev,
                          [row.id]: e.target.value as InquiryStatus,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block min-w-0 text-xs sm:col-span-7">
                    <span className="font-medium text-slate-600">
                      Internal Notes
                    </span>
                    <input
                      type="text"
                      value={notesVal}
                      onChange={(e) =>
                        setNotesDrafts((prev) => ({
                          ...prev,
                          [row.id]: e.target.value,
                        }))
                      }
                      placeholder="Call notes, verification check, follow-up date…"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleSave(row)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Save
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
