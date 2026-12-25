import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, PATIENT, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import {
  buildPrivateDocKey,
  getPresignedDownloadUrl,
  getPresignedUploadUrl,
} from "@/lib/storage";

const createVisaSchema = z.object({
  caseId: z.uuid(),
  travelerType: z.enum(["PATIENT", "ATTENDANT"]),
  travelerName: z.string().trim().min(2).max(150),
  nationality: z
    .string()
    .trim()
    .length(2)
    .transform((s) => s.toUpperCase()),
  passportExpiryDate: z.string().trim().optional(),
  fileName: z.string().trim().min(1).max(255).optional(),
  mimeType: z.string().trim().min(3).max(120).optional(),
  fileSizeBytes: z
    .number()
    .int()
    .min(1)
    .max(25 * 1024 * 1024)
    .optional(),
});

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiRole([PATIENT, ADMIN]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const downloadId = searchParams.get("downloadId");
  const fileKind = searchParams.get("kind") ?? "vil";

  try {
    if (downloadId) {
      if (!z.uuid().safeParse(downloadId).success) {
        return NextResponse.json(
          { ok: false, error: "Invalid visa ID" },
          { status: 400 },
        );
      }

      const visa = await prisma.visaApplication.findUnique({
        where: { id: downloadId },
        select: {
          id: true,
          travelerName: true,
          passportStorageKey: true,
          vilStorageKey: true,
          visaPdfStorageKey: true,
          case: {
            select: {
              patientId: true,
              patient: { select: { email: true } },
            },
          },
        },
      });

      if (!visa) {
        return NextResponse.json(
          { ok: false, error: "Visa record not found" },
          { status: 404 },
        );
      }

      if (session.user.role !== ADMIN) {
        const ownsById =
          Boolean(session.user.entityId) &&
          visa.case.patientId === session.user.entityId;
        const ownsByEmail =
          Boolean(session.user.email) &&
          visa.case.patient.email.toLowerCase() ===
            session.user.email!.toLowerCase();
        if (!ownsById && !ownsByEmail) {
          return NextResponse.json(
            { ok: false, error: "Forbidden" },
            { status: 403 },
          );
        }
      }

      const key =
        fileKind === "passport"
          ? visa.passportStorageKey
          : fileKind === "visa"
            ? visa.visaPdfStorageKey
            : visa.vilStorageKey;

      if (!key) {
        return NextResponse.json(
          { ok: false, error: `No ${fileKind.toUpperCase()} file is uploaded yet.` },
          { status: 404 },
        );
      }

      const signed = await getPresignedDownloadUrl({
        key,
        fileName: `${fileKind}-${visa.travelerName.replace(/\s+/g, "-")}.pdf`,
      });

      if (!signed.configured || !signed.url) {
        return NextResponse.json(
          {
            ok: false,
            configured: false,
            mode: signed.mode,
            message: signed.message,
          },
          { status: 503 },
        );
      }

      return NextResponse.json({
        ok: true,
        configured: true,
        url: signed.url,
        expiresInSeconds: signed.expiresInSeconds,
      });
    }

    const where =
      session.user.role === ADMIN
        ? {}
        : {
            case: session.user.entityId
              ? { patientId: session.user.entityId }
              : { patient: { email: session.user.email ?? "" } },
          };

    const visas = await prisma.visaApplication.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        caseId: true,
        travelerType: true,
        travelerName: true,
        nationality: true,
        passportExpiryDate: true,
        passportStorageKey: true,
        vilStorageKey: true,
        visaPdfStorageKey: true,
        status: true,
        hospitalRefNumber: true,
        visaExpiryDate: true,
        notes: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      dbConnected: true,
      visas: visas.map((v) => ({
        id: v.id,
        caseId: v.caseId,
        travelerType: v.travelerType,
        travelerName: v.travelerName,
        nationality: v.nationality,
        passportExpiryDate: v.passportExpiryDate?.toISOString() ?? null,
        hasPassport: Boolean(v.passportStorageKey),
        hasVil: Boolean(v.vilStorageKey),
        hasVisaPdf: Boolean(v.visaPdfStorageKey),
        status: v.status,
        hospitalRefNumber: v.hospitalRefNumber,
        visaExpiryDate: v.visaExpiryDate?.toISOString() ?? null,
        notes: v.notes,
        createdAt: v.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json({ dbConnected: false, visas: [] });
    }
    console.error("GET /api/patient/visas failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load visa applications" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiRole([PATIENT, ADMIN]);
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

  const parsed = createVisaSchema.safeParse(rawBody);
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
  const expiryDate = input.passportExpiryDate
    ? new Date(input.passportExpiryDate)
    : null;
  if (expiryDate && Number.isNaN(expiryDate.getTime())) {
    return NextResponse.json(
      { ok: false, error: "Invalid passport expiry date." },
      { status: 400 },
    );
  }

  try {
    const caseRow = await prisma.case.findUnique({
      where: { id: input.caseId },
      select: {
        id: true,
        patientId: true,
        patient: { select: { email: true } },
      },
    });

    if (!caseRow) {
      return NextResponse.json(
        { ok: false, error: "Case not found." },
        { status: 404 },
      );
    }

    if (session.user.role !== ADMIN) {
      const ownsById =
        Boolean(session.user.entityId) &&
        caseRow.patientId === session.user.entityId;
      const ownsByEmail =
        Boolean(session.user.email) &&
        caseRow.patient.email.toLowerCase() === session.user.email!.toLowerCase();
      if (!ownsById && !ownsByEmail) {
        return NextResponse.json(
          { ok: false, error: "Forbidden: case does not belong to you." },
          { status: 403 },
        );
      }
    }

    let passportStorageKey: string | null = null;
    let upload = null;

    if (input.fileName) {
      passportStorageKey = buildPrivateDocKey({
        patientId: caseRow.patientId,
        stage: "VISA_TRAVEL",
        fileName: input.fileName,
      });
      upload = await getPresignedUploadUrl({
        key: passportStorageKey,
        mimeType: input.mimeType ?? "application/pdf",
        sizeBytes: input.fileSizeBytes ?? 1,
      });
    }

    const visa = await prisma.visaApplication.create({
      data: {
        caseId: caseRow.id,
        travelerType: input.travelerType,
        travelerName: input.travelerName,
        nationality: input.nationality,
        passportExpiryDate: expiryDate,
        passportStorageKey,
        status: passportStorageKey ? "VIL_REQUESTED" : "PASSPORT_PENDING",
      },
      select: {
        id: true,
        caseId: true,
        travelerType: true,
        travelerName: true,
        nationality: true,
        passportExpiryDate: true,
        passportStorageKey: true,
        vilStorageKey: true,
        visaPdfStorageKey: true,
        status: true,
        hospitalRefNumber: true,
        visaExpiryDate: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        visa: {
          id: visa.id,
          caseId: visa.caseId,
          travelerType: visa.travelerType,
          travelerName: visa.travelerName,
          nationality: visa.nationality,
          passportExpiryDate: visa.passportExpiryDate?.toISOString() ?? null,
          hasPassport: Boolean(visa.passportStorageKey),
          hasVil: Boolean(visa.vilStorageKey),
          hasVisaPdf: Boolean(visa.visaPdfStorageKey),
          status: visa.status,
          hospitalRefNumber: visa.hospitalRefNumber,
          visaExpiryDate: visa.visaExpiryDate?.toISOString() ?? null,
        },
        upload,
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
    console.error("POST /api/patient/visas failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to save visa application" },
      { status: 500 },
    );
  }
}
