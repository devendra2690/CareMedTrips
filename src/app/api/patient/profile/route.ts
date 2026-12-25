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

const patchSchema = z.object({
  patientId: z.uuid().optional(),
  fullName: z.string().trim().min(2).max(120),
  phoneE164: z.string().trim().max(32).nullable().optional(),
  dateOfBirth: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format")
    .nullable()
    .optional(),
  gender: z.string().trim().max(40).nullable().optional(),
  countryOfResidence: z
    .string()
    .trim()
    .length(2, "Use a 2-letter ISO country code")
    .transform((v) => v.toUpperCase()),
  nationality: z
    .string()
    .trim()
    .length(2, "Use a 2-letter ISO country code")
    .transform((v) => v.toUpperCase())
    .nullable()
    .optional(),
  timezone: z.string().trim().max(64).nullable().optional(),
  emergencyContactName: z.string().trim().max(120).nullable().optional(),
  emergencyContactPhone: z.string().trim().max(32).nullable().optional(),
  emergencyContactRelation: z.string().trim().max(60).nullable().optional(),
});

function formatDateOnly(value: Date | null): string {
  if (!value) return "";
  return value.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiRole([PATIENT, ADMIN]);
  if (errorResponse) return errorResponse;

  const isAdmin = session.user.role === ADMIN;
  const { searchParams } = new URL(request.url);
  const parsedQuery = querySchema.safeParse({
    patientEmail: searchParams.get("patientEmail") ?? undefined,
    patientId: searchParams.get("patientId") ?? undefined,
  });

  if (!parsedQuery.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid query parameters" },
      { status: 400 },
    );
  }

  try {
    const resolved = await resolvePortalPatient(
      isAdmin
        ? parsedQuery.data
        : {
            patientId: session.user.entityId ?? undefined,
            patientEmail: session.user.email ?? undefined,
          },
    );

    if (!resolved.dbConnected) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }

    if (!resolved.patient) {
      return NextResponse.json(
        { ok: false, error: "Patient profile not found" },
        { status: 404 },
      );
    }

    const patient = await prisma.patient.findUnique({
      where: { id: resolved.patient.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneE164: true,
        dateOfBirth: true,
        gender: true,
        countryOfResidence: true,
        nationality: true,
        timezone: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        emergencyContactRelation: true,
      },
    });

    if (!patient) {
      return NextResponse.json(
        { ok: false, error: "Patient profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      profile: {
        ...patient,
        dateOfBirth: formatDateOnly(patient.dateOfBirth),
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("GET /api/patient/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load patient profile" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiRole([PATIENT, ADMIN]);
  if (errorResponse) return errorResponse;

  const isAdmin = session.user.role === ADMIN;
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const parsed = patchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid profile fields",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const targetPatientId = isAdmin
      ? (parsed.data.patientId ?? session.user.entityId)
      : session.user.entityId;

    const resolved = await resolvePortalPatient({
      patientId: targetPatientId ?? undefined,
      patientEmail: isAdmin ? undefined : (session.user.email ?? undefined),
    });

    if (!resolved.dbConnected) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }

    if (!resolved.patient) {
      return NextResponse.json(
        { ok: false, error: "Patient profile not found" },
        { status: 404 },
      );
    }

    const data = parsed.data;
    const dob = data.dateOfBirth ? new Date(`${data.dateOfBirth}T00:00:00.000Z`) : null;
    if (dob && Number.isNaN(dob.getTime())) {
      return NextResponse.json(
        { ok: false, error: "Invalid date of birth" },
        { status: 400 },
      );
    }

    const updated = await prisma.patient.update({
      where: { id: resolved.patient.id },
      data: {
        fullName: data.fullName,
        phoneE164: data.phoneE164 || null,
        dateOfBirth: dob,
        gender: data.gender || null,
        countryOfResidence: data.countryOfResidence,
        nationality: data.nationality || null,
        timezone: data.timezone || null,
        emergencyContactName: data.emergencyContactName || null,
        emergencyContactPhone: data.emergencyContactPhone || null,
        emergencyContactRelation: data.emergencyContactRelation || null,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneE164: true,
        dateOfBirth: true,
        gender: true,
        countryOfResidence: true,
        nationality: true,
        timezone: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        emergencyContactRelation: true,
      },
    });

    // Keep the User display name aligned if editing own profile.
    if (!isAdmin || updated.id === session.user.entityId) {
      await prisma.user.updateMany({
        where: { id: session.user.id },
        data: { name: updated.fullName },
      });
    }

    return NextResponse.json({
      ok: true,
      profile: {
        ...updated,
        dateOfBirth: formatDateOnly(updated.dateOfBirth),
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("PATCH /api/patient/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update patient profile" },
      { status: 500 },
    );
  }
}
