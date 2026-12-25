import { ArrowLeft, Building2, Home } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UserMenu } from "@/components/auth/UserMenu";
import { HospitalProfileClient } from "@/components/hospital/HospitalProfileClient";
import { PageLoader } from "@/components/ui/PageLoader";
import { ADMIN, HOSPITAL, requireRole } from "@/lib/auth-guard";

export const metadata: Metadata = {
  title: "Hospital Profile",
  robots: { index: false, follow: false },
};

async function GuardedHospitalProfile() {
  const session = await requireRole([HOSPITAL, ADMIN], {
    nextPath: "/hospital/profile",
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                Hospital Intl. Desk &amp; Finance
              </p>
              <h1 className="text-lg font-bold text-slate-900">
                Hospital Profile &amp; Contacts
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {session.user.role === ADMIN && (
              <Link
                href="/admin/cases"
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Admin
              </Link>
            )}
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
            >
              <Home className="h-3.5 w-3.5" />
              Home
            </Link>
            <Link
              href="/doctors"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
            >
              Public Directory
            </Link>
            <Link
              href="/hospital"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Portal
            </Link>
            <UserMenu
              user={{
                name: session.user.name,
                email: session.user.email,
                role: session.user.role,
              }}
              variant="header"
              showPortalLink
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <HospitalProfileClient isAdmin={session.user.role === ADMIN} />
      </main>
    </div>
  );
}

export default function HospitalProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md">
            <PageLoader label="Loading hospital profile…" />
          </div>
        </div>
      }
    >
      <GuardedHospitalProfile />
    </Suspense>
  );
}
