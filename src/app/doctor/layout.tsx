import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { DoctorShell } from "@/components/doctor/DoctorShell";
import { PageLoader } from "@/components/ui/PageLoader";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

async function DoctorShellWithUser({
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
  return <DoctorShell user={user}>{children}</DoctorShell>;
}

export default function DoctorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-md">
            <PageLoader label="Loading doctor portal…" />
          </div>
        </div>
      }
    >
      <DoctorShellWithUser>{children}</DoctorShellWithUser>
    </Suspense>
  );
}
