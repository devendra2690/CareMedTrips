import {
  CredentialType,
  LinkCategory,
  MediaEntityType,
  MediaRole,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

function isDatabaseUnavailableError(error: unknown): boolean {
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

function toNumber(value: Prisma.Decimal | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return typeof value === "number" ? value : value.toNumber();
}

function toStringArray(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function formatTimeUtc(date: Date): string {
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export interface PublicMediaAsset {
  id: string;
  role: MediaRole;
  storageKey: string;
  mimeType: string;
  altText: string | null;
  caption: string | null;
  isPrimary: boolean;
}

export interface PublicExternalLink {
  id: string;
  category: LinkCategory;
  label: string | null;
  url: string;
  isVerified: boolean;
}

export interface PublicReview {
  id: string;
  procedureName: string | null;
  patientCountryCode: string | null;
  rating: number;
  headline: string | null;
  body: string;
  isVerifiedPatient: boolean;
  publishedAt: string | null;
  hospitalName?: string | null;
}

export interface DoctorDirectoryFilters {
  q?: string;
  specialty?: string;
  city?: string;
  language?: string;
  accreditation?: string;
  maxPriceUsd?: number;
}

export interface DoctorDirectoryItem {
  id: string;
  slug: string;
  fullName: string;
  title: string | null;
  primarySpecialty: string;
  subSpecialties: string[];
  registrationCouncil: string | null;
  yearsExperience: number | null;
  languagesSpoken: string[];
  consultationFeeUsd: number | null;
  avgRating: number;
  reviewCount: number;
  isVerified: boolean;
  hasFrcsOrFacs: boolean;
  primaryAvatar: PublicMediaAsset | null;
  hospitals: {
    id: string;
    slug: string;
    name: string;
    city: string;
    state: string;
    jciAccredited: boolean;
    nabhAccredited: boolean;
    isPrimary: boolean;
    roleTitle: string | null;
  }[];
  topProcedure: {
    procedureName: string;
    totalPerformed: number;
    annualVolume: number | null;
    successRatePct: number | null;
  } | null;
  packagePriceRange: {
    minUsd: number;
    maxUsd: number;
  } | null;
}

export interface DoctorsDirectoryResult {
  items: DoctorDirectoryItem[];
  dbConnected: boolean;
  facets: {
    specialties: string[];
    cities: string[];
    languages: string[];
  };
}

export async function getDoctorsDirectory(
  filters: DoctorDirectoryFilters = {},
): Promise<DoctorsDirectoryResult> {
  const q = filters.q?.trim();
  const specialty = filters.specialty?.trim();
  const city = filters.city?.trim();
  const language = filters.language?.trim().toLowerCase();
  const accreditation = filters.accreditation?.trim().toUpperCase();
  const maxPriceUsd =
    typeof filters.maxPriceUsd === "number" &&
    Number.isFinite(filters.maxPriceUsd) &&
    filters.maxPriceUsd > 0
      ? filters.maxPriceUsd
      : undefined;

  const hospitalFilter: Prisma.HospitalWhereInput = {
    isActive: true,
    isVerified: true,
    ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
    ...(accreditation === "JCI" ? { jciAccredited: true } : {}),
    ...(accreditation === "NABH" ? { nabhAccredited: true } : {}),
    ...(accreditation === "JCI_AND_NABH"
      ? { jciAccredited: true, nabhAccredited: true }
      : {}),
  };

  const where: Prisma.DoctorWhereInput = {
    isActive: true,
    isVerified: true,
    ...(specialty
      ? { primarySpecialty: { equals: specialty, mode: "insensitive" } }
      : {}),
    ...(language ? { languagesSpoken: { has: language } } : {}),
    ...(city || accreditation
      ? {
          hospitals: {
            some: {
              isActive: true,
              hospital: hospitalFilter,
            },
          },
        }
      : {}),
    ...(maxPriceUsd !== undefined
      ? {
          packages: {
            some: {
              isActive: true,
              priceMinUsd: { lte: maxPriceUsd },
            },
          },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
            { primarySpecialty: { contains: q, mode: "insensitive" } },
            {
              procedureVolumes: {
                some: {
                  procedureName: { contains: q, mode: "insensitive" },
                },
              },
            },
            {
              hospitals: {
                some: {
                  isActive: true,
                  hospital: {
                    OR: [
                      { name: { contains: q, mode: "insensitive" } },
                      { city: { contains: q, mode: "insensitive" } },
                    ],
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  try {
    const [doctors, allActiveDoctors, allActiveHospitals] = await Promise.all([
      prisma.doctor.findMany({
        where,
        select: {
          id: true,
          slug: true,
          fullName: true,
          title: true,
          primarySpecialty: true,
          subSpecialties: true,
          registrationCouncil: true,
          yearsExperience: true,
          languagesSpoken: true,
          consultationFeeUsd: true,
          avgRating: true,
          reviewCount: true,
          isVerified: true,
          credentials: {
            where: { isVerified: true },
            select: {
              credentialType: true,
              title: true,
            },
          },
          hospitals: {
            where: {
              isActive: true,
              hospital: { isActive: true, isVerified: true },
            },
            orderBy: { isPrimary: "desc" },
            select: {
              isPrimary: true,
              roleTitle: true,
              hospital: {
                select: {
                  id: true,
                  slug: true,
                  name: true,
                  city: true,
                  state: true,
                  jciAccredited: true,
                  nabhAccredited: true,
                },
              },
            },
          },
          procedureVolumes: {
            orderBy: { totalPerformed: "desc" },
            take: 1,
            select: {
              procedureName: true,
              totalPerformed: true,
              annualVolume: true,
              successRatePct: true,
            },
          },
          packages: {
            where: { isActive: true },
            select: {
              priceMinUsd: true,
              priceMaxUsd: true,
            },
          },
        },
        orderBy: [{ avgRating: "desc" }, { reviewCount: "desc" }, { fullName: "asc" }],
      }),
      prisma.doctor.findMany({
        where: { isActive: true, isVerified: true },
        select: { primarySpecialty: true, languagesSpoken: true },
      }),
      prisma.hospital.findMany({
        where: { isActive: true, isVerified: true },
        select: { city: true },
      }),
    ]);

    const doctorIds = doctors.map((d) => d.id);
    const avatars =
      doctorIds.length > 0
        ? await prisma.mediaAsset.findMany({
            where: {
              entityType: MediaEntityType.DOCTOR,
              entityId: { in: doctorIds },
              role: MediaRole.AVATAR,
            },
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
            select: {
              id: true,
              entityId: true,
              role: true,
              storageKey: true,
              mimeType: true,
              altText: true,
              caption: true,
              isPrimary: true,
            },
          })
        : [];

    const avatarMap = new Map<string, PublicMediaAsset>();
    for (const asset of avatars) {
      if (!avatarMap.has(asset.entityId)) {
        avatarMap.set(asset.entityId, {
          id: asset.id,
          role: asset.role,
          storageKey: asset.storageKey,
          mimeType: asset.mimeType,
          altText: asset.altText,
          caption: asset.caption,
          isPrimary: asset.isPrimary,
        });
      }
    }

    const items: DoctorDirectoryItem[] = doctors.map((doctor) => {
      const packageMins = doctor.packages.map((p) => p.priceMinUsd.toNumber());
      const packageMaxs = doctor.packages.map((p) => p.priceMaxUsd.toNumber());
      const topProc = doctor.procedureVolumes[0] ?? null;

      return {
        id: doctor.id,
        slug: doctor.slug,
        fullName: doctor.fullName,
        title: doctor.title,
        primarySpecialty: doctor.primarySpecialty,
        subSpecialties: doctor.subSpecialties,
        registrationCouncil: doctor.registrationCouncil,
        yearsExperience: doctor.yearsExperience,
        languagesSpoken: doctor.languagesSpoken,
        consultationFeeUsd: toNumber(doctor.consultationFeeUsd),
        avgRating: doctor.avgRating.toNumber(),
        reviewCount: doctor.reviewCount,
        isVerified: doctor.isVerified,
        hasFrcsOrFacs: doctor.credentials.some(
          (c) =>
            c.credentialType === CredentialType.FELLOWSHIP &&
            /\b(FRCS|FACS|MRCP|FRCP)\b/i.test(c.title),
        ),
        primaryAvatar: avatarMap.get(doctor.id) ?? null,
        hospitals: doctor.hospitals.map((dh) => ({
          ...dh.hospital,
          isPrimary: dh.isPrimary,
          roleTitle: dh.roleTitle,
        })),
        topProcedure: topProc
          ? {
              procedureName: topProc.procedureName,
              totalPerformed: topProc.totalPerformed,
              annualVolume: topProc.annualVolume,
              successRatePct: toNumber(topProc.successRatePct),
            }
          : null,
        packagePriceRange:
          packageMins.length > 0 && packageMaxs.length > 0
            ? {
                minUsd: Math.min(...packageMins),
                maxUsd: Math.max(...packageMaxs),
              }
            : null,
      };
    });

    const specialties = Array.from(
      new Set(allActiveDoctors.map((d) => d.primarySpecialty)),
    ).sort();
    const languages = Array.from(
      new Set(allActiveDoctors.flatMap((d) => d.languagesSpoken)),
    ).sort();
    const cities = Array.from(
      new Set(allActiveHospitals.map((h) => h.city)),
    ).sort();

    return {
      items,
      dbConnected: true,
      facets: { specialties, cities, languages },
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      console.warn("getDoctorsDirectory: database unavailable, returning empty list.");
      return {
        items: [],
        dbConnected: false,
        facets: { specialties: [], cities: [], languages: [] },
      };
    }
    throw error;
  }
}

export interface DoctorDossier {
  id: string;
  slug: string;
  fullName: string;
  title: string | null;
  primarySpecialty: string;
  subSpecialties: string[];
  bio: string | null;
  registrationNumber: string | null;
  registrationCouncil: string | null;
  yearsExperience: number | null;
  languagesSpoken: string[];
  consultationFeeUsd: number | null;
  avgRating: number;
  reviewCount: number;
  isVerified: boolean;
  credentials: {
    id: string;
    credentialType: CredentialType;
    title: string;
    institution: string;
    countryCode: string | null;
    yearAwarded: number | null;
    credentialId: string | null;
    verificationUrl: string | null;
    isVerified: boolean;
  }[];
  procedureVolumes: {
    id: string;
    procedureName: string;
    specialty: string;
    totalPerformed: number;
    annualVolume: number | null;
    successRatePct: number | null;
    avgHospitalStayDays: number | null;
    dataSource: string | null;
    asOfYear: number | null;
    isVerified: boolean;
  }[];
  hospitals: {
    id: string;
    slug: string;
    name: string;
    city: string;
    state: string;
    department: string | null;
    roleTitle: string | null;
    isPrimary: boolean;
    jciAccredited: boolean;
    nabhAccredited: boolean;
    nablLabAccredited: boolean;
    totalBeds: number | null;
    icuBeds: number | null;
    hasIntlPatientWing: boolean;
    hasDedicatedBloodBank: boolean;
    has24x7Emergency: boolean;
  }[];
  packages: {
    id: string;
    title: string;
    specialty: string;
    description: string | null;
    priceMinUsd: number;
    priceMaxUsd: number;
    currency: string;
    estimatedStayDays: number | null;
    inclusions: string[];
    exclusions: string[];
    defaultDocChecklist: string[];
    hospitalName: string;
    hospitalSlug: string;
    hospitalCity: string;
  }[];
  availabilities: {
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    slotDurationMins: number;
    timezone: string;
    hospitalName: string | null;
  }[];
  externalLinks: PublicExternalLink[];
  mediaAssets: PublicMediaAsset[];
  reviews: PublicReview[];
}

export async function getDoctorDossierBySlug(slug: string): Promise<{
  doctor: DoctorDossier | null;
  dbConnected: boolean;
}> {
  try {
    const doctor = await prisma.doctor.findFirst({
      where: {
        slug,
        isActive: true,
        isVerified: true,
      },
      select: {
        id: true,
        slug: true,
        fullName: true,
        title: true,
        primarySpecialty: true,
        subSpecialties: true,
        bio: true,
        registrationNumber: true,
        registrationCouncil: true,
        yearsExperience: true,
        languagesSpoken: true,
        consultationFeeUsd: true,
        avgRating: true,
        reviewCount: true,
        isVerified: true,
        credentials: {
          orderBy: [{ sortOrder: "asc" }, { yearAwarded: "asc" }],
          select: {
            id: true,
            credentialType: true,
            title: true,
            institution: true,
            countryCode: true,
            yearAwarded: true,
            credentialId: true,
            verificationUrl: true,
            isVerified: true,
          },
        },
        procedureVolumes: {
          orderBy: { totalPerformed: "desc" },
          select: {
            id: true,
            procedureName: true,
            specialty: true,
            totalPerformed: true,
            annualVolume: true,
            successRatePct: true,
            avgHospitalStayDays: true,
            dataSource: true,
            asOfYear: true,
            isVerified: true,
          },
        },
        hospitals: {
          where: {
            isActive: true,
            hospital: { isActive: true, isVerified: true },
          },
          orderBy: { isPrimary: "desc" },
          select: {
            department: true,
            roleTitle: true,
            isPrimary: true,
            hospital: {
              select: {
                id: true,
                slug: true,
                name: true,
                city: true,
                state: true,
                jciAccredited: true,
                nabhAccredited: true,
                nablLabAccredited: true,
                totalBeds: true,
                icuBeds: true,
                hasIntlPatientWing: true,
                hasDedicatedBloodBank: true,
                has24x7Emergency: true,
              },
            },
          },
        },
        packages: {
          where: { isActive: true },
          orderBy: { priceMinUsd: "asc" },
          select: {
            id: true,
            title: true,
            specialty: true,
            description: true,
            priceMinUsd: true,
            priceMaxUsd: true,
            currency: true,
            estimatedStayDays: true,
            inclusions: true,
            exclusions: true,
            defaultDocChecklist: true,
            hospital: {
              select: {
                name: true,
                slug: true,
                city: true,
              },
            },
          },
        },
        availabilities: {
          where: { isActive: true },
          orderBy: [{ dayOfWeek: "asc" }, { startTimeLocal: "asc" }],
          select: {
            id: true,
            dayOfWeek: true,
            startTimeLocal: true,
            endTimeLocal: true,
            slotDurationMins: true,
            timezone: true,
            hospital: {
              select: {
                name: true,
              },
            },
          },
        },
        reviews: {
          where: { status: "PUBLISHED" },
          orderBy: { publishedAt: "desc" },
          select: {
            id: true,
            procedureName: true,
            patientCountryCode: true,
            rating: true,
            headline: true,
            body: true,
            isVerifiedPatient: true,
            publishedAt: true,
            hospital: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    if (!doctor) {
      return { doctor: null, dbConnected: true };
    }

    const [mediaAssets, externalLinks] = await Promise.all([
      prisma.mediaAsset.findMany({
        where: {
          entityType: MediaEntityType.DOCTOR,
          entityId: doctor.id,
          role: { in: [MediaRole.AVATAR, MediaRole.VIDEO_INTRO, MediaRole.GALLERY] },
        },
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        select: {
          id: true,
          role: true,
          storageKey: true,
          mimeType: true,
          altText: true,
          caption: true,
          isPrimary: true,
        },
      }),
      prisma.externalLink.findMany({
        where: {
          entityType: "DOCTOR",
          entityId: doctor.id,
          isActive: true,
          isVerified: true,
        },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          category: true,
          label: true,
          url: true,
          isVerified: true,
        },
      }),
    ]);

    return {
      dbConnected: true,
      doctor: {
        id: doctor.id,
        slug: doctor.slug,
        fullName: doctor.fullName,
        title: doctor.title,
        primarySpecialty: doctor.primarySpecialty,
        subSpecialties: doctor.subSpecialties,
        bio: doctor.bio,
        registrationNumber: doctor.registrationNumber,
        registrationCouncil: doctor.registrationCouncil,
        yearsExperience: doctor.yearsExperience,
        languagesSpoken: doctor.languagesSpoken,
        consultationFeeUsd: toNumber(doctor.consultationFeeUsd),
        avgRating: doctor.avgRating.toNumber(),
        reviewCount: doctor.reviewCount,
        isVerified: doctor.isVerified,
        credentials: doctor.credentials,
        procedureVolumes: doctor.procedureVolumes.map((pv) => ({
          id: pv.id,
          procedureName: pv.procedureName,
          specialty: pv.specialty,
          totalPerformed: pv.totalPerformed,
          annualVolume: pv.annualVolume,
          successRatePct: toNumber(pv.successRatePct),
          avgHospitalStayDays: toNumber(pv.avgHospitalStayDays),
          dataSource: pv.dataSource,
          asOfYear: pv.asOfYear,
          isVerified: pv.isVerified,
        })),
        hospitals: doctor.hospitals.map((dh) => ({
          ...dh.hospital,
          department: dh.department,
          roleTitle: dh.roleTitle,
          isPrimary: dh.isPrimary,
        })),
        packages: doctor.packages.map((pkg) => ({
          id: pkg.id,
          title: pkg.title,
          specialty: pkg.specialty,
          description: pkg.description,
          priceMinUsd: pkg.priceMinUsd.toNumber(),
          priceMaxUsd: pkg.priceMaxUsd.toNumber(),
          currency: pkg.currency,
          estimatedStayDays: pkg.estimatedStayDays,
          inclusions: toStringArray(pkg.inclusions),
          exclusions: toStringArray(pkg.exclusions),
          defaultDocChecklist: toStringArray(pkg.defaultDocChecklist),
          hospitalName: pkg.hospital.name,
          hospitalSlug: pkg.hospital.slug,
          hospitalCity: pkg.hospital.city,
        })),
        availabilities: doctor.availabilities.map((a) => ({
          id: a.id,
          dayOfWeek: a.dayOfWeek,
          startTime: formatTimeUtc(a.startTimeLocal),
          endTime: formatTimeUtc(a.endTimeLocal),
          slotDurationMins: a.slotDurationMins,
          timezone: a.timezone,
          hospitalName: a.hospital?.name ?? null,
        })),
        externalLinks,
        mediaAssets,
        reviews: doctor.reviews.map((r) => ({
          id: r.id,
          procedureName: r.procedureName,
          patientCountryCode: r.patientCountryCode,
          rating: r.rating,
          headline: r.headline,
          body: r.body,
          isVerifiedPatient: r.isVerifiedPatient,
          publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
          hospitalName: r.hospital?.name ?? null,
        })),
      },
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      console.warn("getDoctorDossierBySlug: database unavailable.");
      return { doctor: null, dbConnected: false };
    }
    throw error;
  }
}

export interface HospitalProfile {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  countryCode: string;
  addressLine: string | null;
  postalCode: string | null;
  summary: string | null;
  establishedYear: number | null;
  jciAccredited: boolean;
  nabhAccredited: boolean;
  nablLabAccredited: boolean;
  totalBeds: number | null;
  icuBeds: number | null;
  hasIntlPatientWing: boolean;
  hasDedicatedBloodBank: boolean;
  has24x7Emergency: boolean;
  languagesSupported: string[];
  intlDeskPhoneE164: string | null;
  emergencyPhoneE164: string | null;
  isVerified: boolean;
  doctors: {
    id: string;
    slug: string;
    fullName: string;
    title: string | null;
    primarySpecialty: string;
    yearsExperience: number | null;
    avgRating: number;
    reviewCount: number;
    department: string | null;
    roleTitle: string | null;
    isPrimary: boolean;
  }[];
  packages: {
    id: string;
    title: string;
    specialty: string;
    priceMinUsd: number;
    priceMaxUsd: number;
    estimatedStayDays: number | null;
    doctorName: string;
    doctorSlug: string;
  }[];
  mediaAssets: PublicMediaAsset[];
  externalLinks: PublicExternalLink[];
  reviews: PublicReview[];
}

export async function getHospitalProfileBySlug(slug: string): Promise<{
  hospital: HospitalProfile | null;
  dbConnected: boolean;
}> {
  try {
    const hospital = await prisma.hospital.findFirst({
      where: {
        slug,
        isActive: true,
        isVerified: true,
      },
      select: {
        id: true,
        slug: true,
        name: true,
        city: true,
        state: true,
        countryCode: true,
        addressLine: true,
        postalCode: true,
        summary: true,
        establishedYear: true,
        jciAccredited: true,
        nabhAccredited: true,
        nablLabAccredited: true,
        totalBeds: true,
        icuBeds: true,
        hasIntlPatientWing: true,
        hasDedicatedBloodBank: true,
        has24x7Emergency: true,
        languagesSupported: true,
        intlDeskPhoneE164: true,
        emergencyPhoneE164: true,
        isVerified: true,
        doctors: {
          where: {
            isActive: true,
            doctor: { isActive: true, isVerified: true },
          },
          orderBy: { isPrimary: "desc" },
          select: {
            department: true,
            roleTitle: true,
            isPrimary: true,
            doctor: {
              select: {
                id: true,
                slug: true,
                fullName: true,
                title: true,
                primarySpecialty: true,
                yearsExperience: true,
                avgRating: true,
                reviewCount: true,
              },
            },
          },
        },
        packages: {
          where: { isActive: true },
          orderBy: { priceMinUsd: "asc" },
          select: {
            id: true,
            title: true,
            specialty: true,
            priceMinUsd: true,
            priceMaxUsd: true,
            estimatedStayDays: true,
            doctor: {
              select: {
                fullName: true,
                slug: true,
              },
            },
          },
        },
        reviews: {
          where: { status: "PUBLISHED" },
          orderBy: { publishedAt: "desc" },
          select: {
            id: true,
            procedureName: true,
            patientCountryCode: true,
            rating: true,
            headline: true,
            body: true,
            isVerifiedPatient: true,
            publishedAt: true,
          },
        },
      },
    });

    if (!hospital) {
      return { hospital: null, dbConnected: true };
    }

    const [mediaAssets, externalLinks] = await Promise.all([
      prisma.mediaAsset.findMany({
        where: {
          entityType: MediaEntityType.HOSPITAL,
          entityId: hospital.id,
        },
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        select: {
          id: true,
          role: true,
          storageKey: true,
          mimeType: true,
          altText: true,
          caption: true,
          isPrimary: true,
        },
      }),
      prisma.externalLink.findMany({
        where: {
          entityType: "HOSPITAL",
          entityId: hospital.id,
          isActive: true,
          isVerified: true,
        },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          category: true,
          label: true,
          url: true,
          isVerified: true,
        },
      }),
    ]);

    return {
      dbConnected: true,
      hospital: {
        id: hospital.id,
        slug: hospital.slug,
        name: hospital.name,
        city: hospital.city,
        state: hospital.state,
        countryCode: hospital.countryCode,
        addressLine: hospital.addressLine,
        postalCode: hospital.postalCode,
        summary: hospital.summary,
        establishedYear: hospital.establishedYear,
        jciAccredited: hospital.jciAccredited,
        nabhAccredited: hospital.nabhAccredited,
        nablLabAccredited: hospital.nablLabAccredited,
        totalBeds: hospital.totalBeds,
        icuBeds: hospital.icuBeds,
        hasIntlPatientWing: hospital.hasIntlPatientWing,
        hasDedicatedBloodBank: hospital.hasDedicatedBloodBank,
        has24x7Emergency: hospital.has24x7Emergency,
        languagesSupported: hospital.languagesSupported,
        intlDeskPhoneE164: hospital.intlDeskPhoneE164,
        emergencyPhoneE164: hospital.emergencyPhoneE164,
        isVerified: hospital.isVerified,
        doctors: hospital.doctors.map((dh) => ({
          id: dh.doctor.id,
          slug: dh.doctor.slug,
          fullName: dh.doctor.fullName,
          title: dh.doctor.title,
          primarySpecialty: dh.doctor.primarySpecialty,
          yearsExperience: dh.doctor.yearsExperience,
          avgRating: dh.doctor.avgRating.toNumber(),
          reviewCount: dh.doctor.reviewCount,
          department: dh.department,
          roleTitle: dh.roleTitle,
          isPrimary: dh.isPrimary,
        })),
        packages: hospital.packages.map((pkg) => ({
          id: pkg.id,
          title: pkg.title,
          specialty: pkg.specialty,
          priceMinUsd: pkg.priceMinUsd.toNumber(),
          priceMaxUsd: pkg.priceMaxUsd.toNumber(),
          estimatedStayDays: pkg.estimatedStayDays,
          doctorName: pkg.doctor.fullName,
          doctorSlug: pkg.doctor.slug,
        })),
        mediaAssets,
        externalLinks,
        reviews: hospital.reviews.map((r) => ({
          id: r.id,
          procedureName: r.procedureName,
          patientCountryCode: r.patientCountryCode,
          rating: r.rating,
          headline: r.headline,
          body: r.body,
          isVerifiedPatient: r.isVerifiedPatient,
          publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
        })),
      },
    };
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      console.warn("getHospitalProfileBySlug: database unavailable.");
      return { hospital: null, dbConnected: false };
    }
    throw error;
  }
}
