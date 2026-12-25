import type { Metadata } from "next";
import { Suspense } from "react";
import { AgentProfileClient } from "@/components/agent/AgentProfileClient";
import {
  ADMIN,
  REFERRAL_AGENT,
  TRAVEL_AGENT,
  requireRole,
} from "@/lib/auth-guard";

export const metadata: Metadata = {
  title: "Partner Profile",
  robots: { index: false, follow: false },
};

async function GuardedAgentProfile() {
  await requireRole([REFERRAL_AGENT, TRAVEL_AGENT, ADMIN], {
    nextPath: "/agent/profile",
  });
  return <AgentProfileClient />;
}

export default function AgentProfilePage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Partner Account
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Partner Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your contact details, organization name, and payout
          instructions. Referral codes and commission rates are managed by
          Admin.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <GuardedAgentProfile />
      </Suspense>
    </div>
  );
}
