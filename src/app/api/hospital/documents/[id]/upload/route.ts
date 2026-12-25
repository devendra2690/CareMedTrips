import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, HOSPITAL, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import { buildPrivateDocKey, getPresignedUploadUrl } from "@/lib/storage";

const idSchema = z.uuid();

const uploadSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(120),
  fileSizeBytes: z
    .number()
    .int()
    .min(1)
    .max(50 * 1024 * 1024),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { session, errorResponse } = await requireApiRole([HOSPITAL, ADMIN]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid document ID" },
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

  const parsed = uploadSchema.safeParse(rawBody);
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
    const existing = await prisma.caseDocument.findFirst({
      where: {
        id,
        direction: "REQUESTED_FROM_HOSPITAL",
      },
      select: {
        id: true,
        patientId: true,
        stage: true,
        label: true,
        case: { select: { primaryHospitalId: true } },
        appointment: {
          select: {
            package: { select: { hospitalId: true } },
            doctor: { select: { hospitals: { select: { hospitalId: true } } } },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Open hospital document request not found." },
        { status: 404 },
      );
    }

    if (session.user.role !== ADMIN) {
      const myHospitalId = session.user.entityId;
      const matchesCase = existing.case?.primaryHospitalId === myHospitalId;
      const matchesPkg =
        existing.appointment?.package?.hospitalId === myHospitalId;
      const matchesDoctor = existing.appointment?.doctor.hospitals.some(
        (h) => h.hospitalId === myHospitalId,
      );
      if (!myHospitalId || (!matchesCase && !matchesPkg && !matchesDoctor)) {
        return NextResponse.json(
          {
            ok: false,
            error: "Forbidden: document request is not assigned to your hospital.",
          },
          { status: 403 },
        );
      }
    }

    const storageKey = buildPrivateDocKey({
      patientId: existing.patientId,
      stage: existing.stage,
      fileName: input.fileName,
    });

    const upload = await getPresignedUploadUrl({
      key: storageKey,
      mimeType: input.mimeType,
      sizeBytes: input.fileSizeBytes,
    });

    const updated = await prisma.caseDocument.update({
      where: { id: existing.id },
      data: {
        storageKey,
        fileName: input.fileName,
        mimeType: input.mimeType,
        fileSizeBytes: input.fileSizeBytes,
        status: "UPLOADED",
        uploadedByRole: "HOSPITAL",
        uploadedById: session.user.id,
        uploadedAt: new Date(),
      },
      select: {
        id: true,
        label: true,
        stage: true,
        status: true,
        fileName: true,
        uploadedAt: true,
      },
    });

    return NextResponse.json({
      ok: true,
      document: {
        ...updated,
        uploadedAt: updated.uploadedAt?.toISOString() ?? null,
      },
      upload,
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("POST /api/hospital/documents/[id]/upload failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to upload hospital document" },
      { status: 500 },
    );
  }
}
