import { ArrowRight, Clock, ShieldCheck, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { TREATMENT_GUIDES } from "@/lib/treatments";

export const metadata: Metadata = {
  title: "Treatments & Indicative Costs in India",
  description:
    "Compare indicative USD package ranges, hospital stay durations, and travel timelines for knee replacement, hip replacement, CABG, spine surgery, liver transplant, and IVF in India.",
  alternates: {
    canonical: "/treatments",
  },
  openGraph: {
    type: "website",
    siteName: "CareMedTrips",
    locale: "en_US",
    title: "Treatments & Indicative Costs in India | CareMedTrips",
    description:
      "Compare indicative USD package ranges, hospital stays, and recovery timelines at JCI & NABH accredited hospitals in India.",
    url: "/treatments",
  },
};

export default function TreatmentsPage() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Treatments & Indicative Costs in India",
    url: `${baseUrl}/treatments`,
    description:
      "Transparent comparison of major medical procedures in India with indicative USD cost bands, hospital stays, and recommended travel duration.",
    hasPart: TREATMENT_GUIDES.map((t) => ({
      "@type": "MedicalWebPage",
      name: t.title,
      url: `${baseUrl}/treatments/${t.slug}`,
      description: t.summary,
    })),
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Treatments",
        item: `${baseUrl}/treatments`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      {/* Photo Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 shadow-sm">
        <Image
          src="/images/hero-caremedtrips.jpg"
          alt="Modern JCI and NABH accredited hospital concierge lounge in India"
          fill
          priority
          sizes="(max-width: 1280px) 100vw, 1216px"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-teal-950/75 to-slate-950/45"
        />
        <div className="relative max-w-3xl px-6 py-12 sm:px-10 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">
            Procedure &amp; Cost Guides
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Treatments &amp; Indicative Costs in India
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-200">
            Indicative USD package bands, inpatient durations, and total trip
            timelines at JCI &amp; NABH accredited partner hospitals. Final
            written quotes are issued directly by the hospital after surgeon
            review of your reports.
          </p>
        </div>
      </section>

      {/* Summary comparison table (great for both users & AI search citations) */}
      <section className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3.5">Procedure</th>
              <th className="px-5 py-3.5">Specialty</th>
              <th className="px-5 py-3.5">Indicative Cost (USD)</th>
              <th className="px-5 py-3.5">Hospital Stay</th>
              <th className="px-5 py-3.5">Total Trip</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {TREATMENT_GUIDES.map((t) => (
              <tr key={t.slug} className="hover:bg-slate-50/70">
                <td className="px-5 py-3.5 font-semibold text-slate-900">
                  <Link
                    href={`/treatments/${t.slug}`}
                    className="hover:text-teal-700"
                  >
                    {t.shortTitle}
                  </Link>
                </td>
                <td className="px-5 py-3.5 text-slate-600">{t.specialty}</td>
                <td className="px-5 py-3.5 font-medium text-teal-800">
                  {t.priceRangeUsd}
                </td>
                <td className="px-5 py-3.5 text-slate-700">
                  {t.hospitalStayDays}
                </td>
                <td className="px-5 py-3.5 text-slate-700">{t.totalTripDays}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Guide cards */}
      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {TREATMENT_GUIDES.map((t) => (
          <article
            key={t.slug}
            className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="relative h-48 w-full overflow-hidden bg-slate-100">
              <Image
                src={t.imageUrl}
                alt={t.imageAlt}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 400px"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent"
              />
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-teal-800 shadow-xs">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t.specialty}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-6">
              <h2 className="text-xl font-semibold text-slate-900">
                {t.title}
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                {t.summary}
              </p>
              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Wallet className="h-3.5 w-3.5 text-teal-700" />
                  <span>
                    Indicative:{" "}
                    <strong className="text-slate-900">
                      {t.priceRangeUsd}
                    </strong>{" "}
                    USD
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-teal-700" />
                  <span>
                    Stay: {t.hospitalStayDays} · Trip: {t.totalTripDays}
                  </span>
                </div>
              </div>
              <Link
                href={`/treatments/${t.slug}`}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
              >
                Read Guide
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      <p className="mt-8 text-xs leading-relaxed text-slate-500">
        Disclaimer: Cost ranges are informational estimates for comparison and
        are not binding quotes or medical advice. Exact pricing, implant
        specifications, and clinical eligibility are confirmed directly by the
        operating surgeon and accredited hospital after reviewing your medical
        reports.
      </p>
    </main>
  );
}
