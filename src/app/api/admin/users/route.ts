import { randomBytes } from "node:crypto";
import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, requireApiRole } from "@/lib/auth-guard";
import { sendNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const createUserSchema = z.object({
  email: z.email("Enter a valid email").transform((v) => v.trim().toLowerCase()),
  name: z.string().trim().min(2, "Enter a display name").max(120),
  role: z.nativeEnum(UserRole),
  entityId: z.uuid().nullable().optional(),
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
});

function generateTempPassword(): string {
  // URL-safe readable 14-char random password
  return randomBytes(12).toString("base64url").slice(0, 14);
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
        select: { id: true, fullName: true, primarySpecialty: true },
      }),
      prisma.hospital.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, city: true },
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
        },
      }),
    ]);

    const entityLabels = new Map<string, string>();
    for (const d of doctors) {
      entityLabels.set(d.id, `${d.fullName} (${d.primarySpecialty})`);
    }
    for (const h of hospitals) {
      entityLabels.set(h.id, `${h.name}, ${h.city}`);
    }
    for (const a of agents) {
      entityLabels.set(
        a.id,
        `${a.organizationName ?? a.fullName} (${a.referralCode})`,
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
      let resolvedEntityId: string | null = input.entityId ?? null;

      if (input.role === UserRole.PATIENT && !resolvedEntityId) {
        const existingPatient = await tx.patient.findUnique({
          where: { email: input.email },
          select: { id: true },
        });
        if (existingPatient) {
          resolvedEntityId = existingPatient.id;
        } else {
          const newPatient = await tx.patient.create({
            data: {
              fullName: input.name,
              email: input.email,
              countryOfResidence: "US",
              consentToContact: true,
              consentedAt: new Date(),
            },
            select: { id: true },
          });
          resolvedEntityId = newPatient.id;
        }
      }

      const user = await tx.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
          role: input.role,
          entityId: resolvedEntityId,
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

      await tx.adminAuditLog.create({
        data: {
          actorUserId: session.user.id,
          action: "ADMIN_USER_CREATED",
          entityType: "USER",
          entityId: user.id,
          metadata: {
            email: user.email,
            role: user.role,
            linkedEntityId: user.entityId,
          },
        },
      });

      return user;
    });

    // Log welcome notification (never include the plaintext password in logs).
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

  const { userId, isActive, resetPassword } = parsed.data;
  if (userId === session.user.id && isActive === false) {
    return NextResponse.json(
      { ok: false, error: "You cannot deactivate your own admin account." },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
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

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        ...(isActive !== undefined ? { isActive } : {}),
        ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    await prisma.adminAuditLog.create({
      data: {
        actorUserId: session.user.id,
        action: resetPassword
          ? "ADMIN_USER_PASSWORD_RESET"
          : "ADMIN_USER_STATUS_UPDATED",
        entityType: "USER",
        entityId: updated.id,
        metadata: { email: updated.email, isActive: updated.isActive },
      },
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
