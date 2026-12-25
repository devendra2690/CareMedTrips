import { DocStage, DocStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN,
  DOCTOR,
  HOSPITAL,
  PATIENT,
  requireApiRole,
} from "@/lib/auth-guard";
import { isLocalDiskFallbackAllowed } from "@/lib/local-storage";
import { prisma } from "@/lib/prisma";
import {
  isDatabaseUnavailableError,
  resolvePortalPatient,
} from "@/lib/queries/portal";
import {
  buildPrivateDocKey,
  getPresignedUploadUrl,
  isStorageConfigured,
} from "@/lib/storage";

const stageEnum = z.enum([
  "PRE_CONSULT",
  "VISA_TRAVEL",
  "INPATIENT",
  "POST_DISCHARGE",
]);

const getQuerySchema = z.object({
  patientEmail: z.string().trim().max(255).optional(),
  patientId: z.uuid().optional(),
  stage: stageEnum.optional(),
});

const requestDocSchema = z.object({
  action: z.literal("REQUEST"),
  patientEmail: z.string().trim().max(255).optional(),
  patientId: z.uuid().optional(),
  appointmentId: z.uuid().optional(),
  caseId: z.uuid().optional(),
  stage: stageEnum,
  docType: z.string().trim().min(2).max(80),
  label: z.string().trim().min(2).max(200),
  notes: z.string().trim().max(1000).optional(),
});

const uploadInitSchema = z.object({
  action: z.literal("UPLOAD_INIT"),
  documentId: z.uuid().optional(),
  patientEmail: z.string().trim().max(255).optional(),
  patientId: z.uuid().optional(),
  appointmentId: z.uuid().optional(),
  caseId: z.uuid().optional(),
  stage: stageEnum,
  docType: z.string().trim().min(2).max(80).optional(),
  label: z.string().trim().min(2).max(200).optional(),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(120),
  fileSizeBytes: z
    .number()
    .int()
    .min(1)
    .max(50 * 1024 * 1024),
  confirmUpload: z.boolean().optional(),
});

const postBodySchema = z.discriminatedUnion("action", [
  requestDocSchema,
  uploadInitSchema,
]);

async function isProviderLinkedToPatient({
  role,
  entityId,
  patientId,
}: {
  role: string;
  entityId: string | null;
  patientId: string;
}): Promise<boolean> {
  if (!entityId) return false;
  if (role === DOCTOR) {
    const [appt, caseRow] = await Promise.all([
      prisma.appointment.findFirst({
        where: { patientId, doctorId: entityId },
        select: { id: true },
      }),
      prisma.case.findFirst({
        where: { patientId, primaryDoctorId: entityId },
        select: { id: true },
      }),
    ]);
    return Boolean(appt || caseRow);
  }
  if (role === HOSPITAL) {
    const [caseRow, appt] = await Promise.all([
      prisma.case.findFirst({
        where: { patientId, primaryHospitalId: entityId },
        select: { id: true },
      }),
      prisma.appointment.findFirst({
        where: {
          patientId,
          OR: [
            { package: { hospitalId: entityId } },
            { doctor: { hospitals: { some: { hospitalId: entityId } } } },
          ],
        },
        select: { id: true },
      }),
    ]);
    return Boolean(caseRow || appt);
  }
  return false;
}

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiRole([
    PATIENT,
    DOCTOR,
    HOSPITAL,
    ADMIN,
  ]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const isPatient = session.user.role === PATIENT;
  const parsed = getQuerySchema.safeParse({
    patientEmail: isPatient
      ? session.user.email ?? undefined
      : searchParams.get("patientEmail") ?? undefined,
    patientId: isPatient
      ? session.user.entityId ?? undefined
      : searchParams.get("patientId") ?? undefined,
    stage: searchParams.get("stage") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid query parameters", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const resolved = await resolvePortalPatient({
      patientId: parsed.data.patientId,
      patientEmail: parsed.data.patientEmail,
    });

    if (!resolved.dbConnected) {
      return NextResponse.json({
        dbConnected: false,
        patient: null,
        documents: [],
        counts: {
          total: 0,
          requested: 0,
          uploaded: 0,
          approved: 0,
          rejected: 0,
          notApplicable: 0,
        },
        stageCounts: {
          PRE_CONSULT: 0,
          VISA_TRAVEL: 0,
          INPATIENT: 0,
          POST_DISCHARGE: 0,
        },
      });
    }

    if (!resolved.patient) {
      return NextResponse.json({
        dbConnected: true,
        patient: null,
        documents: [],
        counts: {
          total: 0,
          requested: 0,
          uploaded: 0,
          approved: 0,
          rejected: 0,
          notApplicable: 0,
        },
        stageCounts: {
          PRE_CONSULT: 0,
          VISA_TRAVEL: 0,
          INPATIENT: 0,
          POST_DISCHARGE: 0,
        },
      });
    }

    if (
      session.user.role === DOCTOR ||
      session.user.role === HOSPITAL
    ) {
      const linked = await isProviderLinkedToPatient({
        role: session.user.role,
        entityId: session.user.entityId,
        patientId: resolved.patient.id,
      });
      if (!linked) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Forbidden: patient is not linked to your doctor or hospital account.",
          },
          { status: 403 },
        );
      }
    }

    const [allDocs, patientAppointments, patientCases] = await Promise.all([
      prisma.caseDocument.findMany({
      where: {
        patientId: resolved.patient.id,
        isVisibleToPatient: true,
      },
      orderBy: [{ isRequired: "desc" }, { requestedAt: "desc" }],
      select: {
        id: true,
        appointmentId: true,
        caseId: true,
        stage: true,
        direction: true,
        docType: true,
        label: true,
        notes: true,
        requestedByRole: true,
        uploadedByRole: true,
        storageKey: true,
        fileName: true,
        mimeType: true,
        fileSizeBytes: true,
        isRequired: true,
        status: true,
        rejectionReason: true,
        requestedAt: true,
        uploadedAt: true,
        reviewedAt: true,
        appointment: {
          select: {
            id: true,
            appointmentType: true,
            scheduledStartUtc: true,
            doctor: {
              select: {
                fullName: true,
                primarySpecialty: true,
              },
            },
          },
        },
        case: {
          select: {
            id: true,
            primaryDoctor: {
              select: { fullName: true },
            },
            primaryHospital: {
              select: { name: true, city: true },
            },
          },
        },
      },
      }),
      prisma.appointment.findMany({
        where: { patientId: resolved.patient.id, status: { not: "CANCELLED" } },
        orderBy: { scheduledStartUtc: "desc" },
        select: {
          id: true,
          status: true,
          appointmentType: true,
          scheduledStartUtc: true,
          doctor: {
            select: {
              fullName: true,
              primarySpecialty: true,
              hospitals: {
                where: { isActive: true },
                orderBy: [{ isPrimary: "desc" }],
                take: 1,
                select: { hospital: { select: { name: true, city: true } } },
              },
            },
          },
          package: {
            select: { hospital: { select: { name: true, city: true } } },
          },
        },
      }),
      prisma.case.findMany({
        where: { patientId: resolved.patient.id, status: { not: "CANCELLED" } },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          status: true,
          primaryDoctor: { select: { fullName: true } },
          primaryHospital: { select: { name: true, city: true } },
          quotes: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { procedureSummary: true },
          },
        },
      }),
    ]);

    const stageCounts: Record<DocStage, number> = {
      PRE_CONSULT: 0,
      VISA_TRAVEL: 0,
      INPATIENT: 0,
      POST_DISCHARGE: 0,
    };
    const counts = {
      total: allDocs.length,
      requested: 0,
      uploaded: 0,
      approved: 0,
      rejected: 0,
      notApplicable: 0,
    };

    for (const doc of allDocs) {
      stageCounts[doc.stage] += 1;
      if (doc.status === DocStatus.REQUESTED) counts.requested += 1;
      if (doc.status === DocStatus.UPLOADED) counts.uploaded += 1;
      if (doc.status === DocStatus.APPROVED) counts.approved += 1;
      if (doc.status === DocStatus.REJECTED) counts.rejected += 1;
      if (doc.status === DocStatus.NOT_APPLICABLE) counts.notApplicable += 1;
    }

    const filtered = parsed.data.stage
      ? allDocs.filter((d) => d.stage === parsed.data.stage)
      : allDocs;

    return NextResponse.json({
      dbConnected: true,
      patient: resolved.patient,
      documents: filtered.map((d) => ({
        id: d.id,
        appointmentId: d.appointmentId,
        caseId: d.caseId,
        stage: d.stage,
        direction: d.direction,
        docType: d.docType,
        label: d.label,
        notes: d.notes,
        requestedByRole: d.requestedByRole,
        uploadedByRole: d.uploadedByRole,
        fileName: d.fileName,
        mimeType: d.mimeType,
        fileSizeBytes: d.fileSizeBytes,
        isRequired: d.isRequired,
        status: d.status,
        rejectionReason: d.rejectionReason,
        hasFile: Boolean(d.storageKey),
        requestedAt: d.requestedAt.toISOString(),
        uploadedAt: d.uploadedAt ? d.uploadedAt.toISOString() : null,
        reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
        appointment: d.appointment
          ? {
              id: d.appointment.id,
              appointmentType: d.appointment.appointmentType,
              scheduledStartUtc: d.appointment.scheduledStartUtc.toISOString(),
              doctorName: d.appointment.doctor.fullName,
              doctorSpecialty: d.appointment.doctor.primarySpecialty,
            }
          : null,
        caseContext: d.case
          ? {
              id: d.case.id,
              doctorName: d.case.primaryDoctor?.fullName ?? null,
              hospitalName: d.case.primaryHospital?.name ?? null,
              hospitalCity: d.case.primaryHospital?.city ?? null,
            }
          : null,
      })),
      counts,
      stageCounts,
      contexts: {
        appointments: patientAppointments.map((a) => {
          const hospital =
            a.package?.hospital ?? a.doctor.hospitals[0]?.hospital ?? null;
          return {
            id: a.id,
            status: a.status,
            appointmentType: a.appointmentType,
            scheduledStartUtc: a.scheduledStartUtc.toISOString(),
            doctorName: a.doctor.fullName,
            doctorSpecialty: a.doctor.primarySpecialty,
            hospitalName: hospital?.name ?? null,
            hospitalCity: hospital?.city ?? null,
          };
        }),
        cases: patientCases.map((c) => ({
          id: c.id,
          status: c.status,
          doctorName: c.primaryDoctor?.fullName ?? null,
          hospitalName: c.primaryHospital?.name ?? null,
          hospitalCity: c.primaryHospital?.city ?? null,
          quoteSummary: c.quotes[0]?.procedureSummary ?? null,
        })),
      },
    });
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json({
        dbConnected: false,
        patient: null,
        documents: [],
        counts: {
          total: 0,
          requested: 0,
          uploaded: 0,
          approved: 0,
          rejected: 0,
          notApplicable: 0,
        },
        stageCounts: {
          PRE_CONSULT: 0,
          VISA_TRAVEL: 0,
          INPATIENT: 0,
          POST_DISCHARGE: 0,
        },
      });
    }
    console.error("GET /api/documents failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load documents" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiRole([
    PATIENT,
    DOCTOR,
    HOSPITAL,
    ADMIN,
  ]);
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

  const parsed = postBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const isPatient = session.user.role === PATIENT;
    const resolved = await resolvePortalPatient({
      patientId: isPatient ? session.user.entityId : input.patientId,
      patientEmail: isPatient ? session.user.email : input.patientEmail,
    });

    if (!resolved.dbConnected) {
      return NextResponse.json(
        {
          ok: false,
          error: "Database is not connected yet. Start PostgreSQL and try again.",
        },
        { status: 503 },
      );
    }

    if (!resolved.patient) {
      return NextResponse.json(
        { ok: false, error: "No patient record found." },
        { status: 404 },
      );
    }

    const patient = resolved.patient;

    if (
      session.user.role === DOCTOR ||
      session.user.role === HOSPITAL
    ) {
      const linked = await isProviderLinkedToPatient({
        role: session.user.role,
        entityId: session.user.entityId,
        patientId: patient.id,
      });
      if (!linked) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Forbidden: patient is not linked to your doctor or hospital account.",
          },
          { status: 403 },
        );
      }
    }

    if (input.action === "REQUEST") {
      if (!input.caseId && !input.appointmentId) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Please select a Consultation or Case so we know which hospital desk to route this request to.",
          },
          { status: 400 },
        );
      }

      const created = await prisma.caseDocument.create({
        data: {
          patientId: patient.id,
          appointmentId: input.appointmentId ?? null,
          caseId: input.caseId ?? null,
          stage: input.stage,
          direction: "REQUESTED_FROM_HOSPITAL",
          docType: input.docType.toUpperCase().replace(/[^A-Z0-9_]+/g, "_"),
          label: input.label,
          notes: input.notes ?? null,
          requestedByRole: "PATIENT",
          requestedById: patient.id,
          isRequired: false,
          isVisibleToPatient: true,
          status: "REQUESTED",
        },
        select: {
          id: true,
          stage: true,
          direction: true,
          docType: true,
          label: true,
          notes: true,
          status: true,
          isRequired: true,
          requestedAt: true,
        },
      });

      return NextResponse.json(
        {
          ok: true,
          document: {
            ...created,
            hasFile: false,
            requestedAt: created.requestedAt.toISOString(),
          },
        },
        { status: 201 },
      );
    }

    // action === "UPLOAD_INIT"
    const storageKey = buildPrivateDocKey({
      patientId: patient.id,
      stage: input.stage,
      fileName: input.fileName,
    });

    const upload = await getPresignedUploadUrl({
      key: storageKey,
      mimeType: input.mimeType,
      sizeBytes: input.fileSizeBytes,
    });

    const useLocalDiskUpload =
      !isStorageConfigured() && isLocalDiskFallbackAllowed();

    const shouldMarkUploaded = input.confirmUpload ?? true;
    const now = new Date();

    let document;
    if (input.documentId) {
      const existing = await prisma.caseDocument.findFirst({
        where: {
          id: input.documentId,
          patientId: patient.id,
          isVisibleToPatient: true,
        },
        select: { id: true },
      });

      if (!existing) {
        return NextResponse.json(
          { ok: false, error: "Document not found" },
          { status: 404 },
        );
      }

      document = await prisma.caseDocument.update({
        where: { id: existing.id },
        data: {
          storageKey,
          fileName: input.fileName,
          mimeType: input.mimeType,
          fileSizeBytes: input.fileSizeBytes,
          uploadedByRole: "PATIENT",
          uploadedById: patient.id,
          uploadedAt: now,
          ...(shouldMarkUploaded ? { status: "UPLOADED" } : {}),
        },
        select: {
          id: true,
          stage: true,
          direction: true,
          docType: true,
          label: true,
          fileName: true,
          mimeType: true,
          fileSizeBytes: true,
          status: true,
          isRequired: true,
          requestedAt: true,
          uploadedAt: true,
        },
      });
    } else {
      document = await prisma.caseDocument.create({
        data: {
          patientId: patient.id,
          appointmentId: input.appointmentId ?? null,
          caseId: input.caseId ?? null,
          stage: input.stage,
          direction: "PROACTIVE_UPLOAD",
          docType: (input.docType ?? "PATIENT_UPLOAD")
            .toUpperCase()
            .replace(/[^A-Z0-9_]+/g, "_"),
          label: input.label ?? input.fileName,
          storageKey,
          fileName: input.fileName,
          mimeType: input.mimeType,
          fileSizeBytes: input.fileSizeBytes,
          uploadedByRole: "PATIENT",
          uploadedById: patient.id,
          uploadedAt: now,
          isRequired: false,
          isVisibleToPatient: true,
          status: shouldMarkUploaded ? "UPLOADED" : "REQUESTED",
        },
        select: {
          id: true,
          stage: true,
          direction: true,
          docType: true,
          label: true,
          fileName: true,
          mimeType: true,
          fileSizeBytes: true,
          status: true,
          isRequired: true,
          requestedAt: true,
          uploadedAt: true,
        },
      });
    }

    const responseUpload = useLocalDiskUpload
      ? {
          configured: true,
          mode: "local_disk" as const,
          key: storageKey,
          url: `/api/documents/${document.id}/file`,
          method: "PUT" as const,
          expiresInSeconds: 900,
          requiredHeaders: {
            "Content-Type": input.mimeType,
          },
        }
      : upload;

    return NextResponse.json(
      {
        ok: true,
        document: {
          ...document,
          hasFile: true,
          requestedAt: document.requestedAt.toISOString(),
          uploadedAt: document.uploadedAt
            ? document.uploadedAt.toISOString()
            : null,
        },
        upload: responseUpload,
      },
      { status: input.documentId ? 200 : 201 },
    );
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Database is not connected yet. Start PostgreSQL and try again.",
        },
        { status: 503 },
      );
    }
    console.error("POST /api/documents failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to process document request" },
      { status: 500 },
    );
  }
}
