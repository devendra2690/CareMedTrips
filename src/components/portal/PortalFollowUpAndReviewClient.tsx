"use client";

import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Loader2,
  Star,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface SlotItem {
  startUtc: string;
  endUtc: string;
  localDate: string;
  localTimeLabel: string;
}

const REVIEW_ELIGIBLE_STATUSES = ["IN_TREATMENT", "RECOVERY", "COMPLETED"];

export function PortalFollowUpAndReviewClient({
  caseId,
  caseStatus,
  doctorName,
  doctorSlug,
}: {
  caseId: string;
  caseStatus: string;
  doctorName: string | null;
  doctorSlug: string | null;
}) {
  const router = useRouter();
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [timezone, setTimezone] = useState("UTC");
  const [followUpBusy, setFollowUpBusy] = useState(false);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [headline, setHeadline] = useState("");
  const [procedureName, setProcedureName] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!followUpOpen || !doctorSlug) return;
    let cancelled = false;
    const detectedTz =
      Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

    fetch(
      `/api/doctors/${encodeURIComponent(doctorSlug)}/slots?tz=${encodeURIComponent(detectedTz)}&days=14`,
      { cache: "no-store" },
    )
      .then(async (res) => {
        const json = (await res.json()) as { slots?: SlotItem[] };
        if (cancelled) return;
        setTimezone(detectedTz);
        setSlots(Array.isArray(json.slots) ? json.slots : []);
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [followUpOpen, doctorSlug]);

  const handleBookFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;

    setFollowUpBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/patient/follow-ups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          scheduledStartUtc: selectedSlot,
          isComplimentary: true,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        remindersSeeded?: number;
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to schedule follow-up.",
        });
        return;
      }

      setFollowUpOpen(false);
      setSelectedSlot("");
      setFeedback({
        type: "success",
        text: `Post-op follow-up requested! ${json.remindersSeeded ?? 2} WhatsApp reminders scheduled (24h & 1h prior).`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error booking follow-up." });
    } finally {
      setFollowUpBusy(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/patient/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          rating,
          headline: headline.trim() || undefined,
          procedureName: procedureName.trim() || undefined,
          body: reviewBody.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to submit review.",
        });
        return;
      }

      setReviewOpen(false);
      setHeadline("");
      setProcedureName("");
      setReviewBody("");
      setFeedback({
        type: "success",
        text: "Thank you! Your verified patient review has been submitted for approval.",
      });
    } catch {
      setFeedback({ type: "error", text: "Network error submitting review." });
    } finally {
      setReviewBusy(false);
    }
  };

  const canReview = REVIEW_ELIGIBLE_STATUSES.includes(caseStatus);

  return (
    <div className="space-y-4">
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

      <div className="flex flex-wrap gap-3">
        {doctorSlug && (
          <button
            type="button"
            onClick={() => {
              setSlotsLoading(true);
              setFollowUpOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <CalendarPlus className="h-4 w-4" />
            Schedule Post-Op Follow-Up
          </button>
        )}

        {canReview && (
          <button
            type="button"
            onClick={() => setReviewOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
            Share Your Experience
          </button>
        )}
      </div>

      {/* Follow-Up Modal */}
      {followUpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Schedule Post-Op Follow-Up
              </h3>
              <button
                type="button"
                onClick={() => setFollowUpOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Book a complimentary check-in with{" "}
              <strong>{doctorName ?? "your surgeon"}</strong> ({timezone}).
            </p>

            <form onSubmit={handleBookFollowUp} className="mt-4 space-y-4">
              {slotsLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
                  Loading open slots…
                </div>
              ) : slots.length === 0 ? (
                <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  No open follow-up slots in the next 14 days.
                </p>
              ) : (
                <div className="grid max-h-60 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                  {slots.slice(0, 18).map((slot) => {
                    const active = selectedSlot === slot.startUtc;
                    return (
                      <button
                        key={slot.startUtc}
                        type="button"
                        onClick={() => setSelectedSlot(slot.startUtc)}
                        className={`rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                          active
                            ? "border-teal-700 bg-teal-50 text-teal-900 ring-2 ring-teal-600/30"
                            : "border-slate-200 bg-white text-slate-700 hover:border-teal-500"
                        }`}
                      >
                        <div className="font-semibold">{slot.localDate}</div>
                        <div className="text-slate-500">{slot.localTimeLabel}</div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFollowUpOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={followUpBusy || !selectedSlot}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {followUpBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm Follow-Up
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Verified Review Modal */}
      {reviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Share Your Experience
              </h3>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Submitted reviews are marked as Verified Patient and published
              after coordinator approval.
            </p>

            <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
              <div>
                <span className="text-sm font-medium text-slate-700">
                  Rating
                </span>
                <div className="mt-1.5 flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      className="rounded p-1 hover:bg-slate-100"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          value <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Procedure (optional)
                </span>
                <input
                  type="text"
                  value={procedureName}
                  onChange={(e) => setProcedureName(e.target.value)}
                  placeholder="e.g. Robotic Total Knee Replacement"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Headline (optional)
                </span>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Short summary of your care"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Your review *
                </span>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={reviewBody}
                  onChange={(e) => setReviewBody(e.target.value)}
                  placeholder="Tell future patients about your experience…"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reviewBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {reviewBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
