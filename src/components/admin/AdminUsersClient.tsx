"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageLoader } from "@/components/ui/PageLoader";
import { MEDICAL_SPECIALTIES } from "@/lib/specialties";

type RoleKey =
  | "PATIENT"
  | "DOCTOR"
  | "HOSPITAL"
  | "REFERRAL_AGENT"
  | "TRAVEL_AGENT"
  | "ADMIN";

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  role: RoleKey;
  entityId: string | null;
  entityLabel: string | null;
  isActive: boolean;
  hasPassword: boolean;
  createdAt: string;
}

interface EntitiesPayload {
  doctors: {
    id: string;
    fullName: string;
    primarySpecialty: string;
    isVerified: boolean;
  }[];
  hospitals: {
    id: string;
    name: string;
    city: string;
    isVerified: boolean;
  }[];
  agents: {
    id: string;
    fullName: string;
    organizationName: string | null;
    referralCode: string;
    agentType: string;
    isVerified: boolean;
  }[];
}

const ROLE_STYLES: Record<RoleKey, string> = {
  PATIENT: "bg-sky-50 text-sky-800 ring-sky-600/20",
  DOCTOR: "bg-teal-50 text-teal-800 ring-teal-700/20",
  HOSPITAL: "bg-indigo-50 text-indigo-800 ring-indigo-600/20",
  REFERRAL_AGENT: "bg-amber-50 text-amber-800 ring-amber-600/20",
  TRAVEL_AGENT: "bg-purple-50 text-purple-800 ring-purple-600/20",
  ADMIN: "bg-slate-900 text-white ring-slate-900",
};

const ROLE_FILTERS: ("ALL" | RoleKey)[] = [
  "ALL",
  "PATIENT",
  "DOCTOR",
  "HOSPITAL",
  "REFERRAL_AGENT",
  "TRAVEL_AGENT",
  "ADMIN",
];

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

function toggleOrderedId(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function HospitalMultiSelect({
  hospitals,
  selectedIds,
  onToggle,
}: {
  hospitals: EntitiesPayload["hospitals"];
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="space-y-1.5 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <span className="font-medium text-slate-700">
          Associated Hospitals (optional)
        </span>
        {selectedIds.length > 0 && (
          <span className="text-[11px] font-medium text-teal-700">
            {selectedIds.length} selected
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500">
        Leave unchecked for an independent doctor. The first checked hospital
        becomes primary.
      </p>
      {hospitals.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
          No hospitals available yet. You can link hospitals later from the
          profile.
        </p>
      ) : (
        <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
          {hospitals.map((h) => {
            const idx = selectedIds.indexOf(h.id);
            const checked = idx !== -1;
            const isPrimary = idx === 0;
            return (
              <label
                key={h.id}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  checked
                    ? "bg-teal-50 text-teal-950 ring-1 ring-inset ring-teal-200"
                    : "text-slate-700 hover:bg-white"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggle(h.id)}
                    className="h-4 w-4 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span className="truncate font-medium">
                    {h.name}{" "}
                    <span className="font-normal text-slate-500">
                      ({h.city})
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  {isPrimary && (
                    <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Primary
                    </span>
                  )}
                  {!h.isVerified && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      Unverified
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminUsersClient({
  currentAdminId,
}: {
  currentAdminId: string;
}) {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [entities, setEntities] = useState<EntitiesPayload>({
    doctors: [],
    hospitals: [],
    agents: [],
  });
  const [roleFilter, setRoleFilter] = useState<"ALL" | RoleKey>("ALL");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  // Invite modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<RoleKey>("DOCTOR");
  const [inviteEntityId, setInviteEntityId] = useState("");
  const [inviteSpecialty, setInviteSpecialty] = useState("");
  const [inviteHospitalIds, setInviteHospitalIds] = useState<string[]>([]);
  const [invitePassword, setInvitePassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Create Profile modal state (for existing unlinked users)
  const [profileTarget, setProfileTarget] = useState<AdminUserRow | null>(null);
  const [profileSpecialty, setProfileSpecialty] = useState("");
  const [profileHospitalIds, setProfileHospitalIds] = useState<string[]>([]);
  const [creatingProfile, setCreatingProfile] = useState(false);

  // One-time credential banner shown right after invite / password reset
  const [issuedCredentials, setIssuedCredentials] = useState<{
    email: string;
    password: string;
    role: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  const loadUsers = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchUsers() {
      try {
        const res = await fetch("/api/admin/users", { cache: "no-store" });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          users?: AdminUserRow[];
          entities?: EntitiesPayload;
        };
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setFeedback({
            type: "error",
            text: json.error ?? "Failed to load users.",
          });
          return;
        }
        setUsers(json.users ?? []);
        if (json.entities) setEntities(json.entities);
      } catch {
        if (!cancelled) {
          setFeedback({ type: "error", text: "Network error loading users." });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchUsers();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.entityLabel ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, search]);

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    const autoCreateProfile = !inviteEntityId && inviteRole !== "ADMIN";
    const includeDoctorDetails = autoCreateProfile && inviteRole === "DOCTOR";

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: inviteName.trim(),
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
          entityId: inviteEntityId || null,
          ...(includeDoctorDetails
            ? {
                primarySpecialty: inviteSpecialty.trim() || undefined,
                hospitalIds:
                  inviteHospitalIds.length > 0 ? inviteHospitalIds : undefined,
              }
            : {}),
          temporaryPassword: invitePassword.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        temporaryPassword?: string;
        user?: { email: string; role: string; entityId: string | null };
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to create user.",
        });
        return;
      }

      setModalOpen(false);
      setInviteName("");
      setInviteEmail("");
      setInviteEntityId("");
      setInviteSpecialty("");
      setInviteHospitalIds([]);
      setInvitePassword("");
      setCopied(false);
      if (json.temporaryPassword && json.user) {
        setIssuedCredentials({
          email: json.user.email,
          password: json.temporaryPassword,
          role: json.user.role,
        });
      }
      setFeedback({
        type: "success",
        text: autoCreateProfile
          ? "User account created with a new unverified profile (hidden until approved in Verifications)."
          : "User account created.",
      });
      await loadUsers();
    } catch {
      setFeedback({ type: "error", text: "Network error creating user." });
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateProfileModal = (user: AdminUserRow) => {
    setProfileTarget(user);
    setProfileSpecialty("");
    setProfileHospitalIds([]);
  };

  const handleCreateProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileTarget) return;
    setCreatingProfile(true);
    setFeedback(null);
    const isDoctor = profileTarget.role === "DOCTOR";
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: profileTarget.id,
          createProfile: true,
          ...(isDoctor
            ? {
                primarySpecialty: profileSpecialty.trim() || undefined,
                hospitalIds:
                  profileHospitalIds.length > 0
                    ? profileHospitalIds
                    : undefined,
              }
            : {}),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        user?: { email: string; entityId: string | null };
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to create profile.",
        });
        return;
      }
      const targetEmail = profileTarget.email;
      setProfileTarget(null);
      setProfileSpecialty("");
      setProfileHospitalIds([]);
      setFeedback({
        type: "success",
        text: `Starter unverified profile created and linked for ${targetEmail}. Approve it in Verifications once ready.`,
      });
      await loadUsers();
    } catch {
      setFeedback({ type: "error", text: "Network error creating profile." });
    } finally {
      setCreatingProfile(false);
    }
  };

  const handleToggleActive = async (user: AdminUserRow) => {
    setBusyId(user.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, isActive: !user.isActive }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        user?: { isActive: boolean };
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to update status.",
        });
        return;
      }
      const nextIsActive = json.user?.isActive ?? !user.isActive;
      setFeedback({
        type: nextIsActive ? "success" : "warning",
        text: `${user.email} is now ${nextIsActive ? "active" : "disabled"}.`,
      });
      await loadUsers();
    } catch {
      setFeedback({ type: "error", text: "Network error updating user." });
    } finally {
      setBusyId(null);
    }
  };

  const handleResetPassword = async (user: AdminUserRow) => {
    setBusyId(user.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, resetPassword: true }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        temporaryPassword?: string;
      };
      if (!res.ok || !json.ok || !json.temporaryPassword) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to reset password.",
        });
        return;
      }
      setCopied(false);
      setIssuedCredentials({
        email: user.email,
        password: json.temporaryPassword,
        role: user.role,
      });
      setFeedback({
        type: "success",
        text: `Password reset for ${user.email}. Copy the temporary password below.`,
      });
    } catch {
      setFeedback({ type: "error", text: "Network error resetting password." });
    } finally {
      setBusyId(null);
    }
  };

  const copyCredentials = async () => {
    if (!issuedCredentials) return;
    await navigator.clipboard.writeText(
      `Email: ${issuedCredentials.email}\nTemporary Password: ${issuedCredentials.password}\nRole: ${issuedCredentials.role}`,
    );
    setCopied(true);
  };

  const entityChoices = useMemo(() => {
    if (inviteRole === "DOCTOR") {
      return entities.doctors.map((d) => ({
        id: d.id,
        label: `${d.fullName} — ${d.primarySpecialty}${d.isVerified ? "" : " · Unverified"}`,
      }));
    }
    if (inviteRole === "HOSPITAL") {
      return entities.hospitals.map((h) => ({
        id: h.id,
        label: `${h.name} (${h.city})${h.isVerified ? "" : " · Unverified"}`,
      }));
    }
    if (inviteRole === "REFERRAL_AGENT" || inviteRole === "TRAVEL_AGENT") {
      return entities.agents.map((a) => ({
        id: a.id,
        label: `${a.organizationName ?? a.fullName} — ${a.referralCode}${a.isVerified ? "" : " · Unverified"}`,
      }));
    }
    return [];
  }, [inviteRole, entities]);

  if (loading) {
    return (
      <PageLoader />
    );
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : feedback.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-900"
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

      {issuedCredentials && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">
                One-time credentials for {issuedCredentials.email}
              </p>
              <p className="mt-0.5 text-xs text-amber-900/80">
                Share securely now — this temporary password won&apos;t be shown
                again.
              </p>
              <p className="mt-2 font-mono text-xs">
                Password:{" "}
                <strong className="rounded bg-white px-2 py-0.5 text-slate-900 ring-1 ring-amber-300">
                  {issuedCredentials.password}
                </strong>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void copyCredentials()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => setIssuedCredentials(null)}
                className="rounded-lg p-1 text-amber-800 hover:bg-amber-100"
                aria-label="Dismiss credentials"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
          {ROLE_FILTERS.map((role) => {
            const active = roleFilter === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {role === "ALL" ? `All (${users.length})` : role.replaceAll("_", " ")}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email…"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <UserPlus className="h-4 w-4" />
            Invite User
          </button>
        </div>
      </div>

      {/* Users Table */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Linked Record</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUsers.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  No users match the current filter.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => {
                const isSelf = u.id === currentAdminId;
                const isBusy = busyId === u.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${ROLE_STYLES[u.role]}`}
                      >
                        {u.role.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.entityLabel ?? (u.entityId ? "Linked" : "—")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          u.isActive
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {!u.entityId && u.role !== "ADMIN" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openCreateProfileModal(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
                          >
                            <Plus className="h-3 w-3" />
                            Create Profile
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleResetPassword(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700 disabled:opacity-50"
                        >
                          <KeyRound className="h-3 w-3" />
                          Reset PW
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleActive(u)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-50 ${
                              u.isActive
                                ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            }`}
                          >
                            {u.isActive ? "Disable" : "Enable"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      {/* Invite / Create User Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Invite / Create User
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Provision accounts for doctors, hospital desks, referral/travel
              partners, or admins. Leave password blank to auto-generate one.
            </p>

            <form onSubmit={handleInviteSubmit} className="mt-5 space-y-4">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">Full Name *</span>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Dr. Kavitha Sundaram"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Email *</span>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="user@hospital.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Role *</span>
                <select
                  value={inviteRole}
                  onChange={(e) => {
                    setInviteRole(e.target.value as RoleKey);
                    setInviteEntityId("");
                    setInviteSpecialty("");
                    setInviteHospitalIds([]);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  <option value="DOCTOR">Doctor</option>
                  <option value="HOSPITAL">Hospital Desk</option>
                  <option value="REFERRAL_AGENT">Referral Agent</option>
                  <option value="TRAVEL_AGENT">Travel Partner</option>
                  <option value="PATIENT">Patient</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </label>

              {entityChoices.length > 0 && (
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Link to Existing Record (optional)
                  </span>
                  <select
                    value={inviteEntityId}
                    onChange={(e) => setInviteEntityId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 focus:border-teal-600 focus:bg-white focus:outline-none"
                  >
                    <option value="">
                      Create new unverified profile automatically
                    </option>
                    {entityChoices.map((choice) => (
                      <option key={choice.id} value={choice.id}>
                        {choice.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {inviteRole === "DOCTOR" && !inviteEntityId && (
                <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <p className="text-xs font-medium text-slate-600">
                    A starter unverified doctor profile will be created so they
                    can log in and complete it while staying hidden until
                    approved.
                  </p>
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">
                      Primary Specialty (optional)
                    </span>
                    <select
                      value={inviteSpecialty}
                      onChange={(e) => setInviteSpecialty(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="">
                        General Medicine (default)
                      </option>
                      {MEDICAL_SPECIALTIES.map((spec) => (
                        <option key={spec} value={spec}>
                          {spec}
                        </option>
                      ))}
                    </select>
                  </label>
                  <HospitalMultiSelect
                    hospitals={entities.hospitals}
                    selectedIds={inviteHospitalIds}
                    onToggle={(id) =>
                      setInviteHospitalIds((prev) => toggleOrderedId(prev, id))
                    }
                  />
                </div>
              )}

              {inviteRole !== "ADMIN" &&
                inviteRole !== "DOCTOR" &&
                !inviteEntityId && (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    A starter unverified profile will be created automatically
                    and linked to this login.
                  </p>
                )}

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Temporary Password (optional)
                </span>
                <input
                  type="text"
                  minLength={8}
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  placeholder="Leave blank to auto-generate"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Create Profile Modal (for existing unlinked users) */}
      {profileTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setProfileTarget(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-900">
                Create Starter Profile
              </h2>
              <button
                type="button"
                onClick={() => setProfileTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">
                {profileTarget.name}
              </span>
              <span className="truncate">{profileTarget.email}</span>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${ROLE_STYLES[profileTarget.role]}`}
              >
                {profileTarget.role.replaceAll("_", " ")}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Creates a linked record with{" "}
              <span className="font-medium text-slate-700">
                isVerified = false
              </span>{" "}
              so they can sign in and edit their profile while staying hidden
              until approved in Verifications.
            </p>

            <form
              onSubmit={handleCreateProfileSubmit}
              className="mt-5 space-y-4"
            >
              {profileTarget.role === "DOCTOR" && (
                <>
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">
                      Primary Specialty (optional)
                    </span>
                    <select
                      value={profileSpecialty}
                      onChange={(e) => setProfileSpecialty(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                    >
                      <option value="">
                        General Medicine (default)
                      </option>
                      {MEDICAL_SPECIALTIES.map((spec) => (
                        <option key={spec} value={spec}>
                          {spec}
                        </option>
                      ))}
                    </select>
                  </label>
                  <HospitalMultiSelect
                    hospitals={entities.hospitals}
                    selectedIds={profileHospitalIds}
                    onToggle={(id) =>
                      setProfileHospitalIds((prev) => toggleOrderedId(prev, id))
                    }
                  />
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingProfile}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {creatingProfile && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Create & Link Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
