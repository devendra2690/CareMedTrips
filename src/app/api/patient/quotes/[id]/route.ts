import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, PATIENT, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const patchQuoteSchema = z.object({
  action: z.enum(["ACCEPT", "REJECT"]),
  rejectionReason: z.string().trim().max(500).optional(),
});

class QuoteAccessError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { session, errorResponse } = await requireApiRole([PATIENT, ADMIN]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid quote ID" },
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

  const parsed = patchQuoteSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const quote = await tx.quote.findUnique({
        where: { id },
        select: {
          id: true,
          caseId: true,
          status: true,
          currency: true,
          estimatedHospitalDays: true,
          estimatedRecoveryDays: true,
          indicativeCostMin: true,
          indicativeCostMax: true,
          depositRequiredAmount: true,
          case: {
            select: {
              patientId: true,
              patient: { select: { email: true } },
            },
          },
        },
      });

      if (!quote) {
        throw new QuoteAccessError("Quote not found.", 404);
      }

      if (session.user.role !== ADMIN) {
        const ownsById =
          Boolean(session.user.entityId) &&
          quote.case.patientId === session.user.entityId;
        const ownsByEmail =
          Boolean(session.user.email) &&
          quote.case.patient.email.toLowerCase() ===
            session.user.email!.toLowerCase();

        if (!ownsById && !ownsByEmail) {
          throw new QuoteAccessError(
            "Forbidden: this quote does not belong to your account.",
            403,
          );
        }
      }

      if (quote.status !== "SENT") {
        throw new QuoteAccessError(
          `Only SENT quotes can be responded to (current status: ${quote.status}).`,
          409,
        );
      }

      if (input.action === "REJECT") {
        const rejected = await tx.quote.update({
          where: { id: quote.id },
          data: { status: "REJECTED" },
          select: { id: true, status: true, caseId: true },
        });
        return { quote: rejected, caseStatus: null };
      }

      const now = new Date();
      const accepted = await tx.quote.update({
        where: { id: quote.id },
        data: { status: "ACCEPTED", acceptedAt: now },
        select: { id: true, status: true, caseId: true, acceptedAt: true },
      });

      // Reject any other open SENT quotes on the same case.
      await tx.quote.updateMany({
        where: {
          caseId: quote.caseId,
          id: { not: quote.id },
          status: "SENT",
        },
        data: { status: "REJECTED" },
      });

      const updatedCase = await tx.case.update({
        where: { id: quote.caseId },
        data: {
          status: "QUOTE_ACCEPTED",
          depositExpectedAmount: quote.depositRequiredAmount,
          indicativeCostMin: quote.indicativeCostMin,
          indicativeCostMax: quote.indicativeCostMax,
          costCurrency: quote.currency,
          estimatedStayDays: quote.estimatedHospitalDays,
          estimatedRecoveryDays: quote.estimatedRecoveryDays,
        },
        select: { id: true, status: true },
      });

      return {
        quote: {
          ...accepted,
          acceptedAt: accepted.acceptedAt?.toISOString() ?? null,
        },
        caseStatus: updatedCase.status,
      };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof QuoteAccessError) {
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
    console.error("PATCH /api/patient/quotes/[id] failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update quote" },
      { status: 500 },
    );
  }
}
