import Link from "next/link";
import { PublicHeader } from "@/components/public/PublicHeader";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <PublicHeader />
      <div className="flex-1">{children}</div>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="font-medium text-slate-700">
              CareMedTrips — Verified International Care Coordination
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Direct hospital payments. NMC &amp; JCI/NABH verified partners. ©
              2026 CareMedTrips.
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <a
                href="mailto:info@caremedtrips.com"
                className="hover:text-teal-700"
              >
                info@caremedtrips.com
              </a>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <a
                href="tel:+917588041891"
                className="whitespace-nowrap hover:text-teal-700"
              >
                +91-7588041891
              </a>
            </p>
          </div>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600"
          >
            <Link href="/doctors" className="hover:text-teal-700">
              Doctors
            </Link>
            <Link href="/treatments" className="hover:text-teal-700">
              Treatments &amp; Costs
            </Link>
            <Link href="/about" className="hover:text-teal-700">
              About Us
            </Link>
            <Link href="/partners" className="hover:text-teal-700">
              Partner With Us
            </Link>
            <Link href="/faq" className="hover:text-teal-700">
              FAQ
            </Link>
            <Link href="/privacy" className="hover:text-teal-700">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-teal-700">
              Terms &amp; Conditions
            </Link>
            <a href="/llms.txt" className="hover:text-teal-700">
              llms.txt
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
