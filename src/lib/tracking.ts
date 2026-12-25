import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const VISITOR_COOKIE_NAME = "fc_visitor_id";
export const REF_COOKIE_NAME = "fc_ref_code";
export const VISITOR_HEADER_NAME = "x-fc-visitor-id";
export const REF_HEADER_NAME = "x-fc-ref-code";

export const VISITOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year
export const REF_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 270; // 9 months
const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;

function normalizeCountryCode(value: string | null | undefined): string | null {
  if (!value) return null;
  const upper = value.trim().toUpperCase();
  return COUNTRY_CODE_REGEX.test(upper) ? upper : null;
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export interface GetOrCreateVisitorSessionInput {
  visitorId: string;
  refCode?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  referrerUrl?: string | null;
  countryCode?: string | null;
  deviceType?: string | null;
}

export async function getOrCreateVisitorSession({
  visitorId,
  refCode,
  utmSource,
  utmMedium,
  utmCampaign,
  referrerUrl,
  countryCode,
  deviceType,
}: GetOrCreateVisitorSessionInput) {
  const normalizedRefCode = refCode?.trim() || null;
  const activeAgent = normalizedRefCode
    ? await prisma.agent.findFirst({
        where: {
          referralCode: normalizedRefCode,
          isActive: true,
        },
        select: { id: true },
      })
    : null;

  const now = new Date();
  const activeSince = new Date(now.getTime() - SESSION_IDLE_TIMEOUT_MS);

  const existingSession = await prisma.visitorSession.findFirst({
    where: {
      visitorId,
      endedAt: null,
      lastSeenAt: { gte: activeSince },
    },
    orderBy: { lastSeenAt: "desc" },
  });

  if (existingSession) {
    return prisma.visitorSession.update({
      where: { id: existingSession.id },
      data: {
        lastSeenAt: now,
        // Preserve first-touch agent attribution if already recorded.
        ...(existingSession.referredByAgentId === null && activeAgent
          ? { referredByAgentId: activeAgent.id }
          : {}),
      },
    });
  }

  return prisma.visitorSession.create({
    data: {
      visitorId,
      referredByAgentId: activeAgent?.id ?? null,
      utmSource: utmSource?.trim() || null,
      utmMedium: utmMedium?.trim() || null,
      utmCampaign: utmCampaign?.trim() || null,
      referrerUrl: referrerUrl?.trim() || null,
      countryCode: normalizeCountryCode(countryCode),
      deviceType: deviceType?.trim() || null,
      startedAt: now,
      lastSeenAt: now,
    },
  });
}

export interface StitchVisitorResult {
  visitorSessionsUpdated: number;
  searchEventsUpdated: number;
  profileViewsUpdated: number;
  attributedAgentId: string | null;
  referralCreated: boolean;
}

async function runStitchVisitor(
  tx: Prisma.TransactionClient,
  visitorId: string,
  patientId: string,
  refCode?: string,
): Promise<StitchVisitorResult> {
  const [sessionsResult, searchEventsResult, profileViewsResult] =
    await Promise.all([
      tx.visitorSession.updateMany({
        where: { visitorId, patientId: null },
        data: { patientId },
      }),
      tx.searchEvent.updateMany({
        where: { visitorId, patientId: null },
        data: { patientId },
      }),
      tx.profileView.updateMany({
        where: { visitorId, patientId: null },
        data: { patientId },
      }),
    ]);

  let attributedAgentId: string | null = null;
  let referralCreated = false;

  const normalizedRefCode = refCode?.trim() || null;
  if (normalizedRefCode) {
    const activeAgent = await tx.agent.findFirst({
      where: {
        referralCode: normalizedRefCode,
        isActive: true,
      },
      select: { id: true },
    });

    if (activeAgent) {
      const patient = await tx.patient.findUnique({
        where: { id: patientId },
        select: { referredByAgentId: true },
      });

      if (patient && !patient.referredByAgentId) {
        // Guard against concurrent stitching overwriting first-touch attribution.
        const updated = await tx.patient.updateMany({
          where: {
            id: patientId,
            referredByAgentId: null,
          },
          data: {
            referredByAgentId: activeAgent.id,
          },
        });

        if (updated.count === 1) {
          await tx.agentReferral.create({
            data: {
              agentId: activeAgent.id,
              patientId,
              sourceChannel: "REFERRAL_LINK",
              attributionExpiresAt: addMonths(new Date(), 9),
            },
          });
          attributedAgentId = activeAgent.id;
          referralCreated = true;
        }
      }
    }
  }

  return {
    visitorSessionsUpdated: sessionsResult.count,
    searchEventsUpdated: searchEventsResult.count,
    profileViewsUpdated: profileViewsResult.count,
    attributedAgentId,
    referralCreated,
  };
}

export async function stitchVisitorToPatient(
  visitorId: string,
  patientId: string,
  refCode?: string,
  tx?: Prisma.TransactionClient,
): Promise<StitchVisitorResult> {
  if (tx) {
    return runStitchVisitor(tx, visitorId, patientId, refCode);
  }
  return prisma.$transaction((innerTx) =>
    runStitchVisitor(innerTx, visitorId, patientId, refCode),
  );
}
