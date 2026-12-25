import { Prisma } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { PATIENT } from "@/lib/auth-roles";
import { prisma } from "@/lib/prisma";
import {
  REF_COOKIE_NAME,
  REF_HEADER_NAME,
  VISITOR_COOKIE_NAME,
  VISITOR_HEADER_NAME,
  stitchVisitorToPatient,
} from "@/lib/tracking";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const createAppointmentSchema = z.object({
  doctorId: z.uuid(),
  packageId: z.uuid().optional(),
  scheduledStartUtc: z.iso.datetime(),
  durationMinutes: z.number().int().min(15).max(120).optional(),
  teleconsultConsent: z.literal(true),
  patientEmail: z.email().transform((s) => s.trim().toLowerCase()),
  patientFullName: z.string().trim().min(2).max(150),
  countryOfResidence: z
    .string()
    .trim()
    .length(2)
    .transform((s) => s.toUpperCase()),
  phoneE164: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{6,14}$/, "Phone must be in E.164 format (e.g. +14155550123)")
    .optional()
    .or(z.literal("")),
  timezone: z.string().trim().max(64).optional(),
});

class SlotConflictError extends Error {
  constructor() {
    super("The selected time slot is no longer available.");
    this.name = "SlotConflictError";
  }
}

class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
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

function toDocTypeSlug(label: string): string {
  const slug = label
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return slug || "CLINICAL_DOCUMENT";
}

function extractChecklist(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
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

  const parsed = createAppointmentSchema.safeParse(rawBody);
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

  const input = parsed.data;
  const session = await auth();
  const signedInPatientId =
    session?.user?.role === PATIENT && session.user.entityId
      ? session.user.entityId
      : null;
  const scheduledStart = new Date(input.scheduledStartUtc);
  const durationMinutes = input.durationMinutes ?? 30;
  const scheduledEnd = new Date(
    scheduledStart.getTime() + durationMinutes * 60 * 1000,
  );
  const now = new Date();

  if (scheduledStart.getTime() <= now.getTime()) {
    return NextResponse.json(
      { ok: false, error: "Selected slot must be in the future." },
      { status: 400 },
    );
  }

  const cookieStore = await cookies();
  const headerStore = await headers();
  const rawVisitorId =
    cookieStore.get(VISITOR_COOKIE_NAME)?.value ??
    headerStore.get(VISITOR_HEADER_NAME);
  const visitorId =
    typeof rawVisitorId === "string" && UUID_REGEX.test(rawVisitorId)
      ? rawVisitorId
      : null;
  const refCode =
    cookieStore.get(REF_COOKIE_NAME)?.value ??
    headerStore.get(REF_HEADER_NAME) ??
    undefined;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const doctor = await tx.doctor.findFirst({
        where: {
          id: input.doctorId,
          isActive: true,
          isVerified: true,
        },
        select: {
          id: true,
          fullName: true,
          consultationFeeUsd: true,
        },
      });

      if (!doctor) {
        throw new NotFoundError("Doctor not found or unavailable.");
      }

      // Check for overlapping non-cancelled appointments for this doctor.
      const windowBufferStart = new Date(
        scheduledStart.getTime() - 2 * 60 * 60 * 1000,
      );
      const nearbyAppointments = await tx.appointment.findMany({
        where: {
          doctorId: doctor.id,
          status: { not: "CANCELLED" },
          scheduledStartUtc: {
            gte: windowBufferStart,
            lt: scheduledEnd,
          },
        },
        select: {
          scheduledStartUtc: true,
          durationMinutes: true,
        },
      });

      const hasConflict = nearbyAppointments.some((appt) => {
        const apptStartMs = appt.scheduledStartUtc.getTime();
        const apptEndMs = apptStartMs + appt.durationMinutes * 60 * 1000;
        return (
          apptStartMs < scheduledEnd.getTime() &&
          apptEndMs > scheduledStart.getTime()
        );
      });

      if (hasConflict) {
        throw new SlotConflictError();
      }

      // Validate optional package and collect pre-consult checklist.
      let checklistLabels: string[] = [];
      let validatedPackageId: string | null = null;
      if (input.packageId) {
        const pkg = await tx.treatmentPackage.findFirst({
          where: {
            id: input.packageId,
            doctorId: doctor.id,
            isActive: true,
          },
          select: {
            id: true,
            defaultDocChecklist: true,
          },
        });
        if (!pkg) {
          throw new NotFoundError("Selected treatment package was not found.");
        }
        validatedPackageId = pkg.id;
        checklistLabels = extractChecklist(pkg.defaultDocChecklist);
      }

      const normalizedPhone = input.phoneE164 ? input.phoneE164 : null;

      // Bind directly to the signed-in patient when authenticated as PATIENT;
      // otherwise upsert by email for unauthenticated guest bookings.
      const existingPatient = signedInPatientId
        ? await tx.patient.findUnique({
            where: { id: signedInPatientId },
            select: { id: true, consentedAt: true },
          })
        : await tx.patient.findUnique({
            where: { email: input.patientEmail },
            select: { id: true, consentedAt: true },
          });

      const patient = existingPatient
        ? await tx.patient.update({
            where: { id: existingPatient.id },
            data: {
              fullName: input.patientFullName,
              countryOfResidence: input.countryOfResidence,
              ...(normalizedPhone ? { phoneE164: normalizedPhone } : {}),
              ...(input.timezone ? { timezone: input.timezone } : {}),
              consentToContact: true,
              consentedAt: existingPatient.consentedAt ?? now,
            },
            select: { id: true },
          })
        : await tx.patient.create({
            data: {
              email: input.patientEmail,
              fullName: input.patientFullName,
              countryOfResidence: input.countryOfResidence,
              phoneE164: normalizedPhone,
              timezone: input.timezone ?? null,
              consentToContact: true,
              consentedAt: now,
            },
            select: { id: true },
          });

      if (visitorId) {
        await stitchVisitorToPatient(visitorId, patient.id, refCode, tx);
      }

      const feeAmount = doctor.consultationFeeUsd ?? new Prisma.Decimal(0);
      const isComplimentary = feeAmount.toNumber() <= 0;

      const appointment = await tx.appointment.create({
        data: {
          patientId: patient.id,
          doctorId: doctor.id,
          packageId: validatedPackageId,
          appointmentType: "INITIAL_CONSULT",
          status: "PENDING_REVIEW",
          scheduledStartUtc: scheduledStart,
          durationMinutes,
          feeAmount,
          feeCurrency: "USD",
          isComplimentary,
          paymentStatus: isComplimentary ? "NOT_REQUIRED" : "PENDING",
          teleconsultConsent: true,
          consentRecordedAt: now,
        },
        select: {
          id: true,
          status: true,
          scheduledStartUtc: true,
          durationMinutes: true,
          doctorId: true,
          packageId: true,
        },
      });

      await tx.consentEvent.create({
        data: {
          patientId: patient.id,
          consentType: "TELECONSULT",
          granted: true,
          source: "BOOKING_FORM",
          ipAddress: headerStore.get("x-forwarded-for") ?? null,
        },
      });

      if (checklistLabels.length > 0) {
        await tx.caseDocument.createMany({
          data: checklistLabels.map((label) => ({
            patientId: patient.id,
            appointmentId: appointment.id,
            stage: "PRE_CONSULT",
            direction: "REQUESTED_FROM_PATIENT",
            docType: toDocTypeSlug(label),
            label,
            requestedByRole: "SYSTEM",
            isRequired: true,
            isVisibleToPatient: true,
            status: "REQUESTED",
          })),
        });
      }

      return {
        appointment,
        doctorName: doctor.fullName,
        documentsRequested: checklistLabels.length,
      };
    });

    return NextResponse.json(
      {
        ok: true,
        appointment: {
          id: result.appointment.id,
          status: result.appointment.status,
          scheduledStartUtc: result.appointment.scheduledStartUtc.toISOString(),
          durationMinutes: result.appointment.durationMinutes,
          doctorId: result.appointment.doctorId,
          doctorName: result.doctorName,
          packageId: result.appointment.packageId,
          documentsRequested: result.documentsRequested,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SlotConflictError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 409 },
      );
    }
    if (error instanceof NotFoundError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 404 },
      );
    }
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Database is not connected yet. Start PostgreSQL and try again.",
        },
        { status: 503 },
      );
    }
    console.error("Failed to create appointment:", error);
    return NextResponse.json(
      { ok: false, error: "Could not submit consultation request." },
      { status: 500 },
    );
  }
}
