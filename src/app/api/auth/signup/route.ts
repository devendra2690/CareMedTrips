import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import {
  REF_COOKIE_NAME,
  REF_HEADER_NAME,
  VISITOR_COOKIE_NAME,
  VISITOR_HEADER_NAME,
  stitchVisitorToPatient,
} from "@/lib/tracking";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.email("Enter a valid email").transform((v) => v.trim().toLowerCase()),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(200),
  countryOfResidence: z
    .string()
    .trim()
    .length(2, "Select a country")
    .transform((v) => v.toUpperCase()),
  phoneE164: z.string().trim().max(32).optional(),
  consentToContact: z.literal(true),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const parsed = signupSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid signup details",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const cookieStore = await cookies();
  const headerStore = await headers();
  const rawVisitorId =
    cookieStore.get(VISITOR_COOKIE_NAME)?.value ??
    headerStore.get(VISITOR_HEADER_NAME);
  const visitorId =
    typeof rawVisitorId === "string" && UUID_REGEX.test(rawVisitorId)
      ? rawVisitorId
      : null;
  const refCode =
    cookieStore.get(REF_COOKIE_NAME)?.value ??
    headerStore.get(REF_HEADER_NAME) ??
    undefined;

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "An account with this email already exists. Please sign in instead.",
        },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const now = new Date();

    const created = await prisma.$transaction(async (tx) => {
      // Reuse any guest Patient record matching this email so past bookings appear immediately.
      const existingPatient = await tx.patient.findUnique({
        where: { email: input.email },
        select: { id: true, consentedAt: true },
      });

      const patient = existingPatient
        ? await tx.patient.update({
            where: { id: existingPatient.id },
            data: {
              fullName: input.fullName,
              countryOfResidence: input.countryOfResidence,
              ...(input.phoneE164 ? { phoneE164: input.phoneE164 } : {}),
              consentToContact: true,
              consentedAt: existingPatient.consentedAt ?? now,
            },
            select: { id: true, email: true, fullName: true },
          })
        : await tx.patient.create({
            data: {
              fullName: input.fullName,
              email: input.email,
              countryOfResidence: input.countryOfResidence,
              phoneE164: input.phoneE164 || null,
              consentToContact: true,
              consentedAt: now,
            },
            select: { id: true, email: true, fullName: true },
          });

      const user = await tx.user.create({
        data: {
          email: input.email,
          name: input.fullName,
          passwordHash,
          role: UserRole.PATIENT,
          entityId: patient.id,
          isActive: true,
        },
        select: { id: true, email: true, name: true, role: true },
      });

      await tx.patient.update({
        where: { id: patient.id },
        data: { authUserId: user.id },
      });

      await tx.consentEvent.create({
        data: {
          patientId: patient.id,
          consentType: "CONTACT",
          granted: true,
          source: "SIGNUP",
        },
      });

      if (visitorId) {
        await stitchVisitorToPatient(visitorId, patient.id, refCode, tx);
      }

      return { user, patientId: patient.id };
    });

    return NextResponse.json(
      {
        ok: true,
        user: created.user,
        patientId: created.patientId,
      },
      { status: 201 },
    );
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database is temporarily unavailable." },
        { status: 503 },
      );
    }
    console.error("POST /api/auth/signup failed:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to create account right now." },
      { status: 500 },
    );
  }
}
