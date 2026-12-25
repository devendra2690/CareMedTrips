import { Suspense } from "react";
import { DocumentVaultClient } from "@/components/portal/DocumentVaultClient";
import { ADMIN, PATIENT, requireRole } from "@/lib/auth-guard";

async function GuardedDocuments() {
  await requireRole([PATIENT, ADMIN], { nextPath: "/portal/documents" });
  return <DocumentVaultClient />;
}

export default function PatientDocumentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Bidirectional Document Vault
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Medical, Visa &amp; Discharge Records
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload requested scans before consultation, download Visa Invitation
          Letters, or request missing hospital paperwork at any stage.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <GuardedDocuments />
      </Suspense>
    </div>
  );
}
