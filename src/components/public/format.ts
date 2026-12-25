import { LANGUAGE_LABELS } from "@/lib/locale-options";

const DAY_LABELS: Record<number, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

const LINK_CATEGORY_LABELS: Record<string, string> = {
  WEBSITE: "Official Website",
  NMC_REGISTRY: "NMC Registry",
  LINKEDIN: "LinkedIn",
  PUBMED: "PubMed",
  GOOGLE_SCHOLAR: "Google Scholar",
  YOUTUBE: "YouTube",
  CLINICAL_PROFILE: "Clinical Profile",
  SOCIAL: "Social",
  OTHER: "External Link",
};

const CREDENTIAL_TYPE_LABELS: Record<string, string> = {
  DEGREE: "Degree",
  FELLOWSHIP: "Fellowship",
  BOARD_CERT: "Board Certification",
  LICENSE: "Medical License",
  OBSERVERSHIP: "Observership",
  AWARD: "Award",
};

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatLanguage(code: string): string {
  return LANGUAGE_LABELS[code.toLowerCase()] ?? code.toUpperCase();
}

export function formatDayOfWeek(day: number): string {
  return DAY_LABELS[day] ?? `Day ${day}`;
}

export function formatLinkCategory(category: string): string {
  return LINK_CATEGORY_LABELS[category] ?? category;
}

export function formatCredentialType(type: string): string {
  return CREDENTIAL_TYPE_LABELS[type] ?? type;
}

export function getInitials(name: string): string {
  return name
    .replace(/^Dr\.\s*/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatPublishedDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
  }).format(date);
}
