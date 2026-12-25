import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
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
        <div className="min-h-screen bg-slate-50 p-8 text-sm text-slate-500">
          Loading admin console…
        </div>
      }
    >
      <GuardedAdminShell>{children}</GuardedAdminShell>
    </Suspense>
  );
}
