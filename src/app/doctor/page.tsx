import { Database } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { DoctorPortalClient } from "@/components/doctor/DoctorPortalClient";
import { ADMIN, DOCTOR, requireRole } from "@/lib/auth-guard";
import { getDoctorPortalData } from "@/lib/queries/doctor";
import { PageLoader } from "@/components/ui/PageLoader";

function singleParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function DoctorPortalContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireRole([DOCTOR, ADMIN], { nextPath: "/doctor" });
  const isAdmin = session.user.role === ADMIN;
  const params = await searchParams;
  const data = await getDoctorPortalData(
    isAdmin
      ? { doctorSlug: singleParam(params.doctorSlug) }
      : { doctorId: session.user.entityId },
  );

  if (!data.dbConnected) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <h2 className="text-base font-semibold">Database not connected</h2>
            <p className="mt-1 text-sm text-amber-900/90">
              Start PostgreSQL and run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                npx prisma migrate deploy &amp;&amp; npx prisma db seed
              </code>{" "}
              to load doctor consultations and active cases.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!data.doctor) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        <p>
          No verified doctors are available to preview yet. Unverified doctors
          stay hidden until approved.
        </p>
        {isAdmin && (
          <Link
            href="/admin/verifications"
            className="mt-4 inline-flex items-center rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Go to Verifications
          </Link>
        )}
      </div>
    );
  }

  return <DoctorPortalClient data={data} isAdmin={isAdmin} />;
}

export default function DoctorPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense
      fallback={
        <PageLoader />
      }
    >
      <DoctorPortalContent searchParams={searchParams} />
    </Suspense>
  );
}
