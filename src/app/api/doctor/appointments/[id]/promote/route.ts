import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, DOCTOR, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const quoteSchema = z
  .object({
    procedureSummary: z.string().trim().min(3).max(500),
    estimatedHospitalDays: z.number().int().min(1).max(180),
    estimatedRecoveryDays: z.number().int().min(0).max(365).optional(),
    indicativeCostMin: z.number().positive(),
    indicativeCostMax: z.number().positive(),
    depositRequiredAmount: z.number().min(0).optional(),
    currency: z.string().trim().length(3).default("USD"),
  })
  .refine((q) => q.indicativeCostMax >= q.indicativeCostMin, {
    message: "Max cost must be greater than or equal to min cost.",
    path: ["indicativeCostMax"],
  });

const promoteSchema = z.object({
  primaryHospitalId: z.uuid().optional(),
  quote: quoteSchema.optional(),
});

class PromoteError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { session, errorResponse } = await requireApiRole([DOCTOR, ADMIN]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid appointment ID" },
      { status: 400 },
    );
  }

  let rawBody: unknown = {};
  try {
    const text = await request.text();
    rawBody = text ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parsed = promoteSchema.safeParse(rawBody);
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

  try {
    const result = await prisma.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          patientId: true,
          doctorId: true,
          packageId: true,
          patient: {
            select: { referredByAgentId: true },
          },
          package: {
            select: { hospitalId: true },
          },
          doctor: {
            select: {
              hospitals: {
                where: { isActive: true },
                orderBy: { isPrimary: "desc" },
                take: 1,
                select: { hospitalId: true },
              },
            },
          },
          promotedCase: {
            select: { id: true },
          },
        },
      });

      if (!appointment) {
        throw new PromoteError("Appointment not found.", 404);
      }
      if (
        session.user.role !== ADMIN &&
        appointment.doctorId !== session.user.entityId
      ) {
        throw new PromoteError(
          "Forbidden: appointment belongs to another doctor.",
          403,
        );
      }
      if (appointment.promotedCase) {
        throw new PromoteError(
          "This appointment has already been promoted to a case.",
          409,
        );
      }
      if (appointment.status !== "COMPLETED") {
        throw new PromoteError(
          "Only COMPLETED appointments can be promoted to a formal case.",
          400,
        );
      }

      const resolvedHospitalId =
        input.primaryHospitalId ??
        appointment.package?.hospitalId ??
        appointment.doctor.hospitals[0]?.hospitalId ??
        null;

      if (input.quote && !resolvedHospitalId) {
        throw new PromoteError(
          "Please select a hospital before sending a quote.",
          400,
        );
      }

      const newCase = await tx.case.create({
        data: {
          patientId: appointment.patientId,
          referredByAgentId: appointment.patient.referredByAgentId,
          primaryDoctorId: appointment.doctorId,
          primaryHospitalId: resolvedHospitalId,
          appointmentId: appointment.id,
          packageId: appointment.packageId,
          status: "QUOTED",
          estimatedStayDays: input.quote?.estimatedHospitalDays ?? null,
          estimatedRecoveryDays: input.quote?.estimatedRecoveryDays ?? null,
          indicativeCostMin: input.quote?.indicativeCostMin ?? null,
          indicativeCostMax: input.quote?.indicativeCostMax ?? null,
          costCurrency: input.quote?.currency.toUpperCase() ?? "USD",
          depositExpectedAmount: input.quote?.depositRequiredAmount ?? null,
        },
        select: { id: true, status: true },
      });

      // Carry forward all appointment-linked CaseDocument rows into the new Case.
      const carried = await tx.caseDocument.updateMany({
        where: { appointmentId: appointment.id },
        data: { caseId: newCase.id },
      });

      let quoteId: string | null = null;
      if (input.quote && resolvedHospitalId) {
        const quote = await tx.quote.create({
          data: {
            caseId: newCase.id,
            hospitalId: resolvedHospitalId,
            doctorId: appointment.doctorId,
            procedureSummary: input.quote.procedureSummary,
            estimatedHospitalDays: input.quote.estimatedHospitalDays,
            estimatedRecoveryDays: input.quote.estimatedRecoveryDays ?? null,
            indicativeCostMin: input.quote.indicativeCostMin,
            indicativeCostMax: input.quote.indicativeCostMax,
            depositRequiredAmount: input.quote.depositRequiredAmount ?? null,
            currency: input.quote.currency.toUpperCase(),
            status: "SENT",
          },
          select: { id: true },
        });
        quoteId = quote.id;
      }

      return {
        caseId: newCase.id,
        caseStatus: newCase.status,
        quoteId,
        carriedForwardDocs: carried.count,
      };
    });

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof PromoteError) {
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
    console.error("POST /api/doctor/appointments/[id]/promote failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to promote appointment to case" },
      { status: 500 },
    );
  }
}
