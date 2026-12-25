"use client";

import { useState } from "react";
import { getInitials } from "@/components/public/format";
import { resolveMediaUrl } from "@/lib/media-url";

export function DoctorAvatar({
  fullName,
  storageKey,
  altText,
  size = "md",
}: {
  fullName: string;
  storageKey?: string | null;
  altText?: string | null;
  size?: "md" | "lg";
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = resolveMediaUrl(storageKey);
  const showImage = Boolean(src) && failedSrc !== src;

  const boxClass =
    size === "lg"
      ? "h-24 w-24 rounded-2xl text-2xl font-bold shadow-sm"
      : "h-16 w-16 rounded-xl text-lg font-semibold";

  if (showImage && src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={altText ?? fullName}
        onError={() => setFailedSrc(src)}
        className={`${boxClass} shrink-0 border border-slate-200 bg-slate-100 object-cover`}
      />
    );
  }

  return (
    <div
      aria-label={altText ?? fullName}
      className={`flex ${boxClass} shrink-0 items-center justify-center bg-gradient-to-br from-teal-700 to-slate-900 text-white`}
    >
      {getInitials(fullName)}
    </div>
  );
}
