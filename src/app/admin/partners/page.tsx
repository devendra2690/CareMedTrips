import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPartnersClient } from "@/components/admin/AdminPartnersClient";
import { PageLoader } from "@/components/ui/PageLoader";
import { ADMIN, requireRole } from "@/lib/auth-guard";

export const metadata: Metadata = {
  title: "Partner Inquiries",
  robots: { index: false, follow: false },
};

async function GuardedAdminPartners() {
  await requireRole([ADMIN], { nextPath: "/admin/partners" });
  return <AdminPartnersClient />;
}

export default function AdminPartnersPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Onboarding Pipeline
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Partner Inquiries
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review inbound applications from hospitals, doctors, referral agents,
          and travel partners. Once approved, create their login in Users &amp;
          Invites.
        </p>
      </div>

      <Suspense fallback={<PageLoader label="Loading partner inquiries…" />}>
        <GuardedAdminPartners />
      </Suspense>
    </div>
  );
}
