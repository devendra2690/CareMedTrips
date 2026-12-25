import { createHash, createHmac, randomUUID } from "node:crypto";

export interface StorageConfig {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

export interface PresignedUrlResult {
  configured: boolean;
  mode: "s3_presigned" | "local_dev_fallback";
  key: string;
  url: string | null;
  method: "PUT" | "GET";
  expiresInSeconds: number;
  requiredHeaders?: Record<string, string>;
  message?: string;
}

function getStorageConfig(): StorageConfig | null {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const region = process.env.S3_REGION?.trim() || "auto";

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    endpoint: endpoint.replace(/\/+$/, ""),
    bucket,
    accessKeyId,
    secretAccessKey,
    region,
  };
}

export function isStorageConfigured(): boolean {
  return getStorageConfig() !== null;
}

function sanitizePathSegment(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function buildPrivateDocKey({
  patientId,
  stage,
  fileName,
}: {
  patientId: string;
  stage: string;
  fileName: string;
}): string {
  const safePatientId = sanitizePathSegment(patientId) || "unknown-patient";
  const safeStage = sanitizePathSegment(stage) || "general";
  const baseName = fileName.split(/[\\/]/).pop() ?? "document";
  const safeFileName = sanitizePathSegment(baseName) || "document";
  const suffix = randomUUID().slice(0, 8);
  return `patients/${safePatientId}/${safeStage}/${Date.now()}-${suffix}-${safeFileName}`;
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: string | Buffer, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function signS3Url({
  config,
  method,
  key,
  expiresInSeconds,
  responseContentDisposition,
}: {
  config: StorageConfig;
  method: "PUT" | "GET";
  key: string;
  expiresInSeconds: number;
  responseContentDisposition?: string;
}): string {
  const now = new Date();
  const { amzDate, dateStamp } = formatAmzDate(now);
  const service = "s3";
  const credentialScope = `${dateStamp}/${config.region}/${service}/aws4_request`;

  const parsedEndpoint = new URL(config.endpoint);
  const encodedKeyPath = key
    .split("/")
    .map((segment) => encodeRfc3986(segment))
    .join("/");
  const canonicalUri = `/${encodeRfc3986(config.bucket)}/${encodedKeyPath}`;

  const queryParams: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.max(60, Math.min(expiresInSeconds, 3600))),
    "X-Amz-SignedHeaders": "host",
  };

  if (responseContentDisposition) {
    queryParams["response-content-disposition"] = responseContentDisposition;
  }

  const canonicalQueryString = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join("&");

  const canonicalHeaders = `host:${parsedEndpoint.host}\n`;
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning)
    .update(stringToSign)
    .digest("hex");

  return `${parsedEndpoint.origin}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}

export async function getPresignedUploadUrl({
  key,
  mimeType,
  sizeBytes,
  expiresInSeconds = 900,
}: {
  key: string;
  mimeType: string;
  sizeBytes: number;
  expiresInSeconds?: number;
}): Promise<PresignedUrlResult> {
  void sizeBytes;
  const config = getStorageConfig();

  if (!config) {
    return {
      configured: false,
      mode: "local_dev_fallback",
      key,
      url: null,
      method: "PUT",
      expiresInSeconds,
      message:
        "S3/R2 storage is not configured. Recorded document metadata in local dev fallback mode.",
    };
  }

  const url = signS3Url({
    config,
    method: "PUT",
    key,
    expiresInSeconds,
  });

  return {
    configured: true,
    mode: "s3_presigned",
    key,
    url,
    method: "PUT",
    expiresInSeconds,
    requiredHeaders: {
      "Content-Type": mimeType,
    },
  };
}

export async function getPresignedDownloadUrl({
  key,
  fileName,
  disposition = "attachment",
  expiresInSeconds = 300,
}: {
  key: string;
  fileName: string;
  disposition?: "attachment" | "inline";
  expiresInSeconds?: number;
}): Promise<PresignedUrlResult> {
  const config = getStorageConfig();

  if (!config) {
    return {
      configured: false,
      mode: "local_dev_fallback",
      key,
      url: null,
      method: "GET",
      expiresInSeconds,
      message:
        "Object storage (S3/R2) is not configured. Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY to enable signed file viewing and downloads.",
    };
  }

  const safeName = fileName.replace(/["\\\r\n]/g, "_");
  const url = signS3Url({
    config,
    method: "GET",
    key,
    expiresInSeconds,
    responseContentDisposition: `${disposition}; filename="${safeName}"`,
  });

  return {
    configured: true,
    mode: "s3_presigned",
    key,
    url,
    method: "GET",
    expiresInSeconds,
  };
}
