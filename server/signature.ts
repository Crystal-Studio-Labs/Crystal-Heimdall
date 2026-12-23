import crypto from "crypto";

export const HEADER_SIGNATURE = "x-heimdall-signature";
export const HEADER_TIMESTAMP = "x-heimdall-timestamp";
export const HEADER_RESPONSE_SIGNATURE = "x-heimdall-response-signature";

export const DEFAULT_MAX_SKEW_MS = 5 * 60 * 1000; // 5 minutes replay protection window

export interface SignatureVerificationResult {
  valid: boolean;
  reason?: string;
  timestampMs?: number;
}

/**
 * Computes an HMAC-SHA256 signature over `${timestamp}.${body}` using the service api_key.
 * Output format: `sha256=<lowercase hex>`
 */
export function signPayload(secret: string, timestamp: string, body: string): string {
  const digest = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${body}`, "utf8")
    .digest("hex");
  return `sha256=${digest}`;
}

/**
 * Verifies an HMAC-SHA256 signature and checks timestamp freshness against replay attacks.
 * Uses crypto.timingSafeEqual to avoid timing side channels.
 */
export function verifySignature(
  secret: string,
  timestampHeader: string | undefined,
  body: string,
  signatureHeader: string | undefined,
  maxSkewMs: number = DEFAULT_MAX_SKEW_MS
): SignatureVerificationResult {
  if (!secret) {
    return { valid: false, reason: "Missing signing secret" };
  }
  if (!timestampHeader || !signatureHeader) {
    return { valid: false, reason: "Missing signature or timestamp header" };
  }

  const parsedTs = Number(timestampHeader);
  if (!Number.isFinite(parsedTs) || parsedTs <= 0) {
    return { valid: false, reason: "Invalid timestamp header" };
  }

  // Support both epoch milliseconds and epoch seconds seamlessly
  const timestampMs = parsedTs < 1e12 ? parsedTs * 1000 : parsedTs;
  const skew = Math.abs(Date.now() - timestampMs);
  if (skew > maxSkewMs) {
    return { valid: false, reason: "Signature timestamp outside allowed skew window", timestampMs };
  }

  const expected = signPayload(secret, timestampHeader, body);
  const provided = signatureHeader.trim();

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");

  if (expectedBuf.length !== providedBuf.length) {
    return { valid: false, reason: "Signature length mismatch", timestampMs };
  }

  const match = crypto.timingSafeEqual(expectedBuf, providedBuf);
  if (!match) {
    return { valid: false, reason: "Signature mismatch", timestampMs };
  }

  return { valid: true, timestampMs };
}

/**
 * Helper to read a single lowercase header value from Express/Fetch headers safely.
 */
export function getHeaderValue(header: string | string[] | undefined): string | undefined {
  if (Array.isArray(header)) return header[0];
  return typeof header === "string" && header.trim().length > 0 ? header.trim() : undefined;
}
