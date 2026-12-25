"use client";

import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { getDefaultHomeForRole, type AppRole } from "@/lib/auth-roles";

export interface UserMenuUser {
  name?: string | null;
  email?: string | null;
  role: AppRole;
}

const ROLE_BADGE_STYLES: Record<AppRole, string> = {
  PATIENT: "bg-teal-50 text-teal-800 ring-teal-700/20",
  DOCTOR: "bg-sky-50 text-sky-800 ring-sky-700/20",
  HOSPITAL: "bg-indigo-50 text-indigo-800 ring-indigo-700/20",
  REFERRAL_AGENT: "bg-amber-50 text-amber-800 ring-amber-700/20",
  TRAVEL_AGENT: "bg-emerald-50 text-emerald-800 ring-emerald-700/20",
  ADMIN: "bg-rose-50 text-rose-800 ring-rose-700/20",
};

const ROLE_BADGE_DARK: Record<AppRole, string> = {
  PATIENT: "bg-teal-500/20 text-teal-200 ring-teal-400/30",
  DOCTOR: "bg-sky-500/20 text-sky-200 ring-sky-400/30",
  HOSPITAL: "bg-indigo-500/20 text-indigo-200 ring-indigo-400/30",
  REFERRAL_AGENT: "bg-amber-500/20 text-amber-200 ring-amber-400/30",
  TRAVEL_AGENT: "bg-emerald-500/20 text-emerald-200 ring-emerald-400/30",
  ADMIN: "bg-rose-500/20 text-rose-200 ring-rose-400/30",
};

export function UserMenu({
  user,
  variant = "header",
  showPortalLink = false,
}: {
  user: UserMenuUser;
  variant?: "header" | "sidebar" | "sidebarDark";
  showPortalLink?: boolean;
}) {
  const label = user.name?.trim() || user.email?.trim() || "Signed in";
  const isDark = variant === "sidebarDark";
  const badgeClass = isDark
    ? ROLE_BADGE_DARK[user.role]
    : ROLE_BADGE_STYLES[user.role];

  if (variant === "sidebar" || variant === "sidebarDark") {
    return (
      <div
        className={`rounded-xl border p-3 text-xs ${
          isDark
            ? "border-slate-700 bg-slate-800/80 text-slate-200"
            : "border-slate-200 bg-slate-50 text-slate-700"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`truncate font-semibold ${
              isDark ? "text-white" : "text-slate-900"
            }`}
          >
            {label}
          </span>
        </div>
        {user.email && user.email !== label && (
          <p
            className={`mt-0.5 truncate ${
              isDark ? "text-slate-400" : "text-slate-500"
            }`}
          >
            {user.email}
          </p>
        )}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${badgeClass}`}
          >
            {user.role.replaceAll("_", " ")}
          </span>
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: "/login" })}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              isDark
                ? "text-slate-300 hover:bg-slate-700 hover:text-white"
                : "text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
          >
            <LogOut className="h-3 w-3" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
      {showPortalLink && (
        <Link
          href={getDefaultHomeForRole(user.role)}
          className="shrink-0 whitespace-nowrap rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 sm:px-3 sm:text-sm"
        >
          My Portal
        </Link>
      )}
      <div className="hidden min-w-0 items-center gap-2 sm:flex">
        <span className="max-w-[160px] truncate text-xs font-medium text-slate-700">
          {label}
        </span>
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${badgeClass}`}
        >
          {user.role.replaceAll("_", " ")}
        </span>
      </div>
      <button
        type="button"
        aria-label="Sign Out"
        onClick={() => void signOut({ callbackUrl: "/login" })}
        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:text-rose-700"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Sign Out</span>
      </button>
    </div>
  );
}
