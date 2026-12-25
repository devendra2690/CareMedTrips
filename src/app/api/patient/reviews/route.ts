import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN, PATIENT, requireApiRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";

const createReviewSchema = z.object({
  caseId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  headline: z.string().trim().max(160).optional(),
  body: z.string().trim().min(10).max(2000),
  procedureName: z.string().trim().max(160).optional(),
});

const ELIGIBLE_STATUSES = ["IN_TREATMENT", "RECOVERY", "COMPLETED"];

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

  const parsed = createReviewSchema.safeParse(rawBody);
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
    const caseRow = await prisma.case.findUnique({
      where: { id: input.caseId },
      select: {
        id: true,
        status: true,
        patientId: true,
        primaryDoctorId: true,
        primaryHospitalId: true,
        appointmentId: true,
        patient: {
          select: {
            email: true,
            countryOfResidence: true,
          },
        },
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

    if (!ELIGIBLE_STATUSES.includes(caseRow.status)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Verified reviews can be submitted once your case reaches IN_TREATMENT, RECOVERY, or COMPLETED.",
        },
        { status: 400 },
      );
    }

    if (!caseRow.primaryDoctorId) {
      return NextResponse.json(
        { ok: false, error: "Case has no assigned surgeon to review." },
        { status: 400 },
      );
    }

    const review = await prisma.review.create({
      data: {
        doctorId: caseRow.primaryDoctorId,
        hospitalId: caseRow.primaryHospitalId,
        patientId: caseRow.patientId,
        appointmentId: caseRow.appointmentId,
        procedureName: input.procedureName || null,
        patientCountryCode: caseRow.patient.countryOfResidence,
        rating: input.rating,
        headline: input.headline || null,
        body: input.body,
        isVerifiedPatient: true,
        status: "PENDING",
      },
      select: {
        id: true,
        rating: true,
        status: true,
        isVerifiedPatient: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        review: {
          ...review,
          createdAt: review.createdAt.toISOString(),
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
    console.error("POST /api/patient/reviews failed:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to submit review" },
      { status: 500 },
    );
  }
}
