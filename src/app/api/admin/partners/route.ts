import { PartnerInquiryStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const patchSchema = z.object({
  id: z.uuid(),
  status: z.nativeEnum(PartnerInquiryStatus),
  adminNotes: z.string().trim().max(2000).nullable().optional(),
});

export async function GET() {
  const { errorResponse } = await requireApiRole([ADMIN]);
  if (errorResponse) return errorResponse;

  try {
    const inquiries = await prisma.partnerInquiry.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 200,
    });

    return NextResponse.json({
      ok: true,
      inquiries: inquiries.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("GET /api/admin/partners failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load partner inquiries" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiRole([ADMIN]);
  if (errorResponse) return errorResponse;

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
      { ok: false, error: "Invalid payload" },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.partnerInquiry.update({
        where: { id: parsed.data.id },
        data: {
          status: parsed.data.status,
          ...(parsed.data.adminNotes !== undefined
            ? { adminNotes: parsed.data.adminNotes || null }
            : {}),
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: session.user.id,
          action: "ADMIN_PARTNER_INQUIRY_UPDATED",
          entityType: "PARTNER_INQUIRY",
          entityId: row.id,
          metadata: {
            email: row.email,
            partnerType: row.partnerType,
            status: row.status,
          },
        },
      });

      return row;
    });

    return NextResponse.json({
      ok: true,
      inquiry: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("PATCH /api/admin/partners failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update inquiry" },
      { status: 500 },
    );
  }
}
