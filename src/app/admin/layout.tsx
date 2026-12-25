import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageLoader } from "@/components/ui/PageLoader";
import { ADMIN, requireRole } from "@/lib/auth-guard";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

async function GuardedAdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole([ADMIN], { nextPath: "/admin/cases" });
  return (
    <AdminShell
      user={{
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md">
            <PageLoader label="Loading admin console…" />
          </div>
        </div>
      }
    >
      <GuardedAdminShell>{children}</GuardedAdminShell>
    </Suspense>
  );
}
