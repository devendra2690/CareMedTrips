"use client";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AdminEditLockBanner } from "@/components/admin/AdminEditLockBanner";
import { LanguagePicker } from "@/components/ui/LanguagePicker";
import { PageLoader } from "@/components/ui/PageLoader";

const CONTACT_ROLES = [
  "INTL_DESK",
  "CLINICAL_COORD",
  "FINANCE",
  "BILLING",
  "EMERGENCY",
] as const;

type ContactRole = (typeof CONTACT_ROLES)[number];

interface ContactDraft {
  id?: string;
  roleType: ContactRole;
  contactName: string;
  designation: string;
  email: string;
  phoneE164: string;
  isPrimary: boolean;
  isActive: boolean;
}

interface HospitalProfile {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  summary: string | null;
  jciAccredited: boolean;
  nabhAccredited: boolean;
  nablLabAccredited: boolean;
  isVerified: boolean;
  totalBeds: number | null;
  icuBeds: number | null;
  languagesSupported: string[];
  intlDeskPhoneE164: string | null;
  emergencyPhoneE164: string | null;
  paymentInstructionsJson: Record<string, unknown>;
  contacts: {
    id: string;
    roleType: ContactRole;
    contactName: string;
    designation: string | null;
    email: string | null;
    phoneE164: string | null;
    isPrimary: boolean;
    isActive: boolean;
  }[];
}

export function HospitalProfileClient({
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

  const [name, setName] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [jciAccredited, setJciAccredited] = useState(false);
  const [nabhAccredited, setNabhAccredited] = useState(false);
  const [nablLabAccredited, setNablLabAccredited] = useState(false);

  const [summary, setSummary] = useState("");
  const [intlDeskPhoneE164, setIntlDeskPhoneE164] = useState("");
  const [emergencyPhoneE164, setEmergencyPhoneE164] = useState("");
  const [languagesSupported, setLanguagesSupported] = useState<string[]>([]);
  const [totalBeds, setTotalBeds] = useState("");
  const [icuBeds, setIcuBeds] = useState("");
  const [paymentJsonText, setPaymentJsonText] = useState("{}");
  const [contacts, setContacts] = useState<ContactDraft[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/hospital/profile", { cache: "no-store" });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          profile?: HospitalProfile;
        };
        if (cancelled) return;
        if (!res.ok || !json.profile) {
          setError(json.error ?? "Unable to load hospital profile.");
          return;
        }
        const p = json.profile;
        setName(p.name);
        setLocationLabel(`${p.city}, ${p.state}`);
        setJciAccredited(p.jciAccredited);
        setNabhAccredited(p.nabhAccredited);
        setNablLabAccredited(p.nablLabAccredited);
        setSummary(p.summary ?? "");
        setIntlDeskPhoneE164(p.intlDeskPhoneE164 ?? "");
        setEmergencyPhoneE164(p.emergencyPhoneE164 ?? "");
        setLanguagesSupported(p.languagesSupported);
        setTotalBeds(p.totalBeds !== null ? String(p.totalBeds) : "");
        setIcuBeds(p.icuBeds !== null ? String(p.icuBeds) : "");
        setPaymentJsonText(
          JSON.stringify(p.paymentInstructionsJson ?? {}, null, 2),
        );
        setContacts(
          p.contacts.map((c) => ({
            id: c.id,
            roleType: c.roleType,
            contactName: c.contactName,
            designation: c.designation ?? "",
            email: c.email ?? "",
            phoneE164: c.phoneE164 ?? "",
            isPrimary: c.isPrimary,
            isActive: c.isActive,
          })),
        );
      } catch {
        if (!cancelled) setError("Unable to load hospital profile right now.");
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

    let parsedPaymentJson: Record<string, unknown>;
    try {
      const val = JSON.parse(paymentJsonText || "{}") as unknown;
      if (!val || typeof val !== "object" || Array.isArray(val)) {
        setError("Payment instructions must be a JSON object.");
        setSaving(false);
        return;
      }
      parsedPaymentJson = val as Record<string, unknown>;
    } catch {
      setError("Payment instructions contains invalid JSON.");
      setSaving(false);
      return;
    }

    try {
      const res = await fetch("/api/hospital/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: summary.trim() || null,
          intlDeskPhoneE164: intlDeskPhoneE164.trim() || null,
          emergencyPhoneE164: emergencyPhoneE164.trim() || null,
          languagesSupported,
          totalBeds: totalBeds.trim() ? Number(totalBeds) : null,
          icuBeds: icuBeds.trim() ? Number(icuBeds) : null,
          paymentInstructionsJson: parsedPaymentJson,
          contacts: contacts
            .filter((c) => c.contactName.trim())
            .map((c) => ({
              id: c.id,
              roleType: c.roleType,
              contactName: c.contactName.trim(),
              designation: c.designation.trim() || null,
              email: c.email.trim() || null,
              phoneE164: c.phoneE164.trim() || null,
              isPrimary: c.isPrimary,
              isActive: c.isActive,
            })),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        profile?: HospitalProfile;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Failed to save hospital profile.");
        return;
      }
      if (json.profile) {
        setContacts(
          json.profile.contacts.map((c) => ({
            id: c.id,
            roleType: c.roleType,
            contactName: c.contactName,
            designation: c.designation ?? "",
            email: c.email ?? "",
            phoneE164: c.phoneE164 ?? "",
            isPrimary: c.isPrimary,
            isActive: c.isActive,
          })),
        );
      }
      setSavedMsg("Hospital profile saved.");
    } catch {
      setError("Network error while saving hospital profile.");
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
          entityLabel={name || "this hospital's profile"}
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

      {/* Admin-locked accreditations */}
      <section className="rounded-2xl border border-slate-200 bg-slate-100/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-800">
              Accreditations (Admin-only)
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                jciAccredited
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              JCI: {jciAccredited ? "Yes" : "No"}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                nabhAccredited
                  ? "bg-sky-100 text-sky-800"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              NABH: {nabhAccredited ? "Yes" : "No"}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                nablLabAccredited
                  ? "bg-indigo-100 text-indigo-800"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              NABL: {nablLabAccredited ? "Yes" : "No"}
            </span>
          </div>
        </div>
        <p className="mt-2 text-sm font-medium text-slate-900">
          {name} <span className="font-normal text-slate-500">· {locationLabel}</span>
        </p>
      </section>

      <fieldset
        disabled={isReadOnly}
        className="space-y-6 disabled:opacity-90"
      >
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Overview &amp; Capacity
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block min-w-0 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">Hospital Summary</span>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">
              Intl. Desk Phone (E.164)
            </span>
            <input
              type="tel"
              value={intlDeskPhoneE164}
              onChange={(e) => setIntlDeskPhoneE164(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">
              24x7 Emergency Phone (E.164)
            </span>
            <input
              type="tel"
              value={emergencyPhoneE164}
              onChange={(e) => setEmergencyPhoneE164(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <div className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">
              Languages Supported
            </span>
            <LanguagePicker
              value={languagesSupported}
              onChange={setLanguagesSupported}
              placeholder="Select languages…"
              disabled={isReadOnly}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">Total Beds</span>
              <input
                type="number"
                min={0}
                value={totalBeds}
                onChange={(e) => setTotalBeds(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </label>
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">ICU Beds</span>
              <input
                type="number"
                min={0}
                value={icuBeds}
                onChange={(e) => setIcuBeds(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </label>
          </div>
          <label className="block min-w-0 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">
              Payment / Wire Instructions (JSON)
            </span>
            <textarea
              rows={6}
              value={paymentJsonText}
              onChange={(e) => setPaymentJsonText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Hospital Contacts Directory
          </h2>
          <button
            type="button"
            onClick={() =>
              setContacts((prev) => [
                ...prev,
                {
                  roleType: "INTL_DESK",
                  contactName: "",
                  designation: "",
                  email: "",
                  phoneE164: "",
                  isPrimary: false,
                  isActive: true,
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Contact
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {contacts.length === 0 ? (
            <p className="text-sm text-slate-500">No contacts configured.</p>
          ) : (
            contacts.map((contact, idx) => (
              <div
                key={contact.id ?? `new-${idx}`}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="block min-w-0 text-xs">
                    <span className="font-medium text-slate-600">Role</span>
                    <select
                      value={contact.roleType}
                      onChange={(e) =>
                        setContacts((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  roleType: e.target.value as ContactRole,
                                }
                              : item,
                          ),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                    >
                      {CONTACT_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block min-w-0 text-xs">
                    <span className="font-medium text-slate-600">Name</span>
                    <input
                      type="text"
                      required
                      value={contact.contactName}
                      onChange={(e) =>
                        setContacts((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, contactName: e.target.value }
                              : item,
                          ),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <label className="block min-w-0 text-xs">
                    <span className="font-medium text-slate-600">Designation</span>
                    <input
                      type="text"
                      value={contact.designation}
                      onChange={(e) =>
                        setContacts((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, designation: e.target.value }
                              : item,
                          ),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <label className="block min-w-0 text-xs">
                    <span className="font-medium text-slate-600">Email</span>
                    <input
                      type="email"
                      value={contact.email}
                      onChange={(e) =>
                        setContacts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, email: e.target.value } : item,
                          ),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <label className="block min-w-0 text-xs">
                    <span className="font-medium text-slate-600">Phone</span>
                    <input
                      type="tel"
                      value={contact.phoneE164}
                      onChange={(e) =>
                        setContacts((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, phoneE164: e.target.value }
                              : item,
                          ),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
                    />
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-1.5 text-slate-700">
                      <input
                        type="checkbox"
                        checked={contact.isPrimary}
                        onChange={(e) =>
                          setContacts((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, isPrimary: e.target.checked }
                                : item,
                            ),
                          )
                        }
                        className="rounded border-slate-300 text-teal-700"
                      />
                      Primary
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-slate-700">
                      <input
                        type="checkbox"
                        checked={contact.isActive}
                        onChange={(e) =>
                          setContacts((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, isActive: e.target.checked }
                                : item,
                            ),
                          )
                        }
                        className="rounded border-slate-300 text-teal-700"
                      />
                      Active
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setContacts((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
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
