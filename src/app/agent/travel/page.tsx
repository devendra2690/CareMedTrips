import { Database } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { TravelPortalClient } from "@/components/agent/TravelPortalClient";
import { ADMIN, TRAVEL_AGENT, requireRole } from "@/lib/auth-guard";
import { getTravelPartnerData } from "@/lib/queries/agent";

function singleParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function TravelPortalContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireRole([TRAVEL_AGENT, ADMIN], {
    nextPath: "/agent/travel",
  });
  await connection();
  const params = await searchParams;
  const data = await getTravelPartnerData(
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
              Start PostgreSQL and run migrations/seed to load travel logistics.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!data.agent) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        No active travel partner found. Run the seed script first.
      </div>
    );
  }

  return <TravelPortalClient data={data} />;
}

export default function TravelPartnerPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      }
    >
      <TravelPortalContent searchParams={searchParams} />
    </Suspense>
  );
}
