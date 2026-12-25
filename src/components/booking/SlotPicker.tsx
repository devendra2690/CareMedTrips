"use client";

import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Globe,
  Loader2,
  Video,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

interface SlotItem {
  startUtc: string;
  endUtc: string;
  localDate: string;
  localTimeLabel: string;
  hospitalId: string | null;
}

interface SlotPickerProps {
  doctorId: string;
  doctorSlug: string;
  doctorName: string;
  consultationFeeUsd: number | null;
  packages: { id: string; title: string }[];
}

interface BookingConfirmation {
  id: string;
  status: string;
  scheduledStartUtc: string;
  durationMinutes: number;
  doctorName: string;
  documentsRequested: number;
}

const COUNTRY_OPTIONS = [
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
  { code: "KE", label: "Kenya" },
  { code: "NG", label: "Nigeria" },
  { code: "TZ", label: "Tanzania" },
  { code: "OM", label: "Oman" },
  { code: "AE", label: "United Arab Emirates" },
  { code: "SA", label: "Saudi Arabia" },
  { code: "BD", label: "Bangladesh" },
  { code: "IN", label: "India" },
  { code: "SG", label: "Singapore" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
];

function formatDateHeading(isoDate: string): { short: string; weekday: string } {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
  return {
    weekday: new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }).format(date),
    short: new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(date),
  };
}

export function SlotPicker({
  doctorId,
  doctorSlug,
  doctorName,
  consultationFeeUsd,
  packages,
}: SlotPickerProps) {
  const [timezone, setTimezone] = useState<string>("");
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [dbConnected, setDbConnected] = useState<boolean>(true);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(true);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);

  const [packageId, setPackageId] = useState<string>("");
  const [patientFullName, setPatientFullName] = useState<string>("");
  const [patientEmail, setPatientEmail] = useState<string>("");
  const [lockedAccountEmail, setLockedAccountEmail] = useState<string | null>(
    null,
  );
  const [countryOfResidence, setCountryOfResidence] = useState<string>("US");
  const [phoneE164, setPhoneE164] = useState<string>("");
  const [teleconsultConsent, setTeleconsultConsent] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadSessionDefaults() {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          user?: { name?: string | null; email?: string | null; role?: string };
        } | null;
        if (cancelled || data?.user?.role !== "PATIENT") return;
        if (data.user.email) {
          setPatientEmail(data.user.email);
          setLockedAccountEmail(data.user.email);
        }
        if (data.user.name) {
          setPatientFullName((prev) => prev || data.user?.name || "");
        }
      } catch {
        // Ignore session prefill failures for guest booking.
      }
    }
    void loadSessionDefaults();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchSlots = useCallback(
    async (tz: string) => {
      try {
        const res = await fetch(
          `/api/doctors/${encodeURIComponent(doctorSlug)}/slots?tz=${encodeURIComponent(tz)}&days=14`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          slots?: SlotItem[];
          dbConnected?: boolean;
          error?: string;
        };
        setTimezone(tz);
        if (!res.ok) {
          setSlotsError(data.error ?? "Unable to load open slots.");
          setSlots([]);
          return;
        }
        const nextSlots = Array.isArray(data.slots) ? data.slots : [];
        setDbConnected(data.dbConnected !== false);
        setSlotsError(null);
        setSlots(nextSlots);

        if (nextSlots.length > 0) {
          setSelectedDate((prev) =>
            nextSlots.some((s) => s.localDate === prev)
              ? prev
              : nextSlots[0].localDate,
          );
          setSelectedSlot((prev) =>
            prev && nextSlots.some((s) => s.startUtc === prev.startUtc)
              ? prev
              : null,
          );
        } else {
          setSelectedDate("");
          setSelectedSlot(null);
        }
      } catch {
        setTimezone(tz);
        setSlotsError("Network error while loading availability.");
      } finally {
        setLoadingSlots(false);
      }
    },
    [doctorSlug],
  );

  useEffect(() => {
    let cancelled = false;
    const detectedTz =
      Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

    fetch(
      `/api/doctors/${encodeURIComponent(doctorSlug)}/slots?tz=${encodeURIComponent(detectedTz)}&days=14`,
      { cache: "no-store" },
    )
      .then(async (res) => {
        const data = (await res.json()) as {
          slots?: SlotItem[];
          dbConnected?: boolean;
          error?: string;
        };
        if (cancelled) return;
        setTimezone(detectedTz);
        if (!res.ok) {
          setSlotsError(data.error ?? "Unable to load open slots.");
          setSlots([]);
          return;
        }
        const nextSlots = Array.isArray(data.slots) ? data.slots : [];
        setDbConnected(data.dbConnected !== false);
        setSlotsError(null);
        setSlots(nextSlots);
        if (nextSlots.length > 0) {
          setSelectedDate(nextSlots[0].localDate);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setTimezone(detectedTz);
        setSlotsError("Network error while loading availability.");
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [doctorSlug]);

  const slotsByDate = useMemo(() => {
    const grouped = new Map<string, SlotItem[]>();
    for (const slot of slots) {
      const list = grouped.get(slot.localDate) ?? [];
      list.push(slot);
      grouped.set(slot.localDate, list);
    }
    return grouped;
  }, [slots]);

  const availableDates = useMemo(
    () => Array.from(slotsByDate.keys()),
    [slotsByDate],
  );

  const visibleSlots = selectedDate ? (slotsByDate.get(selectedDate) ?? []) : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) {
      setSubmitError("Please choose an open date and time slot first.");
      return;
    }
    if (!teleconsultConsent) {
      setSubmitError("Please confirm telemedicine consultation consent.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId,
          packageId: packageId || undefined,
          scheduledStartUtc: selectedSlot.startUtc,
          durationMinutes: Math.max(
            15,
            Math.round(
              (new Date(selectedSlot.endUtc).getTime() -
                new Date(selectedSlot.startUtc).getTime()) /
                60000,
            ),
          ),
          teleconsultConsent: true,
          patientEmail,
          patientFullName,
          countryOfResidence,
          phoneE164: phoneE164.trim() || undefined,
          timezone: timezone || "UTC",
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        appointment?: BookingConfirmation;
      };

      if (res.status === 409) {
        setSubmitError(
          data.error ?? "That slot was just booked. Refreshing open times…",
        );
        if (timezone) {
          setLoadingSlots(true);
          void fetchSlots(timezone);
        }
        return;
      }

      if (!res.ok || !data.ok || !data.appointment) {
        setSubmitError(data.error ?? "Could not submit your request.");
        return;
      }

      setConfirmation(data.appointment);
    } catch {
      setSubmitError("Network error while submitting your request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    const confirmedLocal = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(confirmation.scheduledStartUtc));

    return (
      <section
        id="book-consult"
        className="scroll-mt-24 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm sm:p-8"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-emerald-950">
              Video consultation request received
            </h2>
            <p className="text-sm text-emerald-900">
              Your request with <strong>{confirmation.doctorName}</strong> is
              currently <span className="font-semibold">Pending Review</span>.
              Our care team will confirm your video link by email.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-emerald-200 bg-white p-4 text-sm text-slate-800 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Requested Time ({timezone || "UTC"})
                </p>
                <p className="mt-0.5 font-semibold">{confirmedLocal}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Reference ID
                </p>
                <p className="mt-0.5 font-mono text-xs">{confirmation.id}</p>
              </div>
              {confirmation.documentsRequested > 0 && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-teal-800">
                    {confirmation.documentsRequested} pre-consultation document
                    checklist items have been queued for your portal vault.
                  </p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setSelectedSlot(null);
                if (timezone) {
                  setLoadingSlots(true);
                  void fetchSlots(timezone);
                }
              }}
              className="mt-3 text-sm font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-950"
            >
              Request another time slot
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="book-consult"
      className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-teal-700">
            <Video className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Direct Video Consultation
            </span>
          </div>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">
            Book a Slot with {doctorName}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Slots are shown in your local timezone with a minimum 24-hour lead
            time.
          </p>
        </div>

        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
          <Globe className="h-3.5 w-3.5 text-teal-700" />
          <span>{timezone || "Detecting timezone…"}</span>
        </div>
      </div>

      {loadingSlots ? (
        <div className="mt-6 flex items-center gap-2 rounded-xl bg-slate-50 p-6 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
          Loading open consultation slots…
        </div>
      ) : !dbConnected ? (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>
              Live scheduling is paused because PostgreSQL is not connected yet.
              Once the database is running, open slots will appear here
              automatically.
            </p>
          </div>
        </div>
      ) : slotsError ? (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{slotsError}</span>
          </div>
        </div>
      ) : availableDates.length === 0 ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
          No open consultation slots in the next 14 days. Please check back
          shortly.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Date Picker */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Calendar className="h-4 w-4 text-teal-700" />
              <span>1. Select a date</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {availableDates.map((dateStr) => {
                const { weekday, short } = formatDateHeading(dateStr);
                const active = selectedDate === dateStr;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => {
                      setSelectedDate(dateStr);
                      setSelectedSlot(null);
                    }}
                    className={`flex min-w-[78px] shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-center transition-colors ${
                      active
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-500"
                    }`}
                  >
                    <span
                      className={`text-[11px] font-medium uppercase ${
                        active ? "text-teal-100" : "text-slate-500"
                      }`}
                    >
                      {weekday}
                    </span>
                    <span className="text-sm font-semibold">{short}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time Slot Grid */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Clock className="h-4 w-4 text-teal-700" />
              <span>2. Select a time</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {visibleSlots.map((slot) => {
                const active = selectedSlot?.startUtc === slot.startUtc;
                return (
                  <button
                    key={slot.startUtc}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "border-teal-700 bg-teal-50 text-teal-900 ring-2 ring-teal-600/30"
                        : "border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:text-teal-800"
                    }`}
                  >
                    {slot.localTimeLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Patient Details */}
          <div className="border-t border-slate-100 pt-5">
            <h3 className="mb-3 text-sm font-medium text-slate-800">
              3. Your details
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Full name *</span>
                <input
                  type="text"
                  required
                  value={patientFullName}
                  onChange={(e) => setPatientFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Email *{" "}
                  {lockedAccountEmail && (
                    <span className="text-xs font-normal text-teal-700">
                      (signed-in account)
                    </span>
                  )}
                </span>
                <input
                  type="email"
                  required
                  disabled={Boolean(lockedAccountEmail)}
                  value={patientEmail}
                  onChange={(e) => setPatientEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={`mt-1 w-full rounded-lg border px-3 py-2 focus:outline-none ${
                    lockedAccountEmail
                      ? "border-slate-200 bg-slate-100 text-slate-600"
                      : "border-slate-300 bg-slate-50 text-slate-900 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/20"
                  }`}
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Country of residence *
                </span>
                <select
                  required
                  value={countryOfResidence}
                  onChange={(e) => setCountryOfResidence(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label} ({c.code})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  WhatsApp / Phone (E.164, optional)
                </span>
                <input
                  type="tel"
                  value={phoneE164}
                  onChange={(e) => setPhoneE164(e.target.value)}
                  placeholder="+14155550123"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </label>

              {packages.length > 0 && (
                <label className="block text-sm sm:col-span-2">
                  <span className="font-medium text-slate-700">
                    Treatment package (optional — pre-loads document checklist)
                  </span>
                  <select
                    value={packageId}
                    onChange={(e) => setPackageId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  >
                    <option value="">General specialist consultation</option>
                    {packages.map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <label className="mt-4 flex items-start gap-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                required
                checked={teleconsultConsent}
                onChange={(e) => setTeleconsultConsent(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>
                I consent to a remote telemedicine video consultation and agree
                to CareMedTrips sharing my booking details with {doctorName}
                &apos;s care team to review my case.
              </span>
            </label>
          </div>

          {submitError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <p className="text-sm text-slate-600">
              {consultationFeeUsd !== null
                ? `Consultation fee: $${consultationFeeUsd.toFixed(0)} USD (confirmed after review)`
                : "Fee confirmed after specialist review"}
            </p>
            <button
              type="submit"
              disabled={submitting || !selectedSlot}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Request Video Consult
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
