"use client";

import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

export interface PreviewDocumentTarget {
  id: string;
  label: string;
  fileName: string | null;
  mimeType?: string | null;
}

interface PreviewState {
  docId: string;
  viewUrl: string | null;
  downloadUrl: string | null;
  resolvedMime: string | null;
  resolvedName: string | null;
  errorMsg: string | null;
  isFallback: boolean;
}

function isImageMime(
  mime: string | null | undefined,
  fileName: string | null,
): boolean {
  if (mime?.toLowerCase().startsWith("image/")) return true;
  if (!fileName) return false;
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(fileName);
}

function isPdfMime(
  mime: string | null | undefined,
  fileName: string | null,
): boolean {
  if (mime?.toLowerCase() === "application/pdf") return true;
  if (!fileName) return false;
  return /\.pdf$/i.test(fileName);
}

export function DocumentPreviewModal({
  doc,
  onClose,
}: {
  doc: PreviewDocumentTarget | null;
  onClose: () => void;
}) {
  const [state, setState] = useState<PreviewState | null>(null);

  useEffect(() => {
    if (!doc) return;
    const targetDoc = doc;
    let cancelled = false;

    async function loadPreview() {
      try {
        const res = await fetch(
          `/api/documents/${targetDoc.id}/download?mode=view`,
          { cache: "no-store" },
        );
        const payload = (await res.json()) as {
          ok?: boolean;
          configured?: boolean;
          url?: string;
          fileName?: string | null;
          mimeType?: string | null;
          message?: string;
          error?: string;
        };
        if (cancelled) return;

        if (res.status === 503 && payload.configured === false) {
          setState({
            docId: targetDoc.id,
            viewUrl: null,
            downloadUrl: null,
            resolvedMime: targetDoc.mimeType ?? null,
            resolvedName: targetDoc.fileName ?? null,
            isFallback: true,
            errorMsg:
              payload.message ??
              "Object storage (S3/R2) is not configured in local dev yet, so the file bytes aren't stored for inline preview.",
          });
          return;
        }

        if (!res.ok || !payload.url) {
          setState({
            docId: targetDoc.id,
            viewUrl: null,
            downloadUrl: null,
            resolvedMime: targetDoc.mimeType ?? null,
            resolvedName: targetDoc.fileName ?? null,
            isFallback: false,
            errorMsg: payload.error ?? "Unable to load document preview.",
          });
          return;
        }

        let downloadUrl: string | null = null;
        try {
          const dlRes = await fetch(`/api/documents/${targetDoc.id}/download`, {
            cache: "no-store",
          });
          if (dlRes.ok) {
            const dlJson = (await dlRes.json()) as { url?: string };
            if (dlJson.url) downloadUrl = dlJson.url;
          }
        } catch {
          // Optional download URL fallback to view URL.
        }

        if (cancelled) return;
        setState({
          docId: targetDoc.id,
          viewUrl: payload.url,
          downloadUrl,
          resolvedMime: payload.mimeType ?? targetDoc.mimeType ?? null,
          resolvedName: payload.fileName ?? targetDoc.fileName ?? null,
          isFallback: false,
          errorMsg: null,
        });
      } catch {
        if (!cancelled) {
          setState({
            docId: targetDoc.id,
            viewUrl: null,
            downloadUrl: null,
            resolvedMime: targetDoc.mimeType ?? null,
            resolvedName: targetDoc.fileName ?? null,
            isFallback: false,
            errorMsg: "Network error loading document preview.",
          });
        }
      }
    }

    void loadPreview();
    return () => {
      cancelled = true;
    };
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  const isCurrent = state?.docId === doc.id;
  const loading = !isCurrent;
  const viewUrl = isCurrent ? state.viewUrl : null;
  const downloadUrl = isCurrent ? state.downloadUrl : null;
  const resolvedMime = isCurrent ? state.resolvedMime : (doc.mimeType ?? null);
  const resolvedName = isCurrent ? state.resolvedName : (doc.fileName ?? null);
  const errorMsg = isCurrent ? state.errorMsg : null;
  const isFallback = isCurrent ? state.isFallback : false;

  const canShowImage = isImageMime(resolvedMime, resolvedName);
  const canShowPdf = isPdfMime(resolvedMime, resolvedName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-slate-900">
              {doc.label}
            </h2>
            {resolvedName && (
              <p className="truncate text-xs text-slate-500">{resolvedName}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {viewUrl && (
              <a
                href={viewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                New Tab
              </a>
            )}
            {(downloadUrl || viewUrl) && (
              <a
                href={downloadUrl ?? viewUrl ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            )}
            <button
              type="button"
              aria-label="Close preview"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex min-h-[320px] flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
              Loading preview…
            </div>
          ) : errorMsg ? (
            <div
              className={`max-w-md rounded-xl border p-5 text-center text-sm ${
                isFallback
                  ? "border-amber-200 bg-amber-50 text-amber-950"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              <AlertCircle className="mx-auto mb-2 h-6 w-6 opacity-80" />
              <p className="font-semibold">
                {isFallback ? "Local dev storage fallback" : "Preview unavailable"}
              </p>
              <p className="mt-1 text-xs leading-relaxed opacity-90">{errorMsg}</p>
            </div>
          ) : viewUrl && canShowImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={viewUrl}
              alt={doc.label}
              className="max-h-[72vh] w-auto rounded-lg object-contain shadow-sm"
            />
          ) : viewUrl && canShowPdf ? (
            <iframe
              src={viewUrl}
              title={doc.label}
              className="h-[72vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-700 shadow-sm">
              <FileText className="mx-auto mb-2 h-8 w-8 text-slate-400" />
              <p className="font-medium">
                Inline preview isn&apos;t supported for this file type.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Use <strong>New Tab</strong> or <strong>Download</strong> above to
                open {resolvedName ?? "this file"}.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
