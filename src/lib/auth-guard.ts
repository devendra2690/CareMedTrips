import type { Session } from "next-auth";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  APP_ROLES,
  getDefaultHomeForRole,
  type AppRole,
} from "@/lib/auth-roles";

export { APP_ROLES, getDefaultHomeForRole };
export const {
  PATIENT,
  DOCTOR,
  HOSPITAL,
  REFERRAL_AGENT,
  TRAVEL_AGENT,
  ADMIN,
} = APP_ROLES;
export type { AppRole };

/**
 * Guard for Server Components / layouts.
 * Redirects unauthenticated visitors to `/login?next=...` and wrong roles to their portal home.
 */
export async function requireRole(
  allowedRoles: AppRole[],
  options?: { nextPath?: string },
): Promise<Session> {
  await io();
  const session = await auth();
  if (!session?.user) {
    const nextParam = options?.nextPath
      ? `?next=${encodeURIComponent(options.nextPath)}`
      : "";
    redirect(`/login${nextParam}`);
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect(getDefaultHomeForRole(session.user.role));
  }

  return session;
}

/**
 * Guard for Route Handlers (`src/app/api/**`).
 * Returns `{ session, errorResponse: null }` when authorized, or a `401`/`403` JSON NextResponse.
 */
export async function requireApiRole(
  allowedRoles: AppRole[],
): Promise<
  | { session: Session; errorResponse: null }
  | { session: null; errorResponse: NextResponse }
> {
  const session = await auth();

  if (!session?.user) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { ok: false, error: "Authentication required" },
        { status: 401 },
      ),
    };
  }

  if (!allowedRoles.includes(session.user.role)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { ok: false, error: "Forbidden: insufficient role permissions" },
        { status: 403 },
      ),
    };
  }

  return { session, errorResponse: null };
}
