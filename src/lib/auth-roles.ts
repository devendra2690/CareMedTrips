export const APP_ROLES = {
  PATIENT: "PATIENT",
  DOCTOR: "DOCTOR",
  HOSPITAL: "HOSPITAL",
  REFERRAL_AGENT: "REFERRAL_AGENT",
  TRAVEL_AGENT: "TRAVEL_AGENT",
  ADMIN: "ADMIN",
} as const;

export type AppRole = (typeof APP_ROLES)[keyof typeof APP_ROLES];

export const {
  PATIENT,
  DOCTOR,
  HOSPITAL,
  REFERRAL_AGENT,
  TRAVEL_AGENT,
  ADMIN,
} = APP_ROLES;

export function getDefaultHomeForRole(role: AppRole): string {
  switch (role) {
    case APP_ROLES.PATIENT:
      return "/portal";
    case APP_ROLES.DOCTOR:
      return "/doctor";
    case APP_ROLES.HOSPITAL:
      return "/hospital";
    case APP_ROLES.REFERRAL_AGENT:
      return "/agent";
    case APP_ROLES.TRAVEL_AGENT:
      return "/agent/travel";
    case APP_ROLES.ADMIN:
      return "/admin/cases";
  }
}

export function isSafeRedirectPath(
  candidate: string | null | undefined,
): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/")) return null;
  // Block protocol-relative URLs (//evil.com) and backslash tricks (/\evil.com).
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return null;
  return trimmed;
}
