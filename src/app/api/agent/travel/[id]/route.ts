import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, TRAVEL_AGENT, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const patchTravelSchema = z.object({
  inboundAirline: z.string().trim().max(120).nullable().optional(),
  inboundFlightNumber: z.string().trim().max(40).nullable().optional(),
  inboundPnr: z.string().trim().max(40).nullable().optional(),
  inboundArrivalUtc: z.string().trim().nullable().optional(),
  arrivalAirportCode: z.string().trim().max(3).nullable().optional(),
  returnAirline: z.string().trim().max(120).nullable().optional(),
  returnFlightNumber: z.string().trim().max(40).nullable().optional(),
  returnPnr: z.string().trim().max(40).nullable().optional(),
  returnDepartureUtc: z.string().trim().nullable().optional(),
  pickupArranged: z.boolean().optional(),
  pickupDriverName: z.string().trim().max(120).nullable().optional(),
  pickupDriverPhoneE164: z.string().trim().max(30).nullable().optional(),
  pickupVehicleInfo: z.string().trim().max(160).nullable().optional(),
  pickupMeetingPoint: z.string().trim().max(160).nullable().optional(),
  hotelName: z.string().trim().max(160).nullable().optional(),
  hotelAddress: z.string().trim().max(300).nullable().optional(),
  hotelPhoneE164: z.string().trim().max(30).nullable().optional(),
  hotelCheckInDate: z.string().trim().nullable().optional(),
  hotelCheckOutDate: z.string().trim().nullable().optional(),
  status: z
    .enum([
      "PENDING_PLANNING",
      "OPTIONS_SHARED",
      "BOOKED",
      "ARRIVED_IN_INDIA",
      "DEPARTED",
      "CANCELLED",
    ])
    .optional(),
});

function parseOptionalDate(val: string | null | undefined): Date | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === "") return null;
  const date = new Date(val);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { session, errorResponse } = await requireApiRole([TRAVEL_AGENT, ADMIN]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid itinerary ID" },
      { status: 400 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parsed = patchTravelSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.travelItinerary.findUnique({
        where: { id },
        select: {
          id: true,
          caseId: true,
          assignedTravelAgentId: true,
          case: { select: { status: true } },
        },
      });
      if (!existing) return null;
      if (
        session.user.role !== ADMIN &&
        existing.assignedTravelAgentId !== session.user.entityId
      ) {
        return "FORBIDDEN" as const;
      }

      const updated = await tx.travelItinerary.update({
        where: { id: existing.id },
        data: {
          ...(input.inboundAirline !== undefined
            ? { inboundAirline: input.inboundAirline }
            : {}),
          ...(input.inboundFlightNumber !== undefined
            ? { inboundFlightNumber: input.inboundFlightNumber }
            : {}),
          ...(input.inboundPnr !== undefined
            ? { inboundPnr: input.inboundPnr }
            : {}),
          ...(input.inboundArrivalUtc !== undefined
            ? { inboundArrivalUtc: parseOptionalDate(input.inboundArrivalUtc) }
            : {}),
          ...(input.arrivalAirportCode !== undefined
            ? {
                arrivalAirportCode: input.arrivalAirportCode
                  ? input.arrivalAirportCode.toUpperCase()
                  : null,
              }
            : {}),
          ...(input.returnAirline !== undefined
            ? { returnAirline: input.returnAirline }
            : {}),
          ...(input.returnFlightNumber !== undefined
            ? { returnFlightNumber: input.returnFlightNumber }
            : {}),
          ...(input.returnPnr !== undefined
            ? { returnPnr: input.returnPnr }
            : {}),
          ...(input.returnDepartureUtc !== undefined
            ? { returnDepartureUtc: parseOptionalDate(input.returnDepartureUtc) }
            : {}),
          ...(input.pickupArranged !== undefined
            ? { pickupArranged: input.pickupArranged }
            : {}),
          ...(input.pickupDriverName !== undefined
            ? { pickupDriverName: input.pickupDriverName }
            : {}),
          ...(input.pickupDriverPhoneE164 !== undefined
            ? { pickupDriverPhoneE164: input.pickupDriverPhoneE164 }
            : {}),
          ...(input.pickupVehicleInfo !== undefined
            ? { pickupVehicleInfo: input.pickupVehicleInfo }
            : {}),
          ...(input.pickupMeetingPoint !== undefined
            ? { pickupMeetingPoint: input.pickupMeetingPoint }
            : {}),
          ...(input.hotelName !== undefined
            ? { hotelName: input.hotelName }
            : {}),
          ...(input.hotelAddress !== undefined
            ? { hotelAddress: input.hotelAddress }
            : {}),
          ...(input.hotelPhoneE164 !== undefined
            ? { hotelPhoneE164: input.hotelPhoneE164 }
            : {}),
          ...(input.hotelCheckInDate !== undefined
            ? { hotelCheckInDate: parseOptionalDate(input.hotelCheckInDate) }
            : {}),
          ...(input.hotelCheckOutDate !== undefined
            ? { hotelCheckOutDate: parseOptionalDate(input.hotelCheckOutDate) }
            : {}),
          ...(input.status ? { status: input.status } : {}),
        },
        select: { id: true, status: true, caseId: true },
      });

      let caseStatusUpdated = false;
      if (
        input.status === "BOOKED" &&
        ["VISA_APPROVED", "DEPOSIT_PAID"].includes(existing.case.status)
      ) {
        await tx.case.update({
          where: { id: existing.caseId },
          data: { status: "TRAVEL_CONFIRMED" },
        });
        caseStatusUpdated = true;
      }

      return { itinerary: updated, caseStatusUpdated };
    });

    if (result === "FORBIDDEN") {
      return NextResponse.json(
        { ok: false, error: "Forbidden: itinerary belongs to another partner." },
        { status: 403 },
      );
    }
    if (!result) {
      return NextResponse.json(
        { ok: false, error: "Travel itinerary not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("PATCH /api/agent/travel/[id] failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to update travel itinerary" },
      { status: 500 },
    );
  }
}
