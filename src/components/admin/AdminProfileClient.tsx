"use client";

import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import { useEffect, useState } from "react";

interface AdminProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  hasPassword: boolean;
}

export function AdminProfileClient() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [hasPassword, setHasPassword] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/profile", { cache: "no-store" });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          profile?: AdminProfile;
        };
        if (cancelled) return;
        if (!res.ok || !json.profile) {
          setError(json.error ?? "Unable to load admin profile.");
          return;
        }
        setEmail(json.profile.email);
        setName(json.profile.name);
        setHasPassword(json.profile.hasPassword);
      } catch {
        if (!cancelled) setError("Unable to load admin profile right now.");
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
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    if (newPassword || currentPassword || confirmPassword) {
      if (!currentPassword || !newPassword) {
        setError("Enter both your current password and a new password.");
        setSaving(false);
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("New password and confirmation do not match.");
        setSaving(false);
        return;
      }
    }

    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          ...(newPassword
            ? { currentPassword, newPassword }
            : {}),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        passwordChanged?: boolean;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Failed to update admin profile.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSavedMsg(
        json.passwordChanged
          ? "Profile name and password updated."
          : "Profile saved.",
      );
    } catch {
      setError("Network error while saving admin profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Account Details
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">Display Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="font-medium text-slate-700">
              Email{" "}
              <span className="text-xs font-normal text-slate-400">(read-only)</span>
            </span>
            <input
              type="email"
              value={email}
              disabled
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-slate-500"
            />
          </label>
        </div>
      </section>

      {hasPassword && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Change Password
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Leave blank if you only want to update your display name.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">Current Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </label>
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">New Password</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </label>
            <label className="block min-w-0 text-sm">
              <span className="font-medium text-slate-700">
                Confirm New Password
              </span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </label>
          </div>
        </section>
      )}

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
          Save Changes
        </button>
      </div>
    </form>
  );
}
