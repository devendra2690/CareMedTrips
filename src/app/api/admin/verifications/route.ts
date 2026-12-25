import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const verificationSchema = z.discriminatedUnion("entityType", [
  z.object({
    entityType: z.enum(["DOCTOR", "HOSPITAL", "CREDENTIAL", "AGENT"]),
    entityId: z.uuid(),
    isVerified: z.boolean(),
  }),
  z.object({
    entityType: z.literal("REVIEW"),
    entityId: z.uuid(),
    status: z.enum(["PUBLISHED", "HIDDEN", "PENDING"]),
  }),
]);

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiRole([ADMIN]);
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

  const parsed = verificationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      if (input.entityType === "DOCTOR") {
        await tx.doctor.update({
          where: { id: input.entityId },
          data: { isVerified: input.isVerified },
        });
      } else if (input.entityType === "HOSPITAL") {
        await tx.hospital.update({
          where: { id: input.entityId },
          data: { isVerified: input.isVerified },
        });
      } else if (input.entityType === "CREDENTIAL") {
        await tx.doctorCredential.update({
          where: { id: input.entityId },
          data: { isVerified: input.isVerified },
        });
      } else if (input.entityType === "AGENT") {
        await tx.agent.update({
          where: { id: input.entityId },
          data: { isVerified: input.isVerified },
        });
      } else if (input.entityType === "REVIEW") {
        await tx.review.update({
          where: { id: input.entityId },
          data: {
            status: input.status,
            ...(input.status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
          },
        });
      }

      await tx.adminAuditLog.create({
        data: {
          actorUserId: session.user.id,
          action:
            input.entityType === "REVIEW"
              ? `REVIEW_${input.status}`
              : `${input.entityType}_${input.isVerified ? "VERIFIED" : "UNVERIFIED"}`,
          entityType: input.entityType,
          entityId: input.entityId,
          metadata:
            input.entityType === "REVIEW"
              ? { status: input.status }
              : { isVerified: input.isVerified },
          ipAddress: request.headers.get("x-forwarded-for") ?? null,
        },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("PATCH /api/admin/verifications failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update verification status" },
      { status: 500 },
    );
  }
}
