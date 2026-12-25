"use client";

import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  Database,
  Loader2,
  MessageSquare,
  Plane,
  Save,
  Search,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LanguagePicker } from "@/components/ui/LanguagePicker";

interface PreferencesFormState {
  preferredCities: string;
  preferredLanguages: string[];
  doctorGenderPreference: "NO_PREFERENCE" | "FEMALE" | "MALE";
  budgetMinUsd: string;
  budgetMaxUsd: string;
  preferredAccreditation: "ANY" | "JCI" | "NABH" | "JCI_AND_NABH";
  preferredContactChannel: "whatsapp" | "email" | "phone" | "video";
  contactWindowLocal: string;
  allowMarketingUpdates: boolean;
  roomTypePreference: "PRIVATE" | "DELUXE" | "SUITE" | "SEMI_PRIVATE";
  dietaryPreferences: string;
  needsInterpreter: boolean;
  interpreterLanguage: string;
  flightCabinPreference: "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";
  hotelTierPreference: "BUDGET" | "MID_RANGE" | "UPSCALE" | "LUXURY";
  needsWheelchair: boolean;
  needsAttendantBed: boolean;
  otherNotes: string;
}

const DEFAULT_FORM: PreferencesFormState = {
  preferredCities: "",
  preferredLanguages: ["en"],
  doctorGenderPreference: "NO_PREFERENCE",
  budgetMinUsd: "",
  budgetMaxUsd: "",
  preferredAccreditation: "ANY",
  preferredContactChannel: "whatsapp",
  contactWindowLocal: "",
  allowMarketingUpdates: false,
  roomTypePreference: "PRIVATE",
  dietaryPreferences: "",
  needsInterpreter: false,
  interpreterLanguage: "",
  flightCabinPreference: "ECONOMY",
  hotelTierPreference: "MID_RANGE",
  needsWheelchair: false,
  needsAttendantBed: false,
  otherNotes: "",
};

function splitCsv(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function PreferencesFormClient() {
  const searchParams = useSearchParams();
  const patientEmail = searchParams.get("patientEmail") ?? "";

  const [form, setForm] = useState<PreferencesFormState>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [dbConnected, setDbConnected] = useState(true);
  const [patientName, setPatientName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const qs = patientEmail
      ? `?patientEmail=${encodeURIComponent(patientEmail)}`
      : "";

    fetch(`/api/patient/preferences${qs}`, { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as {
          dbConnected: boolean;
          patient: { fullName: string } | null;
          preferences: {
            preferredCities: string[];
            preferredLanguages: string[];
            doctorGenderPreference: PreferencesFormState["doctorGenderPreference"];
            budgetMinUsd: number | null;
            budgetMaxUsd: number | null;
            preferredAccreditation: PreferencesFormState["preferredAccreditation"];
            preferredContactChannel: PreferencesFormState["preferredContactChannel"];
            contactWindowLocal: string | null;
            allowMarketingUpdates: boolean;
            roomTypePreference: PreferencesFormState["roomTypePreference"];
            dietaryPreferences: string[];
            needsInterpreter: boolean;
            interpreterLanguage: string | null;
            flightCabinPreference: PreferencesFormState["flightCabinPreference"];
            hotelTierPreference: PreferencesFormState["hotelTierPreference"];
            needsWheelchair: boolean;
            needsAttendantBed: boolean;
            otherNotes: string | null;
          } | null;
        };
        if (cancelled) return;
        setDbConnected(json.dbConnected);
        setPatientName(json.patient?.fullName ?? null);
        if (json.preferences) {
          const p = json.preferences;
          setForm({
            preferredCities: p.preferredCities.join(", "),
            preferredLanguages: p.preferredLanguages,
            doctorGenderPreference: p.doctorGenderPreference,
            budgetMinUsd: p.budgetMinUsd != null ? String(p.budgetMinUsd) : "",
            budgetMaxUsd: p.budgetMaxUsd != null ? String(p.budgetMaxUsd) : "",
            preferredAccreditation: p.preferredAccreditation,
            preferredContactChannel: p.preferredContactChannel,
            contactWindowLocal: p.contactWindowLocal ?? "",
            allowMarketingUpdates: p.allowMarketingUpdates,
            roomTypePreference: p.roomTypePreference,
            dietaryPreferences: p.dietaryPreferences.join(", "),
            needsInterpreter: p.needsInterpreter,
            interpreterLanguage: p.interpreterLanguage ?? "",
            flightCabinPreference: p.flightCabinPreference,
            hotelTierPreference: p.hotelTierPreference,
            needsWheelchair: p.needsWheelchair,
            needsAttendantBed: p.needsAttendantBed,
            otherNotes: p.otherNotes ?? "",
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFeedback({
            type: "error",
            text: "Failed to load saved preferences.",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [patientEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/patient/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientEmail: patientEmail || undefined,
          preferredCities: splitCsv(form.preferredCities),
          preferredLanguages: form.preferredLanguages,
          doctorGenderPreference: form.doctorGenderPreference,
          budgetMinUsd: form.budgetMinUsd ? Number(form.budgetMinUsd) : null,
          budgetMaxUsd: form.budgetMaxUsd ? Number(form.budgetMaxUsd) : null,
          preferredAccreditation: form.preferredAccreditation,
          preferredContactChannel: form.preferredContactChannel,
          contactWindowLocal: form.contactWindowLocal.trim() || null,
          allowMarketingUpdates: form.allowMarketingUpdates,
          roomTypePreference: form.roomTypePreference,
          dietaryPreferences: splitCsv(form.dietaryPreferences),
          needsInterpreter: form.needsInterpreter,
          interpreterLanguage: form.interpreterLanguage.trim() || null,
          flightCabinPreference: form.flightCabinPreference,
          hotelTierPreference: form.hotelTierPreference,
          needsWheelchair: form.needsWheelchair,
          needsAttendantBed: form.needsAttendantBed,
          otherNotes: form.otherNotes.trim() || null,
        }),
      });

      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        setFeedback({
          type: "error",
          text: payload.error ?? "Could not save preferences.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: "Your care and travel preferences have been saved.",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving preferences.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
        Loading preferences…
      </div>
    );
  }

  if (!dbConnected) {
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
              to load and save patient preferences.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!patientName) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-slate-900">
          No patient record selected
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Book a video consultation first or append{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
            ?patientEmail=you@example.com
          </code>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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

      {/* 1. Discovery */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-slate-900">
          <Search className="h-5 w-5 text-teal-700" />
          <h2 className="text-lg font-semibold">Discovery Preferences</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Preferred cities (comma-separated)
            </span>
            <input
              type="text"
              value={form.preferredCities}
              onChange={(e) =>
                setForm({ ...form, preferredCities: e.target.value })
              }
              placeholder="Mumbai, Chennai"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <div className="block text-sm">
            <span className="font-medium text-slate-700">
              Preferred languages
            </span>
            <LanguagePicker
              value={form.preferredLanguages}
              onChange={(next) =>
                setForm({ ...form, preferredLanguages: next })
              }
              placeholder="Select languages…"
            />
          </div>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Doctor gender preference
            </span>
            <select
              value={form.doctorGenderPreference}
              onChange={(e) =>
                setForm({
                  ...form,
                  doctorGenderPreference: e.target
                    .value as PreferencesFormState["doctorGenderPreference"],
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="NO_PREFERENCE">No preference</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Hospital accreditation
            </span>
            <select
              value={form.preferredAccreditation}
              onChange={(e) =>
                setForm({
                  ...form,
                  preferredAccreditation: e.target
                    .value as PreferencesFormState["preferredAccreditation"],
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="ANY">Any verified hospital</option>
              <option value="JCI">JCI Accredited</option>
              <option value="NABH">NABH Accredited</option>
              <option value="JCI_AND_NABH">Both JCI &amp; NABH</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Min budget (USD)
            </span>
            <input
              type="number"
              min={0}
              value={form.budgetMinUsd}
              onChange={(e) =>
                setForm({ ...form, budgetMinUsd: e.target.value })
              }
              placeholder="5000"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Max budget (USD)
            </span>
            <input
              type="number"
              min={0}
              value={form.budgetMaxUsd}
              onChange={(e) =>
                setForm({ ...form, budgetMaxUsd: e.target.value })
              }
              placeholder="15000"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* 2. Communication */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-slate-900">
          <MessageSquare className="h-5 w-5 text-teal-700" />
          <h2 className="text-lg font-semibold">Communication</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Preferred channel
            </span>
            <select
              value={form.preferredContactChannel}
              onChange={(e) =>
                setForm({
                  ...form,
                  preferredContactChannel: e.target
                    .value as PreferencesFormState["preferredContactChannel"],
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="phone">Phone Call</option>
              <option value="video">Video Call</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Best local time window
            </span>
            <input
              type="text"
              value={form.contactWindowLocal}
              onChange={(e) =>
                setForm({ ...form, contactWindowLocal: e.target.value })
              }
              placeholder="e.g. Weekdays 9 AM – 1 PM local"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
        </div>
        <label className="mt-4 flex items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.allowMarketingUpdates}
            onChange={(e) =>
              setForm({ ...form, allowMarketingUpdates: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          Receive optional treatment guides and follow-up check-in updates
        </label>
      </section>

      {/* 3. Hospital Stay & Comfort */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-slate-900">
          <BedDouble className="h-5 w-5 text-teal-700" />
          <h2 className="text-lg font-semibold">Hospital Stay &amp; Comfort</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">Room type</span>
            <select
              value={form.roomTypePreference}
              onChange={(e) =>
                setForm({
                  ...form,
                  roomTypePreference: e.target
                    .value as PreferencesFormState["roomTypePreference"],
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="SEMI_PRIVATE">Semi-Private</option>
              <option value="PRIVATE">Private Room</option>
              <option value="DELUXE">Deluxe Room</option>
              <option value="SUITE">Executive Suite</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Dietary preferences (comma-separated)
            </span>
            <input
              type="text"
              value={form.dietaryPreferences}
              onChange={(e) =>
                setForm({ ...form, dietaryPreferences: e.target.value })
              }
              placeholder="Halal, Vegetarian, Low-sodium"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.needsInterpreter}
              onChange={(e) =>
                setForm({ ...form, needsInterpreter: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Need a medical interpreter during hospital stay
          </label>
          {form.needsInterpreter && (
            <input
              type="text"
              value={form.interpreterLanguage}
              onChange={(e) =>
                setForm({ ...form, interpreterLanguage: e.target.value })
              }
              placeholder="Language (e.g. Arabic, Swahili)"
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm focus:border-teal-600 focus:bg-white focus:outline-none sm:w-64"
            />
          )}
        </div>
      </section>

      {/* 4. Travel & Recovery */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-slate-900">
          <Plane className="h-5 w-5 text-teal-700" />
          <h2 className="text-lg font-semibold">Travel &amp; Recovery</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Preferred flight cabin
            </span>
            <select
              value={form.flightCabinPreference}
              onChange={(e) =>
                setForm({
                  ...form,
                  flightCabinPreference: e.target
                    .value as PreferencesFormState["flightCabinPreference"],
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="ECONOMY">Economy</option>
              <option value="PREMIUM_ECONOMY">Premium Economy</option>
              <option value="BUSINESS">Business Class</option>
              <option value="FIRST">First Class</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">
              Recovery hotel tier
            </span>
            <select
              value={form.hotelTierPreference}
              onChange={(e) =>
                setForm({
                  ...form,
                  hotelTierPreference: e.target
                    .value as PreferencesFormState["hotelTierPreference"],
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="BUDGET">Budget-Friendly</option>
              <option value="MID_RANGE">Mid-Range Comfort</option>
              <option value="UPSCALE">Upscale</option>
              <option value="LUXURY">Luxury Recovery Suite</option>
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-6 text-sm text-slate-700">
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={form.needsWheelchair}
              onChange={(e) =>
                setForm({ ...form, needsWheelchair: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Wheelchair assistance required
          </label>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={form.needsAttendantBed}
              onChange={(e) =>
                setForm({ ...form, needsAttendantBed: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Companion / attendant bed needed
          </label>
        </div>

        <label className="mt-4 block text-sm">
          <span className="font-medium text-slate-700">
            Additional notes (optional)
          </span>
          <textarea
            rows={3}
            value={form.otherNotes}
            onChange={(e) => setForm({ ...form, otherNotes: e.target.value })}
            placeholder="Allergies, mobility notes, companion travel details…"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </label>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Preferences
        </button>
      </div>
    </form>
  );
}
