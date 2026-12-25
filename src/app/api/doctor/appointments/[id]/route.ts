import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, DOCTOR, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const patchSchema = z.object({
  status: z
    .enum([
      "PENDING_REVIEW",
      "RESCHEDULE_PROPOSED",
      "DOCS_REQUESTED",
      "DOCS_SUBMITTED",
      "CONFIRMED",
      "COMPLETED",
      "CANCELLED",
    ])
    .optional(),
  scheduledStartUtc: z.iso.datetime().optional(),
  meetingUrl: z
    .union([z.url().max(500), z.literal("")])
    .nullable()
    .optional(),
  doctorNotes: z.string().max(4000).nullable().optional(),
  internalClinicalNote: z.string().max(4000).nullable().optional(),
  isNoteSharedWithPatient: z.boolean().optional(),
  paymentStatus: z
    .enum(["PENDING", "PAID", "WAIVED", "NOT_REQUIRED"])
    .optional(),
  paymentReference: z.string().trim().max(120).nullable().optional(),
  requestDocuments: z
    .array(
      z.object({
        label: z.string().trim().min(2).max(200),
        docType: z.string().trim().min(2).max(80).optional(),
        notes: z.string().trim().max(500).optional(),
        isRequired: z.boolean().optional(),
      }),
    )
    .max(10)
    .optional(),
  documentReviews: z
    .array(
      z.object({
        documentId: z.uuid(),
        status: z.enum(["APPROVED", "REJECTED"]),
        rejectionReason: z.string().trim().max(500).optional(),
      }),
    )
    .max(20)
    .optional(),
});

export async function PATCH(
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parsed = patchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const now = new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.appointment.findUnique({
        where: { id },
        select: { id: true, patientId: true, doctorId: true, status: true },
      });

      if (!existing) {
        return null;
      }

      if (
        session.user.role !== ADMIN &&
        existing.doctorId !== session.user.entityId
      ) {
        return "FORBIDDEN" as const;
      }

      if (input.documentReviews && input.documentReviews.length > 0) {
        for (const rev of input.documentReviews) {
          await tx.caseDocument.updateMany({
            where: {
              id: rev.documentId,
              appointmentId: existing.id,
            },
            data: {
              status: rev.status,
              rejectionReason:
                rev.status === "REJECTED" ? (rev.rejectionReason ?? null) : null,
              reviewedAt: now,
            },
          });
        }
      }

      let createdDocsCount = 0;
      if (input.requestDocuments && input.requestDocuments.length > 0) {
        await tx.caseDocument.createMany({
          data: input.requestDocuments.map((doc) => ({
            patientId: existing.patientId,
            appointmentId: existing.id,
            stage: "PRE_CONSULT",
            direction: "REQUESTED_FROM_PATIENT",
            docType: (doc.docType ?? "PRE_CONSULT_RECORD")
              .toUpperCase()
              .replace(/[^A-Z0-9_]+/g, "_"),
            label: doc.label,
            notes: doc.notes ?? null,
            requestedByRole: "DOCTOR",
            requestedById: existing.doctorId,
            isRequired: doc.isRequired ?? true,
            isVisibleToPatient: true,
            status: "REQUESTED",
          })),
        });
        createdDocsCount = input.requestDocuments.length;
      }

      const nextStatus =
        input.status ??
        (createdDocsCount > 0 ? "DOCS_REQUESTED" : undefined);

      const updated = await tx.appointment.update({
        where: { id: existing.id },
        data: {
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(input.scheduledStartUtc
            ? { scheduledStartUtc: new Date(input.scheduledStartUtc) }
            : {}),
          ...(input.meetingUrl !== undefined
            ? { meetingUrl: input.meetingUrl || null }
            : {}),
          ...(input.doctorNotes !== undefined
            ? { doctorNotes: input.doctorNotes }
            : {}),
          ...(input.internalClinicalNote !== undefined
            ? { internalClinicalNote: input.internalClinicalNote }
            : {}),
          ...(input.isNoteSharedWithPatient !== undefined
            ? { isNoteSharedWithPatient: input.isNoteSharedWithPatient }
            : {}),
          ...(input.paymentStatus !== undefined
            ? { paymentStatus: input.paymentStatus }
            : {}),
          ...(input.paymentReference !== undefined
            ? { paymentReference: input.paymentReference || null }
            : {}),
        },
        select: {
          id: true,
          status: true,
          scheduledStartUtc: true,
          meetingUrl: true,
          doctorNotes: true,
          internalClinicalNote: true,
          isNoteSharedWithPatient: true,
          paymentStatus: true,
          paymentReference: true,
        },
      });

      return { updated, createdDocsCount };
    });

    if (result === "FORBIDDEN") {
      return NextResponse.json(
        { ok: false, error: "Forbidden: appointment belongs to another doctor." },
        { status: 403 },
      );
    }
    if (!result) {
      return NextResponse.json(
        { ok: false, error: "Appointment not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      appointment: {
        ...result.updated,
        scheduledStartUtc: result.updated.scheduledStartUtc.toISOString(),
      },
      createdDocsCount: result.createdDocsCount,
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("PATCH /api/doctor/appointments/[id] failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update appointment" },
      { status: 500 },
    );
  }
}
