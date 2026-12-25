import { randomBytes } from "node:crypto";
import { AgentType, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, requireApiRole } from "@/lib/auth-guard";
import { sendNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import { DEFAULT_SPECIALTY, MEDICAL_SPECIALTIES } from "@/lib/specialties";

const createUserSchema = z.object({
  email: z.email("Enter a valid email").transform((v) => v.trim().toLowerCase()),
  name: z.string().trim().min(2, "Enter a display name").max(120),
  role: z.nativeEnum(UserRole),
  entityId: z.uuid().nullable().optional(),
  primarySpecialty: z.enum(MEDICAL_SPECIALTIES).optional(),
  hospitalIds: z.array(z.uuid()).max(20).optional(),
  temporaryPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(200)
    .optional()
    .or(z.literal("")),
});

const patchUserSchema = z.object({
  userId: z.uuid(),
  isActive: z.boolean().optional(),
  resetPassword: z.boolean().optional(),
  createProfile: z.boolean().optional(),
  primarySpecialty: z.enum(MEDICAL_SPECIALTIES).optional(),
  hospitalIds: z.array(z.uuid()).max(20).optional(),
});

function generateTempPassword(): string {
  return randomBytes(12).toString("base64url").slice(0, 14);
}

function makeUniqueSlug(base: string): string {
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const suffix = randomBytes(3).toString("hex");
  return `${clean || "profile"}-${suffix}`;
}

function makeReferralCode(name: string, isTravel: boolean): string {
  const prefix = isTravel ? "TRV" : "REF";
  const short = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 6);
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${short || "PARTNER"}-${suffix}`;
}

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function createStarterEntityForUser(
  tx: TxClient,
  params: {
    userId: string;
    name: string;
    email: string;
    role: UserRole;
    primarySpecialty?: string;
    hospitalIds?: string[];
  },
): Promise<string | null> {
  if (params.role === UserRole.DOCTOR) {
    const doctor = await tx.doctor.create({
      data: {
        authUserId: params.userId,
        slug: makeUniqueSlug(params.name),
        fullName: params.name,
        primarySpecialty: params.primarySpecialty || DEFAULT_SPECIALTY,
        isVerified: false,
        isActive: true,
      },
      select: { id: true },
    });

    const uniqueHospitalIds = Array.from(new Set(params.hospitalIds ?? []));
    if (uniqueHospitalIds.length > 0) {
      await tx.doctorHospital.createMany({
        data: uniqueHospitalIds.map((hospitalId, idx) => ({
          doctorId: doctor.id,
          hospitalId,
          isPrimary: idx === 0,
          isActive: true,
        })),
        skipDuplicates: true,
      });
    }
    return doctor.id;
  }

  if (params.role === UserRole.HOSPITAL) {
    const hospital = await tx.hospital.create({
      data: {
        slug: makeUniqueSlug(params.name),
        name: params.name,
        city: "TBD",
        state: "TBD",
        countryCode: "IN",
        isVerified: false,
        isActive: true,
      },
      select: { id: true },
    });
    return hospital.id;
  }

  if (
    params.role === UserRole.REFERRAL_AGENT ||
    params.role === UserRole.TRAVEL_AGENT
  ) {
    const existingAgent = await tx.agent.findUnique({
      where: { email: params.email },
      select: { id: true },
    });
    if (existingAgent) return existingAgent.id;

    const isTravel = params.role === UserRole.TRAVEL_AGENT;
    const agent = await tx.agent.create({
      data: {
        authUserId: params.userId,
        referralCode: makeReferralCode(params.name, isTravel),
        agentType: isTravel
          ? AgentType.TRAVEL_PARTNER
          : AgentType.INDIVIDUAL_FACILITATOR,
        fullName: params.name,
        email: params.email,
        countryCode: "IN",
        defaultRateValue: 0,
        isVerified: false,
        isActive: true,
      },
      select: { id: true },
    });
    return agent.id;
  }

  if (params.role === UserRole.PATIENT) {
    const existingPatient = await tx.patient.findUnique({
      where: { email: params.email },
      select: { id: true },
    });
    if (existingPatient) return existingPatient.id;

    const patient = await tx.patient.create({
      data: {
        authUserId: params.userId,
        fullName: params.name,
        email: params.email,
        countryOfResidence: "US",
        consentToContact: true,
        consentedAt: new Date(),
      },
      select: { id: true },
    });
    return patient.id;
  }

  return null;
}

export async function GET() {
  const { errorResponse } = await requireApiRole([ADMIN]);
  if (errorResponse) return errorResponse;

  try {
    const [users, doctors, hospitals, agents] = await Promise.all([
      prisma.user.findMany({
        orderBy: [{ createdAt: "desc" }],
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          entityId: true,
          isActive: true,
          passwordHash: true,
          createdAt: true,
        },
      }),
      prisma.doctor.findMany({
        where: { isActive: true },
        orderBy: { fullName: "asc" },
        select: {
          id: true,
          fullName: true,
          primarySpecialty: true,
          isVerified: true,
        },
      }),
      prisma.hospital.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, city: true, isVerified: true },
      }),
      prisma.agent.findMany({
        where: { isActive: true },
        orderBy: { fullName: "asc" },
        select: {
          id: true,
          fullName: true,
          organizationName: true,
          referralCode: true,
          agentType: true,
          isVerified: true,
        },
      }),
    ]);

    const entityLabels = new Map<string, string>();
    for (const d of doctors) {
      entityLabels.set(
        d.id,
        `${d.fullName} (${d.primarySpecialty})${d.isVerified ? "" : " · Unverified"}`,
      );
    }
    for (const h of hospitals) {
      entityLabels.set(
        h.id,
        `${h.name}, ${h.city}${h.isVerified ? "" : " · Unverified"}`,
      );
    }
    for (const a of agents) {
      entityLabels.set(
        a.id,
        `${a.organizationName ?? a.fullName} (${a.referralCode})${a.isVerified ? "" : " · Unverified"}`,
      );
    }

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        entityId: u.entityId,
        entityLabel: u.entityId ? (entityLabels.get(u.entityId) ?? null) : null,
        isActive: u.isActive,
        hasPassword: Boolean(u.passwordHash),
        createdAt: u.createdAt.toISOString(),
      })),
      entities: {
        doctors,
        hospitals,
        agents,
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("GET /api/admin/users failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load users" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiRole([ADMIN]);
  if (errorResponse) return errorResponse;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const parsed = createUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid user details",
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const plainTempPassword = input.temporaryPassword?.trim()
    ? input.temporaryPassword.trim()
    : generateTempPassword();

  try {
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "A user with this email already exists." },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(plainTempPassword, 10);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
          role: input.role,
          entityId: input.entityId ?? null,
          isActive: true,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          entityId: true,
          isActive: true,
          createdAt: true,
        },
      });

      let resolvedEntityId: string | null = input.entityId ?? null;
      if (!resolvedEntityId && input.role !== UserRole.ADMIN) {
        resolvedEntityId = await createStarterEntityForUser(tx, {
          userId: user.id,
          name: input.name,
          email: input.email,
          role: input.role,
          primarySpecialty: input.primarySpecialty,
          hospitalIds: input.hospitalIds,
        });
        if (resolvedEntityId) {
          await tx.user.update({
            where: { id: user.id },
            data: { entityId: resolvedEntityId },
          });
        }
      }

      await tx.adminAuditLog.create({
        data: {
          actorUserId: session.user.id,
          action: "ADMIN_USER_CREATED",
          entityType: "USER",
          entityId: user.id,
          metadata: {
            email: user.email,
            role: user.role,
            linkedEntityId: resolvedEntityId,
            hospitalIds: input.hospitalIds ?? [],
          },
        },
      });

      return { ...user, entityId: resolvedEntityId };
    });

    try {
      await sendNotification({
        recipientUserId: created.id,
        recipientEmail: created.email,
        channel: "email",
        templateName: "user_invite_created",
        payload: {
          name: created.name,
          role: created.role,
          loginUrl: `${process.env.APP_URL || "https://caremedtrips.com"}/login`,
        },
      });
    } catch {
      // Non-blocking notification log failure.
    }

    return NextResponse.json(
      {
        ok: true,
        user: {
          ...created,
          createdAt: created.createdAt.toISOString(),
        },
        temporaryPassword: plainTempPassword,
      },
      { status: 201 },
    );
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("POST /api/admin/users failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to create user" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const { session, errorResponse } = await requireApiRole([ADMIN]);
  if (errorResponse) return errorResponse;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const parsed = patchUserSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload" },
      { status: 400 },
    );
  }

  const { userId, isActive, resetPassword, createProfile, primarySpecialty, hospitalIds } =
    parsed.data;
  if (userId === session.user.id && isActive === false) {
    return NextResponse.json(
      { ok: false, error: "You cannot deactivate your own admin account." },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        entityId: true,
      },
    });
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "User not found." },
        { status: 404 },
      );
    }

    let nextTempPassword: string | null = null;
    let nextPasswordHash: string | undefined;
    if (resetPassword) {
      nextTempPassword = generateTempPassword();
      nextPasswordHash = await bcrypt.hash(nextTempPassword, 10);
    }

    const updated = await prisma.$transaction(async (tx) => {
      let nextEntityId = existing.entityId;
      if (createProfile && !existing.entityId && existing.role !== UserRole.ADMIN) {
        nextEntityId = await createStarterEntityForUser(tx, {
          userId: existing.id,
          name: existing.name,
          email: existing.email,
          role: existing.role,
          primarySpecialty,
          hospitalIds,
        });
      }

      const row = await tx.user.update({
        where: { id: existing.id },
        data: {
          ...(isActive !== undefined ? { isActive } : {}),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
          ...(nextEntityId !== existing.entityId ? { entityId: nextEntityId } : {}),
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          entityId: true,
          isActive: true,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: session.user.id,
          action: createProfile
            ? "ADMIN_USER_PROFILE_CREATED"
            : resetPassword
              ? "ADMIN_USER_PASSWORD_RESET"
              : "ADMIN_USER_STATUS_UPDATED",
          entityType: "USER",
          entityId: row.id,
          metadata: {
            email: row.email,
            isActive: row.isActive,
            linkedEntityId: row.entityId,
            hospitalIds: hospitalIds ?? [],
          },
        },
      });

      return row;
    });

    return NextResponse.json({
      ok: true,
      user: updated,
      ...(nextTempPassword ? { temporaryPassword: nextTempPassword } : {}),
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("PATCH /api/admin/users failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update user" },
      { status: 500 },
    );
  }
}
