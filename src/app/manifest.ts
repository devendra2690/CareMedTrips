import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CareMedTrips — Medical Tourism in India",
    short_name: "CareMedTrips",
    description:
      "Compare verified Indian surgeons, JCI & NABH accredited hospitals, and transparent USD treatment packages with end-to-end visa and travel coordination.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0f766e",
    icons: [
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
