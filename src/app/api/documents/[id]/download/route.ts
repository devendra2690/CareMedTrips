import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN,
  DOCTOR,
  HOSPITAL,
  PATIENT,
  requireApiRole,
} from "@/lib/auth-guard";
import {
  isLocalDiskFallbackAllowed,
  localDocFileExists,
} from "@/lib/local-storage";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import { getPresignedDownloadUrl, isStorageConfigured } from "@/lib/storage";

const idSchema = z.uuid();

export async function GET(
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
      { ok: false, error: "Invalid document ID" },
      { status: 400 },
    );
  }

  try {
    const doc = await prisma.caseDocument.findFirst({
      where: {
        id,
        isVisibleToPatient: true,
      },
      select: {
        id: true,
        patientId: true,
        storageKey: true,
        fileName: true,
        mimeType: true,
        patient: {
          select: { email: true },
        },
        appointment: {
          select: {
            doctorId: true,
            package: { select: { hospitalId: true } },
            doctor: { select: { hospitals: { select: { hospitalId: true } } } },
          },
        },
        case: {
          select: {
            primaryDoctorId: true,
            primaryHospitalId: true,
          },
        },
      },
    });

    if (!doc) {
      return NextResponse.json(
        { ok: false, error: "Document not found" },
        { status: 404 },
      );
    }

    // Strict ownership / assignment authorization check.
    const role = session.user.role;
    const entityId = session.user.entityId;
    if (role === PATIENT) {
      const ownsById = Boolean(entityId) && doc.patientId === entityId;
      const ownsByEmail =
        Boolean(session.user.email) &&
        doc.patient.email.toLowerCase() === session.user.email!.toLowerCase();
      if (!ownsById && !ownsByEmail) {
        return NextResponse.json(
          { ok: false, error: "Forbidden: document does not belong to you." },
          { status: 403 },
        );
      }
    } else if (role === DOCTOR) {
      const assigned =
        Boolean(entityId) &&
        (doc.appointment?.doctorId === entityId ||
          doc.case?.primaryDoctorId === entityId);
      if (!assigned) {
        return NextResponse.json(
          {
            ok: false,
            error: "Forbidden: document is not linked to your appointments or cases.",
          },
          { status: 403 },
        );
      }
    } else if (role === HOSPITAL) {
      const assigned =
        Boolean(entityId) &&
        (doc.case?.primaryHospitalId === entityId ||
          doc.appointment?.package?.hospitalId === entityId ||
          doc.appointment?.doctor.hospitals.some(
            (h) => h.hospitalId === entityId,
          ));
      if (!assigned) {
        return NextResponse.json(
          {
            ok: false,
            error: "Forbidden: document is not linked to your hospital.",
          },
          { status: 403 },
        );
      }
    }

    if (!doc.storageKey) {
      return NextResponse.json(
        { ok: false, error: "No file has been uploaded for this document yet." },
        { status: 409 },
      );
    }

    const { searchParams } = new URL(request.url);
    const isInlineView = searchParams.get("mode") === "view";

    // Local dev fallback: serve bytes directly from `.local-uploads/` when S3/R2 is unconfigured.
    if (!isStorageConfigured() && isLocalDiskFallbackAllowed()) {
      const exists = await localDocFileExists(doc.storageKey);
      if (!exists) {
        return NextResponse.json(
          {
            ok: false,
            configured: false,
            mode: "local_dev_fallback",
            fileName: doc.fileName,
            message:
              "This file was uploaded before local disk storage was enabled. Click Replace in the Patient Document Vault to re-upload it and view it here.",
          },
          { status: 503 },
        );
      }
      const localUrl = isInlineView
        ? `/api/documents/${doc.id}/file?mode=view`
        : `/api/documents/${doc.id}/file`;
      return NextResponse.json({
        ok: true,
        configured: true,
        mode: "local_disk",
        url: localUrl,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        expiresInSeconds: 300,
      });
    }

    const signed = await getPresignedDownloadUrl({
      key: doc.storageKey,
      fileName: doc.fileName ?? "document",
      disposition: isInlineView ? "inline" : "attachment",
    });

    if (!signed.configured || !signed.url) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          mode: signed.mode,
          fileName: doc.fileName,
          message:
            signed.message ??
            "Object storage is not configured in this environment.",
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      url: signed.url,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      expiresInSeconds: signed.expiresInSeconds,
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is not connected yet." },
        { status: 503 },
      );
    }
    console.error("GET /api/documents/[id]/download failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to generate download URL" },
      { status: 500 },
    );
  }
}
