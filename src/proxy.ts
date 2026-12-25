import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const VISITOR_COOKIE_NAME = "fc_visitor_id";
const REF_COOKIE_NAME = "fc_ref_code";
const VISITOR_HEADER_NAME = "x-fc-visitor-id";
const REF_HEADER_NAME = "x-fc-ref-code";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const NINE_MONTHS_SECONDS = 60 * 60 * 24 * 270;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REF_CODE_REGEX = /^[A-Za-z0-9_-]{3,64}$/;

const PROTECTED_PREFIXES = [
  "/portal",
  "/doctor",
  "/hospital",
  "/agent",
  "/admin",
];

function isValidUuid(value: string | undefined): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

function normalizeRefCode(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return REF_CODE_REGEX.test(trimmed) ? trimmed : null;
}

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function hasAuthSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(
      (c) =>
        c.name === "authjs.session-token" ||
        c.name === "__Secure-authjs.session-token" ||
        c.name.startsWith("authjs.session-token.") ||
        c.name.startsWith("__Secure-authjs.session-token."),
    );
}

export function proxy(request: NextRequest) {
  const existingVisitorId = request.cookies.get(VISITOR_COOKIE_NAME)?.value;
  const visitorId = isValidUuid(existingVisitorId)
    ? existingVisitorId
    : crypto.randomUUID();
  const shouldSetVisitorCookie = !isValidUuid(existingVisitorId);

  const existingRefCode = normalizeRefCode(
    request.cookies.get(REF_COOKIE_NAME)?.value,
  );
  const queryRefCode = normalizeRefCode(
    request.nextUrl.searchParams.get("ref"),
  );

  // First-touch attribution: only capture ?ref= when no valid cookie exists.
  const refCode = existingRefCode ?? queryRefCode;
  const shouldSetRefCookie = !existingRefCode && Boolean(queryRefCode);

  const isSecure = process.env.NODE_ENV === "production";

  const attachTrackingCookies = (res: NextResponse) => {
    if (shouldSetVisitorCookie) {
      res.cookies.set({
        name: VISITOR_COOKIE_NAME,
        value: visitorId,
        httpOnly: true,
        sameSite: "lax",
        secure: isSecure,
        path: "/",
        maxAge: ONE_YEAR_SECONDS,
      });
    }
    if (shouldSetRefCookie && refCode) {
      res.cookies.set({
        name: REF_COOKIE_NAME,
        value: refCode,
        httpOnly: true,
        sameSite: "lax",
        secure: isSecure,
        path: "/",
        maxAge: NINE_MONTHS_SECONDS,
      });
    }
    return res;
  };

  // Lightweight auth gate for private portals (full JWT + RBAC enforced in Server Components / Route Handlers).
  const { pathname, search } = request.nextUrl;
  if (isProtectedPath(pathname) && !hasAuthSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return attachTrackingCookies(NextResponse.redirect(loginUrl));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(VISITOR_HEADER_NAME, visitorId);
  if (refCode) {
    requestHeaders.set(REF_HEADER_NAME, refCode);
  } else {
    requestHeaders.delete(REF_HEADER_NAME);
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  return attachTrackingCookies(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|sitemap\\.xml|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2)$).*)",
  ],
};
