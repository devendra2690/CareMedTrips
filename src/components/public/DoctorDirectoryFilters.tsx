"use client";

import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatLanguage } from "@/components/public/format";
import { trackSearchEvent } from "@/components/tracking/TrackEvent";
import { MEDICAL_SPECIALTIES } from "@/lib/specialties";

interface DoctorDirectoryFiltersProps {
  specialties: string[];
  cities: string[];
  languages: string[];
  resultCount: number;
}

const DEFAULT_SPECIALTIES: string[] = [...MEDICAL_SPECIALTIES];
const DEFAULT_CITIES = ["Mumbai", "Chennai"];
const DEFAULT_LANGUAGES = ["en", "hi", "ta", "mr", "gu"];

export function DoctorDirectoryFilters({
  specialties,
  cities,
  languages,
  resultCount,
}: DoctorDirectoryFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlQuery = searchParams.get("q") ?? "";
  const [queryState, setQueryState] = useState<{ base: string; value: string }>({
    base: urlQuery,
    value: urlQuery,
  });
  const query = queryState.base === urlQuery ? queryState.value : urlQuery;
  const specialty = searchParams.get("specialty") ?? "";
  const city = searchParams.get("city") ?? "";
  const language = searchParams.get("language") ?? "";
  const accreditation = searchParams.get("accreditation") ?? "";
  const maxPriceUsd = searchParams.get("maxPriceUsd") ?? "";

  const specialtyOptions = specialties.length > 0 ? specialties : DEFAULT_SPECIALTIES;
  const cityOptions = cities.length > 0 ? cities : DEFAULT_CITIES;
  const languageOptions = languages.length > 0 ? languages : DEFAULT_LANGUAGES;

  const lastTrackedKeyRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pushFilters = (overrides: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(overrides)) {
      const trimmed = value.trim();
      if (trimmed) {
        next.set(key, trimmed);
      } else {
        next.delete(key);
      }
    }
    const qs = next.toString();
    router.replace(qs ? `/doctors?${qs}` : "/doctors", { scroll: false });
  };

  // Fire SEARCH tracking event whenever active filters change (debounced via URL sync).
  useEffect(() => {
    const filtersJson: Record<string, string | number> = {};
    if (specialty) filtersJson.specialty = specialty;
    if (city) filtersJson.city = city;
    if (language) filtersJson.language = language;
    if (accreditation) filtersJson.accreditation = accreditation;
    if (maxPriceUsd) filtersJson.maxPriceUsd = Number(maxPriceUsd);

    const hasAnyFilter = Boolean(urlQuery) || Object.keys(filtersJson).length > 0;
    const trackingKey = JSON.stringify({ urlQuery, filtersJson });

    if (!hasAnyFilter) {
      lastTrackedKeyRef.current = trackingKey;
      return;
    }

    if (lastTrackedKeyRef.current === trackingKey) return;
    lastTrackedKeyRef.current = trackingKey;

    trackSearchEvent({
      queryText: urlQuery || undefined,
      filtersJson,
      resultCount,
    });
  }, [urlQuery, specialty, city, language, accreditation, maxPriceUsd, resultCount]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const handleQueryChange = (value: string) => {
    setQueryState({ base: urlQuery, value });
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      pushFilters({ q: value });
    }, 350);
  };

  const hasFilters = Boolean(
    query || specialty || city || language || accreditation || maxPriceUsd,
  );

  const handleReset = () => {
    setQueryState({ base: urlQuery, value: "" });
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    router.replace("/doctors", { scroll: false });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <SlidersHorizontal className="h-4 w-4 text-teal-700" />
          <span>Filter Verified Surgeons</span>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-teal-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className="relative lg:col-span-2">
          <span className="sr-only">Search doctors, procedures, or hospitals</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search surgeon, procedure, or hospital…"
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </label>

        <label>
          <span className="sr-only">Specialty</span>
          <select
            value={specialty}
            onChange={(e) => pushFilters({ specialty: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="">All specialties</option>
            {specialtyOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="sr-only">City</span>
          <select
            value={city}
            onChange={(e) => pushFilters({ city: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="">All cities</option>
            {cityOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="sr-only">Language</span>
          <select
            value={language}
            onChange={(e) => pushFilters({ language: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="">Any language</option>
            {languageOptions.map((code) => (
              <option key={code} value={code}>
                {formatLanguage(code)}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label>
            <span className="sr-only">Accreditation</span>
            <select
              value={accreditation}
              onChange={(e) => pushFilters({ accreditation: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="">Any accred.</option>
              <option value="JCI">JCI</option>
              <option value="NABH">NABH</option>
              <option value="JCI_AND_NABH">JCI + NABH</option>
            </select>
          </label>

          <label>
            <span className="sr-only">Max budget (USD)</span>
            <select
              value={maxPriceUsd}
              onChange={(e) => pushFilters({ maxPriceUsd: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            >
              <option value="">Any budget</option>
              <option value="7000">≤ $7k</option>
              <option value="9000">≤ $9k</option>
              <option value="12000">≤ $12k</option>
              <option value="20000">≤ $20k</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
