"use client";

import {
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  Home,
  Search,
  Stethoscope,
  UserCircle,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { UserMenu, type UserMenuUser } from "@/components/auth/UserMenu";

const NAV_ITEMS = [
  { href: "/doctor", label: "Consultations", icon: ClipboardList },
  { href: "/doctor/availability", label: "Availability", icon: CalendarClock },
  { href: "/doctor/profile", label: "Profile", icon: UserCircle },
];

export function DoctorShell({
  user,
  children,
}: {
  user?: UserMenuUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const doctorSlug = searchParams.get("doctorSlug");

  const withQuery = (href: string) =>
    doctorSlug ? `${href}?doctorSlug=${encodeURIComponent(doctorSlug)}` : href;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:flex-row">
        <aside className="border-b border-slate-200 bg-white lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
          <div className="flex h-16 items-center justify-between px-5 lg:border-b lg:border-slate-100">
            <Link href="/" className="flex items-center gap-2 text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Stethoscope className="h-4 w-4" />
              </span>
              <span className="text-base font-semibold tracking-tight">
                Doctor <span className="text-teal-700">&amp; PA</span>
              </span>
            </Link>
            <div className="flex items-center gap-1.5 lg:hidden">
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
              >
                <Home className="h-3.5 w-3.5" />
                Home
              </Link>
              <Link
                href="/doctors"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-700"
              >
                <Search className="h-3.5 w-3.5" />
                Directory
              </Link>
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:space-y-1 lg:p-4">
            {user?.role === "ADMIN" && (
              <Link
                href="/admin/cases"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 lg:mb-2 lg:w-full"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                Back to Admin
              </Link>
            )}
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={withQuery(item.href)}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-teal-50 text-teal-800"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-teal-700" : "text-slate-400"
                    }`}
                  />
                  {item.label}
                </Link>
              );
            })}

            <div className="hidden pt-4 lg:block">
              <div className="space-y-1 border-t border-slate-100 pt-4">
                <Link
                  href="/"
                  className="inline-flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-teal-700"
                >
                  <Home className="h-4 w-4 text-slate-400" />
                  CareMedTrips Home
                </Link>
                <Link
                  href="/doctors"
                  className="inline-flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-teal-700"
                >
                  <Search className="h-4 w-4 text-slate-400" />
                  Public Directory
                </Link>
                {user && (
                  <div className="mt-4">
                    <UserMenu user={user} variant="sidebar" />
                  </div>
                )}
              </div>
            </div>
          </nav>
          {user && (
            <div className="border-t border-slate-100 px-3 py-2 lg:hidden">
              <UserMenu user={user} variant="sidebar" />
            </div>
          )}
        </aside>

        <div className="min-w-0 flex-1">
          <div className="px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
