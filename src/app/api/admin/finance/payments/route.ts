import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const paymentSchema = z.object({
  hospitalId: z.uuid(),
  amountReceived: z.number().positive(),
  currency: z.string().trim().length(3).default("INR"),
  paymentMethod: z.string().trim().max(80).optional(),
  paymentReference: z.string().trim().min(2).max(160),
  receivedAt: z.string().trim().optional(),
  notes: z.string().trim().max(1000).optional(),
  allocations: z
    .array(
      z.object({
        invoiceId: z.uuid(),
        allocatedAmount: z.number().positive(),
      }),
    )
    .min(1),
});

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function POST(request: Request) {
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

  const parsed = paymentSchema.safeParse(rawBody);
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
  const receivedDate = input.receivedAt ? new Date(input.receivedAt) : new Date();
  if (Number.isNaN(receivedDate.getTime())) {
    return NextResponse.json(
      { ok: false, error: "Invalid receivedAt date" },
      { status: 400 },
    );
  }

  const totalAllocated = round2(
    input.allocations.reduce((sum, a) => sum + a.allocatedAmount, 0),
  );
  if (totalAllocated > round2(input.amountReceived) + 0.01) {
    return NextResponse.json(
      {
        ok: false,
        error: `Allocated total (${totalAllocated}) exceeds payment amount (${input.amountReceived}).`,
      },
      { status: 400 },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.commissionPayment.create({
        data: {
          hospitalId: input.hospitalId,
          amountReceived: input.amountReceived,
          currency: input.currency.toUpperCase(),
          paymentMethod: input.paymentMethod ?? null,
          paymentReference: input.paymentReference,
          receivedAt: receivedDate,
          notes: input.notes ?? null,
          recordedBy: session.user.id,
        },
        select: { id: true, paymentReference: true, amountReceived: true },
      });

      let payoutsUnlocked = 0;
      const updatedInvoices: { id: string; status: string; amountReceived: number }[] =
        [];

      for (const alloc of input.allocations) {
        const inv = await tx.commissionInvoice.findUnique({
          where: { id: alloc.invoiceId },
          select: {
            id: true,
            commissionAmountDue: true,
            amountReceived: true,
            status: true,
          },
        });
        if (!inv) continue;

        await tx.commissionPaymentAllocation.create({
          data: {
            paymentId: payment.id,
            invoiceId: inv.id,
            allocatedAmount: alloc.allocatedAmount,
          },
        });

        const nextReceived = round2(
          inv.amountReceived.toNumber() + alloc.allocatedAmount,
        );
        const isPaid = nextReceived >= inv.commissionAmountDue.toNumber() - 0.01;
        const nextStatus = isPaid ? "PAID" : "PARTIALLY_PAID";

        await tx.commissionInvoice.update({
          where: { id: inv.id },
          data: {
            amountReceived: nextReceived,
            status: nextStatus,
            paymentReference: input.paymentReference,
            ...(isPaid ? { paidAt: new Date() } : {}),
          },
        });

        updatedInvoices.push({
          id: inv.id,
          status: nextStatus,
          amountReceived: nextReceived,
        });

        // Unlock any linked AgentPayout rows once the hospital invoice is PAID.
        if (isPaid) {
          const unlocked = await tx.agentPayout.updateMany({
            where: {
              hospitalInvoiceId: inv.id,
              status: "PENDING_HOSPITAL_RECEIPT",
            },
            data: { status: "DUE" },
          });
          payoutsUnlocked += unlocked.count;
        }
      }

      await tx.adminAuditLog.create({
        data: {
          actorUserId: session.user.id,
          action: "COMMISSION_PAYMENT_RECORDED",
          entityType: "COMMISSION_PAYMENT",
          entityId: payment.id,
          metadata: {
            hospitalId: input.hospitalId,
            amountReceived: input.amountReceived,
            currency: input.currency.toUpperCase(),
            paymentReference: input.paymentReference,
            allocationCount: input.allocations.length,
            updatedInvoices,
            agentPayoutsUnlocked: payoutsUnlocked,
          },
          ipAddress: request.headers.get("x-forwarded-for") ?? null,
        },
      });

      return {
        paymentId: payment.id,
        updatedInvoices,
        agentPayoutsUnlocked: payoutsUnlocked,
      };
    });

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("POST /api/admin/finance/payments failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to record commission payment" },
      { status: 500 },
    );
  }
}
