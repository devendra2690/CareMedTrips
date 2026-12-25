import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { PortalShell } from "@/components/portal/PortalShell";
import { PageLoader } from "@/components/ui/PageLoader";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

async function PortalShellWithUser({
  children,
}: {
  children: React.ReactNode;
}) {
  await io();
  const session = await auth();
  const user = session?.user
    ? {
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }
    : null;
  return <PortalShell user={user}>{children}</PortalShell>;
}

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md">
            <PageLoader label="Loading patient portal…" />
          </div>
        </div>
      }
    >
      <PortalShellWithUser>{children}</PortalShellWithUser>
    </Suspense>
  );
}
