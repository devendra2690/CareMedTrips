export function resolveMediaUrl(
  storageKey: string | null | undefined,
): string | null {
  if (!storageKey) return null;
  const trimmed = storageKey.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return trimmed;
  }
  if (trimmed.startsWith("uploads/")) {
    return `/${trimmed}`;
  }
  return null;
}
