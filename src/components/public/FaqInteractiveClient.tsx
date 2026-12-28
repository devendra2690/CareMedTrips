"use client";

import {
  ArrowRight,
  ChevronDown,
  Mail,
  MessageCircle,
  Phone,
  Plane,
  Search,
  ShieldCheck,
  Stethoscope,
  Wallet,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { TreatmentFaq } from "@/lib/treatments";

export type FaqCategoryKey = "ALL" | "VETTING" | "PRICING" | "VISA" | "CARE";

export interface CategorizedFaq extends TreatmentFaq {
  category: Exclude<FaqCategoryKey, "ALL">;
}

const CATEGORIES: {
  key: FaqCategoryKey;
  label: string;
  icon: typeof ShieldCheck;
}[] = [
  { key: "ALL", label: "All Topics", icon: ShieldCheck },
  { key: "VETTING", label: "Vetting & Process", icon: ShieldCheck },
  { key: "PRICING", label: "Costs & Payments", icon: Wallet },
  { key: "VISA", label: "Visa & Travel", icon: Plane },
  { key: "CARE", label: "Consults & Recovery", icon: Stethoscope },
];

const CATEGORY_META: Record<
  Exclude<FaqCategoryKey, "ALL">,
  { label: string; badgeClass: string }
> = {
  VETTING: {
    label: "Vetting & Process",
    badgeClass: "bg-teal-50 text-teal-800 ring-teal-700/20",
  },
  PRICING: {
    label: "Costs & Payments",
    badgeClass: "bg-emerald-50 text-emerald-800 ring-emerald-700/20",
  },
  VISA: {
    label: "Visa & Travel",
    badgeClass: "bg-sky-50 text-sky-800 ring-sky-700/20",
  },
  CARE: {
    label: "Consults & Recovery",
    badgeClass: "bg-indigo-50 text-indigo-800 ring-indigo-700/20",
  },
};

export function FaqInteractiveClient({ items }: { items: CategorizedFaq[] }) {
  const [activeCategory, setActiveCategory] = useState<FaqCategoryKey>("ALL");
  const [query, setQuery] = useState("");
  const [openQuestions, setOpenQuestions] = useState<Record<string, boolean>>(() => {
    const first = items[0]?.question;
    return first ? { [first]: true } : {};
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== "ALL" && item.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
      );
    });
  }, [items, activeCategory, query]);

  const toggleQuestion = (question: string) => {
    setOpenQuestions((prev) => ({ ...prev, [question]: !prev[question] }));
  };

  const allVisibleOpen =
    filtered.length > 0 && filtered.every((f) => Boolean(openQuestions[f.question]));

  const toggleAll = () => {
    if (allVisibleOpen) {
      setOpenQuestions({});
    } else {
      const next: Record<string, boolean> = {};
      for (const f of filtered) next[f.question] = true;
      setOpenQuestions(next);
    }
  };

  return (
    <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Main FAQ Column */}
      <div className="space-y-5 lg:col-span-8">
        {/* Search + Category Pills */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions (e.g. visa, payment, quote, follow-up)…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = activeCategory === cat.key;
                const count =
                  cat.key === "ALL"
                    ? items.length
                    : items.filter((i) => i.category === cat.key).length;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setActiveCategory(cat.key)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-teal-700 text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{cat.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active ? "bg-white/20 text-white" : "bg-white text-slate-600"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {filtered.length > 0 && (
              <button
                type="button"
                onClick={toggleAll}
                className="shrink-0 text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                {allVisibleOpen ? "Collapse all" : "Expand all"}
              </button>
            )}
          </div>
        </div>

        {/* Accordion List */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-base font-semibold text-slate-900">
              No matching questions found
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Try clearing your search or reach our coordination team directly.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveCategory("ALL");
              }}
              className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Show all FAQs
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((faq) => {
              const isOpen = Boolean(openQuestions[faq.question]);
              const meta = CATEGORY_META[faq.category];
              return (
                <article
                  key={faq.question}
                  className={`overflow-hidden rounded-2xl border bg-white transition-all ${
                    isOpen
                      ? "border-teal-300 shadow-md ring-1 ring-teal-600/10"
                      : "border-slate-200 shadow-xs hover:border-slate-300"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleQuestion(faq.question)}
                    className="flex w-full items-start justify-between gap-4 p-5 text-left sm:p-6"
                  >
                    <div className="min-w-0">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <h2 className="mt-2 text-base font-semibold text-slate-900 sm:text-lg">
                        {faq.question}
                      </h2>
                    </div>
                    <span
                      className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-200 ${
                        isOpen
                          ? "rotate-180 bg-teal-50 text-teal-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4 text-sm leading-relaxed text-slate-700 sm:px-6 sm:py-5 sm:text-[15px]">
                      {faq.answer}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Support Sidebar */}
      <aside className="space-y-5 lg:col-span-4">
        <div className="sticky top-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="relative h-40 w-full overflow-hidden bg-slate-900">
            <Image
              src="/images/about-hospital.jpg"
              alt="CareMedTrips clinical coordination team inside a modern hospital"
              fill
              sizes="(max-width: 1024px) 100vw, 380px"
              className="object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-teal-950/40 to-transparent"
            />
            <div className="absolute bottom-3 left-4 right-4 text-white">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-200">
                <MessageCircle className="h-3.5 w-3.5" />
                Patient Concierge
              </p>
              <p className="mt-0.5 text-base font-bold">
                Still have a question?
              </p>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <p className="text-sm leading-relaxed text-slate-600">
              Speak directly with our coordination desk about surgeon vetting,
              hospital quotes, or Indian Medical Visa letters.
            </p>

            <div className="space-y-2">
              <a
                href="tel:+917588041891"
                className="flex items-center gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-sm font-semibold text-teal-900 transition-colors hover:bg-teal-100"
              >
                <Phone className="h-4 w-4 shrink-0 text-teal-700" />
                <span>+91-7588041891</span>
              </a>
              <a
                href="mailto:info@caremedtrips.com"
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:border-teal-500 hover:text-teal-800"
              >
                <Mail className="h-4 w-4 shrink-0 text-slate-500" />
                <span className="truncate">info@caremedtrips.com</span>
              </a>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Explore Next
              </p>
              <div className="mt-2.5 space-y-2">
                <Link
                  href="/doctors"
                  className="flex items-center justify-between rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                >
                  <span>Browse Verified Doctors</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/treatments"
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-700"
                >
                  <span>Treatment Cost Guides</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/partners"
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-700"
                >
                  <span>Partner With Us</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
