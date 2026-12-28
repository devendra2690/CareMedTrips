import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How CareMedTrips collects, stores, protects, and strictly scopes access to patient health records, passport information, account credentials, and communication data.",
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    type: "website",
    siteName: "CareMedTrips",
    locale: "en_US",
    title: "Privacy Policy | CareMedTrips",
    description:
      "Privacy practices and strict role-based data protection for international patients, doctors, hospitals, and partners on CareMedTrips.",
    url: "/privacy",
  },
};

const LAST_UPDATED = "December 28, 2026";

export default function PrivacyPage() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const pageJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "CareMedTrips Privacy Policy",
    url: `${baseUrl}/privacy`,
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
        name: "Privacy Policy",
        item: `${baseUrl}/privacy`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLd data={pageJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 px-6 py-10 text-white shadow-sm sm:px-10 sm:py-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-inset ring-white/25">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
          Privacy &amp; Data Protection
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-teal-100/80">
          Last updated: {LAST_UPDATED}
        </p>
      </section>

      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 shadow-sm sm:p-8 sm:text-base">
        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            1. Who we are
          </h2>
          <p className="mt-2">
            CareMedTrips (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;)
            operates the website <strong>caremedtrips.com</strong> and its
            associated patient, clinician, hospital, partner, and admin portals
            to coordinate cross-border medical care in India. This policy
            explains what personal and health-related information we collect,
            why we process it, who can access it, and the choices you have.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            2. Information we collect
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <strong>Account &amp; identity details:</strong> Name, email
              address, phone/WhatsApp number, country of residence, nationality,
              preferred timezone, date of birth, gender, and emergency contact
              information.
            </li>
            <li>
              <strong>Sign-in data:</strong> Hashed passwords (for email/password
              accounts) or basic profile identifiers returned when you choose
              &ldquo;Continue with Google&rdquo;. We never store plain-text
              passwords.
            </li>
            <li>
              <strong>Medical documents &amp; consultation records:</strong>{" "}
              Reports, X-rays, MRIs, prescriptions, discharge summaries, doctor
              notes, and quotes uploaded or generated for your care journey.
            </li>
            <li>
              <strong>Visa &amp; travel logistics:</strong> Passport bio-data
              scans, attendant details, flight numbers, airport pickup details,
              recovery hotel information, and special assistance flags (such as
              wheelchair, ambulance, dietary, or translator needs) when you
              request Visa Invitation Letter (VIL) or travel coordination.
            </li>
            <li>
              <strong>Communications &amp; consent records:</strong> Case
              messages, appointment reminders, and timestamps of consent
              selections (contact, teleconsultation, and marketing preferences).
            </li>
            <li>
              <strong>Technical &amp; attribution cookies:</strong> Essential
              session cookies for authentication plus lightweight first-party
              visitor/referral cookies (to preserve search context and attribute
              referrals accurately).
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            3. How we use your information
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              Create and secure your account and stitch pre-signup searches or
              referral codes to your profile.
            </li>
            <li>
              Schedule timezone-aware video consultations and post-operative
              follow-ups with verified doctors.
            </li>
            <li>
              Share required clinical documents with your selected surgeon and
              hospital desk so they can issue a written treatment quote or Visa
              Invitation Letter (VIL).
            </li>
            <li>
              Send transactional notifications (booking confirmations, document
              requests, and follow-up reminders) and, only if opted in, optional
              updates.
            </li>
            <li>
              Maintain audit logs, prevent abuse, and verify clinicians,
              hospitals, and patient reviews.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            4. Strict role-based sharing (who sees what)
          </h2>
          <p className="mt-2">
            We do <strong>not</strong> sell your personal or health data. Access
            inside CareMedTrips is strictly scoped by role and case assignment:
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <strong>Doctors &amp; Hospital International Desks:</strong> Can
              access medical documents, quotes, and case threads only for
              patients with an appointment or case assigned to them.
            </li>
            <li>
              <strong>Referral Agents:</strong> See only high-level referral
              status (such as submitted or active case stage)—never raw medical
              scans, clinical notes, or hospital financial terms.
            </li>
            <li>
              <strong>Travel Partners:</strong> See only logistics data (flights,
              pickup, hotel, visa status, assistance flags) and{" "}
              <code>LOGISTICS_ONLY</code> messages—never medical reports or
              internal clinical notes.
            </li>
            <li>
              <strong>CareMedTrips Admins:</strong> Authorized coordinators may
              access records strictly as required for verification, support,
              compliance, and audit logging.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            5. Payments &amp; financial data
          </h2>
          <p className="mt-2">
            CareMedTrips does not process or store credit/debit card details for
            surgery deposits. Treatment deposits and final hospital bills are
            paid directly to the accredited partner hospital under their written
            quote.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            6. Security &amp; data retention
          </h2>
          <p className="mt-2">
            We transmit data over HTTPS, enforce authenticated role-based access
            controls across portals and APIs, issue short-lived signed URLs for
            private document downloads, and log sensitive administrative actions
            in an immutable audit log. We retain account and case records for as
            long as needed to provide your care coordination, meet legal or
            compliance obligations, and resolve disputes.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            7. Your rights &amp; choices
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              Update your personal details and emergency contacts anytime in{" "}
              <Link
                href="/portal/profile"
                className="text-teal-700 underline underline-offset-4"
              >
                Patient Profile
              </Link>
              .
            </li>
            <li>
              Withdraw marketing consent or adjust communication preferences in{" "}
              <Link
                href="/portal/preferences"
                className="text-teal-700 underline underline-offset-4"
              >
                Preferences
              </Link>
              .
            </li>
            <li>
              Request a copy, correction, or deletion of your account and
              uploaded files by emailing{" "}
              <a
                href="mailto:info@caremedtrips.com"
                className="text-teal-700 underline underline-offset-4"
              >
                info@caremedtrips.com
              </a>{" "}
              or call{" "}
              <a
                href="tel:+917588041891"
                className="whitespace-nowrap text-teal-700 underline underline-offset-4"
              >
                +91-7588041891
              </a>
              . (Certain records may be retained where legally required.)
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            8. International transfers &amp; third-party services
          </h2>
          <p className="mt-2">
            Because CareMedTrips connects international patients with hospitals
            in India, your information is processed in the regions where our
            cloud hosting, database, storage, email/WhatsApp delivery, and
            authentication providers (such as Google OAuth if you choose it)
            operate, as well as by your chosen hospital in India.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900">
            9. Changes &amp; contact
          </h2>
          <p className="mt-2">
            We may update this Privacy Policy as the platform evolves and will
            post the revised date at the top of this page. For privacy questions
            or data requests, contact{" "}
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
