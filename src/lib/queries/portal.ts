import { CaseStatus, DocStage, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function isDatabaseUnavailableError(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientRustPanicError
  ) {
    return true;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return ["P1000", "P1001", "P1002", "P1008", "P1017", "P2021"].includes(
      error.code,
    );
  }
  if (error instanceof Error) {
    return /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Can't reach database server/i.test(
      error.message,
    );
  }
  return false;
}

export interface PortalPatientSummary {
  id: string;
  fullName: string;
  email: string;
  countryOfResidence: string;
  timezone: string | null;
}

export async function resolvePortalPatient({
  patientId,
  patientEmail,
}: {
  patientId?: string | null;
  patientEmail?: string | null;
}): Promise<{
  patient: PortalPatientSummary | null;
  dbConnected: boolean;
}> {
  try {
    const normalizedEmail = patientEmail?.trim().toLowerCase() || null;
    const normalizedId = patientId?.trim() || null;

    const select = {
      id: true,
      fullName: true,
      email: true,
      countryOfResidence: true,
      timezone: true,
    } as const;

    if (normalizedId) {
      const found = await prisma.patient.findUnique({
        where: { id: normalizedId },
        select,
      });
      return { patient: found, dbConnected: true };
    }

    if (normalizedEmail) {
      const found = await prisma.patient.findUnique({
        where: { email: normalizedEmail },
        select,
      });
      return { patient: found, dbConnected: true };
    }

    // Temporary dev fallback until Auth.js is wired in.
    const latest = await prisma.patient.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: "desc" },
      select,
    });

    return { patient: latest, dbConnected: true };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return { patient: null, dbConnected: false };
    }
    throw error;
  }
}

export interface PortalDashboardData {
  dbConnected: boolean;
  patient: PortalPatientSummary | null;
  availablePatients: { id: string; fullName: string; email: string }[];
  activeCase: {
    id: string;
    status: CaseStatus;
    indicativeCostMin: number | null;
    indicativeCostMax: number | null;
    costCurrency: string;
    depositExpectedAmount: number | null;
    depositPaidAmount: number;
    expectedArrivalDate: string | null;
    admissionDate: string | null;
    procedureDate: string | null;
    expectedDischargeDate: string | null;
    doctorName: string | null;
    doctorSlug: string | null;
    hospital: {
      id: string;
      slug: string;
      name: string;
      city: string;
      intlDeskPhoneE164: string | null;
      emergencyPhoneE164: string | null;
    } | null;
    quotes: {
      id: string;
      procedureSummary: string;
      estimatedHospitalDays: number;
      estimatedRecoveryDays: number | null;
      indicativeCostMin: number;
      indicativeCostMax: number;
      depositRequiredAmount: number | null;
      currency: string;
      inclusions: string[];
      exclusions: string[];
      validUntil: string | null;
      status: string;
      doctorName: string;
      hospitalName: string;
    }[];
    visas: {
      id: string;
      travelerType: string;
      travelerName: string;
      nationality: string;
      passportExpiryDate: string | null;
      status: string;
      hospitalRefNumber: string | null;
      visaExpiryDate: string | null;
      hasPassport: boolean;
      hasVil: boolean;
      hasVisaPdf: boolean;
    }[];
    travelItinerary: {
      status: string;
      inboundAirline: string | null;
      inboundFlightNumber: string | null;
      inboundPnr: string | null;
      inboundArrivalUtc: string | null;
      arrivalAirportCode: string | null;
      pickupArranged: boolean;
      pickupDriverName: string | null;
      pickupDriverPhoneE164: string | null;
      pickupVehicleInfo: string | null;
      hotelName: string | null;
      hotelAddress: string | null;
      hotelCheckInDate: string | null;
      hotelCheckOutDate: string | null;
      needsWheelchair: boolean;
      needsAmbulancePickup: boolean;
      dietaryPreferences: string | null;
      needsTranslator: boolean;
    } | null;
  } | null;
  appointments: {
    id: string;
    appointmentType: string;
    followUpSequence: number | null;
    status: string;
    scheduledStartUtc: string;
    durationMinutes: number;
    meetingUrl: string | null;
    isComplimentary: boolean;
    feeAmount: number;
    feeCurrency: string;
    paymentStatus: string;
    doctorName: string;
    doctorSlug: string;
    doctorSpecialty: string;
    packageTitle: string | null;
    sharedDoctorNote: string | null;
    documents: {
      id: string;
      label: string;
      status: string;
      rejectionReason: string | null;
    }[];
  }[];
  pendingDocCount: number;
}

export async function getPortalDashboardData({
  patientId,
  patientEmail,
}: {
  patientId?: string | null;
  patientEmail?: string | null;
}): Promise<PortalDashboardData> {
  try {
    const resolved = await resolvePortalPatient({ patientId, patientEmail });
    if (!resolved.dbConnected) {
      return {
        dbConnected: false,
        patient: null,
        availablePatients: [],
        activeCase: null,
        appointments: [],
        pendingDocCount: 0,
      };
    }

    const availablePatients = await prisma.patient.findMany({
      where: { isActive: true },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: { id: true, fullName: true, email: true },
    });

    if (!resolved.patient) {
      return {
        dbConnected: true,
        patient: null,
        availablePatients,
        activeCase: null,
        appointments: [],
        pendingDocCount: 0,
      };
    }

    const pid = resolved.patient.id;

    const [activeCase, appointments, pendingDocCount] = await Promise.all([
      prisma.case.findFirst({
        where: { patientId: pid, status: { not: "CANCELLED" } },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          status: true,
          indicativeCostMin: true,
          indicativeCostMax: true,
          costCurrency: true,
          depositExpectedAmount: true,
          depositPaidAmount: true,
          expectedArrivalDate: true,
          admissionDate: true,
          procedureDate: true,
          expectedDischargeDate: true,
          primaryDoctor: {
            select: { fullName: true, slug: true },
          },
          primaryHospital: {
            select: {
              id: true,
              slug: true,
              name: true,
              city: true,
              intlDeskPhoneE164: true,
              emergencyPhoneE164: true,
            },
          },
          quotes: {
            where: { status: { in: ["SENT", "ACCEPTED", "REJECTED"] } },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              procedureSummary: true,
              estimatedHospitalDays: true,
              estimatedRecoveryDays: true,
              indicativeCostMin: true,
              indicativeCostMax: true,
              depositRequiredAmount: true,
              currency: true,
              inclusions: true,
              exclusions: true,
              validUntil: true,
              status: true,
              doctor: { select: { fullName: true } },
              hospital: { select: { name: true } },
            },
          },
          visas: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              travelerType: true,
              travelerName: true,
              nationality: true,
              passportExpiryDate: true,
              passportStorageKey: true,
              vilStorageKey: true,
              visaPdfStorageKey: true,
              status: true,
              hospitalRefNumber: true,
              visaExpiryDate: true,
            },
          },
          travelItinerary: {
            select: {
              status: true,
              inboundAirline: true,
              inboundFlightNumber: true,
              inboundPnr: true,
              inboundArrivalUtc: true,
              arrivalAirportCode: true,
              pickupArranged: true,
              pickupDriverName: true,
              pickupDriverPhoneE164: true,
              pickupVehicleInfo: true,
              hotelName: true,
              hotelAddress: true,
              hotelCheckInDate: true,
              hotelCheckOutDate: true,
              needsWheelchair: true,
              needsAmbulancePickup: true,
              dietaryPreferences: true,
              needsTranslator: true,
            },
          },
        },
      }),
      prisma.appointment.findMany({
        where: { patientId: pid },
        orderBy: { scheduledStartUtc: "asc" },
        select: {
          id: true,
          appointmentType: true,
          followUpSequence: true,
          status: true,
          scheduledStartUtc: true,
          durationMinutes: true,
          meetingUrl: true,
          doctorNotes: true,
          isNoteSharedWithPatient: true,
          isComplimentary: true,
          feeAmount: true,
          feeCurrency: true,
          paymentStatus: true,
          doctor: {
            select: {
              fullName: true,
              slug: true,
              primarySpecialty: true,
            },
          },
          package: {
            select: { title: true },
          },
          documents: {
            where: { isVisibleToPatient: true },
            orderBy: { requestedAt: "asc" },
            select: {
              id: true,
              label: true,
              status: true,
              rejectionReason: true,
            },
          },
        },
      }),
      prisma.caseDocument.count({
        where: {
          patientId: pid,
          isVisibleToPatient: true,
          direction: "REQUESTED_FROM_PATIENT",
          status: "REQUESTED",
        },
      }),
    ]);

    return {
      dbConnected: true,
      patient: resolved.patient,
      availablePatients,
      activeCase: activeCase
        ? {
            id: activeCase.id,
            status: activeCase.status,
            indicativeCostMin: activeCase.indicativeCostMin?.toNumber() ?? null,
            indicativeCostMax: activeCase.indicativeCostMax?.toNumber() ?? null,
            costCurrency: activeCase.costCurrency,
            depositExpectedAmount:
              activeCase.depositExpectedAmount?.toNumber() ?? null,
            depositPaidAmount: activeCase.depositPaidAmount.toNumber(),
            expectedArrivalDate:
              activeCase.expectedArrivalDate?.toISOString() ?? null,
            admissionDate: activeCase.admissionDate?.toISOString() ?? null,
            procedureDate: activeCase.procedureDate?.toISOString() ?? null,
            expectedDischargeDate:
              activeCase.expectedDischargeDate?.toISOString() ?? null,
            doctorName: activeCase.primaryDoctor?.fullName ?? null,
            doctorSlug: activeCase.primaryDoctor?.slug ?? null,
            hospital: activeCase.primaryHospital,
            quotes: activeCase.quotes.map((q) => ({
              id: q.id,
              procedureSummary: q.procedureSummary,
              estimatedHospitalDays: q.estimatedHospitalDays,
              estimatedRecoveryDays: q.estimatedRecoveryDays,
              indicativeCostMin: q.indicativeCostMin.toNumber(),
              indicativeCostMax: q.indicativeCostMax.toNumber(),
              depositRequiredAmount: q.depositRequiredAmount?.toNumber() ?? null,
              currency: q.currency,
              inclusions: Array.isArray(q.inclusions)
                ? q.inclusions.filter((x): x is string => typeof x === "string")
                : [],
              exclusions: Array.isArray(q.exclusions)
                ? q.exclusions.filter((x): x is string => typeof x === "string")
                : [],
              validUntil: q.validUntil?.toISOString() ?? null,
              status: q.status,
              doctorName: q.doctor.fullName,
              hospitalName: q.hospital.name,
            })),
            visas: activeCase.visas.map((v) => ({
              id: v.id,
              travelerType: v.travelerType,
              travelerName: v.travelerName,
              nationality: v.nationality,
              passportExpiryDate: v.passportExpiryDate?.toISOString() ?? null,
              status: v.status,
              hospitalRefNumber: v.hospitalRefNumber,
              visaExpiryDate: v.visaExpiryDate?.toISOString() ?? null,
              hasPassport: Boolean(v.passportStorageKey),
              hasVil: Boolean(v.vilStorageKey),
              hasVisaPdf: Boolean(v.visaPdfStorageKey),
            })),
            travelItinerary: activeCase.travelItinerary
              ? {
                  ...activeCase.travelItinerary,
                  inboundArrivalUtc:
                    activeCase.travelItinerary.inboundArrivalUtc?.toISOString() ??
                    null,
                  hotelCheckInDate:
                    activeCase.travelItinerary.hotelCheckInDate?.toISOString() ??
                    null,
                  hotelCheckOutDate:
                    activeCase.travelItinerary.hotelCheckOutDate?.toISOString() ??
                    null,
                }
              : null,
          }
        : null,
      appointments: appointments.map((a) => ({
        id: a.id,
        appointmentType: a.appointmentType,
        followUpSequence: a.followUpSequence,
        status: a.status,
        scheduledStartUtc: a.scheduledStartUtc.toISOString(),
        durationMinutes: a.durationMinutes,
        meetingUrl: a.meetingUrl,
        isComplimentary: a.isComplimentary,
        feeAmount: a.feeAmount.toNumber(),
        feeCurrency: a.feeCurrency,
        paymentStatus: a.paymentStatus,
        doctorName: a.doctor.fullName,
        doctorSlug: a.doctor.slug,
        doctorSpecialty: a.doctor.primarySpecialty,
        packageTitle: a.package?.title ?? null,
        // Never leak unshared doctorNotes or internalClinicalNote to the patient.
        sharedDoctorNote: a.isNoteSharedWithPatient ? a.doctorNotes : null,
        documents: a.documents.map((d) => ({
          id: d.id,
          label: d.label,
          status: d.status,
          rejectionReason: d.rejectionReason,
        })),
      })),
      pendingDocCount,
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        dbConnected: false,
        patient: null,
        availablePatients: [],
        activeCase: null,
        appointments: [],
        pendingDocCount: 0,
      };
    }
    throw error;
  }
}

export const DOC_STAGE_ORDER: DocStage[] = [
  DocStage.PRE_CONSULT,
  DocStage.VISA_TRAVEL,
  DocStage.INPATIENT,
  DocStage.POST_DISCHARGE,
];
