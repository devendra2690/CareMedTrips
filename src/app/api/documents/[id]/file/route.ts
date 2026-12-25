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
  readLocalDocFile,
  writeLocalDocFile,
} from "@/lib/local-storage";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import { isStorageConfigured } from "@/lib/storage";

const idSchema = z.uuid();
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

async function authorizeDocumentAccess(
  id: string,
  session: {
    user: { role: string; entityId: string | null; email?: string | null };
  },
) {
  const doc = await prisma.caseDocument.findFirst({
    where: { id, isVisibleToPatient: true },
    select: {
      id: true,
      patientId: true,
      storageKey: true,
      fileName: true,
      mimeType: true,
      patient: { select: { email: true } },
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
    return {
      doc: null,
      error: NextResponse.json(
        { ok: false, error: "Document not found" },
        { status: 404 },
      ),
    };
  }

  const { role, entityId } = session.user;
  if (role === PATIENT) {
    const ownsById = Boolean(entityId) && doc.patientId === entityId;
    const ownsByEmail =
      Boolean(session.user.email) &&
      doc.patient.email.toLowerCase() === session.user.email!.toLowerCase();
    if (!ownsById && !ownsByEmail) {
      return {
        doc: null,
        error: NextResponse.json(
          { ok: false, error: "Forbidden: document does not belong to you." },
          { status: 403 },
        ),
      };
    }
  } else if (role === DOCTOR) {
    const assigned =
      Boolean(entityId) &&
      (doc.appointment?.doctorId === entityId ||
        doc.case?.primaryDoctorId === entityId);
    if (!assigned) {
      return {
        doc: null,
        error: NextResponse.json(
          {
            ok: false,
            error:
              "Forbidden: document is not linked to your appointments or cases.",
          },
          { status: 403 },
        ),
      };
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
      return {
        doc: null,
        error: NextResponse.json(
          { ok: false, error: "Forbidden: document is not linked to your hospital." },
          { status: 403 },
        ),
      };
    }
  } else if (role !== ADMIN) {
    return {
      doc: null,
      error: NextResponse.json(
        { ok: false, error: "Forbidden" },
        { status: 403 },
      ),
    };
  }

  return { doc, error: null };
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (isStorageConfigured() || !isLocalDiskFallbackAllowed()) {
    return NextResponse.json(
      { ok: false, error: "Local upload endpoint is disabled in this environment." },
      { status: 404 },
    );
  }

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
    const { doc, error } = await authorizeDocumentAccess(id, session);
    if (error || !doc) return error!;
    if (!doc.storageKey) {
      return NextResponse.json(
        { ok: false, error: "Document storage key not initialized." },
        { status: 409 },
      );
    }

    const arrayBuffer = await request.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "File size must be between 1 byte and 50 MB." },
        { status: 400 },
      );
    }

    await writeLocalDocFile(doc.storageKey, Buffer.from(arrayBuffer));
    return NextResponse.json({ ok: true, sizeBytes: arrayBuffer.byteLength });
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("PUT /api/documents/[id]/file failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to store file locally" },
      { status: 500 },
    );
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (isStorageConfigured() || !isLocalDiskFallbackAllowed()) {
    return NextResponse.json(
      { ok: false, error: "Local file endpoint is disabled in this environment." },
      { status: 404 },
    );
  }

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
    const { doc, error } = await authorizeDocumentAccess(id, session);
    if (error || !doc) return error!;
    if (!doc.storageKey) {
      return NextResponse.json(
        { ok: false, error: "No file uploaded for this document." },
        { status: 404 },
      );
    }

    const bytes = await readLocalDocFile(doc.storageKey);
    if (!bytes) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "File bytes are not present in local dev storage. Click Replace to re-upload.",
        },
        { status: 404 },
      );
    }

    const { searchParams } = new URL(request.url);
    const isInline = searchParams.get("mode") === "view";
    const safeName = (doc.fileName ?? "document").replace(/["\\\r\n]/g, "_");
    const contentType = doc.mimeType || "application/octet-stream";

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${isInline ? "inline" : "attachment"}; filename="${safeName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (isDatabaseUnavailableError(err)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable" },
        { status: 503 },
      );
    }
    console.error("GET /api/documents/[id]/file failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to read local file" },
      { status: 500 },
    );
  }
}
