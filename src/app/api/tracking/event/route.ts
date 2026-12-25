import { Prisma } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  REF_COOKIE_NAME,
  REF_HEADER_NAME,
  VISITOR_COOKIE_MAX_AGE_SECONDS,
  VISITOR_COOKIE_NAME,
  VISITOR_HEADER_NAME,
  getOrCreateVisitorSession,
} from "@/lib/tracking";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const searchEventSchema = z.object({
  type: z.literal("SEARCH"),
  queryText: z.string().max(500).optional(),
  filtersJson: z.record(z.string(), z.unknown()).optional(),
  resultCount: z.number().int().min(0).max(100000).optional(),
  clickedDoctorId: z.uuid().optional(),
});

const profileViewEventSchema = z.object({
  type: z.literal("PROFILE_VIEW"),
  entityType: z.enum(["DOCTOR", "HOSPITAL"]),
  entityId: z.uuid(),
  durationSeconds: z.number().int().min(0).max(86400).optional(),
  maxScrollPct: z.number().int().min(0).max(100).optional(),
  videoPlayed: z.boolean().optional(),
  addedToCompare: z.boolean().optional(),
});

const trackingEventSchema = z.discriminatedUnion("type", [
  searchEventSchema,
  profileViewEventSchema,
]);

function inferDeviceType(userAgent: string | null): string | null {
  if (!userAgent) return null;
  if (/tablet|ipad/i.test(userAgent)) return "tablet";
  if (/mobile|android|iphone|ipod/i.test(userAgent)) return "mobile";
  return "desktop";
}

function isDatabaseUnavailableError(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientRustPanicError
  ) {
    return true;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return ["P1000", "P1001", "P1002", "P1008", "P1017", "P2021"].includes(
      error.code,
    );
  }
  if (error instanceof Error) {
    return /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Can't reach database server/i.test(
      error.message,
    );
  }
  return false;
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parsed = trackingEventSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Validation failed",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  const cookieStore = await cookies();
  const headerStore = await headers();

  const rawVisitorId =
    cookieStore.get(VISITOR_COOKIE_NAME)?.value ??
    headerStore.get(VISITOR_HEADER_NAME);
  const hasValidVisitorCookie =
    typeof rawVisitorId === "string" && UUID_REGEX.test(rawVisitorId);
  const visitorId = hasValidVisitorCookie ? rawVisitorId : crypto.randomUUID();

  const refCode =
    cookieStore.get(REF_COOKIE_NAME)?.value ??
    headerStore.get(REF_HEADER_NAME) ??
    null;

  const referrerUrl = headerStore.get("referer");
  const deviceType = inferDeviceType(headerStore.get("user-agent"));
  const countryCode =
    headerStore.get("x-vercel-ip-country") ??
    headerStore.get("cf-ipcountry") ??
    null;

  let persisted = false;
  let sessionId: string | null = null;
  let eventId: string | null = null;

  try {
    const session = await getOrCreateVisitorSession({
      visitorId,
      refCode,
      referrerUrl,
      countryCode,
      deviceType,
    });
    sessionId = session.id;

    if (parsed.data.type === "SEARCH") {
      const event = await prisma.searchEvent.create({
        data: {
          sessionId: session.id,
          visitorId,
          patientId: session.patientId,
          queryText: parsed.data.queryText ?? null,
          filtersJson: (parsed.data.filtersJson ?? {}) as Prisma.InputJsonValue,
          resultCount: parsed.data.resultCount ?? 0,
          clickedDoctorId: parsed.data.clickedDoctorId ?? null,
        },
        select: { id: true },
      });
      eventId = event.id;
    } else {
      const event = await prisma.profileView.create({
        data: {
          sessionId: session.id,
          visitorId,
          patientId: session.patientId,
          entityType: parsed.data.entityType,
          entityId: parsed.data.entityId,
          durationSeconds: parsed.data.durationSeconds ?? 0,
          maxScrollPct: parsed.data.maxScrollPct ?? 0,
          videoPlayed: parsed.data.videoPlayed ?? false,
          addedToCompare: parsed.data.addedToCompare ?? false,
        },
        select: { id: true },
      });
      eventId = event.id;
    }

    persisted = true;
  } catch (error) {
    if (!isDatabaseUnavailableError(error)) {
      console.error("Failed to record tracking event:", error);
      return NextResponse.json(
        { ok: false, persisted: false, error: "Internal server error" },
        { status: 500 },
      );
    }

    console.warn("Tracking event skipped because database is unavailable.");
  }

  const response = NextResponse.json(
    {
      ok: true,
      persisted,
      sessionId,
      eventId,
      ...(persisted ? {} : { reason: "database_unavailable" }),
    },
    { status: persisted ? 200 : 202 },
  );

  if (!hasValidVisitorCookie) {
    response.cookies.set({
      name: VISITOR_COOKIE_NAME,
      value: visitorId,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS,
    });
  }

  return response;
}
