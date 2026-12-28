import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { GENERAL_FAQS, TREATMENT_GUIDES } from "@/lib/treatments";

export async function GET() {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );

  let verifiedDoctors: {
    slug: string;
    fullName: string;
    primarySpecialty: string;
  }[] = [];
  let verifiedHospitals: { slug: string; name: string; city: string }[] = [];

  try {
    [verifiedDoctors, verifiedHospitals] = await Promise.all([
      prisma.doctor.findMany({
        where: { isActive: true, isVerified: true },
        orderBy: { fullName: "asc" },
        select: { slug: true, fullName: true, primarySpecialty: true },
      }),
      prisma.hospital.findMany({
        where: { isActive: true, isVerified: true },
        orderBy: { name: "asc" },
        select: { slug: true, name: true, city: true },
      }),
    ]);
  } catch {
    // Gracefully omit dynamic directory entries if DB is unreachable.
  }

  const lines: string[] = [
    "# CareMedTrips",
    "",
    "> End-to-end medical tourism coordination connecting international patients with verified NMC & FRCS surgeons and JCI & NABH accredited hospitals in India.",
    "",
    "CareMedTrips enables patients worldwide to compare verified surgeons openly, upload scans to a private document vault, complete video consultations, receive written hospital quotes, pay hospitals directly, and coordinate Indian Medical Visas (VIL), travel logistics, recovery hotels, and post-operative follow-ups.",
    "",
    "## Key Pages",
    `- [Home](${baseUrl}/): Platform overview, specialties, and end-to-end care journey`,
    `- [Verified Surgeons Directory](${baseUrl}/doctors): Filter verified specialists by specialty, city, language, JCI/NABH accreditation, and package range`,
    `- [Treatments & Indicative Costs in India](${baseUrl}/treatments): Procedure guides with USD ranges, hospital stay, and trip timelines`,
    `- [Frequently Asked Questions](${baseUrl}/faq): Vetting standards, direct hospital payments, e-Medical Visa (VIL), and post-op care`,
    `- [About CareMedTrips](${baseUrl}/about): Mission, verification standards, and transparent direct-hospital-payment model`,
    `- [Partner With CareMedTrips](${baseUrl}/partners): Onboarding for JCI/NABH hospitals, specialist surgeons, referral agents, and travel partners`,
    `- [Privacy Policy](${baseUrl}/privacy): Role-based access scoping and health/passport data protection`,
    `- [Terms & Conditions](${baseUrl}/terms): Platform role, medical disclaimers, payments, and visa caveats`,
    "",
    "## Treatment Cost Guides (Indicative USD Ranges)",
    ...TREATMENT_GUIDES.map(
      (t) =>
        `- [${t.title}](${baseUrl}/treatments/${t.slug}): ${t.priceRangeUsd} USD · ${t.hospitalStayDays} inpatient · ${t.totalTripDays} total trip`,
    ),
  ];

  if (verifiedDoctors.length > 0) {
    lines.push("", "## Verified Surgeons");
    for (const d of verifiedDoctors) {
      lines.push(
        `- [${d.fullName}](${baseUrl}/doctors/${d.slug}): ${d.primarySpecialty}`,
      );
    }
  }

  if (verifiedHospitals.length > 0) {
    lines.push("", "## Verified Partner Hospitals");
    for (const h of verifiedHospitals) {
      lines.push(`- [${h.name}](${baseUrl}/hospitals/${h.slug}): ${h.city}, India`);
    }
  }

  lines.push(
    "",
    "## Trust & Verification Policy",
    "- Surgeons and hospitals remain hidden from the public directory until verified by CareMedTrips Admin.",
    "- Treatment deposits and hospital bills are settled directly with accredited partner hospitals under written quotes.",
    "- Indicative USD ranges are informational; final quotes are confirmed by the hospital after surgeon review.",
    "",
    "## Common Questions",
    ...GENERAL_FAQS.slice(0, 4).map((f) => `- **${f.question}** ${f.answer}`),
    "",
    "## Contact",
    "- Email: info@caremedtrips.com",
    "- Phone / WhatsApp: +91-7588041891",
    "",
  );

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
