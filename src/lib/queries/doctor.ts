import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

function formatTimeUtc(date: Date): string {
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export interface DoctorPortalSummary {
  id: string;
  slug: string;
  fullName: string;
  title: string | null;
  primarySpecialty: string;
  consultationFeeUsd: number | null;
}

export interface DoctorPortalAppointment {
  id: string;
  appointmentType: string;
  followUpSequence: number | null;
  status: string;
  scheduledStartUtc: string;
  durationMinutes: number;
  meetingUrl: string | null;
  doctorNotes: string | null;
  internalClinicalNote: string | null;
  isNoteSharedWithPatient: boolean;
  isComplimentary: boolean;
  feeAmount: number;
  feeCurrency: string;
  paymentStatus: string;
  paymentReference: string | null;
  patient: {
    id: string;
    fullName: string;
    email: string;
    countryOfResidence: string;
    timezone: string | null;
  };
  package: {
    id: string;
    title: string;
    hospitalId: string;
  } | null;
  documents: {
    id: string;
    stage: string;
    direction: string;
    docType: string;
    label: string;
    fileName: string | null;
    hasFile: boolean;
    isRequired: boolean;
    status: string;
    rejectionReason: string | null;
  }[];
  promotedCase: {
    id: string;
    status: string;
  } | null;
}

export interface DoctorPortalData {
  dbConnected: boolean;
  doctor: DoctorPortalSummary | null;
  availableDoctors: { id: string; slug: string; fullName: string }[];
  hospitals: { id: string; name: string; city: string; isPrimary: boolean }[];
  appointments: DoctorPortalAppointment[];
  activeCases: {
    id: string;
    status: string;
    patientName: string;
    hospitalName: string | null;
    admissionDate: string | null;
  }[];
}

async function resolveDoctor(opts?: {
  doctorId?: string | null;
  doctorSlug?: string | null;
}) {
  const id = opts?.doctorId?.trim() || null;
  const slug = opts?.doctorSlug?.trim() || null;
  const select = {
    id: true,
    slug: true,
    fullName: true,
    title: true,
    primarySpecialty: true,
    consultationFeeUsd: true,
  } as const;

  if (id) {
    return prisma.doctor.findFirst({
      where: { id, isActive: true },
      select,
    });
  }

  if (slug) {
    return prisma.doctor.findFirst({
      where: { slug, isActive: true },
      select,
    });
  }

  const verified = await prisma.doctor.findFirst({
    where: { isActive: true, isVerified: true },
    orderBy: { fullName: "asc" },
    select,
  });
  if (verified) return verified;

  return prisma.doctor.findFirst({
    where: { isActive: true },
    orderBy: { fullName: "asc" },
    select,
  });
}

export async function getDoctorPortalData(
  opts?: string | { doctorId?: string | null; doctorSlug?: string | null } | null,
): Promise<DoctorPortalData> {
  const resolvedOpts = typeof opts === "string" ? { doctorSlug: opts } : (opts ?? {});
  try {
    const [doctor, availableDoctors] = await Promise.all([
      resolveDoctor(resolvedOpts),
      prisma.doctor.findMany({
        where: { isActive: true },
        orderBy: { fullName: "asc" },
        select: { id: true, slug: true, fullName: true },
      }),
    ]);

    if (!doctor) {
      return {
        dbConnected: true,
        doctor: null,
        availableDoctors,
        hospitals: [],
        appointments: [],
        activeCases: [],
      };
    }

    const [links, appointments, activeCases] = await Promise.all([
      prisma.doctorHospital.findMany({
        where: { doctorId: doctor.id, isActive: true },
        orderBy: { isPrimary: "desc" },
        select: {
          isPrimary: true,
          hospital: { select: { id: true, name: true, city: true } },
        },
      }),
      prisma.appointment.findMany({
        where: { doctorId: doctor.id },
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
          internalClinicalNote: true,
          isNoteSharedWithPatient: true,
          isComplimentary: true,
          feeAmount: true,
          feeCurrency: true,
          paymentStatus: true,
          paymentReference: true,
          patient: {
            select: {
              id: true,
              fullName: true,
              email: true,
              countryOfResidence: true,
              timezone: true,
            },
          },
          package: {
            select: {
              id: true,
              title: true,
              hospitalId: true,
            },
          },
          documents: {
            orderBy: [{ isRequired: "desc" }, { requestedAt: "desc" }],
            select: {
              id: true,
              stage: true,
              direction: true,
              docType: true,
              label: true,
              fileName: true,
              storageKey: true,
              isRequired: true,
              status: true,
              rejectionReason: true,
            },
          },
          promotedCase: {
            select: {
              id: true,
              status: true,
            },
          },
        },
      }),
      prisma.case.findMany({
        where: { primaryDoctorId: doctor.id, status: { not: "CANCELLED" } },
        orderBy: { updatedAt: "desc" },
        take: 10,
        select: {
          id: true,
          status: true,
          admissionDate: true,
          patient: { select: { fullName: true } },
          primaryHospital: { select: { name: true } },
        },
      }),
    ]);

    return {
      dbConnected: true,
      doctor: {
        ...doctor,
        consultationFeeUsd: doctor.consultationFeeUsd?.toNumber() ?? null,
      },
      availableDoctors,
      hospitals: links.map((l) => ({
        ...l.hospital,
        isPrimary: l.isPrimary,
      })),
      appointments: appointments.map((a) => ({
        ...a,
        scheduledStartUtc: a.scheduledStartUtc.toISOString(),
        feeAmount: a.feeAmount.toNumber(),
        documents: a.documents.map((d) => ({
          id: d.id,
          stage: d.stage,
          direction: d.direction,
          docType: d.docType,
          label: d.label,
          fileName: d.fileName,
          hasFile: Boolean(d.storageKey),
          isRequired: d.isRequired,
          status: d.status,
          rejectionReason: d.rejectionReason,
        })),
      })),
      activeCases: activeCases.map((c) => ({
        id: c.id,
        status: c.status,
        patientName: c.patient.fullName,
        hospitalName: c.primaryHospital?.name ?? null,
        admissionDate: c.admissionDate?.toISOString() ?? null,
      })),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        dbConnected: false,
        doctor: null,
        availableDoctors: [],
        hospitals: [],
        appointments: [],
        activeCases: [],
      };
    }
    throw error;
  }
}

export interface DoctorAvailabilityData {
  dbConnected: boolean;
  doctor: DoctorPortalSummary | null;
  availableDoctors: { id: string; slug: string; fullName: string }[];
  hospitals: { id: string; name: string; city: string; isPrimary: boolean }[];
  availabilities: {
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    slotDurationMins: number;
    timezone: string;
    hospitalId: string | null;
    hospitalName: string | null;
    isActive: boolean;
  }[];
  blockedDates: {
    id: string;
    startUtc: string;
    endUtc: string;
    reason: string | null;
  }[];
}

export async function getDoctorAvailabilityData(
  opts?: string | { doctorId?: string | null; doctorSlug?: string | null } | null,
): Promise<DoctorAvailabilityData> {
  const resolvedOpts = typeof opts === "string" ? { doctorSlug: opts } : (opts ?? {});
  try {
    const [doctor, availableDoctors] = await Promise.all([
      resolveDoctor(resolvedOpts),
      prisma.doctor.findMany({
        where: { isActive: true },
        orderBy: { fullName: "asc" },
        select: { id: true, slug: true, fullName: true },
      }),
    ]);

    if (!doctor) {
      return {
        dbConnected: true,
        doctor: null,
        availableDoctors,
        hospitals: [],
        availabilities: [],
        blockedDates: [],
      };
    }

    const [links, availabilities, blockedDates] = await Promise.all([
      prisma.doctorHospital.findMany({
        where: { doctorId: doctor.id, isActive: true },
        orderBy: { isPrimary: "desc" },
        select: {
          isPrimary: true,
          hospital: { select: { id: true, name: true, city: true } },
        },
      }),
      prisma.doctorAvailability.findMany({
        where: { doctorId: doctor.id },
        orderBy: [{ dayOfWeek: "asc" }, { startTimeLocal: "asc" }],
        select: {
          id: true,
          dayOfWeek: true,
          startTimeLocal: true,
          endTimeLocal: true,
          slotDurationMins: true,
          timezone: true,
          hospitalId: true,
          isActive: true,
          hospital: { select: { name: true } },
        },
      }),
      prisma.doctorBlockedDate.findMany({
        where: {
          doctorId: doctor.id,
          endUtc: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
        orderBy: { startUtc: "asc" },
        select: {
          id: true,
          startUtc: true,
          endUtc: true,
          reason: true,
        },
      }),
    ]);

    return {
      dbConnected: true,
      doctor: {
        ...doctor,
        consultationFeeUsd: doctor.consultationFeeUsd?.toNumber() ?? null,
      },
      availableDoctors,
      hospitals: links.map((l) => ({ ...l.hospital, isPrimary: l.isPrimary })),
      availabilities: availabilities.map((a) => ({
        id: a.id,
        dayOfWeek: a.dayOfWeek,
        startTime: formatTimeUtc(a.startTimeLocal),
        endTime: formatTimeUtc(a.endTimeLocal),
        slotDurationMins: a.slotDurationMins,
        timezone: a.timezone,
        hospitalId: a.hospitalId,
        hospitalName: a.hospital?.name ?? null,
        isActive: a.isActive,
      })),
      blockedDates: blockedDates.map((b) => ({
        id: b.id,
        startUtc: b.startUtc.toISOString(),
        endUtc: b.endUtc.toISOString(),
        reason: b.reason,
      })),
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return {
        dbConnected: false,
        doctor: null,
        availableDoctors: [],
        hospitals: [],
        availabilities: [],
        blockedDates: [],
      };
    }
    throw error;
  }
}
