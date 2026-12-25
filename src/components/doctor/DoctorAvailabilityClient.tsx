"use client";

import {
  AlertCircle,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminEditLockBanner } from "@/components/admin/AdminEditLockBanner";
import { formatDayOfWeek } from "@/components/public/format";
import type { DoctorAvailabilityData } from "@/lib/queries/doctor";

export function DoctorAvailabilityClient({
  data,
  isAdmin = false,
}: {
  data: DoctorAvailabilityData;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [adminEditUnlocked, setAdminEditUnlocked] = useState(false);
  const isReadOnly = isAdmin && !adminEditUnlocked;

  const [dayOfWeek, setDayOfWeek] = useState<string>("1");
  const [startTime, setStartTime] = useState<string>("09:00");
  const [endTime, setEndTime] = useState<string>("13:00");
  const [slotDurationMins, setSlotDurationMins] = useState<string>("30");
  const [hospitalId, setHospitalId] = useState<string>(
    data.hospitals[0]?.id ?? "",
  );

  const [blockStart, setBlockStart] = useState<string>("");
  const [blockEnd, setBlockEnd] = useState<string>("");
  const [blockReason, setBlockReason] = useState<string>("");

  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data.doctor || isReadOnly) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/doctor/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "AVAILABILITY",
          doctorId: data.doctor.id,
          hospitalId: hospitalId || null,
          dayOfWeek: Number(dayOfWeek),
          startTime,
          endTime,
          slotDurationMins: Number(slotDurationMins),
          timezone: "Asia/Kolkata",
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Could not add availability slot.",
        });
        return;
      }
      setFeedback({ type: "success", text: "Recurring slot added." });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error adding slot." });
    } finally {
      setBusy(false);
    }
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data.doctor || !blockStart || !blockEnd || isReadOnly) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/doctor/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "BLOCKED_DATE",
          doctorId: data.doctor.id,
          startUtc: new Date(blockStart).toISOString(),
          endUtc: new Date(blockEnd).toISOString(),
          reason: blockReason.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Could not add blocked date range.",
        });
        return;
      }
      setBlockStart("");
      setBlockEnd("");
      setBlockReason("");
      setFeedback({ type: "success", text: "Blocked range saved." });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error adding block." });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (
    kind: "AVAILABILITY" | "BLOCKED_DATE",
    id: string,
  ) => {
    if (isReadOnly) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/doctor/availability?kind=${kind}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({ type: "error", text: json.error ?? "Delete failed." });
        return;
      }
      setFeedback({ type: "success", text: "Entry removed." });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error removing entry." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Schedule Management
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Availability &amp; OT Leave
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {data.doctor?.fullName} · Recurring hours stored in{" "}
            <span className="font-mono text-xs">Asia/Kolkata</span> (IST)
          </p>
        </div>

        {isAdmin && data.availableDoctors.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
            <span>Switch:</span>
            {data.availableDoctors.map((doc) => (
              <Link
                key={doc.id}
                href={`/doctor/availability?doctorSlug=${encodeURIComponent(doc.slug)}`}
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

      {isAdmin && (
        <AdminEditLockBanner
          unlocked={adminEditUnlocked}
          onToggle={() => setAdminEditUnlocked((prev) => !prev)}
          entityLabel={data.doctor?.fullName ?? "this doctor's schedule"}
        />
      )}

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

      <fieldset
        disabled={isReadOnly}
        className="space-y-8 disabled:opacity-90"
      >
        {/* Weekly Recurring Rules */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-teal-700" />
            <h2 className="text-lg font-semibold text-slate-900">
              Weekly Recurring Hours (IST)
            </h2>
          </div>

          <form
            onSubmit={handleAddRule}
            className="mb-6 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-6"
          >
          <select
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <option key={d} value={d}>
                {formatDayOfWeek(d)}
              </option>
            ))}
          </select>
          <input
            type="time"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          />
          <input
            type="time"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          />
          <select
            value={slotDurationMins}
            onChange={(e) => setSlotDurationMins(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="20">20 min</option>
            <option value="30">30 min</option>
            <option value="45">45 min</option>
            <option value="60">60 min</option>
          </select>
          <select
            value={hospitalId}
            onChange={(e) => setHospitalId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          >
            <option value="">Any Hospital</option>
            {data.hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.city}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Add
          </button>
        </form>

        {data.availabilities.length === 0 ? (
          <p className="text-sm text-slate-500">
            No weekly recurring availability rules configured.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.availabilities.map((rule) => (
              <li
                key={rule.id}
                className="flex items-start justify-between gap-3 py-3 text-sm sm:items-center"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-slate-900">
                    {formatDayOfWeek(rule.dayOfWeek)}
                  </span>
                  <span className="font-mono text-xs text-slate-700">
                    {rule.startTime}–{rule.endTime} ({rule.timezone})
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {rule.slotDurationMins} min slots
                  </span>
                  {rule.hospitalName && (
                    <span className="text-xs text-slate-500">
                      · {rule.hospitalName}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy || isReadOnly}
                  onClick={() => void handleDelete("AVAILABILITY", rule.id)}
                  className="inline-flex items-center gap-1 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Delete availability rule"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Blocked Dates / OT Leave */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <CalendarOff className="h-5 w-5 text-rose-600" />
          <h2 className="text-lg font-semibold text-slate-900">
            Blocked Dates &amp; OT Leave
          </h2>
        </div>

        <form
          onSubmit={handleAddBlock}
          className="mb-6 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <input
            type="datetime-local"
            required
            value={blockStart}
            onChange={(e) => setBlockStart(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          />
          <input
            type="datetime-local"
            required
            value={blockEnd}
            onChange={(e) => setBlockEnd(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          />
          <input
            type="text"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            placeholder="Reason (e.g. OT block, conference)"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            Block Range
          </button>
        </form>

        {data.blockedDates.length === 0 ? (
          <p className="text-sm text-slate-500">
            No upcoming blocked dates or OT leave entries.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.blockedDates.map((block) => (
              <li
                key={block.id}
                className="flex items-start justify-between gap-3 py-3 text-sm sm:items-center"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="break-words font-mono text-xs font-medium text-slate-800">
                    {new Date(block.startUtc).toLocaleString()} →{" "}
                    {new Date(block.endUtc).toLocaleString()}
                  </span>
                  {block.reason && (
                    <span className="text-slate-600">{block.reason}</span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy || isReadOnly}
                  onClick={() => void handleDelete("BLOCKED_DATE", block.id)}
                  className="inline-flex items-center gap-1 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Delete blocked date"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      </fieldset>
    </div>
  );
}
