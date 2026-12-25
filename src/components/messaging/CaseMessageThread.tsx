"use client";

import {
  AlertCircle,
  Globe,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";

interface MessageItem {
  id: string;
  senderRole: string;
  senderUserId: string;
  visibility: "ALL_PARTICIPANTS" | "INTERNAL_ONLY" | "LOGISTICS_ONLY";
  body: string;
  createdAt: string;
}

const ROLE_STYLES: Record<string, string> = {
  PATIENT: "bg-teal-50 text-teal-800",
  DOCTOR: "bg-sky-50 text-sky-800",
  HOSPITAL: "bg-indigo-50 text-indigo-800",
  COORDINATOR: "bg-rose-50 text-rose-800",
  REFERRAL_AGENT: "bg-amber-50 text-amber-800",
  TRAVEL_AGENT: "bg-emerald-50 text-emerald-800",
};

export function CaseMessageThread({
  caseId,
  canPostInternal = false,
  canPostLogistics = false,
  title = "Case Messages",
  compact = false,
}: {
  caseId: string;
  canPostInternal?: boolean;
  canPostLogistics?: boolean;
  title?: string;
  compact?: boolean;
}) {
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<
    "ALL_PARTICIPANTS" | "INTERNAL_ONLY" | "LOGISTICS_ONLY"
  >("ALL_PARTICIPANTS");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/cases/${encodeURIComponent(caseId)}/messages`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          ok?: boolean;
          messages?: MessageItem[];
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setError(json.error ?? "Unable to load messages.");
          return;
        }
        setError(null);
        setMessages(json.messages ?? []);
      })
      .catch(() => {
        if (!cancelled) setError("Network error loading messages.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [caseId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed, visibility }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: MessageItem;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.message) {
        setError(json.error ?? "Failed to send message.");
        return;
      }
      setMessages((prev) => [...prev, json.message!]);
      setBody("");
    } catch {
      setError("Network error sending message.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${
        compact ? "p-4" : "p-6"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <MessageSquare className="h-4 w-4 text-teal-700" />
          {title}
        </h3>
        <span className="text-xs text-slate-400">
          {messages.length} {messages.length === 1 ? "message" : "messages"}
        </span>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
          Loading conversation…
        </div>
      ) : messages.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-4 text-center text-xs text-slate-500">
          No messages yet. Start the conversation below.
        </p>
      ) : (
        <ul className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {messages.map((m) => (
            <li
              key={m.id}
              className={`rounded-xl border px-3.5 py-2.5 text-sm ${
                m.visibility === "INTERNAL_ONLY"
                  ? "border-amber-200 bg-amber-50/60"
                  : m.visibility === "LOGISTICS_ONLY"
                    ? "border-emerald-200 bg-emerald-50/50"
                    : "border-slate-100 bg-slate-50"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      ROLE_STYLES[m.senderRole] ?? "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {m.senderRole.replaceAll("_", " ")}
                  </span>
                  {m.visibility === "INTERNAL_ONLY" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                      <Lock className="h-2.5 w-2.5" />
                      Internal Only
                    </span>
                  ) : m.visibility === "LOGISTICS_ONLY" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-900">
                      <Truck className="h-2.5 w-2.5" />
                      Logistics Only
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
                      <Globe className="h-2.5 w-2.5" />
                      Shared with Patient
                    </span>
                  )}
                </div>
                <span className="text-slate-400">
                  {new Date(m.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-slate-800">
                {m.body}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSend} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
        {(canPostInternal || canPostLogistics) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-500">Visibility:</span>
            <button
              type="button"
              onClick={() => setVisibility("ALL_PARTICIPANTS")}
              className={`rounded-md px-2.5 py-1 font-medium ${
                visibility === "ALL_PARTICIPANTS"
                  ? "bg-teal-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Shared with Patient
            </button>
            {canPostInternal && (
              <button
                type="button"
                onClick={() => setVisibility("INTERNAL_ONLY")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                  visibility === "INTERNAL_ONLY"
                    ? "bg-amber-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Lock className="h-3 w-3" />
                Internal Only
              </button>
            )}
            {canPostLogistics && (
              <button
                type="button"
                onClick={() => setVisibility("LOGISTICS_ONLY")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                  visibility === "LOGISTICS_ONLY"
                    ? "bg-emerald-700 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Truck className="h-3 w-3" />
                Logistics Only
              </button>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              visibility === "INTERNAL_ONLY"
                ? "Write an internal clinical/ops note…"
                : visibility === "LOGISTICS_ONLY"
                  ? "Write a travel/pickup note…"
                  : "Write a message…"
            }
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 sm:px-4"
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Send
          </button>
        </div>
      </form>
    </section>
  );
}
