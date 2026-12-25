import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const LOCAL_DOCS_ROOT = path.resolve(process.cwd(), ".local-uploads");
const PUBLIC_UPLOADS_ROOT = path.resolve(process.cwd(), "public", "uploads");

export function isLocalDiskFallbackAllowed(): boolean {
  return process.env.NODE_ENV !== "production";
}

function resolveInside(root: string, key: string): string {
  const normalized = key.replace(/^\/+/, "").replaceAll("\\", "/");
  const resolved = path.resolve(root, normalized);
  if (!resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error("Invalid storage path");
  }
  return resolved;
}

export async function writeLocalDocFile(
  storageKey: string,
  bytes: Buffer,
): Promise<void> {
  const filePath = resolveInside(LOCAL_DOCS_ROOT, storageKey);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes);
}

export async function readLocalDocFile(
  storageKey: string,
): Promise<Buffer | null> {
  try {
    const filePath = resolveInside(LOCAL_DOCS_ROOT, storageKey);
    return await readFile(filePath);
  } catch {
    return null;
  }
}

export async function localDocFileExists(storageKey: string): Promise<boolean> {
  try {
    const filePath = resolveInside(LOCAL_DOCS_ROOT, storageKey);
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function writePublicUploadFile(
  relativeKey: string,
  bytes: Buffer,
): Promise<void> {
  const filePath = resolveInside(PUBLIC_UPLOADS_ROOT, relativeKey);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes);
}
