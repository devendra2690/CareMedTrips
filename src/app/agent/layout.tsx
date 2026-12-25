import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { AgentShell } from "@/components/agent/AgentShell";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

async function AgentShellWithUser({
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
  return <AgentShell user={user}>{children}</AgentShell>;
}

export default function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 p-8 text-sm text-slate-500">
          Loading partner portal…
        </div>
      }
    >
      <AgentShellWithUser>{children}</AgentShellWithUser>
    </Suspense>
  );
}
