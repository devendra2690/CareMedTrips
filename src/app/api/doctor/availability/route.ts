import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, DOCTOR, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { getDoctorAvailabilityData } from "@/lib/queries/doctor";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const createAvailabilitySchema = z
  .object({
    kind: z.literal("AVAILABILITY"),
    doctorId: z.uuid().optional(),
    doctorSlug: z.string().trim().max(120).optional(),
    hospitalId: z.uuid().nullable().optional(),
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: z.string().regex(timeRegex, "Use HH:MM (24h) format"),
    endTime: z.string().regex(timeRegex, "Use HH:MM (24h) format"),
    slotDurationMins: z.number().int().min(15).max(120).default(30),
    timezone: z.string().trim().min(1).max(64).default("Asia/Kolkata"),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: "End time must be after start time.",
    path: ["endTime"],
  });

const createBlockedSchema = z
  .object({
    kind: z.literal("BLOCKED_DATE"),
    doctorId: z.uuid().optional(),
    doctorSlug: z.string().trim().max(120).optional(),
    startUtc: z.iso.datetime(),
    endUtc: z.iso.datetime(),
    reason: z.string().trim().max(240).optional(),
  })
  .refine((d) => new Date(d.endUtc).getTime() > new Date(d.startUtc).getTime(), {
    message: "End date/time must be after start date/time.",
    path: ["endUtc"],
  });

const postSchema = z.discriminatedUnion("kind", [
  createAvailabilitySchema,
  createBlockedSchema,
]);

const deleteQuerySchema = z.object({
  kind: z.enum(["AVAILABILITY", "BLOCKED_DATE"]),
  id: z.uuid(),
});

function toTimeDate(hhmm: string): Date {
  return new Date(`1970-01-01T${hhmm}:00.000Z`);
}

function formatTimeUtc(date: Date): string {
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiRole([DOCTOR, ADMIN]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const isAdmin = session.user.role === ADMIN;
  const data = await getDoctorAvailabilityData(
    isAdmin
      ? { doctorSlug: searchParams.get("doctorSlug") }
      : { doctorId: session.user.entityId },
  );
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiRole([DOCTOR, ADMIN]);
  if (errorResponse) return errorResponse;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parsed = postSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Validation failed",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const isAdmin = session.user.role === ADMIN;
    let doctorId = isAdmin ? input.doctorId : (session.user.entityId ?? undefined);
    if (!doctorId && isAdmin) {
      const doctor = input.doctorSlug
        ? await prisma.doctor.findFirst({
            where: { slug: input.doctorSlug, isActive: true },
            select: { id: true },
          })
        : await prisma.doctor.findFirst({
            where: { isActive: true, isVerified: true },
            orderBy: { fullName: "asc" },
            select: { id: true },
          });
      doctorId = doctor?.id;
    }
    if (!doctorId) {
      return NextResponse.json(
        { ok: false, error: "Doctor profile not found for this account." },
        { status: 404 },
      );
    }

    if (input.kind === "AVAILABILITY") {
      const created = await prisma.doctorAvailability.create({
        data: {
          doctorId,
          hospitalId: input.hospitalId ?? null,
          dayOfWeek: input.dayOfWeek,
          startTimeLocal: toTimeDate(input.startTime),
          endTimeLocal: toTimeDate(input.endTime),
          slotDurationMins: input.slotDurationMins,
          timezone: input.timezone,
          isActive: true,
        },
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
      });

      return NextResponse.json(
        {
          ok: true,
          availability: {
            id: created.id,
            dayOfWeek: created.dayOfWeek,
            startTime: formatTimeUtc(created.startTimeLocal),
            endTime: formatTimeUtc(created.endTimeLocal),
            slotDurationMins: created.slotDurationMins,
            timezone: created.timezone,
            hospitalId: created.hospitalId,
            hospitalName: created.hospital?.name ?? null,
            isActive: created.isActive,
          },
        },
        { status: 201 },
      );
    }

    const blocked = await prisma.doctorBlockedDate.create({
      data: {
        doctorId,
        startUtc: new Date(input.startUtc),
        endUtc: new Date(input.endUtc),
        reason: input.reason || null,
      },
      select: {
        id: true,
        startUtc: true,
        endUtc: true,
        reason: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        blockedDate: {
          id: blocked.id,
          startUtc: blocked.startUtc.toISOString(),
          endUtc: blocked.endUtc.toISOString(),
          reason: blocked.reason,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("POST /api/doctor/availability failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to save availability entry" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const { session, errorResponse } = await requireApiRole([DOCTOR, ADMIN]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const parsed = deleteQuerySchema.safeParse({
    kind: searchParams.get("kind") ?? undefined,
    id: searchParams.get("id") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid delete parameters", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const isAdmin = session.user.role === ADMIN;
    if (parsed.data.kind === "AVAILABILITY") {
      if (!isAdmin) {
        const owned = await prisma.doctorAvailability.findFirst({
          where: { id: parsed.data.id, doctorId: session.user.entityId ?? "" },
          select: { id: true },
        });
        if (!owned) {
          return NextResponse.json(
            { ok: false, error: "Forbidden" },
            { status: 403 },
          );
        }
      }
      await prisma.doctorAvailability.delete({ where: { id: parsed.data.id } });
    } else {
      if (!isAdmin) {
        const owned = await prisma.doctorBlockedDate.findFirst({
          where: { id: parsed.data.id, doctorId: session.user.entityId ?? "" },
          select: { id: true },
        });
        if (!owned) {
          return NextResponse.json(
            { ok: false, error: "Forbidden" },
            { status: 403 },
          );
        }
      }
      await prisma.doctorBlockedDate.delete({ where: { id: parsed.data.id } });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("DELETE /api/doctor/availability failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to delete entry" },
      { status: 500 },
    );
  }
}
