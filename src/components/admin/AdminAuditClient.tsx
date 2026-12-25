"use client";

import { useMemo, useState } from "react";
import type { AdminAuditLogsData } from "@/lib/queries/admin";

export function AdminAuditClient({ data }: { data: AdminAuditLogsData }) {
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [query, setQuery] = useState("");

  const entityTypes = useMemo(
    () => Array.from(new Set(data.logs.map((l) => l.entityType))).sort(),
    [data.logs],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.logs.filter((l) => {
      if (entityFilter !== "ALL" && l.entityType !== entityFilter) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.entityId.toLowerCase().includes(q) ||
        l.actorUserId.toLowerCase().includes(q)
      );
    });
  }, [data.logs, entityFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Immutable Compliance Trail
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Audit Logs
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter action, actor, or ID…"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All entities</option>
            {entityTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No audit log entries recorded yet.
          </p>
        ) : (
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Entity</th>
                <th className="px-5 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr key={log.id} className="align-top">
                  <td className="px-5 py-3 font-mono text-xs text-slate-600">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-700">
                    {log.actorUserId}
                  </td>
                  <td className="px-5 py-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {log.entityType}
                    <div className="font-mono text-[11px] text-slate-400">
                      {log.entityId.slice(0, 8)}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <pre className="max-w-[260px] overflow-x-auto rounded bg-slate-50 p-2 font-mono text-[11px] text-slate-600 sm:max-w-xs">
                      {JSON.stringify(log.metadata)}
                    </pre>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
