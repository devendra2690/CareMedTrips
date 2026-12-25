import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN,
  REFERRAL_AGENT,
  TRAVEL_AGENT,
  requireApiRole,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const querySchema = z.object({
  agentId: z.uuid().optional(),
  agentCode: z.string().trim().max(64).optional(),
});

// Locked as Admin-only: referralCode, defaultCommissionModel, defaultRateValue, isVerified.
const patchSchema = z.object({
  agentId: z.uuid().optional(),
  fullName: z.string().trim().min(2).max(120),
  companyName: z.string().trim().max(160).nullable().optional(),
  phoneE164: z.string().trim().max(32).nullable().optional(),
  countryCode: z
    .string()
    .trim()
    .length(2, "Use a 2-letter ISO country code")
    .transform((v) => v.toUpperCase()),
  payoutDetailsJson: z.record(z.string(), z.unknown()).optional(),
});

async function resolveAgentId({
  isAdmin,
  entityId,
  queryAgentId,
  queryAgentCode,
}: {
  isAdmin: boolean;
  entityId: string | null;
  queryAgentId?: string;
  queryAgentCode?: string;
}): Promise<string | null> {
  if (!isAdmin) return entityId;
  if (queryAgentId) return queryAgentId;
  if (queryAgentCode) {
    const agent = await prisma.agent.findUnique({
      where: { referralCode: queryAgentCode },
      select: { id: true },
    });
    return agent?.id ?? null;
  }
  if (entityId) return entityId;
  const first = await prisma.agent.findFirst({
    where: { isActive: true, isVerified: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return first?.id ?? null;
}

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiRole([
    REFERRAL_AGENT,
    TRAVEL_AGENT,
    ADMIN,
  ]);
  if (errorResponse) return errorResponse;

  const isAdmin = session.user.role === ADMIN;
  const { searchParams } = new URL(request.url);
  const parsedQuery = querySchema.safeParse({
    agentId: searchParams.get("agentId") ?? undefined,
    agentCode: searchParams.get("agentCode") ?? undefined,
  });

  if (!parsedQuery.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid query parameters" },
      { status: 400 },
    );
  }

  try {
    const agentId = await resolveAgentId({
      isAdmin,
      entityId: session.user.entityId,
      queryAgentId: parsedQuery.data.agentId,
      queryAgentCode: parsedQuery.data.agentCode,
    });

    if (!agentId) {
      return NextResponse.json(
        { ok: false, error: "Partner profile not found" },
        { status: 404 },
      );
    }

    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: {
        id: true,
        referralCode: true,
        agentType: true,
        fullName: true,
        organizationName: true,
        email: true,
        phoneE164: true,
        countryCode: true,
        defaultCommissionModel: true,
        defaultRateValue: true,
        payoutCurrency: true,
        payoutDetails: true,
        isVerified: true,
      },
    });

    if (!agent) {
      return NextResponse.json(
        { ok: false, error: "Partner profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      profile: {
        id: agent.id,
        referralCode: agent.referralCode,
        agentType: agent.agentType,
        fullName: agent.fullName,
        companyName: agent.organizationName ?? "",
        email: agent.email,
        phoneE164: agent.phoneE164 ?? "",
        countryCode: agent.countryCode,
        defaultCommissionModel: agent.defaultCommissionModel,
        defaultRateValue: agent.defaultRateValue.toNumber(),
        payoutCurrency: agent.payoutCurrency,
        payoutDetailsJson: agent.payoutDetails ?? {},
        isVerified: agent.isVerified,
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("GET /api/agent/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load partner profile" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiRole([
    REFERRAL_AGENT,
    TRAVEL_AGENT,
    ADMIN,
  ]);
  if (errorResponse) return errorResponse;

  const isAdmin = session.user.role === ADMIN;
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
      {
        ok: false,
        error: "Invalid partner profile fields",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const agentId = await resolveAgentId({
      isAdmin,
      entityId: session.user.entityId,
      queryAgentId: parsed.data.agentId,
    });

    if (!agentId) {
      return NextResponse.json(
        { ok: false, error: "Partner profile not found" },
        { status: 404 },
      );
    }

    const data = parsed.data;
    const updated = await prisma.agent.update({
      where: { id: agentId },
      data: {
        fullName: data.fullName,
        organizationName: data.companyName || null,
        phoneE164: data.phoneE164 || null,
        countryCode: data.countryCode,
        ...(data.payoutDetailsJson !== undefined
          ? { payoutDetails: data.payoutDetailsJson as Prisma.InputJsonValue }
          : {}),
      },
      select: {
        id: true,
        referralCode: true,
        agentType: true,
        fullName: true,
        organizationName: true,
        email: true,
        phoneE164: true,
        countryCode: true,
        defaultCommissionModel: true,
        defaultRateValue: true,
        payoutCurrency: true,
        payoutDetails: true,
        isVerified: true,
      },
    });

    if (!isAdmin || updated.id === session.user.entityId) {
      await prisma.user.updateMany({
        where: { id: session.user.id },
        data: { name: updated.fullName },
      });
    }

    return NextResponse.json({
      ok: true,
      profile: {
        id: updated.id,
        referralCode: updated.referralCode,
        agentType: updated.agentType,
        fullName: updated.fullName,
        companyName: updated.organizationName ?? "",
        email: updated.email,
        phoneE164: updated.phoneE164 ?? "",
        countryCode: updated.countryCode,
        defaultCommissionModel: updated.defaultCommissionModel,
        defaultRateValue: updated.defaultRateValue.toNumber(),
        payoutCurrency: updated.payoutCurrency,
        payoutDetailsJson: updated.payoutDetails ?? {},
        isVerified: updated.isVerified,
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("PATCH /api/agent/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update partner profile" },
      { status: 500 },
    );
  }
}
