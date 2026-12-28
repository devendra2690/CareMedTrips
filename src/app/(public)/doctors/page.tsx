import {
  Activity,
  ArrowRight,
  Award,
  Building2,
  Database,
  Globe,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DoctorAvatar } from "@/components/public/DoctorAvatar";
import { DoctorDirectoryFilters } from "@/components/public/DoctorDirectoryFilters";
import { JsonLd } from "@/components/seo/JsonLd";
import { DoctorsDirectorySkeleton } from "@/components/ui/PageLoader";
import {
  formatLanguage,
  formatUsd,
} from "@/components/public/format";
import { getDoctorsDirectory } from "@/lib/queries/public";

export const metadata: Metadata = {
  title: "Verified Specialists & Surgeons Directory",
  description:
    "Browse verified Indian specialists by specialty, city, language, JCI/NABH accreditation, audited surgical volume, and transparent USD package range.",
  alternates: {
    canonical: "/doctors",
  },
  openGraph: {
    type: "website",
    siteName: "CareMedTrips",
    locale: "en_US",
    title: "Verified Specialists & Surgeons Directory | CareMedTrips",
    description:
      "Browse verified Indian specialists by specialty, city, language, JCI/NABH accreditation, audited surgical volume, and transparent USD package range.",
    url: "/doctors",
  },
};

function singleParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

async function DoctorsDirectoryContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawMaxPrice = singleParam(params.maxPriceUsd);
  const parsedMaxPrice = rawMaxPrice ? Number(rawMaxPrice) : undefined;

  const { items, dbConnected, facets } = await getDoctorsDirectory({
    q: singleParam(params.q),
    specialty: singleParam(params.specialty),
    city: singleParam(params.city),
    language: singleParam(params.language),
    accreditation: singleParam(params.accreditation),
    maxPriceUsd:
      parsedMaxPrice !== undefined && Number.isFinite(parsedMaxPrice)
        ? parsedMaxPrice
        : undefined,
  });

  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />}>
        <DoctorDirectoryFilters
          specialties={facets.specialties}
          cities={facets.cities}
          languages={facets.languages}
          resultCount={items.length}
        />
      </Suspense>

      {!dbConnected ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="text-base font-semibold">Database not connected</h2>
              <p className="mt-1 text-sm text-amber-900/90">
                Verified surgeon listings will appear here once PostgreSQL is
                running and seeded. Configure <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">DATABASE_URL</code> in{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env</code>, then run{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">npx prisma migrate deploy &amp;&amp; npx prisma db seed</code>.
              </p>
            </div>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            No verified surgeons match these filters
          </p>
          <p className="mt-1.5 text-sm text-slate-600">
            Try clearing a filter or broadening your package budget.
          </p>
          <Link
            href="/doctors"
            className="mt-4 inline-flex items-center rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800"
          >
            View all doctors
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            Showing <span className="font-semibold text-slate-900">{items.length}</span>{" "}
            verified {items.length === 1 ? "surgeon" : "surgeons"}
          </p>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((doctor) => {
              const primaryHospital =
                doctor.hospitals.find((h) => h.isPrimary) ?? doctor.hospitals[0];

              return (
                <article
                  key={doctor.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start gap-4">
                    <DoctorAvatar
                      fullName={doctor.fullName}
                      storageKey={doctor.primaryAvatar?.storageKey}
                      altText={doctor.primaryAvatar?.altText ?? doctor.fullName}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/15">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {doctor.hasFrcsOrFacs ? "NMC · FRCS/FACS" : "NMC Verified"}
                        </span>
                      </div>
                      <h2 className="mt-1.5 truncate text-lg font-semibold text-slate-900">
                        {doctor.fullName}
                      </h2>
                      <p className="text-sm font-medium text-teal-700">
                        {doctor.primarySpecialty}
                        {doctor.yearsExperience ? ` · ${doctor.yearsExperience} yrs` : ""}
                      </p>
                    </div>
                  </div>

                  {doctor.title && (
                    <p className="mt-3 line-clamp-2 text-sm text-slate-600">
                      {doctor.title}
                    </p>
                  )}

                  {primaryHospital && (
                    <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
                      <div className="flex items-start gap-2">
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                        <div className="min-w-0">
                          <Link
                            href={`/hospitals/${primaryHospital.slug}`}
                            className="font-medium text-slate-900 hover:text-teal-700"
                          >
                            {primaryHospital.name}
                          </Link>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {primaryHospital.city}, India
                            </span>
                            {primaryHospital.jciAccredited && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
                                JCI
                              </span>
                            )}
                            {primaryHospital.nabhAccredited && (
                              <span className="rounded bg-sky-100 px-1.5 py-0.5 font-semibold text-sky-800">
                                NABH
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 space-y-2 text-sm text-slate-700">
                    {doctor.topProcedure && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-600">
                          <Activity className="h-4 w-4 shrink-0 text-teal-700" />
                          <span className="truncate">
                            {doctor.topProcedure.procedureName}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold text-slate-900">
                          {doctor.topProcedure.totalPerformed.toLocaleString()}+
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-600">
                        <Award className="h-4 w-4 shrink-0 text-teal-700" />
                        <span>Package estimate</span>
                      </span>
                      <span className="font-semibold text-slate-900">
                        {doctor.packagePriceRange
                          ? `${formatUsd(doctor.packagePriceRange.minUsd)} – ${formatUsd(doctor.packagePriceRange.maxUsd)}`
                          : "On request"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-600">
                        <Globe className="h-4 w-4 shrink-0 text-slate-400" />
                        <span>
                          {doctor.languagesSpoken
                            .slice(0, 3)
                            .map(formatLanguage)
                            .join(", ")}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        {doctor.avgRating.toFixed(1)}
                        <span className="text-xs font-normal text-slate-500">
                          ({doctor.reviewCount})
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-100">
                    <Link
                      href={`/doctors/${doctor.slug}`}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                    >
                      View Full Dossier
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function DoctorsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Verified Specialists & Surgeons Directory",
    url: `${baseUrl}/doctors`,
    description:
      "Browse verified Indian specialists by specialty, city, language, JCI/NABH accreditation, audited surgical volume, and transparent USD package range.",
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
    ],
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <section className="relative mb-8 overflow-hidden rounded-3xl bg-slate-900 shadow-sm">
        <Image
          src="/images/about-hospital.jpg"
          alt="Verified specialist doctors collaborating inside a modern hospital corridor"
          fill
          priority
          sizes="(max-width: 1280px) 100vw, 1216px"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-teal-950/75 to-slate-950/45"
        />
        <div className="relative max-w-3xl px-6 py-10 sm:px-10 sm:py-12">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">
            Verified Specialist Directory
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Compare NMC &amp; JCI/NABH Verified Surgeons
          </h1>
          <p className="mt-2 text-base text-slate-200">
            Inspect full credential timelines, audited procedure volumes, and
            transparent hospital package ranges before booking a video
            consultation.
          </p>
        </div>
      </section>

      <Suspense fallback={<DoctorsDirectorySkeleton />}>
        <DoctorsDirectoryContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
