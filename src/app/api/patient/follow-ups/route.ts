import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN,
  DOCTOR,
  PATIENT,
  requireApiRole,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const createFollowUpSchema = z.object({
  caseId: z.uuid(),
  scheduledStartUtc: z.iso.datetime(),
  isComplimentary: z.boolean().optional(),
  feeAmount: z.number().min(0).max(10000).optional(),
  followUpSequence: z.number().int().min(1).max(20).optional(),
});

class FollowUpError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiRole([
    PATIENT,
    DOCTOR,
    ADMIN,
  ]);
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

  const parsed = createFollowUpSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Validation failed",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const scheduledStart = new Date(input.scheduledStartUtc);
  if (scheduledStart.getTime() <= Date.now()) {
    return NextResponse.json(
      { ok: false, error: "Follow-up time must be in the future." },
      { status: 400 },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const caseRow = await tx.case.findUnique({
        where: { id: input.caseId },
        select: {
          id: true,
          patientId: true,
          primaryDoctorId: true,
          packageId: true,
          patient: { select: { email: true } },
          followUps: { select: { id: true } },
        },
      });

      if (!caseRow) {
        throw new FollowUpError("Case not found.", 404);
      }
      if (!caseRow.primaryDoctorId) {
        throw new FollowUpError(
          "This case does not have an assigned surgeon yet.",
          400,
        );
      }

      if (session.user.role === PATIENT) {
        const ownsById =
          Boolean(session.user.entityId) &&
          caseRow.patientId === session.user.entityId;
        const ownsByEmail =
          Boolean(session.user.email) &&
          caseRow.patient.email.toLowerCase() ===
            session.user.email!.toLowerCase();
        if (!ownsById && !ownsByEmail) {
          throw new FollowUpError("Forbidden: case does not belong to you.", 403);
        }
      } else if (
        session.user.role === DOCTOR &&
        caseRow.primaryDoctorId !== session.user.entityId
      ) {
        throw new FollowUpError(
          "Forbidden: you are not assigned to this case.",
          403,
        );
      }

      const sequence = input.followUpSequence ?? caseRow.followUps.length + 1;
      const isComplimentary = input.isComplimentary ?? true;
      const feeAmount = isComplimentary
        ? new Prisma.Decimal(0)
        : new Prisma.Decimal(input.feeAmount ?? 0);

      const appointment = await tx.appointment.create({
        data: {
          patientId: caseRow.patientId,
          doctorId: caseRow.primaryDoctorId,
          packageId: caseRow.packageId,
          caseId: caseRow.id,
          appointmentType: "POST_OP_FOLLOW_UP",
          followUpSequence: sequence,
          status: "PENDING_REVIEW",
          scheduledStartUtc: scheduledStart,
          durationMinutes: 30,
          isComplimentary,
          feeAmount,
          feeCurrency: "USD",
          paymentStatus: isComplimentary ? "NOT_REQUIRED" : "PENDING",
          teleconsultConsent: true,
          consentRecordedAt: new Date(),
        },
        select: {
          id: true,
          status: true,
          followUpSequence: true,
          scheduledStartUtc: true,
          isComplimentary: true,
          paymentStatus: true,
        },
      });

      const remind24h = new Date(scheduledStart.getTime() - 24 * 60 * 60 * 1000);
      const remind1h = new Date(scheduledStart.getTime() - 60 * 60 * 1000);

      await tx.followUpReminder.createMany({
        data: [
          {
            appointmentId: appointment.id,
            recipientRole: "PATIENT",
            channel: "whatsapp",
            remindAtUtc: remind24h,
            status: "PENDING",
          },
          {
            appointmentId: appointment.id,
            recipientRole: "PATIENT",
            channel: "whatsapp",
            remindAtUtc: remind1h,
            status: "PENDING",
          },
        ],
      });

      return appointment;
    });

    return NextResponse.json(
      {
        ok: true,
        appointment: {
          ...result,
          scheduledStartUtc: result.scheduledStartUtc.toISOString(),
        },
        remindersSeeded: 2,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof FollowUpError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: error.statusCode },
      );
    }
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("POST /api/patient/follow-ups failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to schedule follow-up" },
      { status: 500 },
    );
  }
}
