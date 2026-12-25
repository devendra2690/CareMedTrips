"use client";

import { COUNTRY_OPTIONS } from "@/lib/locale-options";

export function CountrySelect({
  value,
  onChange,
  required = false,
  allowEmpty = false,
  emptyLabel = "Select country…",
  className = "mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none",
}: {
  value: string;
  onChange: (next: string) => void;
  required?: boolean;
  allowEmpty?: boolean;
  emptyLabel?: string;
  className?: string;
}) {
  const normalized = value.trim().toUpperCase();
  const hasMatch =
    !normalized || COUNTRY_OPTIONS.some((c) => c.code === normalized);

  return (
    <select
      required={required}
      value={normalized}
      onChange={(e) => onChange(e.target.value)}
      className={className}
    >
      {allowEmpty && <option value="">{emptyLabel}</option>}
      {!hasMatch && <option value={normalized}>{normalized}</option>}
      {COUNTRY_OPTIONS.map((country) => (
        <option key={country.code} value={country.code}>
          {country.label}
        </option>
      ))}
    </select>
  );
}
