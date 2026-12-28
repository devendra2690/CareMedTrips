"use client";

import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Handshake,
  Loader2,
  Plane,
  Send,
  Stethoscope,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CountrySelect } from "@/components/ui/CountrySelect";
import { MEDICAL_SPECIALTIES } from "@/lib/specialties";

type PartnerTypeKey =
  | "HOSPITAL"
  | "DOCTOR"
  | "REFERRAL_AGENT"
  | "TRAVEL_PARTNER";

const PARTNER_TYPES: {
  key: PartnerTypeKey;
  label: string;
  subtitle: string;
  icon: typeof Building2;
}[] = [
  {
    key: "HOSPITAL",
    label: "Hospital / Center",
    subtitle: "JCI, NABH, or multi-specialty centers",
    icon: Building2,
  },
  {
    key: "DOCTOR",
    label: "Doctor / Surgeon",
    subtitle: "Hospital-affiliated or independent specialists",
    icon: Stethoscope,
  },
  {
    key: "REFERRAL_AGENT",
    label: "Referral Partner",
    subtitle: "Clinics, doctors & facilitators abroad",
    icon: Handshake,
  },
  {
    key: "TRAVEL_PARTNER",
    label: "Travel Partner",
    subtitle: "Flights, airport pickup & recovery stays",
    icon: Plane,
  },
];

function parseTypeParam(raw: string | null): PartnerTypeKey {
  if (
    raw === "HOSPITAL" ||
    raw === "DOCTOR" ||
    raw === "REFERRAL_AGENT" ||
    raw === "TRAVEL_PARTNER"
  ) {
    return raw;
  }
  return "HOSPITAL";
}

export function PartnerApplyForm() {
  const searchParams = useSearchParams();
  const initialType = parseTypeParam(searchParams.get("type"));

  const [partnerType, setPartnerType] = useState<PartnerTypeKey>(initialType);
  const [fullName, setFullName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneE164, setPhoneE164] = useState("");
  const [countryCode, setCountryCode] = useState(
    initialType === "REFERRAL_AGENT" ? "KE" : "IN",
  );
  const [city, setCity] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [accreditations, setAccreditations] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [message, setMessage] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSelectType = (next: PartnerTypeKey) => {
    setPartnerType(next);
    setError(null);
    if (next === "HOSPITAL" || next === "DOCTOR" || next === "TRAVEL_PARTNER") {
      if (countryCode === "KE") setCountryCode("IN");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/partners/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partnerType,
          fullName: fullName.trim(),
          organizationName: organizationName.trim() || undefined,
          email: email.trim().toLowerCase(),
          phoneE164: phoneE164.trim() || undefined,
          countryCode: countryCode.trim().toUpperCase(),
          city: city.trim() || undefined,
          specialty:
            partnerType === "DOCTOR" && specialty ? specialty : undefined,
          accreditations:
            partnerType === "HOSPITAL" && accreditations.trim()
              ? accreditations.trim()
              : undefined,
          websiteUrl: websiteUrl.trim() || undefined,
          message: message.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Unable to submit application.");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error while submitting application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 text-center sm:p-10">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-2xl font-bold text-slate-900">
          Partnership inquiry received
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-700 sm:text-base">
          Thank you, <strong>{fullName}</strong>. Our onboarding team will
          review your application and reach out at <strong>{email}</strong> to
          verify credentials and set up your CareMedTrips portal account.
        </p>
        <p className="mt-4 text-xs text-slate-600">
          Need to reach us sooner? Email{" "}
          <a
            href="mailto:info@caremedtrips.com"
            className="font-semibold text-teal-800 underline underline-offset-2"
          >
            info@caremedtrips.com
          </a>{" "}
          or call{" "}
          <a
            href="tel:+917588041891"
            className="whitespace-nowrap font-semibold text-teal-800 underline underline-offset-2"
          >
            +91-7588041891
          </a>
          .
        </p>
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setFullName("");
            setOrganizationName("");
            setEmail("");
            setPhoneE164("");
            setCity("");
            setSpecialty("");
            setAccreditations("");
            setWebsiteUrl("");
            setMessage("");
          }}
          className="mt-6 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:border-teal-600 hover:text-teal-700"
        >
          Submit another inquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
    >
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Apply to associate with CareMedTrips
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Select how you&apos;d like to partner with us. All partner profiles
          are verified by our admin team before going live.
        </p>
      </div>

      {/* Partner Type Selector */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {PARTNER_TYPES.map((item) => {
          const Icon = item.icon;
          const active = partnerType === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectType(item.key)}
              className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                active
                  ? "border-teal-600 bg-teal-50/70 ring-1 ring-inset ring-teal-600/30"
                  : "border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${
                  active ? "text-teal-700" : "text-slate-500"
                }`}
              />
              <span className="mt-2 text-sm font-semibold text-slate-900">
                {item.label}
              </span>
              <span className="mt-0.5 text-xs text-slate-500">
                {item.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block min-w-0 text-sm">
          <span className="font-medium text-slate-700">
            {partnerType === "DOCTOR" ? "Doctor Full Name *" : "Contact Name *"}
          </span>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={
              partnerType === "DOCTOR"
                ? "Dr. Aniket Mendhe"
                : "Your full name"
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block min-w-0 text-sm">
          <span className="font-medium text-slate-700">
            {partnerType === "HOSPITAL"
              ? "Hospital Name *"
              : partnerType === "DOCTOR"
                ? "Hospital / Clinic (if affiliated)"
                : "Organization / Agency Name"}
          </span>
          <input
            type="text"
            required={partnerType === "HOSPITAL"}
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            placeholder={
              partnerType === "DOCTOR"
                ? "Leave blank if independent"
                : partnerType === "HOSPITAL"
                  ? "City International Hospital"
                  : "Clinic or agency name"
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block min-w-0 text-sm">
          <span className="font-medium text-slate-700">Work Email *</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@organization.com"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block min-w-0 text-sm">
          <span className="font-medium text-slate-700">
            Phone / WhatsApp (with country code)
          </span>
          <input
            type="tel"
            value={phoneE164}
            onChange={(e) => setPhoneE164(e.target.value)}
            placeholder="+91 98765 43210"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block min-w-0 text-sm">
          <span className="font-medium text-slate-700">Country *</span>
          <CountrySelect
            required
            value={countryCode}
            onChange={setCountryCode}
          />
        </label>

        <label className="block min-w-0 text-sm">
          <span className="font-medium text-slate-700">City</span>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Mumbai, Chennai, Nairobi…"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </label>

        {partnerType === "DOCTOR" && (
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Primary Specialty</span>
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="">Select specialty…</option>
              {MEDICAL_SPECIALTIES.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </label>
        )}

        {partnerType === "HOSPITAL" && (
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Accreditations</span>
            <input
              type="text"
              value={accreditations}
              onChange={(e) => setAccreditations(e.target.value)}
              placeholder="e.g. JCI, NABH, NABL"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
        )}

        <label className="block min-w-0 text-sm">
          <span className="font-medium text-slate-700">
            Website / Registry Profile (optional)
          </span>
          <input
            type="url"
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block min-w-0 text-sm sm:col-span-2">
          <span className="font-medium text-slate-700">
            Tell us about your practice or partnership goals
          </span>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Key specialties, international patient desk capacity, countries served, or questions…"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-slate-500">
          Prefer email or phone?{" "}
          <a
            href="mailto:info@caremedtrips.com"
            className="font-medium text-teal-700 hover:underline"
          >
            info@caremedtrips.com
          </a>{" "}
          ·{" "}
          <a
            href="tel:+917588041891"
            className="whitespace-nowrap font-medium text-teal-700 hover:underline"
          >
            +91-7588041891
          </a>
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Submit Partnership Inquiry
        </button>
      </div>
    </form>
  );
}
