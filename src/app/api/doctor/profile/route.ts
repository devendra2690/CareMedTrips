import { LinkCategory, LinkEntityType, MediaEntityType, MediaRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, DOCTOR, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import { MEDICAL_SPECIALTIES } from "@/lib/specialties";

const querySchema = z.object({
  doctorId: z.uuid().optional(),
  doctorSlug: z.string().trim().max(160).optional(),
});

const externalLinkSchema = z.object({
  id: z.uuid().optional(),
  category: z.nativeEnum(LinkCategory),
  label: z.string().trim().max(120).nullable().optional(),
  url: z
    .string()
    .trim()
    .regex(/^https?:\/\/.+/i, "URL must start with http:// or https://")
    .max(500),
});

// Locked as Admin-only: isVerified, registrationNumber, registrationCouncil.
const patchSchema = z.object({
  doctorId: z.uuid().optional(),
  title: z.string().trim().max(120).nullable().optional(),
  bio: z.string().trim().max(4000).nullable().optional(),
  primarySpecialty: z.enum(MEDICAL_SPECIALTIES),
  subSpecialties: z.array(z.string().trim().min(1).max(80)).max(20),
  languagesSpoken: z.array(z.string().trim().min(2).max(16)).max(20),
  consultationFeeUsd: z.number().min(0).max(10000).nullable().optional(),
  yearsExperience: z.number().int().min(0).max(80).nullable().optional(),
  externalLinks: z.array(externalLinkSchema).max(20).optional(),
});

async function resolveDoctorId({
  isAdmin,
  entityId,
  queryDoctorId,
  queryDoctorSlug,
}: {
  isAdmin: boolean;
  entityId: string | null;
  queryDoctorId?: string;
  queryDoctorSlug?: string;
}): Promise<string | null> {
  if (!isAdmin) return entityId;
  if (queryDoctorId) return queryDoctorId;
  if (queryDoctorSlug) {
    const doc = await prisma.doctor.findUnique({
      where: { slug: queryDoctorSlug },
      select: { id: true },
    });
    return doc?.id ?? null;
  }
  if (entityId) return entityId;
  const first = await prisma.doctor.findFirst({
    where: { isActive: true, isVerified: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return first?.id ?? null;
}

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiRole([DOCTOR, ADMIN]);
  if (errorResponse) return errorResponse;

  const isAdmin = session.user.role === ADMIN;
  const { searchParams } = new URL(request.url);
  const parsedQuery = querySchema.safeParse({
    doctorId: searchParams.get("doctorId") ?? undefined,
    doctorSlug: searchParams.get("doctorSlug") ?? undefined,
  });

  if (!parsedQuery.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid query parameters" },
      { status: 400 },
    );
  }

  try {
    const doctorId = await resolveDoctorId({
      isAdmin,
      entityId: session.user.entityId,
      queryDoctorId: parsedQuery.data.doctorId,
      queryDoctorSlug: parsedQuery.data.doctorSlug,
    });

    if (!doctorId) {
      return NextResponse.json(
        { ok: false, error: "Doctor profile not found" },
        { status: 404 },
      );
    }

    const [doctor, externalLinks, primaryAvatar] = await Promise.all([
      prisma.doctor.findUnique({
        where: { id: doctorId },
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
          isVerified: true,
        },
      }),
      prisma.externalLink.findMany({
        where: {
          entityType: LinkEntityType.DOCTOR,
          entityId: doctorId,
          isActive: true,
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          category: true,
          label: true,
          url: true,
          isVerified: true,
        },
      }),
      prisma.mediaAsset.findFirst({
        where: {
          entityType: MediaEntityType.DOCTOR,
          entityId: doctorId,
          role: MediaRole.AVATAR,
          isPrimary: true,
        },
        select: { storageKey: true },
      }),
    ]);

    if (!doctor) {
      return NextResponse.json(
        { ok: false, error: "Doctor profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      profile: {
        ...doctor,
        consultationFeeUsd: doctor.consultationFeeUsd
          ? doctor.consultationFeeUsd.toNumber()
          : null,
        avatarStorageKey: primaryAvatar?.storageKey ?? null,
        externalLinks,
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("GET /api/doctor/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load doctor profile" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiRole([DOCTOR, ADMIN]);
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
        error: "Invalid doctor profile fields",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const doctorId = await resolveDoctorId({
      isAdmin,
      entityId: session.user.entityId,
      queryDoctorId: parsed.data.doctorId,
    });

    if (!doctorId) {
      return NextResponse.json(
        { ok: false, error: "Doctor profile not found" },
        { status: 404 },
      );
    }

    const data = parsed.data;
    const result = await prisma.$transaction(async (tx) => {
      const doctor = await tx.doctor.update({
        where: { id: doctorId },
        data: {
          title: data.title || null,
          bio: data.bio || null,
          primarySpecialty: data.primarySpecialty,
          subSpecialties: data.subSpecialties,
          languagesSpoken: data.languagesSpoken,
          consultationFeeUsd:
            data.consultationFeeUsd === undefined
              ? undefined
              : data.consultationFeeUsd,
          yearsExperience:
            data.yearsExperience === undefined
              ? undefined
              : data.yearsExperience,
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
          isVerified: true,
        },
      });

      if (data.externalLinks !== undefined) {
        const dedupedUrls = new Set<string>();
        const incoming = data.externalLinks.filter((link) => {
          const key = link.url.toLowerCase();
          if (dedupedUrls.has(key)) return false;
          dedupedUrls.add(key);
          return true;
        });

        const existingLinks = await tx.externalLink.findMany({
          where: { entityType: LinkEntityType.DOCTOR, entityId: doctorId },
          select: { id: true, url: true, isVerified: true },
        });
        const existingByUrl = new Map(
          existingLinks.map((l) => [l.url.toLowerCase(), l]),
        );
        const keptIds: string[] = [];

        for (let idx = 0; idx < incoming.length; idx++) {
          const item = incoming[idx];
          const existing = existingByUrl.get(item.url.toLowerCase());
          if (existing) {
            keptIds.push(existing.id);
            await tx.externalLink.update({
              where: { id: existing.id },
              data: {
                category: item.category,
                label: item.label || null,
                sortOrder: idx,
                isActive: true,
              },
            });
          } else {
            const created = await tx.externalLink.create({
              data: {
                entityType: LinkEntityType.DOCTOR,
                entityId: doctorId,
                category: item.category,
                label: item.label || null,
                url: item.url,
                isVerified: false,
                sortOrder: idx,
                isActive: true,
              },
              select: { id: true },
            });
            keptIds.push(created.id);
          }
        }

        await tx.externalLink.deleteMany({
          where: {
            entityType: LinkEntityType.DOCTOR,
            entityId: doctorId,
            ...(keptIds.length > 0 ? { id: { notIn: keptIds } } : {}),
          },
        });
      }

      const externalLinks = await tx.externalLink.findMany({
        where: {
          entityType: LinkEntityType.DOCTOR,
          entityId: doctorId,
          isActive: true,
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          category: true,
          label: true,
          url: true,
          isVerified: true,
        },
      });

      return { doctor, externalLinks };
    });

    return NextResponse.json({
      ok: true,
      profile: {
        ...result.doctor,
        consultationFeeUsd: result.doctor.consultationFeeUsd
          ? result.doctor.consultationFeeUsd.toNumber()
          : null,
        externalLinks: result.externalLinks,
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("PATCH /api/doctor/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update doctor profile" },
      { status: 500 },
    );
  }
}
