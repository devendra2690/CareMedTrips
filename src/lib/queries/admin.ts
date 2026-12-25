import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface AdminVerificationsData {
  dbConnected: boolean;
  doctors: {
    id: string;
    fullName: string;
    slug: string;
    primarySpecialty: string;
    registrationNumber: string | null;
    isVerified: boolean;
    createdAt: string;
  }[];
  hospitals: {
    id: string;
    name: string;
    slug: string;
    city: string;
    jciAccredited: boolean;
    nabhAccredited: boolean;
    isVerified: boolean;
    createdAt: string;
  }[];
  credentials: {
    id: string;
    doctorName: string;
    credentialType: string;
    title: string;
    institution: string;
    credentialId: string | null;
    isVerified: boolean;
  }[];
  reviews: {
    id: string;
    doctorName: string;
    hospitalName: string | null;
    rating: number;
    headline: string | null;
    body: string;
    status: string;
    isVerifiedPatient: boolean;
    createdAt: string;
  }[];
  agents: {
    id: string;
    fullName: string;
    organizationName: string | null;
    referralCode: string;
    agentType: string;
    countryCode: string;
    isVerified: boolean;
    isActive: boolean;
  }[];
}

export async function getAdminVerificationsData(): Promise<AdminVerificationsData> {
  try {
    const [doctors, hospitals, credentials, reviews, agents] = await Promise.all([
      prisma.doctor.findMany({
        orderBy: [{ isVerified: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          fullName: true,
          slug: true,
          primarySpecialty: true,
          registrationNumber: true,
          isVerified: true,
          createdAt: true,
        },
      }),
      prisma.hospital.findMany({
        orderBy: [{ isVerified: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          city: true,
          jciAccredited: true,
          nabhAccredited: true,
          isVerified: true,
          createdAt: true,
        },
      }),
      prisma.doctorCredential.findMany({
        orderBy: [{ isVerified: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          credentialType: true,
          title: true,
          institution: true,
          credentialId: true,
          isVerified: true,
          doctor: { select: { fullName: true } },
        },
      }),
      prisma.review.findMany({
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          rating: true,
          headline: true,
          body: true,
          status: true,
          isVerifiedPatient: true,
          createdAt: true,
          doctor: { select: { fullName: true } },
          hospital: { select: { name: true } },
        },
      }),
      prisma.agent.findMany({
        orderBy: [{ isVerified: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          fullName: true,
          organizationName: true,
          referralCode: true,
          agentType: true,
          countryCode: true,
          isVerified: true,
          isActive: true,
        },
      }),
    ]);

    return {
      dbConnected: true,
      doctors: doctors.map((d) => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
      })),
      hospitals: hospitals.map((h) => ({
        ...h,
        createdAt: h.createdAt.toISOString(),
      })),
      credentials: credentials.map((c) => ({
        id: c.id,
        doctorName: c.doctor.fullName,
        credentialType: c.credentialType,
        title: c.title,
        institution: c.institution,
        credentialId: c.credentialId,
        isVerified: c.isVerified,
      })),
      reviews: reviews.map((r) => ({
        id: r.id,
        doctorName: r.doctor.fullName,
        hospitalName: r.hospital?.name ?? null,
        rating: r.rating,
        headline: r.headline,
        body: r.body,
        status: r.status,
        isVerifiedPatient: r.isVerifiedPatient,
        createdAt: r.createdAt.toISOString(),
      })),
      agents,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        dbConnected: false,
        doctors: [],
        hospitals: [],
        credentials: [],
        reviews: [],
        agents: [],
      };
    }
    throw error;
  }
}

export interface AdminCasesData {
  dbConnected: boolean;
  cases: {
    id: string;
    status: string;
    priority: string;
    assignedCoordinatorId: string | null;
    slaDueAt: string | null;
    isSlaBreached: boolean;
    patientName: string;
    patientCountry: string;
    doctorName: string | null;
    hospitalName: string | null;
    travelStatus: string | null;
    openHospitalDocRequests: number;
    latestQuote: {
      indicativeCostMin: number;
      indicativeCostMax: number;
      currency: string;
      status: string;
    } | null;
    updatedAt: string;
  }[];
}

export async function getAdminCasesData(): Promise<AdminCasesData> {
  try {
    const rows = await prisma.case.findMany({
      orderBy: [{ slaDueAt: "asc" }, { updatedAt: "desc" }],
      select: {
        id: true,
        status: true,
        priority: true,
        assignedCoordinatorId: true,
        slaDueAt: true,
        updatedAt: true,
        patient: { select: { fullName: true, countryOfResidence: true } },
        primaryDoctor: { select: { fullName: true } },
        primaryHospital: { select: { name: true } },
        travelItinerary: { select: { status: true } },
        documents: {
          where: {
            direction: "REQUESTED_FROM_HOSPITAL",
            status: "REQUESTED",
          },
          select: { id: true },
        },
        quotes: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            indicativeCostMin: true,
            indicativeCostMax: true,
            currency: true,
            status: true,
          },
        },
      },
    });

    const nowMs = Date.now();
    return {
      dbConnected: true,
      cases: rows.map((c) => ({
        id: c.id,
        status: c.status,
        priority: c.priority,
        assignedCoordinatorId: c.assignedCoordinatorId,
        slaDueAt: c.slaDueAt?.toISOString() ?? null,
        isSlaBreached:
          c.slaDueAt !== null &&
          c.slaDueAt.getTime() < nowMs &&
          !["COMPLETED", "CANCELLED"].includes(c.status),
        patientName: c.patient.fullName,
        patientCountry: c.patient.countryOfResidence,
        doctorName: c.primaryDoctor?.fullName ?? null,
        hospitalName: c.primaryHospital?.name ?? null,
        travelStatus: c.travelItinerary?.status ?? null,
        openHospitalDocRequests: c.documents.length,
        latestQuote: c.quotes[0]
          ? {
              indicativeCostMin: c.quotes[0].indicativeCostMin.toNumber(),
              indicativeCostMax: c.quotes[0].indicativeCostMax.toNumber(),
              currency: c.quotes[0].currency,
              status: c.quotes[0].status,
            }
          : null,
        updatedAt: c.updatedAt.toISOString(),
      })),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return { dbConnected: false, cases: [] };
    }
    throw error;
  }
}

export interface AdminVisasData {
  dbConnected: boolean;
  visas: {
    id: string;
    caseId: string;
    travelerType: string;
    travelerName: string;
    nationality: string;
    passportExpiryDate: string | null;
    status: string;
    hospitalRefNumber: string | null;
    visaExpiryDate: string | null;
    notes: string | null;
    patientName: string;
    hospitalName: string | null;
  }[];
  statusCounts: Record<string, number>;
}

export async function getAdminVisasData(): Promise<AdminVisasData> {
  try {
    const rows = await prisma.visaApplication.findMany({
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        caseId: true,
        travelerType: true,
        travelerName: true,
        nationality: true,
        passportExpiryDate: true,
        status: true,
        hospitalRefNumber: true,
        visaExpiryDate: true,
        notes: true,
        case: {
          select: {
            patient: { select: { fullName: true } },
            primaryHospital: { select: { name: true } },
          },
        },
      },
    });

    const statusCounts: Record<string, number> = {};
    for (const v of rows) {
      statusCounts[v.status] = (statusCounts[v.status] ?? 0) + 1;
    }

    return {
      dbConnected: true,
      visas: rows.map((v) => ({
        id: v.id,
        caseId: v.caseId,
        travelerType: v.travelerType,
        travelerName: v.travelerName,
        nationality: v.nationality,
        passportExpiryDate: v.passportExpiryDate?.toISOString() ?? null,
        status: v.status,
        hospitalRefNumber: v.hospitalRefNumber,
        visaExpiryDate: v.visaExpiryDate?.toISOString() ?? null,
        notes: v.notes,
        patientName: v.case.patient.fullName,
        hospitalName: v.case.primaryHospital?.name ?? null,
      })),
      statusCounts,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return { dbConnected: false, visas: [], statusCounts: {} };
    }
    throw error;
  }
}

export interface AdminFinanceData {
  dbConnected: boolean;
  kpis: {
    totalCollected: number;
    totalReceivable: number;
    pipelineEstimated: number;
  };
  hospitalSummaries: {
    hospitalId: string;
    hospitalName: string;
    city: string;
    billedCases: number;
    totalEarned: number;
    totalPending: number;
    projectedPipeline: number;
  }[];
  invoices: {
    id: string;
    caseId: string;
    hospitalId: string;
    hospitalName: string;
    patientName: string;
    invoiceNumber: string | null;
    hospitalBillAmount: number;
    commissionableAmount: number;
    commissionAmountDue: number;
    amountReceived: number;
    balanceDue: number;
    billCurrency: string;
    status: string;
    dueDate: string | null;
    daysOverdue: number;
  }[];
  payments: {
    id: string;
    hospitalName: string;
    amountReceived: number;
    currency: string;
    paymentMethod: string | null;
    paymentReference: string;
    receivedAt: string;
    allocations: {
      invoiceId: string;
      invoiceNumber: string | null;
      allocatedAmount: number;
    }[];
  }[];
  agentPayouts: {
    id: string;
    agentName: string;
    referralCode: string;
    caseId: string;
    invoiceNumber: string | null;
    appliedModel: string;
    appliedRateValue: number;
    amountDue: number;
    currency: string;
    status: string;
    paymentReference: string | null;
  }[];
}

export async function getAdminFinanceData(): Promise<AdminFinanceData> {
  try {
    const [hospitals, invoices, payments, agentPayouts, pipelineCases] =
      await Promise.all([
        prisma.hospital.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true, city: true },
        }),
        prisma.commissionInvoice.findMany({
          orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
          select: {
            id: true,
            caseId: true,
            hospitalId: true,
            invoiceNumber: true,
            hospitalBillAmount: true,
            commissionableAmount: true,
            commissionAmountDue: true,
            amountReceived: true,
            billCurrency: true,
            status: true,
            dueDate: true,
            hospital: { select: { name: true } },
            case: { select: { patient: { select: { fullName: true } } } },
          },
        }),
        prisma.commissionPayment.findMany({
          orderBy: { receivedAt: "desc" },
          take: 25,
          select: {
            id: true,
            amountReceived: true,
            currency: true,
            paymentMethod: true,
            paymentReference: true,
            receivedAt: true,
            hospital: { select: { name: true } },
            allocations: {
              select: {
                invoiceId: true,
                allocatedAmount: true,
                invoice: { select: { invoiceNumber: true } },
              },
            },
          },
        }),
        prisma.agentPayout.findMany({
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
            agent: { select: { fullName: true, referralCode: true } },
            hospitalInvoice: { select: { invoiceNumber: true } },
          },
        }),
        prisma.case.findMany({
          where: {
            status: {
              in: [
                "QUOTED",
                "QUOTE_ACCEPTED",
                "DEPOSIT_PAID",
                "VISA_PREP",
                "VISA_APPROVED",
                "TRAVEL_CONFIRMED",
                "IN_TREATMENT",
                "RECOVERY",
              ],
            },
            primaryHospitalId: { not: null },
            commissionInvoices: { none: {} },
          },
          select: {
            primaryHospitalId: true,
            indicativeCostMax: true,
          },
        }),
      ]);

    const todayMs = new Date().setUTCHours(0, 0, 0, 0);

    let totalCollected = 0;
    let totalReceivable = 0;
    let pipelineEstimated = 0;

    const hospitalAgg = new Map<
      string,
      {
        hospitalId: string;
        hospitalName: string;
        city: string;
        billedCaseIds: Set<string>;
        totalEarned: number;
        totalPending: number;
        projectedPipeline: number;
      }
    >();

    for (const h of hospitals) {
      hospitalAgg.set(h.id, {
        hospitalId: h.id,
        hospitalName: h.name,
        city: h.city,
        billedCaseIds: new Set(),
        totalEarned: 0,
        totalPending: 0,
        projectedPipeline: 0,
      });
    }

    const formattedInvoices = invoices.map((inv) => {
      const due = inv.commissionAmountDue.toNumber();
      const received = inv.amountReceived.toNumber();
      const balanceDue = round2(Math.max(0, due - received));
      const daysOverdue =
        inv.dueDate &&
        ["DUE", "PARTIALLY_PAID", "DISPUTED"].includes(inv.status) &&
        inv.dueDate.getTime() < todayMs
          ? Math.floor((todayMs - inv.dueDate.getTime()) / MS_PER_DAY)
          : 0;

      const agg = hospitalAgg.get(inv.hospitalId);
      if (agg) {
        agg.billedCaseIds.add(inv.caseId);
        if (inv.status === "PAID") {
          agg.totalEarned = round2(agg.totalEarned + received);
        } else if (["DRAFT", "DUE", "PARTIALLY_PAID", "DISPUTED"].includes(inv.status)) {
          agg.totalEarned = round2(agg.totalEarned + received);
          agg.totalPending = round2(agg.totalPending + balanceDue);
        }
      }

      if (inv.status !== "WAIVED") {
        totalCollected = round2(totalCollected + received);
        if (inv.status !== "PAID") {
          totalReceivable = round2(totalReceivable + balanceDue);
        }
      }

      return {
        id: inv.id,
        caseId: inv.caseId,
        hospitalId: inv.hospitalId,
        hospitalName: inv.hospital.name,
        patientName: inv.case.patient.fullName,
        invoiceNumber: inv.invoiceNumber,
        hospitalBillAmount: inv.hospitalBillAmount.toNumber(),
        commissionableAmount: inv.commissionableAmount.toNumber(),
        commissionAmountDue: due,
        amountReceived: received,
        balanceDue,
        billCurrency: inv.billCurrency,
        status: inv.status,
        dueDate: inv.dueDate?.toISOString() ?? null,
        daysOverdue,
      };
    });

    // Estimate 12% baseline platform fee on active cases without an invoice yet.
    for (const c of pipelineCases) {
      if (!c.primaryHospitalId || !c.indicativeCostMax) continue;
      const estimatedFee = round2(c.indicativeCostMax.toNumber() * 0.12);
      pipelineEstimated = round2(pipelineEstimated + estimatedFee);
      const agg = hospitalAgg.get(c.primaryHospitalId);
      if (agg) {
        agg.projectedPipeline = round2(agg.projectedPipeline + estimatedFee);
      }
    }

    return {
      dbConnected: true,
      kpis: {
        totalCollected,
        totalReceivable,
        pipelineEstimated,
      },
      hospitalSummaries: Array.from(hospitalAgg.values()).map((a) => ({
        hospitalId: a.hospitalId,
        hospitalName: a.hospitalName,
        city: a.city,
        billedCases: a.billedCaseIds.size,
        totalEarned: a.totalEarned,
        totalPending: a.totalPending,
        projectedPipeline: a.projectedPipeline,
      })),
      invoices: formattedInvoices,
      payments: payments.map((p) => ({
        id: p.id,
        hospitalName: p.hospital.name,
        amountReceived: p.amountReceived.toNumber(),
        currency: p.currency,
        paymentMethod: p.paymentMethod,
        paymentReference: p.paymentReference,
        receivedAt: p.receivedAt.toISOString(),
        allocations: p.allocations.map((al) => ({
          invoiceId: al.invoiceId,
          invoiceNumber: al.invoice.invoiceNumber,
          allocatedAmount: al.allocatedAmount.toNumber(),
        })),
      })),
      agentPayouts: agentPayouts.map((ap) => ({
        id: ap.id,
        agentName: ap.agent.fullName,
        referralCode: ap.agent.referralCode,
        caseId: ap.caseId,
        invoiceNumber: ap.hospitalInvoice?.invoiceNumber ?? null,
        appliedModel: ap.appliedModel,
        appliedRateValue: ap.appliedRateValue.toNumber(),
        amountDue: ap.amountDue.toNumber(),
        currency: ap.currency,
        status: ap.status,
        paymentReference: ap.paymentReference,
      })),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        dbConnected: false,
        kpis: { totalCollected: 0, totalReceivable: 0, pipelineEstimated: 0 },
        hospitalSummaries: [],
        invoices: [],
        payments: [],
        agentPayouts: [],
      };
    }
    throw error;
  }
}

export interface AdminAuditLogsData {
  dbConnected: boolean;
  logs: {
    id: string;
    actorUserId: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata: unknown;
    ipAddress: string | null;
    createdAt: string;
  }[];
}

export async function getAdminAuditLogsData(): Promise<AdminAuditLogsData> {
  try {
    const logs = await prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return {
      dbConnected: true,
      logs: logs.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return { dbConnected: false, logs: [] };
    }
    throw error;
  }
}
