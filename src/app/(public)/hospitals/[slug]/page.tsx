import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CheckCircle2,
  Database,
  Droplets,
  ExternalLink,
  Globe,
  MapPin,
  Phone,
  ShieldCheck,
  Siren,
  Star,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  formatLanguage,
  formatLinkCategory,
  formatPublishedDate,
  formatUsd,
  getInitials,
} from "@/components/public/format";
import { TrackProfileView } from "@/components/tracking/TrackEvent";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageLoader } from "@/components/ui/PageLoader";
import { getHospitalProfileBySlug } from "@/lib/queries/public";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { hospital, dbConnected } = await getHospitalProfileBySlug(slug);
  const canonicalPath = `/hospitals/${slug}`;

  if (!dbConnected || !hospital) {
    return {
      title: "Accredited Partner Hospital",
      description:
        "Explore JCI & NABH accredited Indian partner hospitals with dedicated international patient wings, transparent packages, and verified specialists.",
      alternates: { canonical: canonicalPath },
    };
  }

  const accreditations = [
    hospital.jciAccredited ? "JCI" : null,
    hospital.nabhAccredited ? "NABH" : null,
    hospital.nablLabAccredited ? "NABL" : null,
  ].filter((value): value is string => value !== null);

  const accredSuffix =
    accreditations.length > 0 ? ` (${accreditations.join(", ")})` : "";
  const accredPhrase =
    accreditations.length > 0
      ? `${accreditations.join(" & ")}-accredited `
      : "";
  const title = `${hospital.name} — ${hospital.city}${accredSuffix}`;
  const description = `${hospital.name} is a ${accredPhrase}partner hospital in ${hospital.city}, ${hospital.state}, India. View affiliated specialists, facilities, treatment packages, and verified patient reviews.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/hospitals/${hospital.slug}`,
    },
    openGraph: {
      type: "website",
      siteName: "CareMedTrips",
      locale: "en_US",
      title: `${title} | CareMedTrips`,
      description,
      url: `/hospitals/${hospital.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | CareMedTrips`,
      description,
    },
  };
}

async function HospitalProfileContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { hospital, dbConnected } = await getHospitalProfileBySlug(slug);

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
              to inspect <code className="font-mono text-xs">{slug}</code>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!hospital) {
    notFound();
  }

  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const hospitalReviewCount = hospital.reviews.length;
  const hospitalAvgRating =
    hospitalReviewCount > 0
      ? hospital.reviews.reduce((sum, r) => sum + r.rating, 0) /
        hospitalReviewCount
      : 0;
  const hospitalJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Hospital",
    name: hospital.name,
    url: `${baseUrl}/hospitals/${hospital.slug}`,
    ...(hospital.summary ? { description: hospital.summary } : {}),
    ...(hospital.intlDeskPhoneE164
      ? { telephone: hospital.intlDeskPhoneE164 }
      : {}),
    address: {
      "@type": "PostalAddress",
      ...(hospital.addressLine ? { streetAddress: hospital.addressLine } : {}),
      addressLocality: hospital.city,
      addressRegion: hospital.state,
      ...(hospital.postalCode ? { postalCode: hospital.postalCode } : {}),
      addressCountry: "IN",
    },
    ...(hospitalReviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(hospitalAvgRating.toFixed(2)),
            reviewCount: hospitalReviewCount,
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
        name: "Hospitals",
        item: `${baseUrl}/doctors`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: hospital.name,
        item: `${baseUrl}/hospitals/${hospital.slug}`,
      },
    ],
  };

  return (
    <div className="space-y-8">
      <JsonLd data={hospitalJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <TrackProfileView entityType="HOSPITAL" entityId={hospital.id} />

      {/* Hospital Hero */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/20">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Partner Hospital
          </span>
          {hospital.jciAccredited && (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              JCI Accredited
            </span>
          )}
          {hospital.nabhAccredited && (
            <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">
              NABH Accredited
            </span>
          )}
          {hospital.nablLabAccredited && (
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800">
              NABL Lab
            </span>
          )}
        </div>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
          {hospital.name}
        </h1>
        <p className="mt-1.5 inline-flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <MapPin className="h-4 w-4 text-slate-400" />
          <span>
            {[hospital.addressLine, hospital.city, hospital.state, hospital.postalCode]
              .filter(Boolean)
              .join(", ")}
          </span>
          {hospital.establishedYear && (
            <span>· Est. {hospital.establishedYear}</span>
          )}
        </p>

        {hospital.summary && (
          <p className="mt-4 max-w-4xl text-base leading-relaxed text-slate-700">
            {hospital.summary}
          </p>
        )}

        {(hospital.intlDeskPhoneE164 || hospital.emergencyPhoneE164) && (
          <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-sm text-slate-700">
            {hospital.intlDeskPhoneE164 && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-teal-700" />
                Intl. Desk:{" "}
                <span className="font-mono font-medium">
                  {hospital.intlDeskPhoneE164}
                </span>
              </span>
            )}
            {hospital.emergencyPhoneE164 && (
              <span className="inline-flex items-center gap-1.5">
                <Siren className="h-4 w-4 text-rose-600" />
                24×7 ER:{" "}
                <span className="font-mono font-medium">
                  {hospital.emergencyPhoneE164}
                </span>
              </span>
            )}
          </div>
        )}
      </section>

      {/* Infrastructure Specs */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <BedDouble className="h-5 w-5 text-teal-700" />
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {hospital.totalBeds ?? "—"}
          </p>
          <p className="text-xs font-medium text-slate-500">Total Beds</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <BedDouble className="h-5 w-5 text-sky-700" />
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {hospital.icuBeds ?? "—"}
          </p>
          <p className="text-xs font-medium text-slate-500">ICU Beds</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <Droplets className="h-5 w-5 text-rose-600" />
          <p className="mt-3 text-lg font-bold text-slate-900">
            {hospital.hasDedicatedBloodBank ? "On-site" : "Partner"}
          </p>
          <p className="text-xs font-medium text-slate-500">Blood Bank</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <Siren className="h-5 w-5 text-amber-600" />
          <p className="mt-3 text-lg font-bold text-slate-900">
            {hospital.has24x7Emergency ? "24×7" : "Standard"}
          </p>
          <p className="text-xs font-medium text-slate-500">Emergency Unit</p>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-1">
          <Globe className="h-5 w-5 text-teal-700" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            {hospital.languagesSupported.map(formatLanguage).join(", ")}
          </p>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Languages Supported
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          {/* Affiliated Verified Doctors */}
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">
              Affiliated Verified Surgeons
            </h2>
            {hospital.doctors.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                No verified surgeons linked yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {hospital.doctors.map((doctor) => (
                  <article
                    key={doctor.id}
                    className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-slate-800 text-sm font-semibold text-white">
                        {getInitials(doctor.fullName)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-slate-900">
                          {doctor.fullName}
                        </h3>
                        <p className="text-xs font-medium text-teal-700">
                          {doctor.primarySpecialty}
                          {doctor.yearsExperience
                            ? ` · ${doctor.yearsExperience} yrs`
                            : ""}
                        </p>
                        {doctor.roleTitle && (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {doctor.roleTitle}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-slate-800">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        {doctor.avgRating.toFixed(1)}
                        <span className="text-xs font-normal text-slate-500">
                          ({doctor.reviewCount})
                        </span>
                      </span>
                      <Link
                        href={`/doctors/${doctor.slug}`}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:text-teal-800"
                      >
                        View Dossier
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Published Patient Reviews */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 text-xl font-semibold text-slate-900">
              Published Patient Reviews
            </h2>
            {hospital.reviews.length === 0 ? (
              <p className="text-sm text-slate-500">
                No published reviews yet for this hospital.
              </p>
            ) : (
              <div className="space-y-5 divide-y divide-slate-100">
                {hospital.reviews.map((review) => (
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
                    {review.procedureName && (
                      <p className="mt-2 text-xs text-slate-500">
                        Procedure: {review.procedureName}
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
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Treatment Packages
            </h2>
            {hospital.packages.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                Custom quotes available after specialist review.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {hospital.packages.map((pkg) => (
                  <li
                    key={pkg.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                  >
                    <p className="text-sm font-semibold text-slate-900">
                      {pkg.title}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-teal-700">
                      {formatUsd(pkg.priceMinUsd)} – {formatUsd(pkg.priceMaxUsd)}
                    </p>
                    <Link
                      href={`/doctors/${pkg.doctorSlug}`}
                      className="mt-1 inline-block text-xs font-medium text-slate-600 hover:text-teal-700"
                    >
                      with {pkg.doctorName} →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Verified Links
            </h2>
            {hospital.externalLinks.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No external links listed.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {hospital.externalLinks.map((link) => (
                  <li key={link.id}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800 transition-colors hover:border-teal-600 hover:bg-teal-50/40"
                    >
                      <span className="truncate font-medium">
                        {link.label ?? formatLinkCategory(link.category)}
                      </span>
                      <ExternalLink className="h-4 w-4 shrink-0 text-teal-700" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function HospitalSkeleton() {
  return <PageLoader label="Loading hospital profile…" minHeight="min-h-[380px]" />;
}

export default function HospitalProfilePage({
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

      <Suspense fallback={<HospitalSkeleton />}>
        <HospitalProfileContent params={params} />
      </Suspense>
    </main>
  );
}
