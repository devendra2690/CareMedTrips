import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import {
  type CategorizedFaq,
  type FaqCategoryKey,
  FaqInteractiveClient,
} from "@/components/public/FaqInteractiveClient";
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

const FAQ_CATEGORIES: Record<number, Exclude<FaqCategoryKey, "ALL">> = {
  0: "VETTING",
  1: "VETTING",
  2: "PRICING",
  3: "VISA",
  4: "PRICING",
  5: "CARE",
  6: "CARE",
  7: "CARE",
};

export default function FaqPage() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const categorizedItems: CategorizedFaq[] = GENERAL_FAQS.map((faq, idx) => ({
    ...faq,
    category: FAQ_CATEGORIES[idx] ?? "VETTING",
  }));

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
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLd data={faqJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      {/* Photo Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 shadow-sm">
        <Image
          src="/images/hero-caremedtrips.jpg"
          alt="Sunlit hospital lobby and international patient concierge lounge"
          fill
          priority
          sizes="(max-width: 1152px) 100vw, 1088px"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-teal-950/75 to-slate-950/45"
        />
        <div className="relative px-6 py-12 sm:px-10 sm:py-16">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-inset ring-white/25 backdrop-blur-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
            Trust &amp; Transparency
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-200">
            Clear answers on surgeon vetting, direct hospital payments, Indian
            Medical Visas (VIL), indicative costs, and post-treatment recovery.
          </p>
        </div>
      </section>

      <FaqInteractiveClient items={categorizedItems} />
    </main>
  );
}
