"use client";

import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AdminEditLockBanner } from "@/components/admin/AdminEditLockBanner";
import { DoctorAvatar } from "@/components/public/DoctorAvatar";
import { LanguagePicker } from "@/components/ui/LanguagePicker";
import { resolveMediaUrl } from "@/lib/media-url";
import { getSpecialtyOptions } from "@/lib/specialties";
import { PageLoader } from "@/components/ui/PageLoader";

const LINK_CATEGORIES = [
  "WEBSITE",
  "NMC_REGISTRY",
  "LINKEDIN",
  "PUBMED",
  "GOOGLE_SCHOLAR",
  "YOUTUBE",
  "CLINICAL_PROFILE",
  "SOCIAL",
  "OTHER",
] as const;

type LinkCategory = (typeof LINK_CATEGORIES)[number];

interface ExternalLinkDraft {
  id?: string;
  category: LinkCategory;
  label: string;
  url: string;
  isVerified?: boolean;
}

interface DoctorProfile {
  id: string;
  slug: string;
  fullName: string;
  title: string | null;
  primarySpecialty: string;
  subSpecialties: string[];
  bio: string | null;
  registrationNumber: string | null;
  registrationCouncil: string | null;
  yearsExperience: number | null;
  languagesSpoken: string[];
  consultationFeeUsd: number | null;
  isVerified: boolean;
  avatarStorageKey?: string | null;
  externalLinks: {
    id: string;
    category: LinkCategory;
    label: string | null;
    url: string;
    isVerified: boolean;
  }[];
}

function splitCsv(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function DoctorProfileClient({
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

  const [fullName, setFullName] = useState("");
  const [avatarStorageKey, setAvatarStorageKey] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [registrationCouncil, setRegistrationCouncil] = useState("");

  const [title, setTitle] = useState("");
  const [bio, setBio] = useState("");
  const [primarySpecialty, setPrimarySpecialty] = useState("");
  const [subSpecialtiesText, setSubSpecialtiesText] = useState("");
  const [languagesSpoken, setLanguagesSpoken] = useState<string[]>([]);
  const [consultationFeeUsd, setConsultationFeeUsd] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [externalLinks, setExternalLinks] = useState<ExternalLinkDraft[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/doctor/profile", { cache: "no-store" });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          profile?: DoctorProfile;
        };
        if (cancelled) return;
        if (!res.ok || !json.profile) {
          setError(json.error ?? "Unable to load doctor profile.");
          return;
        }
        const p = json.profile;
        setFullName(p.fullName);
        setAvatarStorageKey(p.avatarStorageKey ?? null);
        setIsVerified(p.isVerified);
        setRegistrationNumber(p.registrationNumber ?? "");
        setRegistrationCouncil(p.registrationCouncil ?? "");
        setTitle(p.title ?? "");
        setBio(p.bio ?? "");
        setPrimarySpecialty(p.primarySpecialty);
        setSubSpecialtiesText(p.subSpecialties.join(", "));
        setLanguagesSpoken(p.languagesSpoken);
        setConsultationFeeUsd(
          p.consultationFeeUsd !== null ? String(p.consultationFeeUsd) : "",
        );
        setYearsExperience(
          p.yearsExperience !== null ? String(p.yearsExperience) : "",
        );
        setExternalLinks(
          p.externalLinks.map((l) => ({
            id: l.id,
            category: l.category,
            label: l.label ?? "",
            url: l.url,
            isVerified: l.isVerified,
          })),
        );
      } catch {
        if (!cancelled) setError("Unable to load doctor profile right now.");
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
      const feeNum = consultationFeeUsd.trim()
        ? Number(consultationFeeUsd)
        : null;
      const expNum = yearsExperience.trim() ? Number(yearsExperience) : null;

      const res = await fetch("/api/doctor/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || null,
          bio: bio.trim() || null,
          primarySpecialty: primarySpecialty.trim(),
          subSpecialties: splitCsv(subSpecialtiesText),
          languagesSpoken,
          consultationFeeUsd:
            feeNum !== null && Number.isFinite(feeNum) ? feeNum : null,
          yearsExperience:
            expNum !== null && Number.isFinite(expNum)
              ? Math.round(expNum)
              : null,
          externalLinks: externalLinks
            .filter((l) => l.url.trim())
            .map((l) => ({
              id: l.id,
              category: l.category,
              label: l.label.trim() || null,
              url: l.url.trim(),
            })),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        profile?: DoctorProfile;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Failed to update doctor profile.");
        return;
      }
      if (json.profile) {
        setExternalLinks(
          json.profile.externalLinks.map((l) => ({
            id: l.id,
            category: l.category,
            label: l.label ?? "",
            url: l.url,
            isVerified: l.isVerified,
          })),
        );
      }
      setSavedMsg("Doctor profile saved.");
    } catch {
      setError("Network error while saving doctor profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (isReadOnly) return;
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setAvatarBusy(true);
    setError(null);
    setSavedMsg(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/doctor/avatar", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        storageKey?: string;
      };
      if (!res.ok || !json.ok || !json.storageKey) {
        setError(json.error ?? "Failed to upload photo.");
        return;
      }
      setAvatarStorageKey(json.storageKey);
      setSavedMsg("Profile photo updated — now live on the directory & dossier.");
    } catch {
      setError("Network error while uploading photo.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (isReadOnly) return;
    setAvatarBusy(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/doctor/avatar", { method: "DELETE" });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Failed to remove photo.");
        return;
      }
      setAvatarStorageKey(null);
      setSavedMsg("Profile photo removed.");
    } catch {
      setError("Network error while removing photo.");
    } finally {
      setAvatarBusy(false);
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
          entityLabel={fullName || "this doctor's profile"}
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
      {/* Profile Photo Uploader */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <DoctorAvatar
            fullName={fullName || "Doctor"}
            storageKey={avatarStorageKey}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900">
              Profile Photo
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Shown on the public surgeon directory and your full vetting
              dossier. Upload a JPG, PNG, or WebP image (max 5 MB).
            </p>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleAvatarSelected(e)}
              className="hidden"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
              >
                {avatarBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
                {resolveMediaUrl(avatarStorageKey) ? "Change Photo" : "Upload Photo"}
              </button>
              {resolveMediaUrl(avatarStorageKey) && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => void handleRemoveAvatar()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-rose-400 hover:text-rose-700 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Admin-locked verification section */}
      <section className="rounded-2xl border border-slate-200 bg-slate-100/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-800">
              Verified Credentials (Admin-only)
            </h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isVerified
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {isVerified ? "Verified" : "Pending Verification"}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Surgeon Name</p>
            <p className="font-medium text-slate-900">{fullName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Registration Council</p>
            <p className="font-medium text-slate-900">
              {registrationCouncil || "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Registration Number</p>
            <p className="font-medium text-slate-900 break-all">
              {registrationNumber || "—"}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Public Clinical Profile
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Title / Designation</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Senior Consultant Orthopaedic Surgeon"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Primary Specialty</span>
            <select
              required
              value={primarySpecialty}
              onChange={(e) => setPrimarySpecialty(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="" disabled>
                Select specialty…
              </option>
              {getSpecialtyOptions(primarySpecialty).map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">
              Sub-specialties (comma-separated)
            </span>
            <input
              type="text"
              value={subSpecialtiesText}
              onChange={(e) => setSubSpecialtiesText(e.target.value)}
              placeholder="Robotic Knee Replacement, Revision Arthroplasty"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <div className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Languages Spoken</span>
            <LanguagePicker
              value={languagesSpoken}
              onChange={setLanguagesSpoken}
              placeholder="Select languages…"
              disabled={isReadOnly}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">Consult Fee (USD)</span>
              <input
                type="number"
                min={0}
                step="1"
                value={consultationFeeUsd}
                onChange={(e) => setConsultationFeeUsd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </label>
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">Years Experience</span>
              <input
                type="number"
                min={0}
                max={80}
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </label>
          </div>
          <label className="block min-w-0 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">Biography</span>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              External Links &amp; Profiles
            </h2>
            <p className="text-xs text-slate-500">
              Newly added links start unverified until reviewed by Admin.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setExternalLinks((prev) => [
                ...prev,
                { category: "WEBSITE", label: "", url: "" },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Link
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {externalLinks.length === 0 ? (
            <p className="text-sm text-slate-500">No external links added yet.</p>
          ) : (
            externalLinks.map((link, idx) => (
              <div
                key={link.id ?? `new-${idx}`}
                className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12 sm:items-end"
              >
                <label className="block min-w-0 text-xs sm:col-span-3">
                  <span className="font-medium text-slate-600">Category</span>
                  <select
                    value={link.category}
                    onChange={(e) =>
                      setExternalLinks((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, category: e.target.value as LinkCategory }
                            : item,
                        ),
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                  >
                    {LINK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block min-w-0 text-xs sm:col-span-3">
                  <span className="font-medium text-slate-600">Label</span>
                  <input
                    type="text"
                    value={link.label}
                    onChange={(e) =>
                      setExternalLinks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, label: e.target.value } : item,
                        ),
                      )
                    }
                    placeholder="PubMed Profile"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                  />
                </label>
                <label className="block min-w-0 text-xs sm:col-span-5">
                  <span className="font-medium text-slate-600">
                    URL {link.isVerified ? "· Verified" : ""}
                  </span>
                  <input
                    type="url"
                    required
                    value={link.url}
                    onChange={(e) =>
                      setExternalLinks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, url: e.target.value } : item,
                        ),
                      )
                    }
                    placeholder="https://..."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                  />
                </label>
                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    aria-label="Remove link"
                    onClick={() =>
                      setExternalLinks((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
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
