import { PartnerInquiryStatus, PartnerType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { sendNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { isDatabaseUnavailableError } from "@/lib/queries/portal";
import { MEDICAL_SPECIALTIES } from "@/lib/specialties";

const applySchema = z.object({
  partnerType: z.nativeEnum(PartnerType),
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  organizationName: z.string().trim().max(160).optional().or(z.literal("")),
  email: z.email("Enter a valid email address").transform((v) => v.trim().toLowerCase()),
  phoneE164: z.string().trim().max(32).optional().or(z.literal("")),
  countryCode: z
    .string()
    .trim()
    .length(2, "Select a valid country")
    .transform((v) => v.toUpperCase()),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  specialty: z.enum(MEDICAL_SPECIALTIES).optional().or(z.literal("")),
  accreditations: z.string().trim().max(200).optional().or(z.literal("")),
  websiteUrl: z
    .string()
    .trim()
    .regex(/^https?:\/\/.+/i, "Website must start with http:// or https://")
    .max(300)
    .optional()
    .or(z.literal("")),
  message: z.string().trim().max(2000).optional().or(z.literal("")),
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

  const parsed = applySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Please check your details.",
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const existingOpen = await prisma.partnerInquiry.findFirst({
      where: {
        email: input.email,
        partnerType: input.partnerType,
        status: {
          in: [PartnerInquiryStatus.NEW, PartnerInquiryStatus.CONTACTED],
        },
      },
      select: { id: true },
    });

    if (existingOpen) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "We already have an open application for this email and partner category. Our team will reach out shortly.",
        },
        { status: 409 },
      );
    }

    const created = await prisma.partnerInquiry.create({
      data: {
        partnerType: input.partnerType,
        fullName: input.fullName,
        organizationName: input.organizationName || null,
        email: input.email,
        phoneE164: input.phoneE164 || null,
        countryCode: input.countryCode,
        city: input.city || null,
        specialty: input.specialty || null,
        accreditations: input.accreditations || null,
        websiteUrl: input.websiteUrl || null,
        message: input.message || null,
      },
      select: { id: true, partnerType: true, status: true, createdAt: true },
    });

    try {
      await sendNotification({
        recipientEmail: "info@caremedtrips.com",
        channel: "email",
        templateName: "partner_inquiry_received",
        payload: {
          inquiryId: created.id,
          partnerType: input.partnerType,
          fullName: input.fullName,
          organizationName: input.organizationName || null,
          email: input.email,
          countryCode: input.countryCode,
        },
      });
    } catch {
      // Non-blocking notification failure.
    }

    return NextResponse.json(
      {
        ok: true,
        inquiry: {
          id: created.id,
          partnerType: created.partnerType,
          status: created.status,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable. Please try again soon." },
        { status: 503 },
      );
    }
    console.error("POST /api/partners/apply failed:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to submit application right now." },
      { status: 500 },
    );
  }
}
