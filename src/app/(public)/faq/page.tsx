import { ArrowRight, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { GENERAL_FAQS } from "@/lib/treatments";

export const metadata: Metadata = {
  title: "FAQ — Verification, Payments, Visas & Care Journey",
  description:
    "Clear answers about CareMedTrips surgeon verification, direct hospital payments, Indian e-Medical Visas (VIL), indicative USD costs, languages, and post-op follow-up care.",
  alternates: {
    canonical: "/faq",
  },
  openGraph: {
    type: "website",
    siteName: "CareMedTrips",
    locale: "en_US",
    title: "FAQ — Verification, Payments, Visas & Care Journey | CareMedTrips",
    description:
      "Clear answers about surgeon verification, direct hospital payments, e-Medical Visas (VIL), and post-operative follow-ups in India.",
    url: "/faq",
  },
};

export default function FaqPage() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: GENERAL_FAQS.map((faq) => ({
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
      { "@type": "ListItem", position: 2, name: "FAQ", item: `${baseUrl}/faq` },
    ],
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLd data={faqJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <section className="relative overflow-hidden rounded-3xl bg-slate-900 shadow-sm">
        <Image
          src="/images/hero-caremedtrips.jpg"
          alt="Sunlit hospital lobby and international patient concierge lounge"
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 896px"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-teal-950/75 to-slate-950/45"
        />
        <div className="relative px-6 py-10 sm:px-10 sm:py-14">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-inset ring-white/25 backdrop-blur-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
            Trust &amp; Transparency
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-200">
            Everything international patients ask about surgeon vetting, direct
            hospital payments, Indian Medical Visas, and post-treatment
            recovery.
          </p>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="divide-y divide-slate-100">
          {GENERAL_FAQS.map((faq) => (
            <article key={faq.question} className="py-5 first:pt-0 last:pb-0">
              <h2 className="text-lg font-semibold text-slate-900">
                {faq.question}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                {faq.answer}
              </p>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50/70 p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Ready to compare verified specialists?
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Browse NMC &amp; JCI/NABH verified doctors or explore indicative
            treatment cost guides.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/treatments"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:border-teal-600 hover:text-teal-700"
          >
            Treatments
          </Link>
          <Link
            href="/doctors"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Browse Doctors
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
