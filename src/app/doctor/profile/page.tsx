import type { Metadata } from "next";
import { Suspense } from "react";
import { DoctorProfileClient } from "@/components/doctor/DoctorProfileClient";
import { ADMIN, DOCTOR, requireRole } from "@/lib/auth-guard";

export const metadata: Metadata = {
  title: "Doctor Profile",
  robots: { index: false, follow: false },
};

async function GuardedDoctorProfile() {
  await requireRole([DOCTOR, ADMIN], { nextPath: "/doctor/profile" });
  return <DoctorProfileClient />;
}

export default function DoctorProfilePage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Surgeon Dossier
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Doctor Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Update your clinical biography, specialties, languages, consultation
          fee, and external registry links. Verification badges are managed by
          Admin.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <GuardedDoctorProfile />
      </Suspense>
    </div>
  );
}
