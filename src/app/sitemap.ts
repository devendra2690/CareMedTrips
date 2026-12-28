import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { TREATMENT_GUIDES } from "@/lib/treatments";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.APP_URL || "https://caremedtrips.com").replace(
    /\/$/,
    "",
  );
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/doctors`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/treatments`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/faq`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/partners`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    ...TREATMENT_GUIDES.map((t) => ({
      url: `${baseUrl}/treatments/${t.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.85,
    })),
  ];

  try {
    const [doctors, hospitals] = await Promise.all([
      prisma.doctor.findMany({
        where: { isActive: true, isVerified: true },
        select: { slug: true, updatedAt: true },
      }),
      prisma.hospital.findMany({
        where: { isActive: true, isVerified: true },
        select: { slug: true, updatedAt: true },
      }),
    ]);

    const doctorEntries: MetadataRoute.Sitemap = doctors.map((doctor) => ({
      url: `${baseUrl}/doctors/${doctor.slug}`,
      lastModified: doctor.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    const hospitalEntries: MetadataRoute.Sitemap = hospitals.map(
      (hospital) => ({
        url: `${baseUrl}/hospitals/${hospital.slug}`,
        lastModified: hospital.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
      }),
    );

    return [...staticEntries, ...doctorEntries, ...hospitalEntries];
  } catch (error) {
    console.warn("Sitemap falling back to static routes:", error);
    return staticEntries;
  }
}
