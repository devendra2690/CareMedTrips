import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Globe2,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "About Us — CareMedTrips",
  description:
    "Learn how CareMedTrips connects international patients with NMC & FRCS verified surgeons and JCI/NABH accredited hospitals in India through transparent care coordination.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    type: "website",
    siteName: "CareMedTrips",
    locale: "en_US",
    title: "About Us | CareMedTrips",
    description:
      "Our mission, verification standards, direct-hospital-payment model, and end-to-end care coordination for medical travel to India.",
    url: "/about",
  },
};

const PRINCIPLES = [
  {
    icon: ShieldCheck,
    title: "Verification Before Visibility",
    description:
      "Every surgeon and hospital starts unverified and remains hidden from the public directory until our team reviews medical council registrations (such as NMC), fellowships, and institutional accreditations (JCI, NABH, NABL).",
  },
  {
    icon: Wallet,
    title: "Direct Hospital Payments",
    description:
      "Patients pay surgical deposits and hospital invoices directly to the accredited partner hospital under an itemized written quote—never to an individual coordinator.",
  },
  {
    icon: ClipboardCheck,
    title: "Clinical Privacy by Design",
    description:
      "Scans, medical reports, and clinical messages live in a role-scoped vault. Travel partners only see logistics details, and referral partners never see raw medical files.",
  },
  {
    icon: Globe2,
    title: "Calm End-to-End Coordination",
    description:
      "From pre-travel video consultations and Visa Invitation Letters (VIL) to airport pickup, recovery stays, and post-operative follow-up reminders, every milestone lives in one portal.",
  },
];

export default function AboutPage() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const aboutJsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "About CareMedTrips",
    url: `${baseUrl}/about`,
    description:
      "CareMedTrips is a medical tourism coordination platform helping international patients research verified Indian surgeons, compare accredited hospitals, and coordinate care end-to-end.",
    mainEntity: {
      "@type": "MedicalOrganization",
      name: "CareMedTrips",
      url: baseUrl,
      areaServed: "Worldwide",
    },
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "About Us",
        item: `${baseUrl}/about`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLd data={aboutJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 shadow-sm">
        <Image
          src="/images/about-hospital.jpg"
          alt="Specialist doctors consulting together inside a bright modern hospital corridor"
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 1024px"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-teal-950/75 to-slate-950/45"
        />
        <div className="relative px-6 py-12 sm:px-10 sm:py-16">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-inset ring-white/25 backdrop-blur-sm">
            <Building2 className="h-3.5 w-3.5 text-teal-300" />
            About CareMedTrips
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Making cross-border medical care transparent, verified, and calm
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-200">
            Traveling abroad for surgery shouldn&apos;t mean relying on opaque
            brokers or unverified WhatsApp quotes. CareMedTrips gives
            international patients open access to vetted Indian surgeons,
            accredited hospitals, indicative USD cost ranges, and a single
            workspace connecting consultation, visas, travel, and post-operative
            follow-up.
          </p>
        </div>
      </section>

      {/* Core Principles */}
      <section className="mt-10">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          How we work
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Transparency & Business Model */}
      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold text-slate-900">
          Our role &amp; how we are funded
        </h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          <p>
            CareMedTrips is a technology and care-coordination platform—not a
            hospital, clinic, or medical provider. All clinical evaluations,
            surgical recommendations, procedures, and medical clearances are
            provided directly by licensed physicians and partner hospitals.
          </p>
          <p>
            Patients do not pay CareMedTrips for surgical deposits or hospital
            bills. Our operations are supported by formal facilitation
            agreements with partner hospitals when an international patient
            chooses to proceed with treatment there, while keeping written
            hospital quotes transparent and itemized.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3 text-xs font-medium">
          <Link
            href="/privacy"
            className="text-teal-700 underline underline-offset-4 hover:text-teal-800"
          >
            Read our Privacy Policy
          </Link>
          <Link
            href="/terms"
            className="text-teal-700 underline underline-offset-4 hover:text-teal-800"
          >
            Read our Terms &amp; Conditions
          </Link>
          <Link
            href="/faq"
            className="text-teal-700 underline underline-offset-4 hover:text-teal-800"
          >
            Browse Frequently Asked Questions
          </Link>
        </div>
      </section>

      {/* Contact / CTA */}
      <section className="mt-10 flex flex-col items-start justify-between gap-5 rounded-3xl bg-gradient-to-r from-slate-900 to-teal-900 p-8 text-white sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Have questions about a hospital or surgeon?
          </h2>
          <p className="mt-1.5 text-sm text-teal-100">
            Reach our coordination team at{" "}
            <a
              href="mailto:info@caremedtrips.com"
              className="font-semibold text-white underline underline-offset-4"
            >
              info@caremedtrips.com
            </a>{" "}
            or{" "}
            <a
              href="tel:+917588041891"
              className="whitespace-nowrap font-semibold text-white underline underline-offset-4"
            >
              +91-7588041891
            </a>
            , or explore verified dossiers openly.
          </p>
        </div>
        <Link
          href="/doctors"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-teal-50"
        >
          Find Doctors
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    </main>
  );
}
