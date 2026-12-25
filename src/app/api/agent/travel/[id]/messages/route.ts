import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, TRAVEL_AGENT, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const messageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

export async function POST(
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

  const parsed = messageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Message body is required." },
      { status: 400 },
    );
  }

  try {
    const itinerary = await prisma.travelItinerary.findUnique({
      where: { id },
      select: { caseId: true, assignedTravelAgentId: true },
    });

    if (!itinerary) {
      return NextResponse.json(
        { ok: false, error: "Travel itinerary not found" },
        { status: 404 },
      );
    }

    if (
      session.user.role !== ADMIN &&
      itinerary.assignedTravelAgentId !== session.user.entityId
    ) {
      return NextResponse.json(
        { ok: false, error: "Forbidden: itinerary belongs to another partner." },
        { status: 403 },
      );
    }

    const message = await prisma.caseMessage.create({
      data: {
        caseId: itinerary.caseId,
        senderRole: "TRAVEL_AGENT",
        senderUserId:
          session.user.entityId ??
          itinerary.assignedTravelAgentId ??
          session.user.id,
        visibility: "LOGISTICS_ONLY",
        body: parsed.data.body,
      },
      select: {
        id: true,
        senderRole: true,
        visibility: true,
        body: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: {
          ...message,
          createdAt: message.createdAt.toISOString(),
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
    console.error("POST /api/agent/travel/[id]/messages failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to send message" },
      { status: 500 },
    );
  }
}
