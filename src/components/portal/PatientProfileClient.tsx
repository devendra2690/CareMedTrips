"use client";

import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AdminEditLockBanner } from "@/components/admin/AdminEditLockBanner";
import { CountrySelect } from "@/components/ui/CountrySelect";
import { getTimezoneOptions } from "@/lib/locale-options";
import { PageLoader } from "@/components/ui/PageLoader";

interface PatientProfile {
  id: string;
  fullName: string;
  email: string;
  phoneE164: string | null;
  dateOfBirth: string;
  gender: string | null;
  countryOfResidence: string;
  nationality: string | null;
  timezone: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
}

export function PatientProfileClient({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {
  const [adminEditUnlocked, setAdminEditUnlocked] = useState(false);
  const isReadOnly = isAdmin && !adminEditUnlocked;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phoneE164, setPhoneE164] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [countryOfResidence, setCountryOfResidence] = useState("US");
  const [nationality, setNationality] = useState("");
  const [timezone, setTimezone] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [emergencyContactRelation, setEmergencyContactRelation] = useState("");
  const timezoneOptions = useMemo(
    () => getTimezoneOptions(timezone || undefined),
    [timezone],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/patient/profile", { cache: "no-store" });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          profile?: PatientProfile;
        };
        if (cancelled) return;
        if (!res.ok || !json.profile) {
          setError(json.error ?? "Unable to load profile.");
          return;
        }
        const p = json.profile;
        setEmail(p.email);
        setFullName(p.fullName);
        setPhoneE164(p.phoneE164 ?? "");
        setDateOfBirth(p.dateOfBirth ?? "");
        setGender(p.gender ?? "");
        setCountryOfResidence(p.countryOfResidence ?? "US");
        setNationality(p.nationality ?? "");
        setTimezone(p.timezone ?? "");
        setEmergencyContactName(p.emergencyContactName ?? "");
        setEmergencyContactPhone(p.emergencyContactPhone ?? "");
        setEmergencyContactRelation(p.emergencyContactRelation ?? "");
      } catch {
        if (!cancelled) setError("Unable to load profile right now.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/patient/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phoneE164: phoneE164.trim() || null,
          dateOfBirth: dateOfBirth.trim() || null,
          gender: gender.trim() || null,
          countryOfResidence: countryOfResidence.trim().toUpperCase(),
          nationality: nationality.trim() ? nationality.trim().toUpperCase() : null,
          timezone: timezone.trim() || null,
          emergencyContactName: emergencyContactName.trim() || null,
          emergencyContactPhone: emergencyContactPhone.trim() || null,
          emergencyContactRelation: emergencyContactRelation.trim() || null,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Failed to save profile.");
        return;
      }
      setSavedMsg("Profile saved.");
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageLoader />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {isAdmin && (
        <AdminEditLockBanner
          unlocked={adminEditUnlocked}
          onToggle={() => setAdminEditUnlocked((prev) => !prev)}
          entityLabel={fullName || "this patient's profile"}
        />
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {savedMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <fieldset
        disabled={isReadOnly}
        className="space-y-6 disabled:opacity-90"
      >
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Personal Details
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Full Name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">
              Account Email{" "}
              <span className="text-xs font-normal text-slate-400">(read-only)</span>
            </span>
            <input
              type="email"
              value={email}
              disabled
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-slate-500"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Phone (E.164 / WhatsApp)</span>
            <input
              type="tel"
              value={phoneE164}
              onChange={(e) => setPhoneE164(e.target.value)}
              placeholder="+14155550199"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Date of Birth</span>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Gender</span>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="">Prefer not to say</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="NON_BINARY">Non-binary</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Timezone</span>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="">Select timezone…</option>
              {timezoneOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">
              Country of Residence
            </span>
            <CountrySelect
              required
              value={countryOfResidence}
              onChange={setCountryOfResidence}
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Nationality</span>
            <CountrySelect
              allowEmpty
              emptyLabel="Select nationality…"
              value={nationality}
              onChange={setNationality}
            />
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Emergency Contact
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Contact Name</span>
            <input
              type="text"
              value={emergencyContactName}
              onChange={(e) => setEmergencyContactName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Phone</span>
            <input
              type="tel"
              value={emergencyContactPhone}
              onChange={(e) => setEmergencyContactPhone(e.target.value)}
              placeholder="+14155550100"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Relationship</span>
            <input
              type="text"
              value={emergencyContactRelation}
              onChange={(e) => setEmergencyContactRelation(e.target.value)}
              placeholder="Spouse / Sibling"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
        </div>
      </section>

      </fieldset>

      {!isReadOnly && (
        <div className="flex flex-wrap justify-end gap-3">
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
            Save Profile
          </button>
        </div>
      )}
    </form>
  );
}
