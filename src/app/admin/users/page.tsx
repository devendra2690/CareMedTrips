import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminUsersClient } from "@/components/admin/AdminUsersClient";
import { ADMIN, requireRole } from "@/lib/auth-guard";

export const metadata: Metadata = {
  title: "Users & Invites",
  robots: { index: false, follow: false },
};

async function GuardedAdminUsers() {
  const session = await requireRole([ADMIN], { nextPath: "/admin/users" });
  return <AdminUsersClient currentAdminId={session.user.id} />;
}

export default function AdminUsersPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Access Management
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Users &amp; Onboarding
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Invite doctors, hospital desks, referral/travel partners, and admins,
          reset passwords, or disable accounts.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <GuardedAdminUsers />
      </Suspense>
    </div>
  );
}
