import type { Metadata } from "next";
import { Suspense } from "react";
import { PatientProfileClient } from "@/components/portal/PatientProfileClient";
import { ADMIN, PATIENT, requireRole } from "@/lib/auth-guard";
import { PageLoader } from "@/components/ui/PageLoader";

export const metadata: Metadata = {
  title: "My Profile",
  robots: { index: false, follow: false },
};

async function GuardedPatientProfile() {
  const session = await requireRole([PATIENT, ADMIN], {
    nextPath: "/portal/profile",
  });
  return <PatientProfileClient isAdmin={session.user.role === ADMIN} />;
}

export default function PatientProfilePage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Account &amp; Identity
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Patient Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Keep your contact details, timezone, and emergency contact up to date
          for teleconsults and travel coordination.
        </p>
      </div>

      <Suspense
        fallback={
          <PageLoader />
        }
      >
        <GuardedPatientProfile />
      </Suspense>
    </div>
  );
}
