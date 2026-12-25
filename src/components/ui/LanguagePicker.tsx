"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  LANGUAGE_OPTIONS,
  getLanguageLabel,
} from "@/lib/locale-options";

export function LanguagePicker({
  value,
  onChange,
  placeholder = "Add language…",
  disabled = false,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setSearch("");
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const normalizedSelected = useMemo(
    () => value.map((c) => c.trim().toLowerCase()).filter(Boolean),
    [value],
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return LANGUAGE_OPTIONS;
    return LANGUAGE_OPTIONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.code.toLowerCase().includes(q),
    );
  }, [search]);

  const toggleLanguage = (code: string) => {
    const normalized = code.toLowerCase();
    if (normalizedSelected.includes(normalized)) {
      onChange(normalizedSelected.filter((c) => c !== normalized));
    } else {
      onChange([...normalizedSelected, normalized]);
    }
  };

  const removeLanguage = (code: string) => {
    onChange(normalizedSelected.filter((c) => c !== code));
  };

  return (
    <div ref={containerRef} className="relative mt-1">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        className={`flex min-h-[42px] w-full flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
            : "border-slate-300 bg-slate-50 focus-within:border-teal-600 focus-within:bg-white hover:border-slate-400"
        }`}
      >
        {normalizedSelected.length === 0 ? (
          <span className="px-1 text-sm text-slate-400">{placeholder}</span>
        ) : (
          normalizedSelected.map((code) => (
            <span
              key={code}
              className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 ring-1 ring-inset ring-teal-700/20"
            >
              {getLanguageLabel(code)}
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${getLanguageLabel(code)}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeLanguage(code);
                  }}
                  className="rounded-full p-0.5 text-teal-700 transition-colors hover:bg-teal-100 hover:text-teal-900"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))
        )}
        <ChevronDown
          className={`ml-auto h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open && !disabled ? "rotate-180" : ""
          }`}
        />
      </div>

      {open && !disabled && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search languages (e.g. Gujarati, Arabic)…"
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto p-1">
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-500">
                No matching languages
              </li>
            ) : (
              filteredOptions.map((opt) => {
                const selected = normalizedSelected.includes(opt.code);
                return (
                  <li key={opt.code}>
                    <button
                      type="button"
                      onClick={() => toggleLanguage(opt.code)}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        selected
                          ? "bg-teal-50 font-medium text-teal-900"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && (
                        <Check className="h-4 w-4 shrink-0 text-teal-700" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
