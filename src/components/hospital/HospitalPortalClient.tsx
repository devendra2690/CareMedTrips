"use client";

import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  Building2,
  CheckCircle2,
  FileQuestion,
  Home,
  Loader2,
  Mail,
  Phone,
  Receipt,
  Upload,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { UserMenu, type UserMenuUser } from "@/components/auth/UserMenu";
import { CaseMessageThread } from "@/components/messaging/CaseMessageThread";
import type { HospitalPortalData } from "@/lib/queries/hospital";

type TabKey = "CASES" | "DOCS" | "CONTACTS" | "INVOICES";

export function HospitalPortalClient({
  data,
  isAdmin = false,
  user,
}: {
  data: HospitalPortalData;
  isAdmin?: boolean;
  user?: UserMenuUser | null;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("CASES");
  const [depositCase, setDepositCase] = useState<
    HospitalPortalData["cases"][number] | null
  >(null);
  const [depositAmount, setDepositAmount] = useState<string>("");
  const [depositRef, setDepositRef] = useState<string>("");
  const [billAmount, setBillAmount] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [openMessageCaseId, setOpenMessageCaseId] = useState<string | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const targetDocIdRef = useRef<string | null>(null);

  const handleUploadDocClick = (docId: string) => {
    targetDocIdRef.current = docId;
    fileInputRef.current?.click();
  };

  const handleHospitalFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    const docId = targetDocIdRef.current;
    event.target.value = "";
    if (!file || !docId) return;

    setUploadingDocId(docId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/hospital/documents/${docId}/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || "application/pdf",
          fileSizeBytes: Math.max(1, file.size),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        upload?: {
          configured: boolean;
          url: string | null;
          requiredHeaders?: Record<string, string>;
          message?: string;
        };
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to upload document.",
        });
        return;
      }

      if (json.upload?.configured && json.upload.url) {
        const putRes = await fetch(json.upload.url, {
          method: "PUT",
          headers: json.upload.requiredHeaders ?? {
            "Content-Type": file.type || "application/pdf",
          },
          body: file,
        });
        if (!putRes.ok) {
          setFeedback({
            type: "error",
            text: "Presigned URL created, but uploading bytes to storage failed.",
          });
          return;
        }
        setFeedback({
          type: "success",
          text: `Uploaded "${file.name}" for patient vault.`,
        });
      } else {
        setFeedback({
          type: "warning",
          text:
            json.upload?.message ??
            `Recorded "${file.name}" as UPLOADED in local dev fallback mode.`,
        });
      }
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error uploading file." });
    } finally {
      setUploadingDocId(null);
      targetDocIdRef.current = null;
    }
  };

  const handleConfirmDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositCase) return;

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/hospital/cases/${depositCase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CONFIRM_DEPOSIT",
          depositPaidAmount: Number(depositAmount),
          depositReference: depositRef.trim(),
          hospitalBillAmount: billAmount ? Number(billAmount) : undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        matchedAgreementTier?: string;
        invoice?: {
          invoiceNumber: string;
          commissionAmountDue: number;
          billCurrency: string;
        } | null;
      };
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          text: json.error ?? "Failed to confirm deposit.",
        });
        return;
      }

      setDepositCase(null);
      setFeedback({
        type: "success",
        text: json.invoice
          ? `Deposit confirmed. Drafted invoice ${json.invoice.invoiceNumber} (${json.invoice.billCurrency} ${json.invoice.commissionAmountDue.toFixed(2)}, tier: ${json.matchedAgreementTier}).`
          : "Deposit confirmed. No matching commission agreement was found to auto-draft an invoice.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Network error confirming deposit." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                Hospital Intl. Desk &amp; Finance
              </p>
              <h1 className="text-lg font-bold text-slate-900">
                {data.hospital?.name}
                <span className="ml-2 text-sm font-normal text-slate-500">
                  {data.hospital?.city}
                </span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && data.availableHospitals.length > 1 && (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
                <span className="text-slate-500">Hospital:</span>
                {data.availableHospitals.map((h) => (
                  <Link
                    key={h.id}
                    href={`/hospital?hospitalSlug=${encodeURIComponent(h.slug)}`}
                    className={`rounded px-2 py-0.5 font-medium ${
                      h.id === data.hospital?.id
                        ? "bg-teal-700 text-white"
                        : "text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {h.city}
                  </Link>
                ))}
              </div>
            )}
            {isAdmin && (
              <Link
                href="/admin/cases"
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Admin
              </Link>
            )}
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
            >
              <Home className="h-3.5 w-3.5" />
              Home
            </Link>
            <Link
              href="/hospital/profile"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
            >
              Profile
            </Link>
            <Link
              href="/doctors"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
            >
              Public Directory
            </Link>
            {user && <UserMenu user={user} variant="header" showPortalLink />}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {feedback && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : feedback.type === "warning"
                  ? "border-amber-200 bg-amber-50 text-amber-950"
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

        {/* Tabs */}
        <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
          {[
            {
              key: "CASES" as TabKey,
              label: "Active Cases & Deposits",
              count: data.cases.length,
              icon: Banknote,
            },
            {
              key: "DOCS" as TabKey,
              label: "Open Document Requests",
              count: data.openDocRequests.length,
              icon: FileQuestion,
            },
            {
              key: "CONTACTS" as TabKey,
              label: "Contacts Directory",
              count: data.contacts.length,
              icon: Users,
            },
            {
              key: "INVOICES" as TabKey,
              label: "Commission Invoices",
              count: data.invoices.length,
              icon: Receipt,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-teal-700 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Active Cases & Deposits */}
        {activeTab === "CASES" && (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            {data.cases.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">
                No active cases assigned to this hospital yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.cases.map((c) => (
                  <li key={c.id} className="space-y-4 p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/15">
                            {c.status.replaceAll("_", " ")}
                          </span>
                          <span className="font-mono text-xs text-slate-400">
                            {c.id.slice(0, 8)}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                          {c.patientName}{" "}
                          <span className="text-sm font-normal text-slate-500">
                            ({c.patientCountry})
                          </span>
                        </h3>
                        <p className="text-sm text-slate-600">
                          Surgeon: {c.doctorName ?? "TBD"} · Quotes:{" "}
                          {c.quoteCount} · Visas: {c.visaCount} · Invoices:{" "}
                          {c.invoiceCount}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Deposit paid: {c.costCurrency}{" "}
                          {c.depositPaidAmount.toFixed(0)}
                          {c.depositExpectedAmount
                            ? ` / Expected: ${c.costCurrency} ${c.depositExpectedAmount.toFixed(0)}`
                            : ""}
                          {c.depositReference ? ` · Ref: ${c.depositReference}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMessageCaseId((prev) =>
                              prev === c.id ? null : c.id,
                            )
                          }
                          className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700"
                        >
                          {openMessageCaseId === c.id
                            ? "Hide Messages"
                            : "Messages"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDepositCase(c);
                            setDepositAmount(
                              String(
                                c.depositExpectedAmount ?? c.depositPaidAmount ?? 1500,
                              ),
                            );
                            setBillAmount(
                              String(c.latestQuoteMax ?? c.indicativeCostMax ?? ""),
                            );
                            setDepositRef(c.depositReference ?? "");
                          }}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Banknote className="h-4 w-4" />
                          Confirm Wire Deposit
                        </button>
                      </div>
                    </div>

                    {openMessageCaseId === c.id && (
                      <CaseMessageThread
                        caseId={c.id}
                        canPostInternal
                        compact
                        title={`Messages — ${c.patientName}`}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Tab 2: Open Document Requests */}
        {activeTab === "DOCS" && (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleHospitalFileSelected}
              className="hidden"
            />
            {data.openDocRequests.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">
                No open patient document requests for this hospital.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.openDocRequests.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {doc.stage}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {doc.label}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        Patient: <strong>{doc.patientName}</strong> · Type:{" "}
                        {doc.docType}
                      </p>
                      {doc.notes && (
                        <p className="mt-1 text-xs text-slate-500">{doc.notes}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={uploadingDocId === doc.id}
                      onClick={() => handleUploadDocClick(doc.id)}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      {uploadingDocId === doc.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Upload File
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Tab 3: Contacts Directory */}
        {activeTab === "CONTACTS" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.contacts.map((contact) => (
              <article
                key={contact.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                  {contact.roleType.replaceAll("_", " ")}
                </span>
                <h3 className="mt-2 text-base font-semibold text-slate-900">
                  {contact.contactName}
                </h3>
                {contact.designation && (
                  <p className="text-xs text-slate-500">{contact.designation}</p>
                )}
                <div className="mt-3 space-y-1.5 text-sm text-slate-700">
                  {contact.email && (
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{contact.email}</span>
                    </p>
                  )}
                  {contact.phoneE164 && (
                    <p className="flex items-center gap-2 font-mono text-xs">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {contact.phoneE164}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Tab 4: Commission Invoices */}
        {activeTab === "INVOICES" && (
          <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            {data.invoices.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">
                No commission invoices drafted yet. Confirm a wire deposit on an
                active case to auto-draft one.
              </p>
            ) : (
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3">Invoice</th>
                    <th className="px-5 py-3">Patient / Doctor</th>
                    <th className="px-5 py-3 text-right">Hospital Bill</th>
                    <th className="px-5 py-3 text-right">Rate</th>
                    <th className="px-5 py-3 text-right">Commission Due</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                        {inv.invoiceNumber ?? inv.id.slice(0, 8)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">
                          {inv.patientName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {inv.doctorName ?? "—"}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-700">
                        {inv.billCurrency} {inv.hospitalBillAmount.toFixed(2)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-700">
                        {inv.appliedCommissionType === "PERCENTAGE"
                          ? `${inv.appliedRateValue}%`
                          : `${inv.billCurrency} ${inv.appliedRateValue}`}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                        {inv.billCurrency} {inv.commissionAmountDue.toFixed(2)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}
      </main>

      {/* Confirm Wire Deposit Modal */}
      {depositCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                Confirm Offline Wire Deposit
              </h3>
              <button
                type="button"
                onClick={() => setDepositCase(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Patient: <strong>{depositCase.patientName}</strong>. Confirming
              sets case status to <code>DEPOSIT_PAID</code> and auto-drafts a{" "}
              <code>DRAFT</code> commission invoice using the best matching
              agreement.
            </p>

            <form onSubmit={handleConfirmDeposit} className="mt-5 space-y-4">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Deposit amount received ({depositCase.costCurrency}) *
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Wire / SWIFT reference *
                </span>
                <input
                  type="text"
                  required
                  value={depositRef}
                  onChange={(e) => setDepositRef(e.target.value)}
                  placeholder="SWIFT-2026-00492"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">
                  Estimated final hospital bill (optional override)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDepositCase(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm Deposit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
