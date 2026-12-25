"use client";

import { Lock, Pencil, ShieldAlert } from "lucide-react";

export function AdminEditLockBanner({
  unlocked,
  onToggle,
  entityLabel = "this record",
}: {
  unlocked: boolean;
  onToggle: () => void;
  entityLabel?: string;
}) {
  if (unlocked) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <div className="flex min-w-0 items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="min-w-0">
            <p className="font-semibold">Admin edit mode enabled</p>
            <p className="text-xs text-amber-900/80">
              Changes you save will update {entityLabel}&apos;s live data. Re-lock
              when done.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
        >
          <Lock className="h-3.5 w-3.5" />
          Lock (Read-Only)
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-100/80 px-4 py-3 text-sm text-slate-800">
      <div className="flex min-w-0 items-start gap-2.5">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <div className="min-w-0">
          <p className="font-semibold">Read-only Admin preview</p>
          <p className="text-xs text-slate-600">
            Editing is locked to prevent accidental updates. Click the edit
            button to unlock {entityLabel}.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        title={`Unlock editing for ${entityLabel}`}
        aria-label={`Unlock editing for ${entityLabel}`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:border-teal-600 hover:text-teal-700"
      >
        <Pencil className="h-3.5 w-3.5" />
        Edit
      </button>
    </div>
  );
}
