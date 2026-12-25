import { MediaEntityType, MediaRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { ADMIN, DOCTOR, requireApiRole } from "@/lib/auth-guard";
import {
  isLocalDiskFallbackAllowed,
  writePublicUploadFile,
} from "@/lib/local-storage";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiRole([DOCTOR, ADMIN]);
  if (errorResponse) return errorResponse;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Expected multipart form data." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "No image file provided." },
      { status: 400 },
    );
  }

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { ok: false, error: "Please upload a JPG, PNG, or WebP image." },
      { status: 400 },
    );
  }

  if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Image must be smaller than 5 MB." },
      { status: 400 },
    );
  }

  const requestedDoctorId = formData.get("doctorId");
  const doctorId =
    session.user.role === ADMIN &&
    typeof requestedDoctorId === "string" &&
    requestedDoctorId.trim()
      ? requestedDoctorId.trim()
      : session.user.entityId;

  if (!doctorId) {
    return NextResponse.json(
      { ok: false, error: "Doctor profile not found for this account." },
      { status: 404 },
    );
  }

  if (!isLocalDiskFallbackAllowed()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Configure public object storage (S3/R2 + CDN) to upload avatars in production.",
      },
      { status: 503 },
    );
  }

  try {
    const doctor = await prisma.doctor.findUnique({
      where: { id: doctorId },
      select: { id: true, fullName: true },
    });
    if (!doctor) {
      return NextResponse.json(
        { ok: false, error: "Doctor not found." },
        { status: 404 },
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fileName = `${doctor.id}-${Date.now()}.${ext}`;
    const relativeKey = `doctors/${fileName}`;
    await writePublicUploadFile(relativeKey, bytes);

    const storageKey = `uploads/${relativeKey}`;

    await prisma.$transaction(async (tx) => {
      await tx.mediaAsset.updateMany({
        where: {
          entityType: MediaEntityType.DOCTOR,
          entityId: doctor.id,
          role: MediaRole.AVATAR,
          isPrimary: true,
        },
        data: { isPrimary: false },
      });

      await tx.mediaAsset.create({
        data: {
          entityType: MediaEntityType.DOCTOR,
          entityId: doctor.id,
          role: MediaRole.AVATAR,
          storageKey,
          mimeType: file.type,
          fileSizeBytes: file.size,
          altText: doctor.fullName,
          isPrimary: true,
        },
      });
    });

    return NextResponse.json({
      ok: true,
      storageKey,
      avatarUrl: `/${storageKey}`,
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable." },
        { status: 503 },
      );
    }
    console.error("POST /api/doctor/avatar failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to upload doctor photo." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const { session, errorResponse } = await requireApiRole([DOCTOR, ADMIN]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const requestedDoctorId = searchParams.get("doctorId");
  const doctorId =
    session.user.role === ADMIN && requestedDoctorId
      ? requestedDoctorId
      : session.user.entityId;

  if (!doctorId) {
    return NextResponse.json(
      { ok: false, error: "Doctor profile not found." },
      { status: 404 },
    );
  }

  try {
    await prisma.mediaAsset.updateMany({
      where: {
        entityType: MediaEntityType.DOCTOR,
        entityId: doctorId,
        role: MediaRole.AVATAR,
        isPrimary: true,
      },
      data: { isPrimary: false },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable." },
        { status: 503 },
      );
    }
    console.error("DELETE /api/doctor/avatar failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to remove doctor photo." },
      { status: 500 },
    );
  }
}
