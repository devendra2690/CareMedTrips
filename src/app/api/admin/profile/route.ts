import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const patchSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    currentPassword: z.string().min(1).max(200).optional(),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(200)
      .optional(),
  })
  .refine(
    (data) =>
      (!data.currentPassword && !data.newPassword) ||
      (Boolean(data.currentPassword) && Boolean(data.newPassword)),
    {
      message: "Provide both current password and new password to change it.",
      path: ["newPassword"],
    },
  );

export async function GET() {
  const { session, errorResponse } = await requireApiRole([ADMIN]);
  if (errorResponse) return errorResponse;

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        passwordHash: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Admin user record not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      dbConnected: true,
      profile: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        hasPassword: Boolean(user.passwordHash),
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("GET /api/admin/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load admin profile" },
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

  const parsed = patchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Invalid admin profile fields",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, passwordHash: true },
    });

    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Admin user record not found" },
        { status: 404 },
      );
    }

    let nextPasswordHash: string | undefined;
    if (parsed.data.newPassword && parsed.data.currentPassword) {
      if (!existing.passwordHash) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Password change is unavailable for OAuth-only admin accounts.",
          },
          { status: 400 },
        );
      }

      const matches = await bcrypt.compare(
        parsed.data.currentPassword,
        existing.passwordHash,
      );
      if (!matches) {
        return NextResponse.json(
          { ok: false, error: "Current password is incorrect." },
          { status: 400 },
        );
      }
      nextPasswordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        name: parsed.data.name,
        ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        passwordHash: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await prisma.adminAuditLog.create({
      data: {
        actorUserId: updated.id,
        action: nextPasswordHash ? "ADMIN_PASSWORD_CHANGED" : "ADMIN_PROFILE_UPDATED",
        entityType: "USER",
        entityId: updated.id,
        metadata: { name: updated.name },
      },
    });

    return NextResponse.json({
      ok: true,
      passwordChanged: Boolean(nextPasswordHash),
      profile: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        hasPassword: Boolean(updated.passwordHash),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, dbConnected: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("PATCH /api/admin/profile failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update admin profile" },
      { status: 500 },
    );
  }
}
