import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminProfileClient } from "@/components/admin/AdminProfileClient";
import { ADMIN, requireRole } from "@/lib/auth-guard";

export const metadata: Metadata = {
  title: "Admin Profile",
  robots: { index: false, follow: false },
};

async function GuardedAdminProfile() {
  await requireRole([ADMIN], { nextPath: "/admin/profile" });
  return <AdminProfileClient />;
}

export default function AdminProfilePage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Account Security
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Admin Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Update your display name or rotate your administrator password.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <GuardedAdminProfile />
      </Suspense>
    </div>
  );
}
