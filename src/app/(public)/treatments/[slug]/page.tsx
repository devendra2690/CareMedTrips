import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Plane,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { TREATMENT_GUIDES, getTreatmentBySlug } from "@/lib/treatments";

export function generateStaticParams() {
  return TREATMENT_GUIDES.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const treatment = getTreatmentBySlug(slug);
  if (!treatment) {
    return { title: "Treatment Guide Not Found" };
  }
  return {
    title: `${treatment.title} — Costs, Stay & Recovery`,
    description: `${treatment.summary} Indicative cost: ${treatment.priceRangeUsd} USD. Hospital stay: ${treatment.hospitalStayDays}.`,
    alternates: {
      canonical: `/treatments/${treatment.slug}`,
    },
    openGraph: {
      type: "article",
      siteName: "CareMedTrips",
      locale: "en_US",
      title: `${treatment.title} | CareMedTrips`,
      description: `${treatment.summary} Indicative cost: ${treatment.priceRangeUsd} USD.`,
      url: `/treatments/${treatment.slug}`,
      images: [{ url: treatment.imageUrl, width: 1200, height: 675, alt: treatment.imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${treatment.title} | CareMedTrips`,
      description: `${treatment.summary} Indicative cost: ${treatment.priceRangeUsd} USD.`,
      images: [treatment.imageUrl],
    },
  };
}

export default async function TreatmentDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const treatment = getTreatmentBySlug(slug);
  if (!treatment) {
    notFound();
  }

  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const procedureJsonLd = {
    "@context": "https://schema.org",
    "@type": "MedicalProcedure",
    name: treatment.title,
    url: `${baseUrl}/treatments/${treatment.slug}`,
    image: `${baseUrl}${treatment.imageUrl}`,
    description: treatment.summary,
    procedureType: treatment.specialty,
    howPerformed: treatment.overview.join(" "),
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: treatment.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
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
      {
        "@type": "ListItem",
        position: 3,
        name: treatment.shortTitle,
        item: `${baseUrl}/treatments/${treatment.slug}`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLd data={procedureJsonLd} />
      <JsonLd data={faqJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <Link
        href="/treatments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-700"
      >
        <ArrowLeft className="h-4 w-4" />
        All Treatments &amp; Cost Guides
      </Link>

      {/* Hero with Photo Banner */}
      <section className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative h-64 w-full overflow-hidden bg-slate-900 sm:h-80">
          <Image
            src={treatment.imageUrl}
            alt={treatment.imageAlt}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 1024px"
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-teal-950/55 to-slate-950/25"
          />
          <div className="relative flex h-full flex-col justify-end p-6 sm:p-8">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-inset ring-white/25 backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
              {treatment.specialty} · JCI &amp; NABH Partner Hospitals
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {treatment.title}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200 sm:text-base">
              {treatment.summary}
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {/* Key Facts */}
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-teal-50/70 p-4 ring-1 ring-inset ring-teal-700/15">
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-teal-800">
                <Wallet className="h-3.5 w-3.5" />
                Indicative Cost (USD)
              </dt>
              <dd className="mt-1 text-xl font-bold text-slate-900">
                {treatment.priceRangeUsd}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                Hospital Stay
              </dt>
              <dd className="mt-1 text-xl font-bold text-slate-900">
                {treatment.hospitalStayDays}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-inset ring-slate-200">
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Plane className="h-3.5 w-3.5" />
                Recommended Trip
              </dt>
              <dd className="mt-1 text-xl font-bold text-slate-900">
                {treatment.totalTripDays}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            {treatment.typicalSavingsNote}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/doctors?specialty=${encodeURIComponent(treatment.specialty)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              Compare {treatment.specialty} Surgeons
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/faq"
              className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
            >
              Visa &amp; Payment FAQ
            </Link>
          </div>
        </div>
      </section>

      {/* Overview */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold text-slate-900">Overview</h2>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700 sm:text-base">
          {treatment.overview.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </div>
      </section>

      {/* Included & Documents */}
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">
            What Written Hospital Quotes Typically Include
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
            {treatment.includedInQuotes.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">
            Documents Recommended Before Video Consult
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
            {treatment.recommendedDocuments.map((doc) => (
              <li key={doc} className="flex items-start gap-2.5">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <span>{doc}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* FAQs */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold text-slate-900">
          Frequently Asked Questions
        </h2>
        <div className="mt-5 divide-y divide-slate-100">
          {treatment.faqs.map((faq) => (
            <div key={faq.question} className="py-4 first:pt-0 last:pb-0">
              <h3 className="text-base font-semibold text-slate-900">
                {faq.question}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-6 text-xs text-slate-500">
        Medical disclaimer: Information on this page is for general planning
        purposes only and does not replace consultation with a licensed
        physician.
      </p>
    </main>
  );
}
