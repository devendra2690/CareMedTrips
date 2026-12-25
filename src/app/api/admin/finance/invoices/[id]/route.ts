import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const patchInvoiceSchema = z.object({
  status: z.enum(["DUE", "DISPUTED", "WAIVED"]),
  invoiceNumber: z.string().trim().min(2).max(100).optional(),
  commissionableAmount: z.number().positive().optional(),
  commissionAmountDue: z.number().min(0).optional(),
  dueDate: z.string().trim().optional(),
  notes: z.string().trim().max(1000).optional(),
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
      { ok: false, error: "Invalid invoice ID" },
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

  const parsed = patchInvoiceSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const parsedDueDate = input.dueDate
    ? new Date(input.dueDate)
    : input.status === "DUE"
      ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
      : undefined;
  if (parsedDueDate && Number.isNaN(parsedDueDate.getTime())) {
    return NextResponse.json(
      { ok: false, error: "Invalid dueDate format" },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.commissionInvoice.findUnique({
        where: { id },
        select: { id: true, status: true },
      });
      if (!existing) return null;

      const inv = await tx.commissionInvoice.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          ...(input.invoiceNumber ? { invoiceNumber: input.invoiceNumber } : {}),
          ...(input.commissionableAmount !== undefined
            ? { commissionableAmount: input.commissionableAmount }
            : {}),
          ...(input.commissionAmountDue !== undefined
            ? { commissionAmountDue: input.commissionAmountDue }
            : {}),
          ...(parsedDueDate ? { dueDate: parsedDueDate } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
        select: {
          id: true,
          invoiceNumber: true,
          status: true,
          commissionAmountDue: true,
          dueDate: true,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: session.user.id,
          action: `INVOICE_MARKED_${input.status}`,
          entityType: "COMMISSION_INVOICE",
          entityId: inv.id,
          metadata: {
            previousStatus: existing.status,
            newStatus: input.status,
            invoiceNumber: inv.invoiceNumber,
            commissionAmountDue: inv.commissionAmountDue.toNumber(),
          },
          ipAddress: request.headers.get("x-forwarded-for") ?? null,
        },
      });

      return inv;
    });

    if (!updated) {
      return NextResponse.json(
        { ok: false, error: "Invoice not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      invoice: {
        ...updated,
        commissionAmountDue: updated.commissionAmountDue.toNumber(),
        dueDate: updated.dueDate?.toISOString() ?? null,
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("PATCH /api/admin/finance/invoices/[id] failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update invoice" },
      { status: 500 },
    );
  }
}
