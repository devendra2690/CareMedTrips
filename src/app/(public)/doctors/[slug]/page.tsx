import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Droplets,
  ExternalLink,
  Globe,
  MapPin,
  PlayCircle,
  ShieldCheck,
  Siren,
  Star,
  Video,
  XCircle,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SlotPicker } from "@/components/booking/SlotPicker";
import { DoctorAvatar } from "@/components/public/DoctorAvatar";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  formatCredentialType,
  formatDayOfWeek,
  formatLanguage,
  formatLinkCategory,
  formatPublishedDate,
  formatUsd,
} from "@/components/public/format";
import { TrackProfileView } from "@/components/tracking/TrackEvent";
import { PageLoader } from "@/components/ui/PageLoader";
import { getDoctorDossierBySlug } from "@/lib/queries/public";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { doctor, dbConnected } = await getDoctorDossierBySlug(slug);
  const canonicalPath = `/doctors/${slug}`;

  if (!dbConnected || !doctor) {
    return {
      title: "Verified Specialist Dossier",
      description:
        "Inspect verified medical credentials, audited surgical volumes, and affiliated JCI/NABH accredited hospitals in India.",
      alternates: { canonical: canonicalPath },
    };
  }

  const primaryHospital =
    doctor.hospitals.find((h) => h.isPrimary) ?? doctor.hospitals[0];
  const locationPart = primaryHospital
    ? ` at ${primaryHospital.name}, ${primaryHospital.city}`
    : " in India";
  const title = primaryHospital
    ? `${doctor.fullName} — ${doctor.primarySpecialty} in ${primaryHospital.city}`
    : `${doctor.fullName} — ${doctor.primarySpecialty}`;
  const experiencePart = doctor.yearsExperience
    ? ` with ${doctor.yearsExperience}+ years of experience`
    : "";
  const description = `${doctor.fullName} is a verified ${doctor.primarySpecialty} specialist${experiencePart}${locationPart}. Review credentials, audited procedure volumes, and book a video consultation.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/doctors/${doctor.slug}`,
    },
    openGraph: {
      type: "profile",
      siteName: "CareMedTrips",
      locale: "en_US",
      title: `${title} | CareMedTrips`,
      description,
      url: `/doctors/${doctor.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | CareMedTrips`,
      description,
    },
  };
}

async function DoctorDossierContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { doctor, dbConnected } = await getDoctorDossierBySlug(slug);

  if (!dbConnected) {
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
              to load the full vetting dossier for <code className="font-mono text-xs">{slug}</code>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!doctor) {
    notFound();
  }

  const primaryHospital =
    doctor.hospitals.find((h) => h.isPrimary) ?? doctor.hospitals[0];
  const primaryAvatar =
    doctor.mediaAssets.find((m) => m.role === "AVATAR" && m.isPrimary) ??
    doctor.mediaAssets.find((m) => m.role === "AVATAR");
  const introVideo = doctor.mediaAssets.find((m) => m.role === "VIDEO_INTRO");
  const galleryAssets = doctor.mediaAssets.filter((m) => m.role === "GALLERY");
  const consultNextUrl = encodeURIComponent(`/doctors/${doctor.slug}`);
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const physicianJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Physician",
    name: doctor.fullName,
    url: `${baseUrl}/doctors/${doctor.slug}`,
    medicalSpecialty: doctor.primarySpecialty,
    ...(doctor.bio ? { description: doctor.bio } : {}),
    ...(primaryHospital
      ? {
          worksFor: {
            "@type": "Hospital",
            name: primaryHospital.name,
            address: {
              "@type": "PostalAddress",
              addressLocality: primaryHospital.city,
              addressRegion: primaryHospital.state,
              addressCountry: "IN",
            },
          },
        }
      : {}),
    ...(doctor.reviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(doctor.avgRating.toFixed(2)),
            reviewCount: doctor.reviewCount,
          },
        }
      : {}),
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Doctors",
        item: `${baseUrl}/doctors`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: doctor.fullName,
        item: `${baseUrl}/doctors/${doctor.slug}`,
      },
    ],
  };

  return (
    <div className="space-y-8">
      <JsonLd data={physicianJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <TrackProfileView entityType="DOCTOR" entityId={doctor.id} />

      {/* Hero Header */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <DoctorAvatar
              fullName={doctor.fullName}
              storageKey={primaryAvatar?.storageKey}
              altText={primaryAvatar?.altText ?? doctor.fullName}
              size="lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/20">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified Dossier
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {doctor.avgRating.toFixed(2)} ({doctor.reviewCount}{" "}
                  {doctor.reviewCount === 1 ? "review" : "reviews"})
                </span>
              </div>

              <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {doctor.fullName}
              </h1>
              {doctor.title && (
                <p className="mt-1 text-base font-medium text-teal-700">
                  {doctor.title}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                {doctor.registrationCouncil && (
                  <span>
                    <strong className="font-semibold text-slate-800">
                      Registration:
                    </strong>{" "}
                    {doctor.registrationCouncil}
                    {doctor.registrationNumber ? ` · ${doctor.registrationNumber}` : ""}
                  </span>
                )}
                {doctor.yearsExperience && (
                  <span>
                    <strong className="font-semibold text-slate-800">
                      Experience:
                    </strong>{" "}
                    {doctor.yearsExperience} years
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-slate-400" />
                  {doctor.languagesSpoken.map(formatLanguage).join(", ")}
                </span>
              </div>

              {primaryHospital && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <Link
                    href={`/hospitals/${primaryHospital.slug}`}
                    className="font-medium text-slate-800 underline decoration-slate-300 underline-offset-4 hover:text-teal-700 hover:decoration-teal-600"
                  >
                    {primaryHospital.name}
                  </Link>
                  <span className="text-slate-500">
                    ({primaryHospital.city}, India)
                  </span>
                </div>
              )}

              {doctor.subSpecialties.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {doctor.subSpecialties.map((sub) => (
                    <span
                      key={sub}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      {sub}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:min-w-[260px]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Video Consultation
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {doctor.consultationFeeUsd !== null
                  ? formatUsd(doctor.consultationFeeUsd)
                  : "On request"}
              </p>
              <p className="text-xs text-slate-500">
                30-minute specialist review with report evaluation
              </p>
            </div>
            <a
              href="#book-consult"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <Video className="h-4 w-4" />
              Request Video Consult
            </a>
            <Link
              href={`/login?next=${consultNextUrl}`}
              className="text-center text-xs font-medium text-teal-700 hover:underline"
            >
              Returning patient? Sign in
            </Link>
          </div>
        </div>

        {doctor.bio && (
          <p className="mt-6 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-700 sm:text-base">
            {doctor.bio}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Main Column */}
        <div className="space-y-8 lg:col-span-2">
          {/* Verified Credentials Timeline */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2.5">
              <Award className="h-5 w-5 text-teal-700" />
              <h2 className="text-xl font-semibold text-slate-900">
                Verified Credentials
              </h2>
            </div>

            {doctor.credentials.length === 0 ? (
              <p className="text-sm text-slate-500">No credentials listed yet.</p>
            ) : (
              <ol className="relative space-y-5 border-l-2 border-teal-100 pl-6">
                {doctor.credentials.map((cred) => (
                  <li key={cred.id} className="relative">
                    <span className="absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white ring-2 ring-teal-600">
                      <span className="h-2 w-2 rounded-full bg-teal-600" />
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                        {formatCredentialType(cred.credentialType)}
                      </span>
                      {cred.yearAwarded && (
                        <span className="text-xs font-medium text-slate-500">
                          {cred.yearAwarded}
                        </span>
                      )}
                      {cred.isVerified && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verified
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">
                      {cred.title}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {cred.institution}
                      {cred.countryCode ? ` · ${cred.countryCode}` : ""}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      {cred.credentialId && (
                        <span className="font-mono">ID: {cred.credentialId}</span>
                      )}
                      {cred.verificationUrl && (
                        <a
                          href={cred.verificationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                        >
                          Source Registry
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Procedure Volumes Table */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2.5">
              <Activity className="h-5 w-5 text-teal-700" />
              <h2 className="text-xl font-semibold text-slate-900">
                Audited Procedure Volumes
              </h2>
            </div>

            {doctor.procedureVolumes.length === 0 ? (
              <p className="text-sm text-slate-500">
                Procedure volume audit data pending.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="pb-3 pr-4">Procedure</th>
                      <th className="pb-3 pr-4 text-right">Total</th>
                      <th className="pb-3 pr-4 text-right">Annual</th>
                      <th className="pb-3 pr-4 text-right">Success Rate</th>
                      <th className="pb-3 text-right">Avg Stay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {doctor.procedureVolumes.map((pv) => (
                      <tr key={pv.id} className="align-top">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-slate-900">
                            {pv.procedureName}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            {pv.dataSource && <span>{pv.dataSource}</span>}
                            {pv.asOfYear && <span>· {pv.asOfYear}</span>}
                            {pv.isVerified && (
                              <span className="inline-flex items-center gap-0.5 font-medium text-teal-700">
                                <CheckCircle2 className="h-3 w-3" />
                                Verified
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-right font-semibold text-slate-900">
                          {pv.totalPerformed.toLocaleString()}
                        </td>
                        <td className="py-3.5 pr-4 text-right text-slate-700">
                          {pv.annualVolume !== null
                            ? `${pv.annualVolume.toLocaleString()}/yr`
                            : "—"}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-medium text-emerald-700">
                          {pv.successRatePct !== null
                            ? `${pv.successRatePct.toFixed(1)}%`
                            : "—"}
                        </td>
                        <td className="py-3.5 text-right text-slate-700">
                          {pv.avgHospitalStayDays !== null
                            ? `${pv.avgHospitalStayDays} days`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Treatment Packages */}
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">
              Treatment Packages
            </h2>
            {doctor.packages.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                No published packages yet. Request a video consult for a tailored
                hospital quote.
              </div>
            ) : (
              doctor.packages.map((pkg) => (
                <article
                  key={pkg.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                        {pkg.hospitalName} · {pkg.hospitalCity}
                      </span>
                      <h3 className="mt-1 text-lg font-semibold text-slate-900">
                        {pkg.title}
                      </h3>
                      {pkg.description && (
                        <p className="mt-1 text-sm text-slate-600">
                          {pkg.description}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 sm:text-right">
                      <p className="text-xl font-bold text-slate-900">
                        {formatUsd(pkg.priceMinUsd)} – {formatUsd(pkg.priceMaxUsd)}
                      </p>
                      {pkg.estimatedStayDays && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          Est. stay: {pkg.estimatedStayDays} days
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                        Inclusions
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                        {pkg.inclusions.map((inc) => (
                          <li key={inc} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Exclusions
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                        {pkg.exclusions.map((exc) => (
                          <li key={exc} className="flex items-start gap-2">
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                            <span>{exc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <Link
                      href={`/hospitals/${pkg.hospitalSlug}`}
                      className="text-sm font-medium text-slate-600 hover:text-teal-700"
                    >
                      Inspect {pkg.hospitalName}
                    </Link>
                    <a
                      href="#book-consult"
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                    >
                      Request Video Consult
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </div>
                </article>
              ))
            )}
          </section>

          {/* Affiliated Hospitals */}
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">
              Affiliated Hospitals
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {doctor.hospitals.map((hospital) => (
                <article
                  key={hospital.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {hospital.jciAccredited && (
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        JCI
                      </span>
                    )}
                    {hospital.nabhAccredited && (
                      <span className="rounded bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                        NABH
                      </span>
                    )}
                    {hospital.isPrimary && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        Primary Practice
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">
                    {hospital.name}
                  </h3>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-slate-600">
                    <MapPin className="h-3.5 w-3.5" />
                    {hospital.city}, {hospital.state}
                  </p>
                  {hospital.roleTitle && (
                    <p className="mt-1 text-xs font-medium text-teal-700">
                      {hospital.roleTitle}
                    </p>
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <BedDouble className="h-3.5 w-3.5 text-slate-400" />
                      {hospital.icuBeds ?? "—"} ICU beds
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Siren className="h-3.5 w-3.5 text-slate-400" />
                      {hospital.has24x7Emergency ? "24×7 Emergency" : "Scheduled Care"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Droplets className="h-3.5 w-3.5 text-slate-400" />
                      {hospital.hasDedicatedBloodBank ? "Blood Bank" : "Partner Lab"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-slate-400" />
                      {hospital.hasIntlPatientWing ? "Intl. Wing" : "Intl. Desk"}
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <Link
                      href={`/hospitals/${hospital.slug}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-800"
                    >
                      View hospital profile
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Slot Booking */}
          <SlotPicker
            doctorId={doctor.id}
            doctorSlug={doctor.slug}
            doctorName={doctor.fullName}
            consultationFeeUsd={doctor.consultationFeeUsd}
            packages={doctor.packages.map((pkg) => ({
              id: pkg.id,
              title: pkg.title,
            }))}
          />

          {/* Published Patient Reviews */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 text-xl font-semibold text-slate-900">
              Published Patient Reviews
            </h2>
            {doctor.reviews.length === 0 ? (
              <p className="text-sm text-slate-500">
                No published patient reviews yet for this surgeon.
              </p>
            ) : (
              <div className="space-y-5 divide-y divide-slate-100">
                {doctor.reviews.map((review) => (
                  <article key={review.id} className="pt-5 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {Array.from({ length: review.rating }).map((_, idx) => (
                            <Star key={idx} className="h-4 w-4 fill-amber-400" />
                          ))}
                        </div>
                        {review.isVerifiedPatient && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified Patient
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500">
                        {[
                          review.patientCountryCode,
                          formatPublishedDate(review.publishedAt),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    {review.headline && (
                      <h3 className="mt-2 text-base font-semibold text-slate-900">
                        {review.headline}
                      </h3>
                    )}
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                      {review.body}
                    </p>
                    {(review.procedureName || review.hospitalName) && (
                      <p className="mt-2 text-xs text-slate-500">
                        {[review.procedureName, review.hospitalName]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Intro Video Placeholder */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Surgeon Introduction Video
            </h2>
            <div className="mt-3 flex aspect-video flex-col items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-teal-900 p-4 text-center text-white">
              <PlayCircle className="h-10 w-10 text-teal-200" />
              <p className="mt-2 text-sm font-medium">
                {introVideo?.caption ?? `Meet ${doctor.fullName}`}
              </p>
              <p className="mt-0.5 text-xs text-slate-300">
                {introVideo
                  ? "Video asset linked via CDN"
                  : "Intro video coming soon"}
              </p>
            </div>
          </section>

          {/* Verified External Links */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Verified External Links
            </h2>
            {doctor.externalLinks.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                No verified external links published.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {doctor.externalLinks.map((link) => (
                  <li key={link.id}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 transition-colors hover:border-teal-600 hover:bg-teal-50/40"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {link.label ?? formatLinkCategory(link.category)}
                        </span>
                        <span className="text-xs text-slate-500">
                          {formatLinkCategory(link.category)}
                        </span>
                      </span>
                      <ExternalLink className="h-4 w-4 shrink-0 text-teal-700" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Weekly Availability */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-teal-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Video Consult Hours
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Times shown in Asia/Kolkata (IST)
            </p>
            {doctor.availabilities.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Schedule available upon request.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {doctor.availabilities.map((slot) => (
                  <li
                    key={slot.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="font-medium text-slate-800">
                      {formatDayOfWeek(slot.dayOfWeek)}
                    </span>
                    <span className="font-mono text-xs text-slate-600">
                      {slot.startTime}–{slot.endTime}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {galleryAssets.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Clinical Gallery
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {galleryAssets.length} verified{" "}
                {galleryAssets.length === 1 ? "asset" : "assets"} uploaded
              </p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function DossierSkeleton() {
  return <PageLoader label="Loading surgeon dossier…" minHeight="min-h-[380px]" />;
}

export default function DoctorDossierPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/doctors"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-teal-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to doctor directory
      </Link>

      <Suspense fallback={<DossierSkeleton />}>
        <DoctorDossierContent params={params} />
      </Suspense>
    </main>
  );
}
