import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, PATIENT, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  isDatabaseUnavailableError,
  resolvePortalPatient,
} from "@/lib/queries/portal";

const querySchema = z.object({
  patientEmail: z.string().trim().max(255).optional(),
  patientId: z.uuid().optional(),
});

const preferencesSchema = z.object({
  patientEmail: z.string().trim().max(255).optional(),
  patientId: z.uuid().optional(),

  preferredCities: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  preferredLanguages: z
    .array(z.string().trim().min(2).max(16))
    .max(20)
    .optional(),
  doctorGenderPreference: z
    .enum(["NO_PREFERENCE", "FEMALE", "MALE"])
    .optional(),
  budgetMinUsd: z.number().min(0).max(1_000_000).nullable().optional(),
  budgetMaxUsd: z.number().min(0).max(1_000_000).nullable().optional(),
  preferredAccreditation: z.enum(["ANY", "JCI", "NABH", "JCI_AND_NABH"]).optional(),

  preferredContactChannel: z
    .enum(["whatsapp", "email", "phone", "video"])
    .optional(),
  contactWindowLocal: z.string().trim().max(120).nullable().optional(),
  allowMarketingUpdates: z.boolean().optional(),

  roomTypePreference: z
    .enum(["PRIVATE", "DELUXE", "SUITE", "SEMI_PRIVATE"])
    .optional(),
  dietaryPreferences: z
    .array(z.string().trim().min(1).max(60))
    .max(20)
    .optional(),
  needsInterpreter: z.boolean().optional(),
  interpreterLanguage: z.string().trim().max(60).nullable().optional(),

  flightCabinPreference: z
    .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
    .optional(),
  hotelTierPreference: z
    .enum(["BUDGET", "MID_RANGE", "UPSCALE", "LUXURY"])
    .optional(),
  needsWheelchair: z.boolean().optional(),
  needsAttendantBed: z.boolean().optional(),
  otherNotes: z.string().trim().max(2000).nullable().optional(),
});

function serializePreferences(
  prefs: {
    patientId: string;
    preferredCities: string[];
    preferredLanguages: string[];
    doctorGenderPreference: string;
    budgetMinUsd: { toNumber: () => number } | null;
    budgetMaxUsd: { toNumber: () => number } | null;
    preferredAccreditation: string;
    preferredContactChannel: string;
    contactWindowLocal: string | null;
    allowMarketingUpdates: boolean;
    roomTypePreference: string;
    dietaryPreferences: string[];
    needsInterpreter: boolean;
    interpreterLanguage: string | null;
    flightCabinPreference: string;
    hotelTierPreference: string;
    needsWheelchair: boolean;
    needsAttendantBed: boolean;
    otherNotes: string | null;
    updatedAt: Date;
  } | null,
) {
  if (!prefs) return null;
  return {
    ...prefs,
    budgetMinUsd: prefs.budgetMinUsd ? prefs.budgetMinUsd.toNumber() : null,
    budgetMaxUsd: prefs.budgetMaxUsd ? prefs.budgetMaxUsd.toNumber() : null,
    updatedAt: prefs.updatedAt.toISOString(),
  };
}

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiRole([PATIENT, ADMIN]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const isAdmin = session.user.role === ADMIN;
  const parsed = querySchema.safeParse({
    patientEmail: isAdmin
      ? searchParams.get("patientEmail") ?? undefined
      : session.user.email ?? undefined,
    patientId: isAdmin
      ? searchParams.get("patientId") ?? undefined
      : session.user.entityId ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid query parameters", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const resolved = await resolvePortalPatient({
      patientId: parsed.data.patientId,
      patientEmail: parsed.data.patientEmail,
    });

    if (!resolved.dbConnected) {
      return NextResponse.json({
        dbConnected: false,
        patient: null,
        preferences: null,
      });
    }

    if (!resolved.patient) {
      return NextResponse.json({
        dbConnected: true,
        patient: null,
        preferences: null,
      });
    }

    const prefs = await prisma.patientPreference.findUnique({
      where: { patientId: resolved.patient.id },
    });

    return NextResponse.json({
      dbConnected: true,
      patient: resolved.patient,
      preferences: serializePreferences(prefs),
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json({
        dbConnected: false,
        patient: null,
        preferences: null,
      });
    }
    console.error("GET /api/patient/preferences failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load preferences" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  const { session, errorResponse } = await requireApiRole([PATIENT, ADMIN]);
  if (errorResponse) return errorResponse;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parsed = preferencesSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;
  if (
    input.budgetMinUsd != null &&
    input.budgetMaxUsd != null &&
    input.budgetMinUsd > input.budgetMaxUsd
  ) {
    return NextResponse.json(
      { ok: false, error: "Minimum budget cannot exceed maximum budget." },
      { status: 400 },
    );
  }

  try {
    const isAdmin = session.user.role === ADMIN;
    const resolved = await resolvePortalPatient({
      patientId: isAdmin ? input.patientId : session.user.entityId,
      patientEmail: isAdmin ? input.patientEmail : session.user.email,
    });

    if (!resolved.dbConnected) {
      return NextResponse.json(
        {
          ok: false,
          error: "Database is not connected yet. Start PostgreSQL and try again.",
        },
        { status: 503 },
      );
    }

    if (!resolved.patient) {
      return NextResponse.json(
        { ok: false, error: "No patient record found." },
        { status: 404 },
      );
    }

    const data = {
      preferredCities: input.preferredCities ?? [],
      preferredLanguages: input.preferredLanguages ?? ["en"],
      doctorGenderPreference: input.doctorGenderPreference ?? "NO_PREFERENCE",
      budgetMinUsd: input.budgetMinUsd ?? null,
      budgetMaxUsd: input.budgetMaxUsd ?? null,
      preferredAccreditation: input.preferredAccreditation ?? "ANY",
      preferredContactChannel: input.preferredContactChannel ?? "whatsapp",
      contactWindowLocal: input.contactWindowLocal ?? null,
      allowMarketingUpdates: input.allowMarketingUpdates ?? false,
      roomTypePreference: input.roomTypePreference ?? "PRIVATE",
      dietaryPreferences: input.dietaryPreferences ?? [],
      needsInterpreter: input.needsInterpreter ?? false,
      interpreterLanguage: input.needsInterpreter
        ? (input.interpreterLanguage ?? null)
        : null,
      flightCabinPreference: input.flightCabinPreference ?? "ECONOMY",
      hotelTierPreference: input.hotelTierPreference ?? "MID_RANGE",
      needsWheelchair: input.needsWheelchair ?? false,
      needsAttendantBed: input.needsAttendantBed ?? false,
      otherNotes: input.otherNotes ?? null,
    };

    const saved = await prisma.patientPreference.upsert({
      where: { patientId: resolved.patient.id },
      update: data,
      create: {
        patientId: resolved.patient.id,
        ...data,
      },
    });

    await prisma.consentEvent.create({
      data: {
        patientId: resolved.patient.id,
        consentType: "MARKETING",
        granted: Boolean(data.allowMarketingUpdates),
        source: "PORTAL_PREFERENCES",
        ipAddress: request.headers.get("x-forwarded-for") ?? null,
      },
    });

    return NextResponse.json({
      ok: true,
      patient: resolved.patient,
      preferences: serializePreferences(saved),
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Database is not connected yet. Start PostgreSQL and try again.",
        },
        { status: 503 },
      );
    }
    console.error("PUT /api/patient/preferences failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to save preferences" },
      { status: 500 },
    );
  }
}
