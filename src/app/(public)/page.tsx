import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Handshake,
  Plane,
  Search,
  ShieldCheck,
  Stethoscope,
  Video,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { MEDICAL_SPECIALTIES } from "@/lib/specialties";
import { TREATMENT_GUIDES } from "@/lib/treatments";

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Verified NMC & FRCS Surgeons",
    description:
      "Every surgeon dossier includes verified council registrations, fellowships, audited procedure volumes, and external registry links.",
  },
  {
    icon: Building2,
    title: "Direct Hospital Payment",
    description:
      "Settle treatment deposits directly with JCI & NABH accredited partner hospitals with transparent package inclusions and exclusions.",
  },
  {
    icon: Plane,
    title: "End-to-End Visa & Travel",
    description:
      "From Visa Invitation Letters (VIL) and medical document vaults to airport pickup, recovery hotels, and post-discharge follow-ups.",
  },
];

const JOURNEY_STEPS = [
  {
    step: "01",
    icon: Search,
    title: "Vet surgeons & hospitals openly",
    description:
      "Browse credentials, audited surgical volumes, accreditations, and indicative USD package ranges—no account required.",
  },
  {
    step: "02",
    icon: Video,
    title: "Consult directly on video",
    description:
      "Share scans in the encrypted document vault and speak with your surgeon to confirm clinical fit and a written hospital quote.",
  },
  {
    step: "03",
    icon: ClipboardCheck,
    title: "Travel & recover with full support",
    description:
      "Receive your Visa Invitation Letter, coordinated travel logistics, inpatient care tracking, and scheduled post-op follow-ups.",
  },
];

export default function HomePage() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "MedicalOrganization",
    name: "CareMedTrips",
    url: baseUrl,
    logo: `${baseUrl}/apple-icon`,
    email: "info@caremedtrips.com",
    telephone: "+91-7588041891",
    description:
      "End-to-end medical tourism coordination connecting international patients with verified NMC & FRCS surgeons and JCI & NABH accredited hospitals in India.",
    areaServed: "Worldwide",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "info@caremedtrips.com",
      telephone: "+91-7588041891",
      availableLanguage: ["English", "Hindi"],
    },
    medicalSpecialty: [
      "Orthopedic",
      "Cardiovascular",
      "Oncologic",
      "Neurologic",
    ],
  };
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "CareMedTrips",
    url: baseUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${baseUrl}/doctors?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <main>
      <JsonLd data={organizationJsonLd} />
      <JsonLd data={websiteJsonLd} />
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-slate-900">
        <Image
          src="/images/hero-caremedtrips.jpg"
          alt="Sunlit modern accredited hospital lobby and international patient concierge lounge in India"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-teal-950/70 to-slate-950/85"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-teal-100 ring-1 ring-inset ring-white/25 backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
              JCI &amp; NABH Accredited Indian Hospitals
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Trusted Surgical Care in India,{" "}
              <span className="text-teal-300">Verified Before You Fly</span>
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-200">
              Compare vetted specialists by audited procedure volume, medical
              credentials, and transparent hospital packages—then coordinate your
              consultation, visa, and travel in one place.
            </p>

            {/* Quick Search Bar routing to /doctors */}
            <form
              action="/doctors"
              method="GET"
              className="mx-auto mt-8 flex max-w-2xl flex-col gap-2.5 rounded-2xl border border-white/20 bg-white p-2.5 shadow-xl sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  name="q"
                  placeholder="Search surgeon, procedure, or city (e.g. Knee, CABG)…"
                  className="w-full rounded-xl bg-transparent py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <select
                name="specialty"
                defaultValue=""
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-teal-600 focus:outline-none sm:w-52"
              >
                <option value="">All specialties</option>
                {MEDICAL_SPECIALTIES.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
              >
                Search
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-200">
              <span>Popular searches:</span>
              <Link
                href="/doctors?q=Knee"
                className="font-medium text-white underline decoration-teal-300/60 underline-offset-4 hover:text-teal-200"
              >
                Robotic Knee Replacement
              </Link>
              <Link
                href="/doctors?q=CABG"
                className="font-medium text-white underline decoration-teal-300/60 underline-offset-4 hover:text-teal-200"
              >
                Off-Pump CABG
              </Link>
              <Link
                href="/doctors?city=Mumbai"
                className="font-medium text-white underline decoration-teal-300/60 underline-offset-4 hover:text-teal-200"
              >
                Mumbai
              </Link>
              <Link
                href="/doctors?city=Chennai"
                className="font-medium text-white underline decoration-teal-300/60 underline-offset-4 hover:text-teal-200"
              >
                Chennai
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {TRUST_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-lg font-semibold text-slate-900">
                  {pillar.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3-Step Patient Journey */}
      <section
        id="how-it-works"
        className="border-y border-slate-200 bg-white py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
              How It Works
            </p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
              Three calm steps from research to recovery
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {JOURNEY_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold tracking-widest text-teal-700">
                      STEP {item.step}
                    </span>
                    <Icon className="h-5 w-5 text-slate-500" />
                  </div>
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
        </div>
      </section>

      {/* Popular Treatment Cost Guides */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
              Transparent Cost Guides
            </p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
              Popular treatments &amp; indicative USD ranges
            </h2>
          </div>
          <Link
            href="/treatments"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            Compare all procedures
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TREATMENT_GUIDES.map((t) => (
            <Link
              key={t.slug}
              href={`/treatments/${t.slug}`}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:border-teal-300 hover:shadow-md"
            >
              <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                <Image
                  src={t.imageUrl}
                  alt={t.imageAlt}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent"
                />
                <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 shadow-xs">
                  {t.specialty}
                </span>
              </div>
              <div className="p-5">
                <h3 className="text-base font-semibold text-slate-900 group-hover:text-teal-800">
                  {t.shortTitle} in India
                </h3>
                <p className="mt-2 text-lg font-bold text-slate-900">
                  {t.priceRangeUsd}{" "}
                  <span className="text-xs font-medium text-slate-500">USD</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Stay: {t.hospitalStayDays} · Trip: {t.totalTripDays}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Partner With CareMedTrips */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="relative h-56 w-full overflow-hidden bg-slate-900 sm:h-64">
            <Image
              src="/images/partner-network.jpg"
              alt="Contemporary multi-specialty accredited hospital campus in India at golden hour"
              fill
              sizes="(max-width: 1280px) 100vw, 1216px"
              className="object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-teal-950/65 to-slate-950/35"
            />
            <div className="relative flex h-full flex-col justify-end p-6 sm:p-10">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">
                    Grow With Us
                  </p>
                  <h2 className="mt-1 text-3xl font-bold tracking-tight text-white">
                    Partner with CareMedTrips
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-200 sm:text-base">
                    Join our verified network to serve international patients
                    with dedicated portals, direct hospital billing, and
                    transparent referral tracking.
                  </p>
                </div>
                <Link
                  href="/partners"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-teal-50"
                >
                  View all options
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 p-6 sm:p-10 md:grid-cols-3">
            <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-700/15">
                <Building2 className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                Hospitals
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                Receive pre-screened international cases, issue quotes &amp; VIL
                letters from your International Desk portal, and collect
                deposits directly.
              </p>
              <Link
                href="/partners?type=HOSPITAL"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800"
              >
                Partner as a Hospital
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-700/15">
                <Stethoscope className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                Doctors &amp; Surgeons
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                Showcase a verified NMC / FRCS dossier—whether affiliated with
                partner hospitals or independent—and manage video consults and
                OT leave effortlessly.
              </p>
              <Link
                href="/partners?type=DOCTOR"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800"
              >
                Apply as a Doctor
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-700/15">
                <Handshake className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                Referral &amp; Travel Partners
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                Refer patients with a 9-month attributed link or coordinate
                flights, airport pickup, and recovery hotels inside a
                privacy-safe partner portal.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
                <Link
                  href="/partners?type=REFERRAL_AGENT"
                  className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800"
                >
                  Referral Partner
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/partners?type=TRAVEL_PARTNER"
                  className="inline-flex items-center gap-1 text-slate-700 hover:text-teal-700"
                >
                  Travel Partner
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-r from-slate-900 to-teal-900 p-8 text-white sm:flex-row sm:items-center sm:p-10">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to compare verified surgical dossiers?
            </h2>
            <p className="mt-2 text-sm text-teal-100 sm:text-base">
              Inspect NMC registrations, outcomes, and transparent hospital
              package pricing before sharing any personal details.
            </p>
          </div>
          <Link
            href="/doctors"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-teal-50"
          >
            Browse Doctors
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
