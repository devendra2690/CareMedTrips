"use client";

import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminVerificationsData } from "@/lib/queries/admin";

type TabKey = "DOCTORS" | "HOSPITALS" | "CREDENTIALS" | "REVIEWS" | "AGENTS";

export function AdminVerificationsClient({
  data,
}: {
  data: AdminVerificationsData;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("DOCTORS");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const patchVerification = async (body: Record<string, unknown>, id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/verifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({ type: "error", text: json.error ?? "Update failed." });
        return;
      }
      setFeedback({
        type: "success",
        text: "Verification updated and recorded in Audit Log.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error updating status." });
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "DOCTORS", label: "Doctors", count: data.doctors.length },
    { key: "HOSPITALS", label: "Hospitals", count: data.hospitals.length },
    { key: "CREDENTIALS", label: "Credentials", count: data.credentials.length },
    { key: "REVIEWS", label: "Reviews", count: data.reviews.length },
    { key: "AGENTS", label: "Agents", count: data.agents.length },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          Trust &amp; Compliance
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Verifications Queue
        </h1>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${
              activeTab === t.key
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                activeTab === t.key
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <ul className="divide-y divide-slate-100">
          {activeTab === "DOCTORS" &&
            data.doctors.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <p className="font-semibold text-slate-900">{d.fullName}</p>
                  <p className="text-xs text-slate-500">
                    {d.primarySpecialty} · Reg: {d.registrationNumber ?? "—"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() =>
                    void patchVerification(
                      {
                        entityType: "DOCTOR",
                        entityId: d.id,
                        isVerified: !d.isVerified,
                      },
                      d.id,
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    d.isVerified
                      ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20"
                      : "bg-slate-900 text-white"
                  }`}
                >
                  {busyId === d.id && <Loader2 className="h-3 w-3 animate-spin" />}
                  {d.isVerified ? "Verified (Revoke)" : "Approve & Verify"}
                </button>
              </li>
            ))}

          {activeTab === "HOSPITALS" &&
            data.hospitals.map((h) => (
              <li
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <p className="font-semibold text-slate-900">{h.name}</p>
                  <p className="text-xs text-slate-500">
                    {h.city} · {h.jciAccredited ? "JCI" : ""}{" "}
                    {h.nabhAccredited ? "NABH" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === h.id}
                  onClick={() =>
                    void patchVerification(
                      {
                        entityType: "HOSPITAL",
                        entityId: h.id,
                        isVerified: !h.isVerified,
                      },
                      h.id,
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    h.isVerified
                      ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20"
                      : "bg-slate-900 text-white"
                  }`}
                >
                  {h.isVerified ? "Verified (Revoke)" : "Approve & Verify"}
                </button>
              </li>
            ))}

          {activeTab === "CREDENTIALS" &&
            data.credentials.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {c.title} — {c.doctorName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {c.credentialType} · {c.institution} · ID:{" "}
                    {c.credentialId ?? "—"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() =>
                    void patchVerification(
                      {
                        entityType: "CREDENTIAL",
                        entityId: c.id,
                        isVerified: !c.isVerified,
                      },
                      c.id,
                    )
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    c.isVerified
                      ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20"
                      : "bg-slate-900 text-white"
                  }`}
                >
                  {c.isVerified ? "Verified (Revoke)" : "Verify Credential"}
                </button>
              </li>
            ))}

          {activeTab === "REVIEWS" &&
            data.reviews.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="max-w-2xl">
                  <p className="font-semibold text-slate-900">
                    {r.rating}★ — {r.doctorName}{" "}
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {r.status}
                    </span>
                  </p>
                  {r.headline && (
                    <p className="text-sm font-medium text-slate-700">
                      {r.headline}
                    </p>
                  )}
                  <p className="text-xs text-slate-500">{r.body}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() =>
                      void patchVerification(
                        {
                          entityType: "REVIEW",
                          entityId: r.id,
                          status: "PUBLISHED",
                        },
                        r.id,
                      )
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Publish
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() =>
                      void patchVerification(
                        {
                          entityType: "REVIEW",
                          entityId: r.id,
                          status: "HIDDEN",
                        },
                        r.id,
                      )
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Hide
                  </button>
                </div>
              </li>
            ))}

          {activeTab === "AGENTS" &&
            data.agents.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {a.fullName}{" "}
                    <span className="font-mono text-xs font-normal text-slate-500">
                      ({a.referralCode})
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {a.agentType} · {a.organizationName ?? "Independent"} ·{" "}
                    {a.countryCode}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === a.id}
                  onClick={() =>
                    void patchVerification(
                      {
                        entityType: "AGENT",
                        entityId: a.id,
                        isVerified: !a.isVerified,
                      },
                      a.id,
                    )
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    a.isVerified
                      ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20"
                      : "bg-slate-900 text-white"
                  }`}
                >
                  {a.isVerified ? "Verified (Revoke)" : "Approve Agent"}
                </button>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
