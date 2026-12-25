import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const baseUrl = process.env.APP_URL || "https://caremedtrips.com";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "CareMedTrips — End-to-End Medical Tourism in India",
    template: "%s | CareMedTrips",
  },
  description:
    "Compare verified Indian surgeons, JCI & NABH accredited hospitals, and transparent USD treatment packages with end-to-end teleconsultation, visa, and travel coordination.",
  keywords: [
    "medical tourism India",
    "accredited hospitals",
    "international patient concierge",
    "teleconsultation",
    "JCI NABH hospitals India",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: "CareMedTrips",
    locale: "en_US",
    title: "CareMedTrips — End-to-End Medical Tourism in India",
    description:
      "Compare verified Indian surgeons, JCI & NABH accredited hospitals, and transparent USD treatment packages with end-to-end teleconsultation, visa, and travel coordination.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "CareMedTrips — End-to-End Medical Tourism in India",
    description:
      "Compare verified Indian surgeons, JCI & NABH accredited hospitals, and transparent USD treatment packages with end-to-end teleconsultation, visa, and travel coordination.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
