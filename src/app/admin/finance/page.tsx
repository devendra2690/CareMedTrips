import { Database } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminFinanceClient } from "@/components/admin/AdminFinanceClient";
import { getAdminFinanceData } from "@/lib/queries/admin";

async function AdminFinanceContent() {
  await connection();
  const data = await getAdminFinanceData();

  if (!data.dbConnected) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <h2 className="text-base font-semibold">Database not connected</h2>
            <p className="mt-1 text-sm text-amber-900/90">
              Start PostgreSQL and run migrations/seed to access finance and
              commission reconciliation.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <AdminFinanceClient data={data} />;
}

export default function AdminFinancePage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      }
    >
      <AdminFinanceContent />
    </Suspense>
  );
}
