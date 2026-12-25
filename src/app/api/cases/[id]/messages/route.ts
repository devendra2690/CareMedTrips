import { MessageSenderRole, MessageVisibility } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN,
  DOCTOR,
  HOSPITAL,
  PATIENT,
  requireApiRole,
  type AppRole,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const idSchema = z.uuid();

const postMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  visibility: z
    .enum(["ALL_PARTICIPANTS", "INTERNAL_ONLY", "LOGISTICS_ONLY"])
    .optional(),
});

function mapAppRoleToSenderRole(role: AppRole): MessageSenderRole {
  switch (role) {
    case PATIENT:
      return MessageSenderRole.PATIENT;
    case DOCTOR:
      return MessageSenderRole.DOCTOR;
    case HOSPITAL:
      return MessageSenderRole.HOSPITAL;
    case ADMIN:
      return MessageSenderRole.COORDINATOR;
    default:
      return MessageSenderRole.COORDINATOR;
  }
}

async function authorizeCaseAccess({
  caseId,
  role,
  entityId,
  email,
}: {
  caseId: string;
  role: AppRole;
  entityId: string | null;
  email: string | null | undefined;
}): Promise<{ ok: true } | { ok: false; status: 403 | 404; error: string }> {
  const caseRow = await prisma.case.findUnique({
    where: { id: caseId },
    select: {
      id: true,
      patientId: true,
      primaryDoctorId: true,
      primaryHospitalId: true,
      patient: { select: { email: true } },
    },
  });

  if (!caseRow) {
    return { ok: false, status: 404, error: "Case not found." };
  }

  if (role === ADMIN) return { ok: true };

  if (role === PATIENT) {
    const ownsById = Boolean(entityId) && caseRow.patientId === entityId;
    const ownsByEmail =
      Boolean(email) &&
      caseRow.patient.email.toLowerCase() === email!.toLowerCase();
    if (!ownsById && !ownsByEmail) {
      return {
        ok: false,
        status: 403,
        error: "Forbidden: this case does not belong to you.",
      };
    }
    return { ok: true };
  }

  if (role === DOCTOR) {
    if (!entityId || caseRow.primaryDoctorId !== entityId) {
      return {
        ok: false,
        status: 403,
        error: "Forbidden: you are not assigned to this case.",
      };
    }
    return { ok: true };
  }

  if (role === HOSPITAL) {
    if (!entityId || caseRow.primaryHospitalId !== entityId) {
      return {
        ok: false,
        status: 403,
        error: "Forbidden: this case is not assigned to your hospital.",
      };
    }
    return { ok: true };
  }

  return { ok: false, status: 403, error: "Forbidden." };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { session, errorResponse } = await requireApiRole([
    PATIENT,
    DOCTOR,
    HOSPITAL,
    ADMIN,
  ]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid case ID" },
      { status: 400 },
    );
  }

  try {
    const access = await authorizeCaseAccess({
      caseId: id,
      role: session.user.role,
      entityId: session.user.entityId,
      email: session.user.email,
    });
    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error },
        { status: access.status },
      );
    }

    const allowedVisibilities: MessageVisibility[] =
      session.user.role === PATIENT
        ? [MessageVisibility.ALL_PARTICIPANTS]
        : session.user.role === ADMIN
          ? [
              MessageVisibility.ALL_PARTICIPANTS,
              MessageVisibility.INTERNAL_ONLY,
              MessageVisibility.LOGISTICS_ONLY,
            ]
          : [MessageVisibility.ALL_PARTICIPANTS, MessageVisibility.INTERNAL_ONLY];

    const messages = await prisma.caseMessage.findMany({
      where: {
        caseId: id,
        visibility: { in: allowedVisibilities },
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        senderRole: true,
        senderUserId: true,
        visibility: true,
        body: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      ok: true,
      messages: messages.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("GET /api/cases/[id]/messages failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load case messages" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { session, errorResponse } = await requireApiRole([
    PATIENT,
    DOCTOR,
    HOSPITAL,
    ADMIN,
  ]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid case ID" },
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

  const parsed = postMessageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Message body is required.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const role = session.user.role;
  const requestedVisibility =
    parsed.data.visibility ?? MessageVisibility.ALL_PARTICIPANTS;

  // Strict server-side visibility enforcement
  if (role === PATIENT && requestedVisibility !== MessageVisibility.ALL_PARTICIPANTS) {
    return NextResponse.json(
      { ok: false, error: "Patients can only send shared messages." },
      { status: 403 },
    );
  }
  if (
    role !== ADMIN &&
    requestedVisibility === MessageVisibility.LOGISTICS_ONLY
  ) {
    return NextResponse.json(
      { ok: false, error: "Only coordinators can post LOGISTICS_ONLY messages." },
      { status: 403 },
    );
  }

  try {
    const access = await authorizeCaseAccess({
      caseId: id,
      role,
      entityId: session.user.entityId,
      email: session.user.email,
    });
    if (!access.ok) {
      return NextResponse.json(
        { ok: false, error: access.error },
        { status: access.status },
      );
    }

    const message = await prisma.caseMessage.create({
      data: {
        caseId: id,
        senderRole: mapAppRoleToSenderRole(role),
        senderUserId: session.user.id,
        visibility: requestedVisibility,
        body: parsed.data.body,
      },
      select: {
        id: true,
        senderRole: true,
        senderUserId: true,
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
    console.error("POST /api/cases/[id]/messages failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to post message" },
      { status: 500 },
    );
  }
}
