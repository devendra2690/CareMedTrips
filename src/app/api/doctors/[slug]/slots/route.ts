import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOpenSlots, isValidTimeZone } from "@/lib/scheduling";

const querySchema = z.object({
  tz: z.string().trim().max(64).optional(),
  days: z.coerce.number().int().min(1).max(30).default(14),
});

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

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);

  const parsed = querySchema.safeParse({
    tz: searchParams.get("tz") ?? undefined,
    days: searchParams.get("days") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid query parameters", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const targetTimezone =
    parsed.data.tz && isValidTimeZone(parsed.data.tz) ? parsed.data.tz : "UTC";
  const daysAhead = parsed.data.days;
  const now = new Date();
  const bufferStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

  try {
    const doctor = await prisma.doctor.findFirst({
      where: {
        slug,
        isActive: true,
        isVerified: true,
      },
      select: {
        id: true,
        availabilities: {
          where: { isActive: true },
          select: {
            hospitalId: true,
            dayOfWeek: true,
            startTimeLocal: true,
            endTimeLocal: true,
            slotDurationMins: true,
            timezone: true,
            isActive: true,
          },
        },
        blockedDates: {
          where: {
            endUtc: { gte: now },
            startUtc: { lte: windowEnd },
          },
          select: {
            startUtc: true,
            endUtc: true,
          },
        },
        appointments: {
          where: {
            status: { not: "CANCELLED" },
            scheduledStartUtc: {
              gte: bufferStart,
              lte: windowEnd,
            },
          },
          select: {
            scheduledStartUtc: true,
            durationMinutes: true,
            status: true,
          },
        },
      },
    });

    if (!doctor) {
      return NextResponse.json(
        { ok: false, error: "Doctor not found" },
        { status: 404 },
      );
    }

    const slots = generateOpenSlots({
      availabilities: doctor.availabilities,
      blockedDates: doctor.blockedDates,
      existingAppointments: doctor.appointments,
      fromDateUtc: now,
      daysAhead,
      targetTimezone,
    });

    return NextResponse.json({
      doctorId: doctor.id,
      timezone: targetTimezone,
      dbConnected: true,
      slots,
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      console.warn("GET /api/doctors/[slug]/slots: database unavailable.");
      return NextResponse.json({
        doctorId: null,
        timezone: targetTimezone,
        dbConnected: false,
        slots: [],
      });
    }

    console.error("Failed to fetch open slots:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load available slots" },
      { status: 500 },
    );
  }
}
