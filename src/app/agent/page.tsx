import { Database } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AgentPortalClient } from "@/components/agent/AgentPortalClient";
import { ADMIN, REFERRAL_AGENT, requireRole } from "@/lib/auth-guard";
import { getReferralAgentData } from "@/lib/queries/agent";
import { PageLoader } from "@/components/ui/PageLoader";

function singleParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function AgentPortalContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireRole([REFERRAL_AGENT, ADMIN], {
    nextPath: "/agent",
  });
  await connection();
  const params = await searchParams;
  const data = await getReferralAgentData(
    session.user.role === ADMIN
      ? { referralCode: singleParam(params.agentCode) }
      : { agentId: session.user.entityId },
  );

  if (!data.dbConnected) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <h2 className="text-base font-semibold">Database not connected</h2>
            <p className="mt-1 text-sm text-amber-900/90">
              Start PostgreSQL and run migrations/seed to load referral agent
              data.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!data.agent) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        <p>
          No verified referral agents are available to preview yet. Unverified
          agents stay hidden until approved.
        </p>
        {session.user.role === ADMIN && (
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

  return <AgentPortalClient data={data} />;
}

export default function AgentPortalPage({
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
      <AgentPortalContent searchParams={searchParams} />
    </Suspense>
  );
}
