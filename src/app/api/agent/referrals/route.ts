import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, REFERRAL_AGENT, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const referralLeadSchema = z.object({
  agentCode: z.string().trim().max(64).optional(),
  fullName: z.string().trim().min(2).max(150),
  email: z.email().transform((s) => s.trim().toLowerCase()),
  phoneE164: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{6,14}$/, "Use E.164 format, e.g. +254700123456")
    .optional()
    .or(z.literal("")),
  countryOfResidence: z
    .string()
    .trim()
    .length(2)
    .transform((s) => s.toUpperCase()),
  agentNotes: z.string().trim().max(1000).optional(),
});

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiRole([REFERRAL_AGENT, ADMIN]);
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

  const parsed = referralLeadSchema.safeParse(rawBody);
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
    const isAdmin = session.user.role === ADMIN;
    const agent = isAdmin
      ? await prisma.agent.findFirst({
          where: {
            referralCode: input.agentCode?.trim() || "REF-DR-KAMAU",
            isActive: true,
          },
          select: { id: true, referralCode: true },
        })
      : await prisma.agent.findFirst({
          where: {
            id: session.user.entityId ?? "",
            isActive: true,
          },
          select: { id: true, referralCode: true },
        });

    if (!agent) {
      return NextResponse.json(
        { ok: false, error: "Active referral agent not found." },
        { status: 404 },
      );
    }

    const existingPatient = await prisma.patient.findUnique({
      where: { email: input.email },
      select: { id: true },
    });

    if (existingPatient) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "A patient with this email already exists in CareMedTrips. Duplicate lead submissions are blocked to protect referral attribution.",
        },
        { status: 409 },
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const patient = await tx.patient.create({
        data: {
          referredByAgentId: agent.id,
          fullName: input.fullName,
          email: input.email,
          phoneE164: input.phoneE164 || null,
          countryOfResidence: input.countryOfResidence,
        },
        select: { id: true, fullName: true, countryOfResidence: true },
      });

      const referral = await tx.agentReferral.create({
        data: {
          agentId: agent.id,
          patientId: patient.id,
          sourceChannel: "AGENT_PORTAL",
          status: "SUBMITTED",
          attributionExpiresAt: addMonths(new Date(), 9),
          agentNotes: input.agentNotes || null,
        },
        select: {
          id: true,
          status: true,
          sourceChannel: true,
          attributionExpiresAt: true,
        },
      });

      return { patient, referral };
    });

    return NextResponse.json(
      {
        ok: true,
        referral: {
          id: created.referral.id,
          status: created.referral.status,
          sourceChannel: created.referral.sourceChannel,
          attributionExpiresAt:
            created.referral.attributionExpiresAt?.toISOString() ?? null,
          patientName: created.patient.fullName,
          patientCountry: created.patient.countryOfResidence,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("POST /api/agent/referrals failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to submit referral lead" },
      { status: 500 },
    );
  }
}
