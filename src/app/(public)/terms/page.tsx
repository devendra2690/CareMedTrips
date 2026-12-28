import { FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms governing use of CareMedTrips for medical tourism coordination, teleconsult booking, indicative treatment estimates, direct hospital payments, and visa/travel support.",
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    type: "website",
    siteName: "CareMedTrips",
    locale: "en_US",
    title: "Terms & Conditions | CareMedTrips",
    description:
      "Platform role, medical disclaimer, direct hospital payment terms, visa caveats, and user responsibilities for CareMedTrips.",
    url: "/terms",
  },
};

const LAST_UPDATED = "December 28, 2026";

export default function TermsPage() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const pageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "CareMedTrips Terms & Conditions",
    url: `${baseUrl}/terms`,
    dateModified: "2026-12-28",
    isPartOf: {
      "@type": "WebSite",
      name: "CareMedTrips",
      url: baseUrl,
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
        name: "Terms & Conditions",
        item: `${baseUrl}/terms`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLd data={pageJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 px-6 py-10 text-white shadow-sm sm:px-10 sm:py-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-inset ring-white/25">
          <FileText className="h-3.5 w-3.5 text-teal-300" />
          Terms of Use
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Terms &amp; Conditions
        </h1>
        <p className="mt-2 text-sm text-teal-100/80">
          Last updated: {LAST_UPDATED}
        </p>
      </section>

      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-sm sm:p-8 sm:text-base">
        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            1. Acceptance of terms
          </h2>
          <p className="mt-2">
            By accessing <strong>caremedtrips.com</strong> or creating an
            account on CareMedTrips, you agree to these Terms &amp; Conditions
            and our{" "}
            <Link
              href="/privacy"
              className="text-teal-700 underline underline-offset-4"
            >
              Privacy Policy
            </Link>
            . If you do not agree, please do not use the platform.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            2. Platform role &amp; medical disclaimer
          </h2>
          <p className="mt-2">
            CareMedTrips is a care-coordination platform—<strong>not</strong> a
            hospital, clinic, licensed physician, or insurance provider. Content
            on the site (including treatment guides, cost bands, and FAQs) is
            for general planning and informational purposes only and does not
            constitute medical advice, diagnosis, or a guarantee of any clinical
            outcome.
          </p>
          <p className="mt-2">
            All medical advice, surgical decisions, prescriptions, procedures,
            and fit-to-fly clearances are solely the responsibility of the
            independent licensed doctors and partner hospitals you choose.
          </p>
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>Not for emergencies:</strong> Do not use CareMedTrips for
            life-threatening or acute medical emergencies. Call your local
            emergency services immediately.
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            3. Indicative pricing &amp; direct hospital payments
          </h2>
          <p className="mt-2">
            USD prices displayed in the directory and treatment guides are
            indicative estimates based on typical uncomplicated cases. Binding
            pricing, inclusions, exclusions, implant choices, deposit schedules,
            and refund/cancellation terms are issued directly by the partner
            hospital in a written treatment quote after surgeon review.
          </p>
          <p className="mt-2">
            Patients pay treatment deposits and hospital invoices directly to
            the partner hospital. Any additional inpatient costs arising from
            clinical findings, complications, extended ICU stay, or patient
            room upgrades are governed by the hospital&apos;s written terms.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            4. Medical visas &amp; travel coordination
          </h2>
          <p className="mt-2">
            Partner hospitals issue Visa Invitation Letters (VIL) once clinical
            acceptance and required passport documents are complete. CareMedTrips
            and partner hospitals do <strong>not</strong> guarantee visa
            approval; final immigration decisions are made solely by the Indian
            government and relevant embassies or consulates. Flight bookings,
            transfers, and accommodation arranged through travel partners are
            subject to the respective carrier or provider&apos;s terms.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            5. Accounts &amp; user responsibilities
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              You are responsible for keeping your login credentials secure and
              notifying us immediately of unauthorized account use.
            </li>
            <li>
              You agree to provide accurate, complete medical histories,
              reports, contact information, and passport details. Inaccurate or
              omitted clinical information may affect treatment plans, quotes,
              or safety.
            </li>
            <li>
              Clinician, hospital, and partner accounts may only be provisioned
              or activated by CareMedTrips Admin and remain subject to ongoing
              verification.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            6. Reviews &amp; acceptable use
          </h2>
          <p className="mt-2">
            Verified patients may submit honest reviews of their care experience.
            Reviews are moderated before publication to prevent spam, abusive
            content, or false claims. You may not misuse the platform, attempt
            to bypass access controls, scrape private data, or upload malicious
            files.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            7. Limitation of liability
          </h2>
          <p className="mt-2">
            To the fullest extent permitted by applicable law, CareMedTrips is
            not liable for medical outcomes, clinical negligence, hospital
            billing disputes, visa denials, flight delays, or third-party
            services provided by independent doctors, hospitals, airlines, hotels,
            or travel partners. Our platform is provided on an &ldquo;as
            is&rdquo; and &ldquo;as available&rdquo; basis.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            8. Intellectual property &amp; changes
          </h2>
          <p className="mt-2">
            The CareMedTrips name, branding, layout, and original platform
            content belong to CareMedTrips. We may update these Terms from time
            to time by posting an updated date on this page; continued use after
            changes means you accept the revised Terms.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">9. Contact</h2>
          <p className="mt-2">
            Questions about these Terms &amp; Conditions can be sent to{" "}
            <a
              href="mailto:info@caremedtrips.com"
              className="text-teal-700 underline underline-offset-4"
            >
              info@caremedtrips.com
            </a>{" "}
            or{" "}
            <a
              href="tel:+917588041891"
              className="whitespace-nowrap text-teal-700 underline underline-offset-4"
            >
              +91-7588041891
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
