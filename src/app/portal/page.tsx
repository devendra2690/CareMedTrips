import {
  Accessibility,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Database,
  FileText,
  Languages,
  Lock,
  Phone,
  Plane,
  Search,
  ShieldCheck,
  Siren,
  SlidersHorizontal,
  Utensils,
  Video,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CaseMessageThread } from "@/components/messaging/CaseMessageThread";
import { PortalCaseActionsClient } from "@/components/portal/PortalCaseActionsClient";
import { PortalFollowUpAndReviewClient } from "@/components/portal/PortalFollowUpAndReviewClient";
import { ADMIN, PATIENT, requireRole } from "@/lib/auth-guard";
import { getPortalDashboardData } from "@/lib/queries/portal";

const CASE_TIMELINE: { key: string; label: string }[] = [
  { key: "INTAKE_PENDING", label: "Intake" },
  { key: "QUOTED", label: "Quoted" },
  { key: "QUOTE_ACCEPTED", label: "Accepted" },
  { key: "DEPOSIT_PAID", label: "Deposit Paid" },
  { key: "VISA_PREP", label: "Visa Prep" },
  { key: "VISA_APPROVED", label: "Visa Ready" },
  { key: "TRAVEL_CONFIRMED", label: "Travel Booked" },
  { key: "IN_TREATMENT", label: "In Treatment" },
  { key: "RECOVERY", label: "Recovery" },
  { key: "COMPLETED", label: "Completed" },
];

function getTimelineIndex(status: string): number {
  if (status === "ROUTED_TO_HOSPITALS") return 0;
  const idx = CASE_TIMELINE.findIndex((step) => step.key === status);
  return idx >= 0 ? idx : 0;
}

function formatDateTimeUtc(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(iso));
}

function formatDateOnly(iso: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

function formatFeeLabel(appt: {
  isComplimentary: boolean;
  feeAmount: number;
  feeCurrency: string;
  paymentStatus: string;
}): { label: string; style: string; cleared: boolean } {
  if (
    appt.isComplimentary ||
    appt.feeAmount === 0 ||
    appt.paymentStatus === "NOT_REQUIRED"
  ) {
    return {
      label: "Included ($0)",
      style: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
      cleared: true,
    };
  }
  const amountText = `$${appt.feeAmount.toFixed(0)} ${appt.feeCurrency}`;
  if (appt.paymentStatus === "WAIVED") {
    return {
      label: "Fee Waived",
      style: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
      cleared: true,
    };
  }
  if (appt.paymentStatus === "PAID") {
    return {
      label: `Paid (${amountText})`,
      style: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
      cleared: true,
    };
  }
  return {
    label: `Fee (${amountText})`,
    style: "bg-amber-50 text-amber-800 ring-amber-600/20",
    cleared: false,
  };
}

function singleParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function PortalDashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireRole([PATIENT, ADMIN], { nextPath: "/portal" });
  const isAdmin = session.user.role === ADMIN;
  const params = await searchParams;
  const patientEmail = isAdmin
    ? singleParam(params.patientEmail)
    : session.user.email ?? undefined;
  const data = await getPortalDashboardData({
    patientId: isAdmin ? undefined : session.user.entityId,
    patientEmail,
  });

  if (!data.dbConnected) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <h2 className="text-base font-semibold">Database not connected</h2>
            <p className="mt-1 text-sm text-amber-900/90">
              Start PostgreSQL and run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                npx prisma migrate deploy &amp;&amp; npx prisma db seed
              </code>{" "}
              to load patient cases, appointments, and itineraries.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!data.patient) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          Welcome to your Patient Portal
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          No patient record is loaded yet. Book a video consultation with a
          verified surgeon to initialize your portal dashboard, or pass{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
            ?patientEmail=you@example.com
          </code>{" "}
          during local development.
        </p>
        <Link
          href="/doctors"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Browse Verified Doctors
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const activeCase = data.activeCase;
  const activeStepIndex = activeCase ? getTimelineIndex(activeCase.status) : -1;
  const vaultHref = `/portal/documents?patientEmail=${encodeURIComponent(data.patient.email)}`;

  return (
    <div className="space-y-8">
      {/* Header + Dev Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Patient Dashboard
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Hello, {data.patient.fullName}
          </h1>
          <p className="mt-1 break-words text-sm text-slate-600">
            {data.patient.email} · Residence: {data.patient.countryOfResidence}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && data.availablePatients.length > 1 && (
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600">
              <span>Preview:</span>
              {data.availablePatients.slice(0, 3).map((p) => (
                <Link
                  key={p.id}
                  href={`/portal?patientEmail=${encodeURIComponent(p.email)}`}
                  className={`rounded px-2 py-0.5 font-medium ${
                    p.id === data.patient?.id
                      ? "bg-teal-50 text-teal-800"
                      : "hover:bg-slate-100"
                  }`}
                >
                  {p.fullName.split(" ")[0]}
                </Link>
              ))}
            </div>
          )}

          <Link
            href="/doctors"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800"
          >
            <Search className="h-4 w-4" />
            Find Doctors &amp; Book
          </Link>

          {data.pendingDocCount > 0 && (
            <Link
              href={vaultHref}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-inset ring-amber-600/20 hover:bg-amber-100"
            >
              <FileText className="h-3.5 w-3.5" />
              {data.pendingDocCount} requested{" "}
              {data.pendingDocCount === 1 ? "doc" : "docs"}
            </Link>
          )}
        </div>
      </div>

      {/* Prominent getting-started banner when patient has no active case/appointments */}
      {!activeCase && data.appointments.length === 0 && (
        <section className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 via-white to-slate-50 p-5 shadow-sm sm:p-6">
          <div className="max-w-2xl">
            <h2 className="text-lg font-bold text-slate-900">
              Start Your Care Journey
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Compare verified Indian surgeons, inspect audited procedure
              outcomes, and book a direct video consultation—or upload your
              medical scans now to get ready.
            </p>
          </div>

          <form
            action="/doctors"
            method="GET"
            className="mt-4 flex max-w-2xl flex-col gap-2 sm:flex-row"
          >
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                name="q"
                placeholder="Search surgeon, procedure, or city (e.g. Knee, CABG)…"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              Search Specialists
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link
              href="/doctors"
              className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-teal-500 hover:bg-teal-50/40"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <Search className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Browse Doctors
                </p>
                <p className="text-xs text-slate-500">
                  Filter by specialty, city &amp; budget
                </p>
              </div>
            </Link>
            <Link
              href={vaultHref}
              className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-teal-500 hover:bg-teal-50/40"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Upload Scans
                </p>
                <p className="text-xs text-slate-500">
                  Add reports or passport early
                </p>
              </div>
            </Link>
            <Link
              href="/portal/preferences"
              className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-teal-500 hover:bg-teal-50/40"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                <SlidersHorizontal className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Set Preferences
                </p>
                <p className="text-xs text-slate-500">
                  Room, diet, language &amp; travel
                </p>
              </div>
            </Link>
          </div>
        </section>
      )}

      {/* Case Journey Timeline (shown once a formal Case starts) */}
      {activeCase && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-teal-700" />
              <h2 className="text-lg font-semibold text-slate-900">
                Case Journey Timeline
              </h2>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/15">
              Status: {activeCase.status.replaceAll("_", " ")}
            </span>
          </div>

          <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5 xl:grid-cols-10">
            {CASE_TIMELINE.map((step, idx) => {
              const done = activeStepIndex > idx;
              const current = activeStepIndex === idx;
              return (
                <li
                  key={step.key}
                  className={`flex flex-col rounded-xl border p-2.5 text-center text-xs ${
                    done
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : current
                        ? "border-teal-600 bg-teal-700 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-500"
                  }`}
                >
                  <span className="mx-auto mb-1">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    ) : (
                      <span className="font-mono text-[10px] font-bold">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                    )}
                  </span>
                  <span className="font-semibold leading-tight">
                    {step.label}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="mt-5 flex flex-wrap gap-6 border-t border-slate-100 pt-4 text-sm text-slate-600">
            {activeCase.doctorName && (
              <span>
                Lead Surgeon:{" "}
                <Link
                  href={`/doctors/${activeCase.doctorSlug}`}
                  className="font-semibold text-slate-900 hover:text-teal-700"
                >
                  {activeCase.doctorName}
                </Link>
              </span>
            )}
            {activeCase.hospital && (
              <span>
                Hospital:{" "}
                <Link
                  href={`/hospitals/${activeCase.hospital.slug}`}
                  className="font-semibold text-slate-900 hover:text-teal-700"
                >
                  {activeCase.hospital.name}
                </Link>
              </span>
            )}
            {activeCase.admissionDate && (
              <span>
                Admission:{" "}
                <strong className="text-slate-900">
                  {formatDateOnly(activeCase.admissionDate)}
                </strong>
              </span>
            )}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Appointments, Quotes, Visas & Post-Op Follow-Ups */}
        <div className="space-y-6 lg:col-span-2">
          {activeCase && (
            <>
              <PortalFollowUpAndReviewClient
                caseId={activeCase.id}
                caseStatus={activeCase.status}
                doctorName={activeCase.doctorName}
                doctorSlug={activeCase.doctorSlug}
              />
              <PortalCaseActionsClient
                activeCase={activeCase}
                defaultPatientName={data.patient.fullName}
                defaultCountry={data.patient.countryOfResidence}
              />
              <CaseMessageThread
                caseId={activeCase.id}
                title="Messages with Care Team"
              />
            </>
          )}

          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Calendar className="h-5 w-5 text-teal-700" />
              Appointments &amp; Post-Op Follow-Ups
            </h2>
            <Link
              href="/doctors"
              className="text-sm font-medium text-teal-700 hover:underline"
            >
              Book consult
            </Link>
          </div>

          {data.appointments.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No appointments scheduled yet.
            </div>
          ) : (
            <div className="space-y-3">
              {data.appointments.map((appt) => {
                const fee = formatFeeLabel(appt);
                return (
                  <article
                    key={appt.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {appt.appointmentType === "POST_OP_FOLLOW_UP"
                              ? `Post-Op Follow-Up${appt.followUpSequence ? ` #${appt.followUpSequence}` : ""}`
                              : "Initial Video Consult"}
                          </span>
                          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/15">
                            {appt.status.replaceAll("_", " ")}
                          </span>
                        </div>

                        <h3 className="mt-2 text-base font-semibold text-slate-900">
                          <Link
                            href={`/doctors/${appt.doctorSlug}`}
                            className="hover:text-teal-700"
                          >
                            {appt.doctorName}
                          </Link>
                          <span className="ml-2 text-sm font-normal text-slate-500">
                            {appt.doctorSpecialty}
                          </span>
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {formatDateTimeUtc(appt.scheduledStartUtc)} ·{" "}
                          {appt.durationMinutes} min
                        </p>
                        {appt.packageTitle && (
                          <p className="mt-1 text-xs text-slate-500">
                            Package: {appt.packageTitle}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-start gap-1.5 sm:items-end">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${fee.style}`}
                        >
                          {fee.label}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          Payment: {appt.paymentStatus.replaceAll("_", " ")}
                        </span>
                        {appt.meetingUrl &&
                          (fee.cleared ? (
                            <a
                              href={appt.meetingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                            >
                              <Video className="h-3.5 w-3.5" />
                              Join Video Call
                            </a>
                          ) : (
                            <span className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                              <Lock className="h-3 w-3 shrink-0" />
                              Video link unlocks once paid
                            </span>
                          ))}
                      </div>
                    </div>

                    {appt.sharedDoctorNote && (
                      <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50/60 p-3.5 text-sm">
                        <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                          Doctor&apos;s Shared Summary
                        </p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-slate-800">
                          {appt.sharedDoctorNote}
                        </p>
                      </div>
                    )}

                    {appt.documents.length > 0 && (
                      <div className="mt-4 border-t border-slate-100 pt-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                            <FileText className="h-3.5 w-3.5 text-teal-700" />
                            Documents Requested for This Consult
                          </p>
                          <Link
                            href={`${vaultHref}&appointmentId=${encodeURIComponent(appt.id)}`}
                            className="text-xs font-semibold text-teal-700 hover:underline"
                          >
                            Upload / Manage in Vault →
                          </Link>
                        </div>
                        <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {appt.documents.map((doc) => {
                            const statusStyle =
                              doc.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-800 ring-emerald-600/20"
                                : doc.status === "UPLOADED"
                                  ? "bg-sky-50 text-sky-800 ring-sky-600/20"
                                  : doc.status === "REJECTED"
                                    ? "bg-rose-50 text-rose-800 ring-rose-600/20"
                                    : "bg-amber-50 text-amber-900 ring-amber-600/20";
                            return (
                              <li
                                key={doc.id}
                                className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-slate-900">
                                    {doc.label}
                                  </p>
                                  {doc.status === "REJECTED" &&
                                    doc.rejectionReason && (
                                      <p className="mt-0.5 text-[11px] text-rose-700">
                                        {doc.rejectionReason}
                                      </p>
                                    )}
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${statusStyle}`}
                                >
                                  {doc.status}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Travel & Arrival Card */}
          {activeCase?.travelItinerary && (
            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                  <Plane className="h-5 w-5 text-teal-700" />
                  Travel &amp; Arrival
                </h2>
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-inset ring-sky-600/20">
                  {activeCase.travelItinerary.status.replaceAll("_", " ")}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Inbound Flight
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {[
                      activeCase.travelItinerary.inboundAirline,
                      activeCase.travelItinerary.inboundFlightNumber,
                    ]
                      .filter(Boolean)
                      .join(" ") || "Pending booking"}
                  </p>
                  {activeCase.travelItinerary.inboundPnr && (
                    <p className="mt-0.5 font-mono text-xs text-slate-600">
                      PNR: {activeCase.travelItinerary.inboundPnr}
                    </p>
                  )}
                  {activeCase.travelItinerary.inboundArrivalUtc && (
                    <p className="mt-0.5 text-xs text-slate-600">
                      Arrives:{" "}
                      {formatDateTimeUtc(
                        activeCase.travelItinerary.inboundArrivalUtc,
                      )}
                      {activeCase.travelItinerary.arrivalAirportCode
                        ? ` (${activeCase.travelItinerary.arrivalAirportCode})`
                        : ""}
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Airport Pickup
                  </p>
                  {activeCase.travelItinerary.pickupArranged ? (
                    <>
                      <p className="mt-1 font-semibold text-slate-900">
                        {activeCase.travelItinerary.pickupDriverName ?? "Assigned"}
                      </p>
                      {activeCase.travelItinerary.pickupDriverPhoneE164 && (
                        <p className="mt-0.5 font-mono text-xs text-teal-700">
                          WhatsApp: {activeCase.travelItinerary.pickupDriverPhoneE164}
                        </p>
                      )}
                      {activeCase.travelItinerary.pickupVehicleInfo && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {activeCase.travelItinerary.pickupVehicleInfo}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="mt-1 text-slate-500">Not arranged yet</p>
                  )}
                </div>

                {activeCase.travelItinerary.hotelName && (
                  <div className="rounded-xl bg-slate-50 p-4 sm:col-span-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Recovery Hotel
                    </p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {activeCase.travelItinerary.hotelName}
                    </p>
                    {activeCase.travelItinerary.hotelAddress && (
                      <p className="mt-0.5 text-xs text-slate-600">
                        {activeCase.travelItinerary.hotelAddress}
                      </p>
                    )}
                    {(activeCase.travelItinerary.hotelCheckInDate ||
                      activeCase.travelItinerary.hotelCheckOutDate) && (
                      <p className="mt-1 text-xs text-slate-600">
                        {formatDateOnly(activeCase.travelItinerary.hotelCheckInDate) ??
                          "—"}{" "}
                        →{" "}
                        {formatDateOnly(activeCase.travelItinerary.hotelCheckOutDate) ??
                          "—"}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                {activeCase.travelItinerary.needsWheelchair && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-800">
                    <Accessibility className="h-3.5 w-3.5" />
                    Wheelchair Assistance
                  </span>
                )}
                {activeCase.travelItinerary.dietaryPreferences && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                    <Utensils className="h-3.5 w-3.5" />
                    {activeCase.travelItinerary.dietaryPreferences}
                  </span>
                )}
                {activeCase.travelItinerary.needsTranslator && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                    <Languages className="h-3.5 w-3.5" />
                    Translator Requested
                  </span>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Pinned On-Ground Care Card */}
        <aside className="space-y-4">
          <section className="rounded-2xl border border-teal-200 bg-gradient-to-b from-teal-50/70 to-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-teal-800">
              <Building2 className="h-5 w-5" />
              <h2 className="text-base font-semibold">On-Ground Care Card</h2>
            </div>

            {activeCase?.hospital ? (
              <div className="mt-4 space-y-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {activeCase.hospital.name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {activeCase.hospital.city}, India
                  </p>
                </div>

                {activeCase.hospital.intlDeskPhoneE164 && (
                  <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2.5 ring-1 ring-inset ring-slate-200">
                    <Phone className="h-4 w-4 shrink-0 text-teal-700" />
                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-500">
                        International Desk
                      </p>
                      <p className="font-mono text-xs font-semibold text-slate-900">
                        {activeCase.hospital.intlDeskPhoneE164}
                      </p>
                    </div>
                  </div>
                )}

                {activeCase.hospital.emergencyPhoneE164 && (
                  <div className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2.5 ring-1 ring-inset ring-rose-200">
                    <Siren className="h-4 w-4 shrink-0 text-rose-600" />
                    <div>
                      <p className="text-[11px] font-medium uppercase text-rose-700">
                        24×7 Emergency
                      </p>
                      <p className="font-mono text-xs font-semibold text-rose-900">
                        {activeCase.hospital.emergencyPhoneE164}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                Your assigned hospital&apos;s International Desk and 24×7
                Emergency contacts will pin here once your treatment quote is
                accepted.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">
              Quick Actions
            </h3>
            <div className="mt-3 space-y-2 text-sm">
              <Link
                href="/doctors"
                className="flex items-center justify-between rounded-lg bg-teal-50 px-3 py-2 font-semibold text-teal-800 hover:bg-teal-100"
              >
                <span>Find Doctors &amp; Hospitals</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={vaultHref}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-800 hover:bg-teal-50 hover:text-teal-800"
              >
                <span>Open Document Vault</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/portal/preferences?patientEmail=${encodeURIComponent(data.patient.email)}`}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-800 hover:bg-teal-50 hover:text-teal-800"
              >
                <span>Update Comfort &amp; Travel</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/portal/profile"
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-800 hover:bg-teal-50 hover:text-teal-800"
              >
                <span>Edit My Profile</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function PatientPortalPage({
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
      <PortalDashboardContent searchParams={searchParams} />
    </Suspense>
  );
}
