import type { Metadata } from "next";
import { Database } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { HospitalPortalClient } from "@/components/hospital/HospitalPortalClient";
import { PageLoader } from "@/components/ui/PageLoader";
import { ADMIN, HOSPITAL, requireRole } from "@/lib/auth-guard";
import { getHospitalPortalData } from "@/lib/queries/hospital";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

function singleParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function HospitalPortalContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireRole([HOSPITAL, ADMIN], { nextPath: "/hospital" });
  const isAdmin = session.user.role === ADMIN;
  const params = await searchParams;
  const data = await getHospitalPortalData(
    isAdmin
      ? { hospitalSlug: singleParam(params.hospitalSlug) }
      : { hospitalId: session.user.entityId },
  );

  if (!data.dbConnected) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 sm:p-10">
        <div className="mx-auto max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="text-base font-semibold">Database not connected</h2>
              <p className="mt-1 text-sm text-amber-900/90">
                Start PostgreSQL and run{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                  npx prisma migrate deploy &amp;&amp; npx prisma db seed
                </code>{" "}
                to access the Hospital Intl. Desk &amp; Finance portal.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!data.hospital) {
    return (
      <div className="min-h-screen bg-slate-50 p-10 text-center text-sm text-slate-600">
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8">
          <p>
            No verified hospitals are available to preview yet. Unverified
            hospitals stay hidden until approved.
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
      </div>
    );
  }

  return (
    <HospitalPortalClient
      data={data}
      isAdmin={isAdmin}
      user={{
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }}
    />
  );
}

export default function HospitalPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md">
            <PageLoader label="Loading hospital portal…" />
          </div>
        </div>
      }
    >
      <HospitalPortalContent searchParams={searchParams} />
    </Suspense>
  );
}
