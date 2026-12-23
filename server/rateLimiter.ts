import { Request, Response, NextFunction } from "express";
import { getDb, ensureBidirectionalSchema } from "./db.js";

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  namespace?: string;
  distributed?: boolean;
  keyGenerator?: (req: Request) => string;
  skip?: (req: Request) => boolean;
}

interface ClientRecord {
  count: number;
  resetAt: number;
}

/**
 * Extracts client IP preferring trusted proxy headers over arbitrary spoofable entries.
 */
export function extractClientIp(req: Request): string {
  const vercelForwarded = req.headers["x-vercel-forwarded-for"];
  if (typeof vercelForwarded === "string" && vercelForwarded.trim()) {
    return vercelForwarded.split(",")[0].trim();
  }

  const cfConnectingIp = req.headers["cf-connecting-ip"];
  if (typeof cfConnectingIp === "string" && cfConnectingIp.trim()) {
    return cfConnectingIp.trim();
  }

  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }

  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    const parts = forwarded
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      // Right-most hop is appended by the closest reverse proxy in typical deployments
      return parts[parts.length - 1];
    }
  }

  return req.ip || req.socket?.remoteAddress || "127.0.0.1";
}

/**
 * Hybrid sliding-window rate limiter.
 * - Always runs an ultra-fast in-memory check (0 DB latency for local bursts).
 * - When `distributed: true`, also increments a Turso-backed bucket so Vercel lambdas share limits.
 * - Fails open to the in-memory decision on transient DB errors to preserve availability.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const hits = new Map<string, ClientRecord>();
  const {
    windowMs,
    max,
    message = "Too many requests. Please slow down.",
    namespace = "global",
    distributed = false,
  } = options;

  // Cleanup expired entries periodically to prevent memory leaks
  const interval = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of hits.entries()) {
      if (now > record.resetAt) {
        hits.delete(key);
      }
    }
  }, 30000);

  if (interval.unref) interval.unref();

  return async (req: Request, res: Response, next: NextFunction): Promise<void | Response> => {
    if (req.method === "OPTIONS") {
      return next();
    }

    if (options.skip && options.skip(req)) {
      return next();
    }

    const clientKey = options.keyGenerator ? options.keyGenerator(req) : extractClientIp(req);
    const now = Date.now();

    // Step 1: Fast in-memory check
    let localRecord = hits.get(clientKey);
    if (!localRecord || now > localRecord.resetAt) {
      localRecord = { count: 1, resetAt: now + windowMs };
      hits.set(clientKey, localRecord);
    } else {
      localRecord.count++;
    }

    let effectiveCount = localRecord.count;
    let effectiveResetAt = localRecord.resetAt;

    // Step 2: Optional distributed Turso check for serverless cross-instance protection
    if (distributed && localRecord.count <= max) {
      try {
        await ensureBidirectionalSchema();
        const db = getDb();
        const bucketKey = `${namespace}:${clientKey}`;
        const existing = await db.execute({
          sql: "SELECT count, reset_at FROM rate_limit_buckets WHERE bucket_key = ?",
          args: [bucketKey],
        });

        if (existing.rows.length === 0 || now > Number(existing.rows[0].reset_at)) {
          effectiveResetAt = now + windowMs;
          effectiveCount = 1;
          await db.execute({
            sql: `INSERT INTO rate_limit_buckets (bucket_key, count, reset_at)
                  VALUES (?, 1, ?)
                  ON CONFLICT(bucket_key) DO UPDATE SET count = 1, reset_at = excluded.reset_at`,
            args: [bucketKey, effectiveResetAt],
          });
        } else {
          effectiveResetAt = Number(existing.rows[0].reset_at);
          effectiveCount = Number(existing.rows[0].count) + 1;
          await db.execute({
            sql: "UPDATE rate_limit_buckets SET count = ? WHERE bucket_key = ?",
            args: [effectiveCount, bucketKey],
          });
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.warn(`[RateLimiter:${namespace}] Distributed bucket fallback to memory:`, errorMsg);
      }
    }

    const remaining = Math.max(0, max - effectiveCount);
    const retryAfterSec = Math.max(1, Math.ceil((effectiveResetAt - now) / 1000));

    res.setHeader("X-RateLimit-Limit", max);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader("X-RateLimit-Reset", Math.ceil(effectiveResetAt / 1000));

    if (effectiveCount > max) {
      res.setHeader("Retry-After", retryAfterSec);
      return res.status(429).json({
        error: "Too Many Requests",
        message,
        retryAfterSeconds: retryAfterSec,
      });
    }

    return next();
  };
}
