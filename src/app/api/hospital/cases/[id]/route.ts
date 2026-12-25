import { CommissionType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, HOSPITAL, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const patchCaseSchema = z.object({
  action: z.literal("CONFIRM_DEPOSIT"),
  depositPaidAmount: z.number().positive(),
  depositReference: z.string().trim().min(2).max(160),
  hospitalBillAmount: z.number().positive().optional(),
});

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { session, errorResponse } = await requireApiRole([HOSPITAL, ADMIN]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid case ID" },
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

  const parsed = patchCaseSchema.safeParse(rawBody);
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
      const caseRow = await tx.case.findUnique({
        where: { id },
        select: {
          id: true,
          primaryHospitalId: true,
          primaryDoctorId: true,
          indicativeCostMax: true,
          costCurrency: true,
          primaryDoctor: {
            select: { primarySpecialty: true },
          },
          quotes: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { indicativeCostMax: true, currency: true },
          },
        },
      });

      if (!caseRow) {
        return null;
      }

      if (
        session.user.role !== ADMIN &&
        caseRow.primaryHospitalId !== session.user.entityId
      ) {
        return "FORBIDDEN" as const;
      }

      const updatedCase = await tx.case.update({
        where: { id: caseRow.id },
        data: {
          status: "DEPOSIT_PAID",
          depositPaidAmount: input.depositPaidAmount,
          depositReference: input.depositReference,
        },
        select: {
          id: true,
          status: true,
          depositPaidAmount: true,
          depositReference: true,
        },
      });

      let invoice = null;
      let matchedAgreementTier:
        | "DOCTOR_OVERRIDE"
        | "SPECIALTY"
        | "HOSPITAL_DEFAULT"
        | "NONE" = "NONE";

      if (caseRow.primaryHospitalId) {
        const agreements = await tx.hospitalCommissionAgreement.findMany({
          where: {
            hospitalId: caseRow.primaryHospitalId,
            isActive: true,
          },
          select: {
            id: true,
            doctorId: true,
            specialty: true,
            commissionType: true,
            rateValue: true,
            currency: true,
          },
        });

        // Specificity hierarchy: hospital+doctor -> hospital+specialty -> hospital default
        const doctorMatch = caseRow.primaryDoctorId
          ? agreements.find((a) => a.doctorId === caseRow.primaryDoctorId)
          : undefined;
        const specialtyMatch = caseRow.primaryDoctor?.primarySpecialty
          ? agreements.find(
              (a) =>
                a.doctorId === null &&
                a.specialty?.toLowerCase() ===
                  caseRow.primaryDoctor?.primarySpecialty.toLowerCase(),
            )
          : undefined;
        const defaultMatch = agreements.find(
          (a) => a.doctorId === null && a.specialty === null,
        );

        const agreement = doctorMatch ?? specialtyMatch ?? defaultMatch ?? null;
        if (doctorMatch) matchedAgreementTier = "DOCTOR_OVERRIDE";
        else if (specialtyMatch) matchedAgreementTier = "SPECIALTY";
        else if (defaultMatch) matchedAgreementTier = "HOSPITAL_DEFAULT";

        if (agreement) {
          const billAmount =
            input.hospitalBillAmount ??
            caseRow.quotes[0]?.indicativeCostMax.toNumber() ??
            caseRow.indicativeCostMax?.toNumber() ??
            input.depositPaidAmount;

          const rateValue = agreement.rateValue.toNumber();
          const commissionAmountDue =
            agreement.commissionType === CommissionType.PERCENTAGE
              ? round2((billAmount * rateValue) / 100)
              : round2(rateValue);

          const year = new Date().getUTCFullYear();
          const shortCode = caseRow.id.slice(0, 8).toUpperCase();
          const invoiceNumber = `INV-FC-${year}-${shortCode}-${Date.now().toString().slice(-4)}`;

          const createdInvoice = await tx.commissionInvoice.create({
            data: {
              caseId: caseRow.id,
              hospitalId: caseRow.primaryHospitalId,
              doctorId: caseRow.primaryDoctorId,
              agreementId: agreement.id,
              hospitalBillAmount: billAmount,
              commissionableAmount: billAmount,
              billCurrency: caseRow.quotes[0]?.currency ?? caseRow.costCurrency,
              appliedCommissionType: agreement.commissionType,
              appliedRateValue: rateValue,
              commissionAmountDue,
              invoiceNumber,
              status: "DRAFT",
              notes: `Auto-drafted upon offline deposit confirmation (${input.depositReference}). Tier: ${matchedAgreementTier}.`,
            },
            select: {
              id: true,
              invoiceNumber: true,
              status: true,
              hospitalBillAmount: true,
              billCurrency: true,
              appliedCommissionType: true,
              appliedRateValue: true,
              commissionAmountDue: true,
            },
          });

          invoice = {
            ...createdInvoice,
            hospitalBillAmount: createdInvoice.hospitalBillAmount.toNumber(),
            appliedRateValue: createdInvoice.appliedRateValue.toNumber(),
            commissionAmountDue: createdInvoice.commissionAmountDue.toNumber(),
          };
        }
      }

      return {
        case: {
          ...updatedCase,
          depositPaidAmount: updatedCase.depositPaidAmount.toNumber(),
        },
        invoice,
        matchedAgreementTier,
      };
    });

    if (result === "FORBIDDEN") {
      return NextResponse.json(
        { ok: false, error: "Forbidden: case belongs to another hospital." },
        { status: 403 },
      );
    }
    if (!result) {
      return NextResponse.json(
        { ok: false, error: "Case not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("PATCH /api/hospital/cases/[id] failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to confirm deposit" },
      { status: 500 },
    );
  }
}
