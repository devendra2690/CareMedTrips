import { Loader2 } from "lucide-react";

export function PageLoader({
  label = "Loading…",
  minHeight = "min-h-[260px]",
}: {
  label?: string;
  minHeight?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex ${minHeight} w-full flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm`}
    >
      <Loader2 className="h-7 w-7 animate-spin text-teal-700" />
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <div className="mt-2 flex w-full max-w-xs flex-col gap-2">
        <div className="h-2.5 w-full animate-pulse rounded-full bg-slate-200/80" />
        <div className="mx-auto h-2.5 w-2/3 animate-pulse rounded-full bg-slate-200/70" />
      </div>
    </div>
  );
}

export function DoctorsDirectorySkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      {/* Filter bar skeleton */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
          <span>Loading verified surgeons…</span>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="h-10 animate-pulse rounded-lg bg-slate-200/80" />
          <div className="h-10 animate-pulse rounded-lg bg-slate-200/70" />
          <div className="h-10 animate-pulse rounded-lg bg-slate-200/70" />
          <div className="h-10 animate-pulse rounded-lg bg-slate-200/60" />
        </div>
      </div>

      {/* 3 Surgeon card skeletons */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 shrink-0 animate-pulse rounded-xl bg-slate-200/90" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-24 animate-pulse rounded-full bg-teal-100" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-200/70" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-3.5 w-full animate-pulse rounded bg-slate-200/70" />
              <div className="h-3.5 w-5/6 animate-pulse rounded bg-slate-200/60" />
            </div>
            <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
            <div className="space-y-2">
              <div className="h-3.5 w-full animate-pulse rounded bg-slate-200/60" />
              <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-200/50" />
            </div>
            <div className="mt-1 h-10 w-full animate-pulse rounded-xl bg-teal-100/80" />
          </div>
        ))}
      </div>
    </div>
  );
}
