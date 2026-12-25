import { ArrowLeft, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 text-slate-900">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-teal-700">
          404 · Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The doctor profile, hospital, or portal link may have moved or is no
          longer available.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </Link>
          <Link
            href="/doctors"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
          >
            <Search className="h-4 w-4" />
            Browse Doctors
          </Link>
        </div>
      </div>
    </main>
  );
}
