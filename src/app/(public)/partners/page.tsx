import {
  Building2,
  CheckCircle2,
  Handshake,
  Plane,
  Stethoscope,
} from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PartnerApplyForm } from "@/components/public/PartnerApplyForm";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageLoader } from "@/components/ui/PageLoader";

export const metadata: Metadata = {
  title: "Partner With Us — Hospitals, Doctors & Referral Agents",
  description:
    "Associate with CareMedTrips as an accredited Indian hospital, verified specialist surgeon, international referral partner, or medical travel partner.",
  alternates: {
    canonical: "/partners",
  },
  openGraph: {
    type: "website",
    siteName: "CareMedTrips",
    locale: "en_US",
    title: "Partner With Us | CareMedTrips",
    description:
      "Join CareMedTrips to serve international patients with verified profiles, direct hospital payments, and dedicated partner portals.",
    url: "/partners",
  },
};

const TRACKS = [
  {
    icon: Building2,
    title: "For Accredited Hospitals",
    points: [
      "Pre-qualified international cases with scans & summaries ready",
      "Dedicated International Desk portal for quotes, VIL & document uploads",
      "Direct deposit settlement under your hospital's written quote",
    ],
  },
  {
    icon: Stethoscope,
    title: "For Doctors & Surgeons",
    points: [
      "Verified NMC / FRCS dossier visible to global patients",
      "Support for both hospital-affiliated and independent specialists",
      "Manage video consult slots, OT leave, and post-op follow-ups easily",
    ],
  },
  {
    icon: Handshake,
    title: "For Referral Agents & Clinics",
    points: [
      "Personal referral link with 9-month patient attribution tracking",
      "Real-time case milestone & payout visibility in your partner portal",
      "Zero access required to private MRIs or sensitive clinical files",
    ],
  },
  {
    icon: Plane,
    title: "For Travel Partners",
    points: [
      "Dedicated logistics portal for flights, pickup drivers & recovery hotels",
      "Special-assistance flags (wheelchair, ambulance, dietary, translator)",
      "Privacy-safe LOGISTICS_ONLY coordination thread",
    ],
  },
];

export default function PartnersPage() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const pageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Partner With CareMedTrips",
    url: `${baseUrl}/partners`,
    description:
      "Onboard as a hospital, doctor, referral agent, or travel partner with CareMedTrips.",
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "Partner With Us",
        item: `${baseUrl}/partners`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLd data={pageJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
          Partner Network
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Associate with CareMedTrips
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Whether you run a JCI/NABH accredited hospital, practice as a
          specialist surgeon, refer international patients, or coordinate medical
          travel—our dedicated portals streamline onboarding, trust, and patient
          care.
        </p>
      </div>

      {/* Track Benefits */}
      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TRACKS.map((track) => {
          const Icon = track.icon;
          return (
            <div
              key={track.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="mt-3.5 text-base font-semibold text-slate-900">
                {track.title}
              </h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                {track.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      {/* Application Form */}
      <section id="apply" className="mt-10">
        <Suspense fallback={<PageLoader label="Loading application form…" />}>
          <PartnerApplyForm />
        </Suspense>
      </section>
    </main>
  );
}
