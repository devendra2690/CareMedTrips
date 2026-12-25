import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const patchVisaSchema = z.object({
  status: z.enum([
    "PASSPORT_PENDING",
    "VIL_REQUESTED",
    "VIL_ISSUED",
    "APPLIED_BY_PATIENT",
    "APPROVED",
    "REJECTED",
  ]),
  hospitalRefNumber: z.string().trim().max(120).nullable().optional(),
  visaExpiryDate: z.string().trim().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { session, errorResponse } = await requireApiRole([ADMIN]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid visa application ID" },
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

  const parsed = patchVisaSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const expiryDate =
    input.visaExpiryDate && input.visaExpiryDate.length > 0
      ? new Date(input.visaExpiryDate)
      : input.visaExpiryDate === null || input.visaExpiryDate === ""
        ? null
        : undefined;

  if (expiryDate instanceof Date && Number.isNaN(expiryDate.getTime())) {
    return NextResponse.json(
      { ok: false, error: "Invalid visaExpiryDate" },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.visaApplication.findUnique({
        where: { id },
        select: { id: true, status: true },
      });
      if (!existing) return null;

      const visa = await tx.visaApplication.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          ...(input.hospitalRefNumber !== undefined
            ? { hospitalRefNumber: input.hospitalRefNumber }
            : {}),
          ...(expiryDate !== undefined ? { visaExpiryDate: expiryDate } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
        select: {
          id: true,
          status: true,
          hospitalRefNumber: true,
          visaExpiryDate: true,
          notes: true,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: session.user.id,
          action: "VISA_STATUS_UPDATED",
          entityType: "VISA_APPLICATION",
          entityId: visa.id,
          metadata: {
            previousStatus: existing.status,
            newStatus: input.status,
            hospitalRefNumber: visa.hospitalRefNumber,
          },
          ipAddress: request.headers.get("x-forwarded-for") ?? null,
        },
      });

      return visa;
    });

    if (!updated) {
      return NextResponse.json(
        { ok: false, error: "Visa application not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      visa: {
        ...updated,
        visaExpiryDate: updated.visaExpiryDate?.toISOString() ?? null,
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("PATCH /api/admin/visas/[id] failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update visa application" },
      { status: 500 },
    );
  }
}
