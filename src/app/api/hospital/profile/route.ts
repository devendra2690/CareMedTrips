import { HospitalContactRole, type Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, HOSPITAL, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const querySchema = z.object({
  hospitalId: z.uuid().optional(),
  hospitalSlug: z.string().trim().max(160).optional(),
});

const contactSchema = z.object({
  id: z.uuid().optional(),
  roleType: z.nativeEnum(HospitalContactRole),
  contactName: z.string().trim().min(2).max(120),
  designation: z.string().trim().max(120).nullable().optional(),
  email: z.string().trim().max(255).nullable().optional(),
  phoneE164: z.string().trim().max(32).nullable().optional(),
  isPrimary: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

// Locked as Admin-only: jciAccredited, nabhAccredited, nablLabAccredited, isVerified.
const patchSchema = z.object({
  hospitalId: z.uuid().optional(),
  summary: z.string().trim().max(4000).nullable().optional(),
  intlDeskPhoneE164: z.string().trim().max(32).nullable().optional(),
  emergencyPhoneE164: z.string().trim().max(32).nullable().optional(),
  languagesSupported: z.array(z.string().trim().min(2).max(16)).max(30),
  totalBeds: z.number().int().min(0).max(20000).nullable().optional(),
  icuBeds: z.number().int().min(0).max(5000).nullable().optional(),
  paymentInstructionsJson: z.record(z.string(), z.unknown()).optional(),
  contacts: z.array(contactSchema).max(50).optional(),
});

async function resolveHospitalId({
  isAdmin,
  entityId,
  queryHospitalId,
  queryHospitalSlug,
}: {
  isAdmin: boolean;
  entityId: string | null;
  queryHospitalId?: string;
  queryHospitalSlug?: string;
}): Promise<string | null> {
  if (!isAdmin) return entityId;
  if (queryHospitalId) return queryHospitalId;
  if (queryHospitalSlug) {
    const hospital = await prisma.hospital.findUnique({
      where: { slug: queryHospitalSlug },
      select: { id: true },
    });
    return hospital?.id ?? null;
  }
  if (entityId) return entityId;
  const first = await prisma.hospital.findFirst({
    where: { isActive: true, isVerified: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return first?.id ?? null;
}

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiRole([HOSPITAL, ADMIN]);
  if (errorResponse) return errorResponse;

  const isAdmin = session.user.role === ADMIN;
  const { searchParams } = new URL(request.url);
  const parsedQuery = querySchema.safeParse({
    hospitalId: searchParams.get("hospitalId") ?? undefined,
    hospitalSlug: searchParams.get("hospitalSlug") ?? undefined,
  });

  if (!parsedQuery.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid query parameters" },
      { status: 400 },
    );
  }

  try {
    const hospitalId = await resolveHospitalId({
      isAdmin,
      entityId: session.user.entityId,
      queryHospitalId: parsedQuery.data.hospitalId,
      queryHospitalSlug: parsedQuery.data.hospitalSlug,
    });

    if (!hospitalId) {
      return NextResponse.json(
        { ok: false, error: "Hospital profile not found" },
        { status: 404 },
      );
    }

    const hospital = await prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: {
        id: true,
        slug: true,
        name: true,
        city: true,
        state: true,
        summary: true,
        jciAccredited: true,
        nabhAccredited: true,
        nablLabAccredited: true,
        isVerified: true,
        totalBeds: true,
        icuBeds: true,
        languagesSupported: true,
        intlDeskPhoneE164: true,
        emergencyPhoneE164: true,
        paymentInstructionsJson: true,
        contacts: {
          orderBy: [{ roleType: "asc" }, { isPrimary: "desc" }, { createdAt: "asc" }],
          select: {
            id: true,
            roleType: true,
            contactName: true,
            designation: true,
            email: true,
            phoneE164: true,
            isPrimary: true,
            isActive: true,
          },
        },
      },
    });

    if (!hospital) {
      return NextResponse.json(
        { ok: false, error: "Hospital profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      profile: hospital,
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("GET /api/hospital/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load hospital profile" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiRole([HOSPITAL, ADMIN]);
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
        error: "Invalid hospital profile fields",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const hospitalId = await resolveHospitalId({
      isAdmin,
      entityId: session.user.entityId,
      queryHospitalId: parsed.data.hospitalId,
    });

    if (!hospitalId) {
      return NextResponse.json(
        { ok: false, error: "Hospital profile not found" },
        { status: 404 },
      );
    }

    const data = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      await tx.hospital.update({
        where: { id: hospitalId },
        data: {
          summary: data.summary || null,
          intlDeskPhoneE164: data.intlDeskPhoneE164 || null,
          emergencyPhoneE164: data.emergencyPhoneE164 || null,
          languagesSupported: data.languagesSupported,
          totalBeds: data.totalBeds === undefined ? undefined : data.totalBeds,
          icuBeds: data.icuBeds === undefined ? undefined : data.icuBeds,
          ...(data.paymentInstructionsJson !== undefined
            ? {
                paymentInstructionsJson:
                  data.paymentInstructionsJson as Prisma.InputJsonValue,
              }
            : {}),
        },
      });

      if (data.contacts !== undefined) {
        const existingContacts = await tx.hospitalContact.findMany({
          where: { hospitalId },
          select: { id: true },
        });
        const existingIds = new Set(existingContacts.map((c) => c.id));
        const keptIds: string[] = [];

        for (const item of data.contacts) {
          if (item.id && existingIds.has(item.id)) {
            keptIds.push(item.id);
            await tx.hospitalContact.update({
              where: { id: item.id },
              data: {
                roleType: item.roleType,
                contactName: item.contactName,
                designation: item.designation || null,
                email: item.email || null,
                phoneE164: item.phoneE164 || null,
                isPrimary: Boolean(item.isPrimary),
                isActive: item.isActive ?? true,
              },
            });
          } else {
            const created = await tx.hospitalContact.create({
              data: {
                hospitalId,
                roleType: item.roleType,
                contactName: item.contactName,
                designation: item.designation || null,
                email: item.email || null,
                phoneE164: item.phoneE164 || null,
                isPrimary: Boolean(item.isPrimary),
                isActive: item.isActive ?? true,
              },
              select: { id: true },
            });
            keptIds.push(created.id);
          }
        }

        await tx.hospitalContact.deleteMany({
          where: {
            hospitalId,
            ...(keptIds.length > 0 ? { id: { notIn: keptIds } } : {}),
          },
        });
      }

      return tx.hospital.findUnique({
        where: { id: hospitalId },
        select: {
          id: true,
          slug: true,
          name: true,
          city: true,
          state: true,
          summary: true,
          jciAccredited: true,
          nabhAccredited: true,
          nablLabAccredited: true,
          isVerified: true,
          totalBeds: true,
          icuBeds: true,
          languagesSupported: true,
          intlDeskPhoneE164: true,
          emergencyPhoneE164: true,
          paymentInstructionsJson: true,
          contacts: {
            orderBy: [{ roleType: "asc" }, { isPrimary: "desc" }, { createdAt: "asc" }],
            select: {
              id: true,
              roleType: true,
              contactName: true,
              designation: true,
              email: true,
              phoneE164: true,
              isPrimary: true,
              isActive: true,
            },
          },
        },
      });
    });

    return NextResponse.json({
      ok: true,
      profile: updated,
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("PATCH /api/hospital/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update hospital profile" },
      { status: 500 },
    );
  }
}
