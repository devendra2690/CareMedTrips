import { Suspense } from "react";
import { PreferencesFormClient } from "@/components/portal/PreferencesFormClient";
import { ADMIN, PATIENT, requireRole } from "@/lib/auth-guard";

async function GuardedPreferences() {
  await requireRole([PATIENT, ADMIN], { nextPath: "/portal/preferences" });
  return <PreferencesFormClient />;
}

export default function PatientPreferencesPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Care &amp; Travel Profile
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Patient Preferences
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Help our coordinators, hospitals, and travel partners tailor your room,
          dietary, language, and recovery logistics.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <GuardedPreferences />
      </Suspense>
    </div>
  );
}
