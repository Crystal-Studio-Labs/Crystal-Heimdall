import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { initDb, getDb } from "./db.js";
import { runPollCycle } from "./poller.js";
import { createRateLimiter } from "./rateLimiter.js";
import {
  HEADER_SIGNATURE,
  HEADER_TIMESTAMP,
  verifySignature,
  getHeaderValue,
} from "./signature.js";

// Load environment variables
dotenv.config();

interface RequestWithRawBody extends express.Request {
  rawBody?: string;
}

interface ServiceRow {
  id: string;
  name: string;
  type: string;
  api_key: string;
  health_check_mode?: string | null;
  last_verified_at?: number | null;
}

interface PingPayload {
  event?: unknown;
  uptime?: unknown;
  memoryMB?: unknown;
  reason?: unknown;
  version?: unknown;
  checks?: unknown;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

const PUBLIC_CORS_PREFIXES = [
  "/api/v1/badges",
  "/api/badges",
  "/badges",
  "/api/v1/badge",
  "/api/badge",
  "/badge",
  "/api/v1/status",
  "/api/v1/rss",
  "/api/v1/feed.xml",
  "/api/v1/ping",
  "/api/health",
  "/status/feed.xml",
  "/feed.xml",
  "/rss",
  "/status/widget",
  "/widget",
];

const STRICT_CORS_PREFIXES = [
  "/api/v1/auth",
  "/api/v1/services",
  "/api/v1/channels",
  "/api/v1/alerts",
  "/api/v1/groups",
  "/api/v1/incidents",
  "/api/v1/maintenance",
  "/maintenance",
  "/api/v1/subscribers",
  "/subscribers",
  "/api/v1/telemetry",
  "/api/v1/push",
  "/push",
];

const INIT_DB_SKIP_EXACT = new Set(["/api/health", "/api"]);
const INIT_DB_SKIP_PREFIXES = [
  "/badges",
  "/badge",
  "/api/badges",
  "/api/badge",
  "/api/v1/badges",
  "/api/v1/badge",
];

function matchesAnyPrefix(reqPath: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => reqPath === prefix || reqPath.startsWith(`${prefix}/`));
}

const allowedOriginsList = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((entry) => entry.trim().replace(/\/+$/, ""))
  .filter(Boolean);

function isOriginAllowed(req: express.Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const normalizedOrigin = origin.replace(/\/+$/, "");
  if (allowedOriginsList.includes(normalizedOrigin)) return true;

  const host = req.headers.host;
  if (host) {
    try {
      const originUrl = new URL(normalizedOrigin);
      if (originUrl.host === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

const publicCors = cors({ origin: "*" });
const strictAdminCors = cors({ origin: true, credentials: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// Disable information disclosure headers
app.disable("x-powered-by");

// Security Headers & Defense In Depth Middleware
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Allow framing for the embeddable status widget, deny for administrative and status pages
  if (!req.path.includes("/widget") && !req.path.includes("/embed")) {
    res.setHeader("X-Frame-Options", "DENY");
  }
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' https:; script-src 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'"
  );
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

// Split CORS: Open for public read/ping/badge routes, strict allowlist for auth/admin routes
app.use((req, res, next) => {
  if (matchesAnyPrefix(req.path, PUBLIC_CORS_PREFIXES)) {
    return publicCors(req, res, next);
  }
  if (matchesAnyPrefix(req.path, STRICT_CORS_PREFIXES)) {
    if (!isOriginAllowed(req)) {
      return res.status(403).json({
        error: "Forbidden",
        message: "Origin is not allowed by CORS policy.",
      });
    }
    return strictAdminCors(req, res, next);
  }
  return next();
});

// JSON Body Parser (captures raw body for HMAC signature verification)
app.use(
  express.json({
    verify: (req: RequestWithRawBody, _res, buf) => {
      if (buf && buf.length > 0) {
        req.rawBody = buf.toString("utf8");
      }
    },
  })
);

// Global API Rate Limiter (300 req/min per IP) to mitigate denial of service & scraping
const globalApiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  message: "Global API rate limit exceeded. Please throttle request frequency.",
});
app.use("/api/", globalApiLimiter);

// Auth Rate Limiter (30 req/min per IP, distributed)
const authRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  namespace: "auth",
  distributed: true,
  message: "Authentication rate limit exceeded. Max 30 requests per minute.",
});

// Heartbeat Ping Rate Limiter (120 req/min, distributed)
const pingRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  namespace: "ping",
  distributed: true,
  message: "Sentinel heartbeat rate limit reached. Max 120 ping signals per minute.",
});

// Ensure database tables exist (Cold-start safety for serverless)
app.use(async (req, _res, next) => {
  if (
    INIT_DB_SKIP_EXACT.has(req.path) ||
    matchesAnyPrefix(req.path, INIT_DB_SKIP_PREFIXES)
  ) {
    return next();
  }
  try {
    await initDb();
    next();
  } catch (err: unknown) {
    console.warn("[App Cold-Start DB Warning]:", getErrorMessage(err));
    next();
  }
});

// Import Route Handlers
import authRoutes from "./routes/auth.js";
import servicesRoutes from "./routes/services.js";
import statusRoutes from "./routes/status.js";
import alertsRoutes from "./routes/alerts.js";
import incidentsRoutes from "./routes/incidents.js";
import analyticsRoutes from "./routes/analytics.js";
import channelsRoutes from "./routes/channels.js";
import telemetryRoutes from "./routes/telemetry.js";
import badgesRoutes from "./routes/badges.js";
import groupsRoutes from "./routes/groups.js";
import subscribersRoutes from "./routes/subscribers.js";
import maintenanceRoutes from "./routes/maintenance.js";
import pushRoutes from "./routes/push.js";
import { getRssFeedHandler } from "./routes/status.js";

// Root API Health Endpoint
app.get(["/api", "/api/health"], (_req, res) => {
  res.json({
    sentinel: "Crystal Heimdall",
    organization: "Crystal Studio Labs",
    status: "operational",
    runtime: process.env.VERCEL ? "vercel-serverless" : "standalone-node",
    timestamp: new Date().toISOString(),
  });
});

// Mount Public RSS Feed on all standard endpoints
app.get([
  "/api/v1/rss",
  "/api/v1/feed.xml",
  "/api/v1/status/feed.xml",
  "/api/v1/status/rss",
  "/status/feed.xml",
  "/feed.xml",
  "/rss"
], getRssFeedHandler);

// Mount API Routes
app.get(["/status/widget", "/api/v1/status/widget", "/widget"], (_req, res) => {
  return res.redirect(301, "/api/v1/badges/fleet/status.svg");
});
app.use(["/api/v1/push", "/push"], pushRoutes);
app.use(["/api/v1/subscribers", "/subscribers"], subscribersRoutes);
app.use(["/api/v1/maintenance", "/maintenance"], maintenanceRoutes);
app.use("/api/v1/auth", authRateLimiter, authRoutes);
app.use("/api/v1/services", servicesRoutes);
app.use("/api/v1/groups", groupsRoutes);
app.use("/api/v1/status", statusRoutes);
app.use(["/api/v1/badges", "/api/badges", "/badges", "/api/v1/badge", "/api/badge", "/badge"], badgesRoutes);
app.use("/api/v1/alerts", alertsRoutes);
app.use("/api/v1/incidents", incidentsRoutes);
app.use("/api/v1/analytics", analyticsRoutes);
app.use("/api/v1/channels", channelsRoutes);
app.use("/api/v1/telemetry", telemetryRoutes);

// Two-Way Sentinel Lifecycle Sync & Dead-Man's Switch ping check-in
app.all("/api/v1/ping/:key", pingRateLimiter, async (req, res) => {
  try {
    const { key } = req.params;
    const db = getDb();

    const svcRes = await db.execute({
      sql: "SELECT * FROM services WHERE api_key = ?",
      args: [key],
    });

    if (svcRes.rows.length === 0) {
      return res.status(404).json({ error: "Invalid API key" });
    }

    const service = svcRes.rows[0] as unknown as ServiceRow;
    const now = Date.now();

    // Parse event payload if provided via POST/PUT JSON
    const body: PingPayload =
      typeof req.body === "object" && req.body !== null ? (req.body as PingPayload) : {};
    const rawBody =
      (req as RequestWithRawBody).rawBody ??
      (Object.keys(body).length > 0 ? JSON.stringify(body) : "");

    const signatureHeader = getHeaderValue(req.headers[HEADER_SIGNATURE]);
    const timestampHeader = getHeaderValue(req.headers[HEADER_TIMESTAMP]);
    const hasSignatureHeaders = Boolean(signatureHeader || timestampHeader);
    let verified = false;

    if (hasSignatureHeaders) {
      const verification = verifySignature(
        service.api_key,
        timestampHeader,
        rawBody,
        signatureHeader
      );
      if (!verification.valid) {
        return res.status(401).json({
          error: "Invalid signature",
          reason: verification.reason,
        });
      }
      verified = true;
    } else if (service.health_check_mode === "signed") {
      return res.status(401).json({
        error: "Signature required",
        reason: "Service is configured for signed health checks.",
      });
    }

    const rawEvent = (body.event || req.query.event || "heartbeat").toString().toLowerCase();
    const event: "online" | "heartbeat" | "offline" =
      rawEvent === "offline" ? "offline" : rawEvent === "online" ? "online" : "heartbeat";

    const metaPayload = {
      event,
      verified,
      uptime: body.uptime !== undefined ? Number(body.uptime) : undefined,
      memoryMB: body.memoryMB !== undefined ? Number(body.memoryMB) : undefined,
      reason: body.reason ? String(body.reason) : undefined,
      version: body.version ? String(body.version) : undefined,
      checks: body.checks !== undefined ? body.checks : undefined,
      timestamp: now,
      ip: req.ip || req.headers["x-forwarded-for"] || "127.0.0.1",
    };

    const runtimeMeta = JSON.stringify(metaPayload);
    const lastHealthPayload = JSON.stringify({
      event,
      verified,
      checks: body.checks !== undefined ? body.checks : undefined,
      uptime: metaPayload.uptime,
      memoryMB: metaPayload.memoryMB,
      reason: metaPayload.reason,
      version: metaPayload.version,
      timestamp: now,
    });

    if (event === "offline") {
      // Graceful shutdown reported by application (SIGTERM/SIGINT)
      await db.execute({
        sql: `UPDATE services
              SET last_ping_at = ?,
                  status = 'maintenance',
                  is_maintenance = 1,
                  last_event = 'offline',
                  runtime_meta = ?,
                  last_health_payload = ?,
                  last_verified_at = CASE WHEN ? = 1 THEN ? ELSE last_verified_at END
              WHERE id = ?`,
        args: [now, runtimeMeta, lastHealthPayload, verified ? 1 : 0, now, service.id],
      });

      return res.json({
        status: "ok",
        service: service.name,
        acknowledged: "offline",
        maintenance: true,
        verified,
        message: "Graceful shutdown acknowledged. Maintenance mode activated to suppress alarms.",
        pingRecordedAt: new Date(now).toISOString(),
      });
    }

    // "online" or "heartbeat" event
    await db.execute({
      sql: `UPDATE services
            SET last_ping_at = ?,
                status = 'healthy',
                is_maintenance = 0,
                consecutive_failures = 0,
                last_event = ?,
                runtime_meta = ?,
                last_health_payload = ?,
                last_verified_at = CASE WHEN ? = 1 THEN ? ELSE last_verified_at END
            WHERE id = ?`,
      args: [now, event, runtimeMeta, lastHealthPayload, verified ? 1 : 0, now, service.id],
    });

    // Record telemetry point for sparklines
    await db.execute({
      sql: "INSERT INTO telemetry_points (service_id, latency_ms, status_code, recorded_at) VALUES (?, 0, 200, ?)",
      args: [service.id, now],
    });

    // Auto-resolve any active incident for this service
    await db.execute({
      sql: "UPDATE incidents SET status = 'resolved', resolved_at = ? WHERE service_id = ? AND status = 'active'",
      args: [now, service.id],
    });

    return res.json({
      status: "ok",
      service: service.name,
      acknowledged: event,
      maintenance: false,
      verified,
      type: service.type,
      pingRecordedAt: new Date(now).toISOString(),
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: "Failed to record ping", details: getErrorMessage(err) });
  }
});

// In-memory throttle tracker to protect poll cycle from saturation
let lastPollCycleTime = 0;
const MIN_PUBLIC_POLL_INTERVAL_MS = 15000; // 15 seconds

// Manual / Cron trigger for synthetic poll (Vercel Cron & External Pingers)
app.get("/api/v1/cron/poll", async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  const isVercelCron = Boolean(process.env.VERCEL) && Boolean(req.headers["x-vercel-cron"]);

  const authHeader = req.headers.authorization;
  const querySecret = req.query.secret as string | undefined;
  const isAuthorized =
    isVercelCron ||
    (cronSecret && (authHeader === `Bearer ${cronSecret.trim()}` || querySecret === cronSecret.trim()));

  const now = Date.now();

  // If unauthenticated public trigger, enforce a 15-second debounce cooldown to prevent DB saturation
  if (!isAuthorized && now - lastPollCycleTime < MIN_PUBLIC_POLL_INTERVAL_MS) {
    return res.status(200).json({
      status: "throttled",
      message: "Poll cycle was recently executed. Cooldown active.",
      cooldownRemainingSec: Math.ceil((MIN_PUBLIC_POLL_INTERVAL_MS - (now - lastPollCycleTime)) / 1000),
      timestamp: new Date().toISOString(),
    });
  }

  try {
    lastPollCycleTime = now;
    const result = await runPollCycle();
    return res.json({ timestamp: new Date().toISOString(), summary: result });
  } catch (err: unknown) {
    return res.status(500).json({ error: "Poll cycle failed", details: getErrorMessage(err) });
  }
});

// Serve XML Sitemap & Robots.txt explicitly
app.get("/sitemap.xml", (_req, res) => {
  const distPath = path.resolve(__dirname, "../dist-client/sitemap.xml");
  const pubPath = path.resolve(__dirname, "../client/public/sitemap.xml");
  const target = fs.existsSync(distPath) ? distPath : pubPath;
  if (fs.existsSync(target)) {
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    return res.sendFile(target);
  }
  return res.status(404).send("Sitemap not found");
});

app.get("/robots.txt", (_req, res) => {
  const distPath = path.resolve(__dirname, "../dist-client/robots.txt");
  const pubPath = path.resolve(__dirname, "../client/public/robots.txt");
  const target = fs.existsSync(distPath) ? distPath : pubPath;
  if (fs.existsSync(target)) {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.sendFile(target);
  }
  return res.status(404).send("Robots.txt not found");
});

// Static Client Serving (when running standalone Node server)
const clientDist = path.resolve(__dirname, "../dist-client");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// Global Express Error Handler
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[Heimdall Internal Server Error]", err);
  if (!res.headersSent) {
    res.status(500).json({
      error: "Internal Server Error",
      message: getErrorMessage(err),
    });
  }
});

export { app, initDb };
export default app;
