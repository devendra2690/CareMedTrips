import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

export interface HospitalPortalData {
  dbConnected: boolean;
  hospital: {
    id: string;
    slug: string;
    name: string;
    city: string;
    state: string;
    jciAccredited: boolean;
    nabhAccredited: boolean;
  } | null;
  availableHospitals: { id: string; slug: string; name: string; city: string }[];
  cases: {
    id: string;
    status: string;
    indicativeCostMin: number | null;
    indicativeCostMax: number | null;
    costCurrency: string;
    depositExpectedAmount: number | null;
    depositPaidAmount: number;
    depositReference: string | null;
    patientName: string;
    patientEmail: string;
    patientCountry: string;
    doctorId: string | null;
    doctorName: string | null;
    doctorSpecialty: string | null;
    quoteCount: number;
    latestQuoteMax: number | null;
    visaCount: number;
    travelStatus: string | null;
    invoiceCount: number;
  }[];
  openDocRequests: {
    id: string;
    stage: string;
    docType: string;
    label: string;
    notes: string | null;
    patientName: string;
    caseId: string | null;
    requestedAt: string;
  }[];
  contacts: {
    id: string;
    roleType: string;
    contactName: string;
    designation: string | null;
    email: string | null;
    phoneE164: string | null;
    isPrimary: boolean;
  }[];
  invoices: {
    id: string;
    caseId: string;
    invoiceNumber: string | null;
    patientName: string;
    doctorName: string | null;
    hospitalBillAmount: number;
    billCurrency: string;
    appliedCommissionType: string;
    appliedRateValue: number;
    commissionAmountDue: number;
    amountReceived: number;
    status: string;
    createdAt: string;
  }[];
}

export async function getHospitalPortalData(
  opts?: string | { hospitalId?: string | null; hospitalSlug?: string | null } | null,
): Promise<HospitalPortalData> {
  const resolvedOpts = typeof opts === "string" ? { hospitalSlug: opts } : (opts ?? {});
  try {
    const id = resolvedOpts.hospitalId?.trim() || null;
    const slug = resolvedOpts.hospitalSlug?.trim() || null;
    const hospitalSelect = {
      id: true,
      slug: true,
      name: true,
      city: true,
      state: true,
      jciAccredited: true,
      nabhAccredited: true,
    } as const;

    const [hospital, availableHospitals] = await Promise.all([
      id
        ? prisma.hospital.findFirst({
            where: { id, isActive: true },
            select: hospitalSelect,
          })
        : slug
          ? prisma.hospital.findFirst({
              where: { slug, isActive: true },
              select: hospitalSelect,
            })
          : (await prisma.hospital.findFirst({
              where: { isActive: true, isVerified: true },
              orderBy: { name: "asc" },
              select: hospitalSelect,
            })) ??
            (await prisma.hospital.findFirst({
              where: { isActive: true },
              orderBy: { name: "asc" },
              select: hospitalSelect,
            })),
      prisma.hospital.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, slug: true, name: true, city: true },
      }),
    ]);

    if (!hospital) {
      return {
        dbConnected: true,
        hospital: null,
        availableHospitals,
        cases: [],
        openDocRequests: [],
        contacts: [],
        invoices: [],
      };
    }

    const [cases, contacts, invoices, openDocRequests] = await Promise.all([
      prisma.case.findMany({
        where: {
          primaryHospitalId: hospital.id,
          status: { not: "CANCELLED" },
        },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          status: true,
          indicativeCostMin: true,
          indicativeCostMax: true,
          costCurrency: true,
          depositExpectedAmount: true,
          depositPaidAmount: true,
          depositReference: true,
          patient: {
            select: {
              fullName: true,
              email: true,
              countryOfResidence: true,
            },
          },
          primaryDoctor: {
            select: {
              id: true,
              fullName: true,
              primarySpecialty: true,
            },
          },
          quotes: {
            orderBy: { createdAt: "desc" },
            select: { id: true, indicativeCostMax: true },
          },
          visas: { select: { id: true } },
          travelItinerary: { select: { status: true } },
          commissionInvoices: { select: { id: true } },
        },
      }),
      prisma.hospitalContact.findMany({
        where: { hospitalId: hospital.id, isActive: true },
        orderBy: [{ roleType: "asc" }, { isPrimary: "desc" }],
        select: {
          id: true,
          roleType: true,
          contactName: true,
          designation: true,
          email: true,
          phoneE164: true,
          isPrimary: true,
        },
      }),
      prisma.commissionInvoice.findMany({
        where: { hospitalId: hospital.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          caseId: true,
          invoiceNumber: true,
          hospitalBillAmount: true,
          billCurrency: true,
          appliedCommissionType: true,
          appliedRateValue: true,
          commissionAmountDue: true,
          amountReceived: true,
          status: true,
          createdAt: true,
          case: {
            select: { patient: { select: { fullName: true } } },
          },
          doctor: { select: { fullName: true } },
        },
      }),
      prisma.caseDocument.findMany({
        where: {
          direction: "REQUESTED_FROM_HOSPITAL",
          status: "REQUESTED",
          OR: [
            { case: { primaryHospitalId: hospital.id } },
            { appointment: { package: { hospitalId: hospital.id } } },
            {
              appointment: {
                doctor: {
                  hospitals: { some: { hospitalId: hospital.id } },
                },
              },
            },
          ],
        },
        orderBy: { requestedAt: "desc" },
        select: {
          id: true,
          stage: true,
          docType: true,
          label: true,
          notes: true,
          caseId: true,
          requestedAt: true,
          patient: { select: { fullName: true } },
        },
      }),
    ]);

    return {
      dbConnected: true,
      hospital,
      availableHospitals,
      cases: cases.map((c) => ({
        id: c.id,
        status: c.status,
        indicativeCostMin: c.indicativeCostMin?.toNumber() ?? null,
        indicativeCostMax: c.indicativeCostMax?.toNumber() ?? null,
        costCurrency: c.costCurrency,
        depositExpectedAmount: c.depositExpectedAmount?.toNumber() ?? null,
        depositPaidAmount: c.depositPaidAmount.toNumber(),
        depositReference: c.depositReference,
        patientName: c.patient.fullName,
        patientEmail: c.patient.email,
        patientCountry: c.patient.countryOfResidence,
        doctorId: c.primaryDoctor?.id ?? null,
        doctorName: c.primaryDoctor?.fullName ?? null,
        doctorSpecialty: c.primaryDoctor?.primarySpecialty ?? null,
        quoteCount: c.quotes.length,
        latestQuoteMax: c.quotes[0]?.indicativeCostMax.toNumber() ?? null,
        visaCount: c.visas.length,
        travelStatus: c.travelItinerary?.status ?? null,
        invoiceCount: c.commissionInvoices.length,
      })),
      openDocRequests: openDocRequests.map((d) => ({
        id: d.id,
        stage: d.stage,
        docType: d.docType,
        label: d.label,
        notes: d.notes,
        patientName: d.patient.fullName,
        caseId: d.caseId,
        requestedAt: d.requestedAt.toISOString(),
      })),
      contacts,
      invoices: invoices.map((inv) => ({
        id: inv.id,
        caseId: inv.caseId,
        invoiceNumber: inv.invoiceNumber,
        patientName: inv.case.patient.fullName,
        doctorName: inv.doctor?.fullName ?? null,
        hospitalBillAmount: inv.hospitalBillAmount.toNumber(),
        billCurrency: inv.billCurrency,
        appliedCommissionType: inv.appliedCommissionType,
        appliedRateValue: inv.appliedRateValue.toNumber(),
        commissionAmountDue: inv.commissionAmountDue.toNumber(),
        amountReceived: inv.amountReceived.toNumber(),
        status: inv.status,
        createdAt: inv.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        dbConnected: false,
        hospital: null,
        availableHospitals: [],
        cases: [],
        openDocRequests: [],
        contacts: [],
        invoices: [],
      };
    }
    throw error;
  }
}
