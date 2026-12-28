import { ShieldCheck } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { UserMenu } from "@/components/auth/UserMenu";
import { auth } from "@/lib/auth";

async function HeaderAuthActions() {
  await io();
  const session = await auth();
  if (session?.user) {
    return (
      <UserMenu
        user={{
          name: session.user.name,
          email: session.user.email,
          role: session.user.role,
        }}
        variant="header"
        showPortalLink
      />
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
      <Link
        href="/portal"
        className="shrink-0 whitespace-nowrap rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 sm:px-3 sm:text-sm"
      >
        My Portal
      </Link>
      <Link
        href="/login"
        className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:border-teal-600 hover:text-teal-700 sm:px-3.5 sm:py-2 sm:text-sm"
      >
        Sign In
      </Link>
    </div>
  );
}

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 text-slate-900"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white shadow-sm sm:h-9 sm:w-9">
            <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <span className="whitespace-nowrap text-base font-semibold tracking-tight sm:text-lg">
            CareMed<span className="text-teal-700">Trips</span>
          </span>
        </Link>

        <nav className="flex min-w-0 items-center gap-2 sm:gap-5">
          <Link
            href="/doctors"
            className="whitespace-nowrap text-xs font-medium text-slate-700 transition-colors hover:text-teal-700 sm:text-sm"
          >
            <span className="hidden sm:inline">Find </span>Doctors
          </Link>
          <Link
            href="/treatments"
            className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-teal-700 md:inline"
          >
            Treatments
          </Link>
          <Link
            href="/faq"
            className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-teal-700 md:inline"
          >
            FAQ
          </Link>
          <Link
            href="/about"
            className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-teal-700 lg:inline"
          >
            About
          </Link>
          <Link
            href="/partners"
            className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-teal-700 lg:inline"
          >
            Partners
          </Link>
          <Link
            href="/#how-it-works"
            className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-teal-700 lg:inline"
          >
            How It Works
          </Link>
          <Suspense
            fallback={
              <div className="h-9 w-20 animate-pulse rounded-lg bg-slate-100" />
            }
          >
            <HeaderAuthActions />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
