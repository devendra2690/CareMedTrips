import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface AgentProfileSummary {
  id: string;
  referralCode: string;
  agentType: string;
  fullName: string;
  organizationName: string | null;
  countryCode: string;
  defaultCommissionModel: string;
  defaultRateValue: number;
  payoutCurrency: string;
  isVerified: boolean;
}

export interface ReferralAgentData {
  dbConnected: boolean;
  appUrl: string;
  agent: AgentProfileSummary | null;
  kpis: {
    totalReferrals: number;
    activeCases: number;
    totalEarned: number;
    pendingPayout: number;
  };
  referrals: {
    id: string;
    patientName: string | null;
    patientCountry: string | null;
    caseId: string | null;
    caseStatus: string | null;
    sourceChannel: string;
    status: string;
    attributionExpiresAt: string | null;
    createdAt: string;
  }[];
  payouts: {
    id: string;
    caseId: string;
    appliedModel: string;
    appliedRateValue: number;
    amountDue: number;
    currency: string;
    status: string;
    paymentReference: string | null;
    paidAt: string | null;
  }[];
}

export async function getReferralAgentData(
  opts?: string | { agentId?: string | null; referralCode?: string | null } | null,
): Promise<ReferralAgentData> {
  const resolvedOpts = typeof opts === "string" ? { referralCode: opts } : (opts ?? {});
  const appUrl = (process.env.APP_URL?.trim() || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
  try {
    const agentId = resolvedOpts.agentId?.trim() || null;
    const code = resolvedOpts.referralCode?.trim() || "REF-DR-KAMAU";
    const select = {
      id: true,
      referralCode: true,
      agentType: true,
      fullName: true,
      organizationName: true,
      countryCode: true,
      defaultCommissionModel: true,
      defaultRateValue: true,
      payoutCurrency: true,
      isVerified: true,
    } as const;

    const agent = agentId
      ? await prisma.agent.findFirst({
          where: { id: agentId, isActive: true },
          select,
        })
      : (await prisma.agent.findFirst({
          where: { referralCode: code, isActive: true, isVerified: true },
          select,
        })) ??
        (await prisma.agent.findFirst({
          where: {
            agentType: { not: "TRAVEL_PARTNER" },
            isActive: true,
            isVerified: true,
          },
          orderBy: { createdAt: "asc" },
          select,
        }));

    if (!agent) {
      return {
        dbConnected: true,
        appUrl,
        agent: null,
        kpis: { totalReferrals: 0, activeCases: 0, totalEarned: 0, pendingPayout: 0 },
        referrals: [],
        payouts: [],
      };
    }

    // Strict data minimization: no medical reports, clinical notes, or hospital commission rates.
    const [referrals, payouts] = await Promise.all([
      prisma.agentReferral.findMany({
        where: { agentId: agent.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          sourceChannel: true,
          status: true,
          attributionExpiresAt: true,
          createdAt: true,
          patient: {
            select: {
              fullName: true,
              countryOfResidence: true,
            },
          },
          case: {
            select: {
              id: true,
              status: true,
            },
          },
        },
      }),
      prisma.agentPayout.findMany({
        where: { agentId: agent.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          caseId: true,
          appliedModel: true,
          appliedRateValue: true,
          amountDue: true,
          currency: true,
          status: true,
          paymentReference: true,
          paidAt: true,
        },
      }),
    ]);

    let totalEarned = 0;
    let pendingPayout = 0;
    for (const p of payouts) {
      const amt = p.amountDue.toNumber();
      if (p.status === "PAID") {
        totalEarned = round2(totalEarned + amt);
      } else if (["PENDING_HOSPITAL_RECEIPT", "DUE"].includes(p.status)) {
        pendingPayout = round2(pendingPayout + amt);
      }
    }

    const activeCaseIds = new Set(
      referrals
        .filter(
          (r) =>
            r.case &&
            !["COMPLETED", "CANCELLED"].includes(r.case.status),
        )
        .map((r) => r.case!.id),
    );

    return {
      dbConnected: true,
      appUrl,
      agent: {
        ...agent,
        defaultRateValue: agent.defaultRateValue.toNumber(),
      },
      kpis: {
        totalReferrals: referrals.length,
        activeCases: activeCaseIds.size,
        totalEarned,
        pendingPayout,
      },
      referrals: referrals.map((r) => ({
        id: r.id,
        patientName: r.patient?.fullName ?? null,
        patientCountry: r.patient?.countryOfResidence ?? null,
        caseId: r.case?.id ?? null,
        caseStatus: r.case?.status ?? null,
        sourceChannel: r.sourceChannel,
        status: r.status,
        attributionExpiresAt: r.attributionExpiresAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      payouts: payouts.map((p) => ({
        ...p,
        appliedRateValue: p.appliedRateValue.toNumber(),
        amountDue: p.amountDue.toNumber(),
        paidAt: p.paidAt?.toISOString() ?? null,
      })),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        dbConnected: false,
        appUrl,
        agent: null,
        kpis: { totalReferrals: 0, activeCases: 0, totalEarned: 0, pendingPayout: 0 },
        referrals: [],
        payouts: [],
      };
    }
    throw error;
  }
}

export interface TravelPartnerData {
  dbConnected: boolean;
  agent: AgentProfileSummary | null;
  itineraries: {
    id: string;
    caseId: string;
    status: string;
    inboundAirline: string | null;
    inboundFlightNumber: string | null;
    inboundPnr: string | null;
    inboundArrivalUtc: string | null;
    arrivalAirportCode: string | null;
    returnAirline: string | null;
    returnFlightNumber: string | null;
    returnPnr: string | null;
    returnDepartureUtc: string | null;
    pickupArranged: boolean;
    pickupDriverName: string | null;
    pickupDriverPhoneE164: string | null;
    pickupVehicleInfo: string | null;
    pickupMeetingPoint: string | null;
    hotelName: string | null;
    hotelAddress: string | null;
    hotelPhoneE164: string | null;
    hotelCheckInDate: string | null;
    hotelCheckOutDate: string | null;
    attendantCount: number;
    needsWheelchair: boolean;
    needsAmbulancePickup: boolean;
    dietaryPreferences: string | null;
    needsTranslator: boolean;
    specialAssistanceNotes: string | null;
    patientName: string;
    patientCountry: string;
    caseStatus: string;
    expectedArrivalDate: string | null;
    hospitalName: string | null;
    hospitalCity: string | null;
    visas: {
      travelerName: string;
      status: string;
      visaExpiryDate: string | null;
    }[];
    messages: {
      id: string;
      senderRole: string;
      body: string;
      createdAt: string;
    }[];
  }[];
}

export async function getTravelPartnerData(
  opts?: string | { agentId?: string | null; referralCode?: string | null } | null,
): Promise<TravelPartnerData> {
  const resolvedOpts = typeof opts === "string" ? { referralCode: opts } : (opts ?? {});
  try {
    const agentId = resolvedOpts.agentId?.trim() || null;
    const code = resolvedOpts.referralCode?.trim() || "TRV-MEDWAY-IN";
    const select = {
      id: true,
      referralCode: true,
      agentType: true,
      fullName: true,
      organizationName: true,
      countryCode: true,
      defaultCommissionModel: true,
      defaultRateValue: true,
      payoutCurrency: true,
      isVerified: true,
    } as const;

    const agent = agentId
      ? await prisma.agent.findFirst({
          where: { id: agentId, isActive: true },
          select,
        })
      : (await prisma.agent.findFirst({
          where: { referralCode: code, isActive: true, isVerified: true },
          select,
        })) ??
        (await prisma.agent.findFirst({
          where: {
            agentType: "TRAVEL_PARTNER",
            isActive: true,
            isVerified: true,
          },
          orderBy: { createdAt: "asc" },
          select,
        }));

    if (!agent) {
      return { dbConnected: true, agent: null, itineraries: [] };
    }

    const rows = await prisma.travelItinerary.findMany({
      where: { assignedTravelAgentId: agent.id },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        caseId: true,
        status: true,
        inboundAirline: true,
        inboundFlightNumber: true,
        inboundPnr: true,
        inboundArrivalUtc: true,
        arrivalAirportCode: true,
        returnAirline: true,
        returnFlightNumber: true,
        returnPnr: true,
        returnDepartureUtc: true,
        pickupArranged: true,
        pickupDriverName: true,
        pickupDriverPhoneE164: true,
        pickupVehicleInfo: true,
        pickupMeetingPoint: true,
        hotelName: true,
        hotelAddress: true,
        hotelPhoneE164: true,
        hotelCheckInDate: true,
        hotelCheckOutDate: true,
        attendantCount: true,
        needsWheelchair: true,
        needsAmbulancePickup: true,
        dietaryPreferences: true,
        needsTranslator: true,
        specialAssistanceNotes: true,
        case: {
          select: {
            status: true,
            expectedArrivalDate: true,
            patient: {
              select: { fullName: true, countryOfResidence: true },
            },
            primaryHospital: {
              select: { name: true, city: true },
            },
            visas: {
              select: {
                travelerName: true,
                status: true,
                visaExpiryDate: true,
              },
            },
            // Only LOGISTICS_ONLY messages are exposed to travel partners.
            messages: {
              where: { visibility: "LOGISTICS_ONLY" },
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                senderRole: true,
                body: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    return {
      dbConnected: true,
      agent: {
        ...agent,
        defaultRateValue: agent.defaultRateValue.toNumber(),
      },
      itineraries: rows.map((row) => ({
        id: row.id,
        caseId: row.caseId,
        status: row.status,
        inboundAirline: row.inboundAirline,
        inboundFlightNumber: row.inboundFlightNumber,
        inboundPnr: row.inboundPnr,
        inboundArrivalUtc: row.inboundArrivalUtc?.toISOString() ?? null,
        arrivalAirportCode: row.arrivalAirportCode,
        returnAirline: row.returnAirline,
        returnFlightNumber: row.returnFlightNumber,
        returnPnr: row.returnPnr,
        returnDepartureUtc: row.returnDepartureUtc?.toISOString() ?? null,
        pickupArranged: row.pickupArranged,
        pickupDriverName: row.pickupDriverName,
        pickupDriverPhoneE164: row.pickupDriverPhoneE164,
        pickupVehicleInfo: row.pickupVehicleInfo,
        pickupMeetingPoint: row.pickupMeetingPoint,
        hotelName: row.hotelName,
        hotelAddress: row.hotelAddress,
        hotelPhoneE164: row.hotelPhoneE164,
        hotelCheckInDate: row.hotelCheckInDate?.toISOString() ?? null,
        hotelCheckOutDate: row.hotelCheckOutDate?.toISOString() ?? null,
        attendantCount: row.attendantCount,
        needsWheelchair: row.needsWheelchair,
        needsAmbulancePickup: row.needsAmbulancePickup,
        dietaryPreferences: row.dietaryPreferences,
        needsTranslator: row.needsTranslator,
        specialAssistanceNotes: row.specialAssistanceNotes,
        patientName: row.case.patient.fullName,
        patientCountry: row.case.patient.countryOfResidence,
        caseStatus: row.case.status,
        expectedArrivalDate: row.case.expectedArrivalDate?.toISOString() ?? null,
        hospitalName: row.case.primaryHospital?.name ?? null,
        hospitalCity: row.case.primaryHospital?.city ?? null,
        visas: row.case.visas.map((v) => ({
          ...v,
          visaExpiryDate: v.visaExpiryDate?.toISOString() ?? null,
        })),
        messages: row.case.messages.map((m) => ({
          ...m,
          createdAt: m.createdAt.toISOString(),
        })),
      })),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return { dbConnected: false, agent: null, itineraries: [] };
    }
    throw error;
  }
}
