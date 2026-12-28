"use client";

import {
  BadgeCheck,
  BriefcaseMedical,
  ClipboardList,
  DollarSign,
  Handshake,
  PlaneTakeoff,
  Shield,
  UserCircle,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserMenu, type UserMenuUser } from "@/components/auth/UserMenu";

const NAV_ITEMS = [
  { href: "/admin/cases", label: "Active Cases", icon: BriefcaseMedical },
  { href: "/admin/visas", label: "Visas & VIL", icon: PlaneTakeoff },
  { href: "/admin/finance", label: "Finance & Payouts", icon: DollarSign },
  { href: "/admin/verifications", label: "Verifications", icon: BadgeCheck },
  { href: "/admin/partners", label: "Partner Inquiries", icon: Handshake },
  { href: "/admin/users", label: "Users & Invites", icon: Users },
  { href: "/admin/audit", label: "Audit Logs", icon: ClipboardList },
  { href: "/admin/profile", label: "Profile", icon: UserCircle },
];

export function AdminShell({
  user,
  children,
}: {
  user?: UserMenuUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col lg:flex-row">
        <aside className="border-b border-slate-200 bg-slate-900 text-slate-100 lg:w-64 lg:shrink-0 lg:border-b-0">
          <div className="flex h-16 items-center justify-between px-5 lg:border-b lg:border-slate-800">
            <Link href="/admin/cases" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
                <Shield className="h-4 w-4" />
              </span>
              <span className="text-base font-semibold tracking-tight">
                CareMedTrips <span className="text-teal-400">Ops</span>
              </span>
            </Link>
            <Link
              href="/"
              className="text-xs font-medium text-slate-400 hover:text-white lg:hidden"
            >
              Public Site
            </Link>
          </div>

          <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:space-y-1 lg:p-4">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-teal-600/20 text-teal-300"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-teal-400" : "text-slate-400"
                    }`}
                  />
                  {item.label}
                </Link>
              );
            })}

            <div className="hidden pt-4 lg:block">
              <div className="space-y-1 border-t border-slate-800 pt-4 text-xs">
                <Link
                  href="/"
                  className="block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  CareMedTrips Home →
                </Link>
                <Link
                  href="/doctors"
                  className="block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  Public Directory →
                </Link>
                <Link
                  href="/portal"
                  className="block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  Patient Portal →
                </Link>
                <Link
                  href="/doctor"
                  className="block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  Doctor Portal →
                </Link>
                <Link
                  href="/hospital"
                  className="block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  Hospital Portal →
                </Link>
                <Link
                  href="/agent"
                  className="block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  Referral Agent Portal →
                </Link>
                <Link
                  href="/agent/travel"
                  className="block rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  Travel Partner Portal →
                </Link>
                {user && (
                  <div className="pt-3">
                    <UserMenu user={user} variant="sidebarDark" />
                  </div>
                )}
              </div>
            </div>
          </nav>
          {user && (
            <div className="border-t border-slate-800 px-3 py-2 lg:hidden">
              <UserMenu user={user} variant="sidebarDark" />
            </div>
          )}
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
