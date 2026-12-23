import type { Client } from "@libsql/client";
import { getDb, initDb } from "./db.js";
import { checkAndRegisterAlert } from "./deduplicator.js";
import { sendTelegramAlert, sendDiscordWebhookAlert } from "./dispatcher.js";
import { checkTcpPort, checkSslExpiry, parseTargetAddress } from "./probers.js";
import { notifySubscribers } from "./routes/subscribers.js";
import { isTargetInMaintenance } from "./routes/maintenance.js";
import { broadcastStatusUpdate } from "./routes/status.js";
import {
  HEADER_SIGNATURE,
  HEADER_TIMESTAMP,
  HEADER_RESPONSE_SIGNATURE,
  signPayload,
  verifySignature,
} from "./signature.js";

export interface ServiceRow {
  id: string;
  name: string;
  type: string;
  endpoint: string | null;
  port: number | null;
  api_key: string | null;
  status: string;
  latency_ms: number | null;
  last_ping_at: number | null;
  created_at: number;
  expected_interval_sec: number | null;
  grace_period_sec: number | null;
  expected_status_code: string | null;
  keyword: string | null;
  retry_count: number | null;
  consecutive_failures: number | null;
  is_maintenance: number | null;
  health_check_mode?: string | null;
  last_verified_at?: number | null;
  last_health_payload?: string | null;
}

export interface HealthPayloadSummary {
  status?: string;
  uptime?: number | string;
  memoryMB?: number;
  version?: string;
  checks?: Record<string, unknown>;
}

interface EvaluationOptions {
  updateLastPing?: boolean;
  healthPayloadJson?: string | null;
  verifiedAt?: number | null;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

function parseHealthPayload(rawText: string, contentType: string): HealthPayloadSummary | null {
  if (!contentType.toLowerCase().includes("application/json") || !rawText.trim()) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    const summary: HealthPayloadSummary = {};
    if (typeof obj.status === "string") summary.status = obj.status;
    if (typeof obj.uptime === "number" || typeof obj.uptime === "string") summary.uptime = obj.uptime;
    if (typeof obj.memoryMB === "number") summary.memoryMB = obj.memoryMB;
    if (typeof obj.version === "string") summary.version = obj.version;
    if (obj.checks && typeof obj.checks === "object" && !Array.isArray(obj.checks)) {
      summary.checks = obj.checks as Record<string, unknown>;
    }
    return Object.keys(summary).length > 0 ? summary : null;
  } catch {
    return null;
  }
}

export interface PollResult {
  polledCount: number;
  healthyCount: number;
  failedCount: number;
  details: Array<{
    serviceId: string;
    name: string;
    status: string;
    latencyMs: number;
    statusCode?: number;
    error?: string;
  }>;
}

/**
 * Common handler to record telemetry, update target status, and trigger alert/incidents on failure.
 */
async function handleTargetEvaluation(
  db: Client,
  svc: ServiceRow,
  isHealthy: boolean,
  latencyMs: number,
  statusCode: number,
  errorMessage: string,
  now: number,
  result: PollResult,
  options: EvaluationOptions = {}
) {
  const { updateLastPing = true, healthPayloadJson = null, verifiedAt = null } = options;

  // Record telemetry point
  await db.execute({
    sql: "INSERT INTO telemetry_points (service_id, latency_ms, status_code, recorded_at) VALUES (?, ?, ?, ?)",
    args: [svc.id, latencyMs, statusCode || null, now],
  });

  if (isHealthy) {
    result.healthyCount++;
    await db.execute({
      sql: `UPDATE services 
            SET status = 'healthy',
                latency_ms = ?,
                last_ping_at = CASE WHEN ? = 1 THEN ? ELSE last_ping_at END,
                consecutive_failures = 0,
                last_health_payload = COALESCE(?, last_health_payload),
                last_verified_at = COALESCE(?, last_verified_at)
            WHERE id = ?`,
      args: [latencyMs, updateLastPing ? 1 : 0, now, healthPayloadJson, verifiedAt, svc.id],
    });

    // Auto-resolve any active incident for this service if recovered
    await db.execute({
      sql: `UPDATE incidents 
            SET status = 'resolved', resolved_at = ? 
            WHERE service_id = ? AND status = 'active'`,
      args: [now, svc.id],
    });

    result.details.push({
      serviceId: svc.id,
      name: svc.name,
      status: "healthy",
      latencyMs,
      statusCode,
    });
  } else {
    result.failedCount++;
    const retryThreshold = svc.retry_count || 2;
    const nextFailures = (svc.consecutive_failures || 0) + 1;
    const newStatus = nextFailures >= retryThreshold ? "critical" : "warning";

    await db.execute({
      sql: `UPDATE services 
            SET status = ?,
                latency_ms = ?,
                last_ping_at = CASE WHEN ? = 1 THEN ? ELSE last_ping_at END,
                consecutive_failures = ?,
                last_health_payload = COALESCE(?, last_health_payload),
                last_verified_at = COALESCE(?, last_verified_at)
            WHERE id = ?`,
      args: [newStatus, latencyMs, updateLastPing ? 1 : 0, now, nextFailures, healthPayloadJson, verifiedAt, svc.id],
    });

    if (nextFailures >= retryThreshold) {
      const title = `Synthetic Poll Failure: ${errorMessage}`;
      const dedupe = checkAndRegisterAlert(svc.id, title);

      if (!dedupe.isSuppressed) {
        const incId = `inc-${Date.now().toString(36)}`;
        await db.execute({
          sql: `INSERT INTO incidents (id, service_id, severity, title, message, fingerprint, status, occurrences_count, first_seen_at, last_seen_at)
                VALUES (?, ?, ?, ?, ?, ?, 'active', 1, ?, ?)`,
          args: [
            incId,
            svc.id,
            "critical",
            title,
            `Target ${svc.name} (${svc.endpoint || `port ${svc.port}`}) failed ${nextFailures} checks: ${errorMessage}`,
            dedupe.fingerprint,
            now,
            now,
          ],
        });

        await db.execute({
          sql: "INSERT INTO incident_updates (id, incident_id, status, message, created_at) VALUES (?, ?, 'investigating', ?, ?)",
          args: [
            `upd-${Date.now().toString(36)}-init`,
            incId,
            `Synthetic check threshold breach: ${errorMessage}. Automated investigation initiated.`,
            now,
          ],
        });

        await sendTelegramAlert({
          serviceName: svc.name,
          severity: "critical",
          title,
          message: `Target ${svc.name} (${svc.endpoint || `port ${svc.port}`}) is unreachable (${errorMessage}).`,
          timestamp: now,
        });

        await sendDiscordWebhookAlert({
          serviceName: svc.name,
          severity: "critical",
          title,
          message: `Target ${svc.name} (${svc.endpoint || `port ${svc.port}`}) is unreachable (${errorMessage}).`,
          timestamp: now,
        });

        await notifySubscribers({
          id: incId,
          serviceName: svc.name,
          severity: "critical",
          title,
          message: `Target ${svc.name} (${svc.endpoint || `port ${svc.port}`}) is unreachable (${errorMessage}).`,
          status: "active",
        });
      }
    }

    result.details.push({
      serviceId: svc.id,
      name: svc.name,
      status: newStatus,
      latencyMs,
      statusCode,
      error: errorMessage,
    });
  }
}

export async function runPollCycle(): Promise<PollResult> {
  await initDb();
  const db = getDb();
  const now = Date.now();

  const servicesRes = await db.execute("SELECT * FROM services");
  const services = servicesRes.rows as unknown as ServiceRow[];

  const result: PollResult = {
    polledCount: 0,
    healthyCount: 0,
    failedCount: 0,
    details: [],
  };

  for (const svc of services) {
    // 1. If target is in maintenance mode or within an active scheduled window, skip alerting
    const inScheduledMaint = await isTargetInMaintenance(svc.id, svc.name);
    if (svc.is_maintenance === 1 || inScheduledMaint) {
      if (svc.status !== "maintenance") {
        await db.execute({
          sql: "UPDATE services SET status = 'maintenance' WHERE id = ?",
          args: [svc.id],
        });
      }
      result.details.push({
        serviceId: svc.id,
        name: svc.name,
        status: "maintenance",
        latencyMs: svc.latency_ms || 0,
      });
      continue;
    }

    // 2. TCP Socket Port Check (e.g. Postgres, Redis, Game/Custom Servers)
    if (svc.type === "port-check" || (svc.endpoint && svc.endpoint.startsWith("tcp://"))) {
      result.polledCount++;
      const target = parseTargetAddress(svc.endpoint || "", svc.port);
      const portRes = await checkTcpPort(target.host, target.port, 5000);
      const isHealthy = portRes.isHealthy;
      const latencyMs = portRes.latencyMs;
      const statusCode = isHealthy ? 200 : 0;
      const errorMessage = portRes.errorMessage || (isHealthy ? "" : "TCP connection failed");

      await handleTargetEvaluation(db, svc, isHealthy, latencyMs, statusCode, errorMessage, now, result);
    }
    // 3. HTTP / HTTPS Synthetic Poll
    else if (svc.type === "http-poll" && svc.endpoint) {
      result.polledCount++;
      const startTime = performance.now();
      let isHealthy = false;
      let statusCode = 0;
      let latencyMs = 0;
      let errorMessage = "";
      let healthPayloadJson: string | null = null;
      let verifiedAt: number | null = null;

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7000);

        const headers: Record<string, string> = {
          "User-Agent": "Crystal-Heimdall-Sentinel/2.0",
        };
        const timestamp = String(Date.now());
        if (svc.api_key) {
          headers[HEADER_TIMESTAMP] = timestamp;
          headers[HEADER_SIGNATURE] = signPayload(svc.api_key, timestamp, "");
        }

        const res = await fetch(svc.endpoint, {
          method: "GET",
          signal: controller.signal,
          headers,
        });
        clearTimeout(timeoutId);

        latencyMs = Math.round(performance.now() - startTime);
        statusCode = res.status;

        // Read response body text once for keyword check, JSON health parsing, and HMAC verification
        const rawText = await res.text();
        const contentType = res.headers.get("content-type") || "";
        const parsedHealth = parseHealthPayload(rawText, contentType);
        if (parsedHealth) {
          healthPayloadJson = JSON.stringify(parsedHealth);
        }

        // Status code check
        const expectedCodes = svc.expected_status_code || "200-299";
        if (expectedCodes === "200-299") {
          isHealthy = res.ok;
        } else {
          const allowed = expectedCodes.split(",").map((c: string) => c.trim());
          isHealthy = allowed.includes(String(statusCode));
        }

        // Keyword check
        if (isHealthy && svc.keyword && !rawText.includes(svc.keyword)) {
          isHealthy = false;
          errorMessage = `Keyword '${svc.keyword}' not found in body`;
        }

        if (!isHealthy && !errorMessage) {
          errorMessage = `HTTP Status ${statusCode} ${res.statusText}`;
        }

        // Verify optional/required bidirectional response HMAC signature
        const respSig = res.headers.get(HEADER_RESPONSE_SIGNATURE);
        const respTs = res.headers.get(HEADER_TIMESTAMP) || timestamp;
        const isStrictSigned = svc.health_check_mode === "signed";

        if (respSig) {
          if (svc.api_key) {
            const verification = verifySignature(svc.api_key, respTs, rawText, respSig);
            if (verification.valid) {
              verifiedAt = now;
            } else {
              isHealthy = false;
              errorMessage = `Invalid response signature: ${verification.reason || "verification failed"}`;
            }
          } else if (isStrictSigned) {
            isHealthy = false;
            errorMessage = "Missing service api_key for signed health verification";
          }
        } else if (isStrictSigned) {
          isHealthy = false;
          errorMessage = `Missing required ${HEADER_RESPONSE_SIGNATURE} header in signed mode`;
        }

        // If HTTPS, check SSL certificate validity and expiry days
        if (isHealthy && svc.endpoint.startsWith("https://")) {
          try {
            const parsed = parseTargetAddress(svc.endpoint);
            const sslRes = await checkSslExpiry(parsed.host, parsed.port, 4000);
            if (sslRes.daysRemaining !== null) {
              await db.execute({
                sql: "UPDATE services SET ssl_expiry_days = ? WHERE id = ?",
                args: [sslRes.daysRemaining, svc.id],
              });
            }
          } catch {
            // Non-fatal SSL inspection
          }
        }
      } catch (err: unknown) {
        latencyMs = Math.round(performance.now() - startTime);
        isHealthy = false;
        errorMessage =
          err instanceof Error && err.name === "AbortError"
            ? "Request Timeout (>7000ms)"
            : getErrorMessage(err);
      }

      await handleTargetEvaluation(db, svc, isHealthy, latencyMs, statusCode, errorMessage, now, result, {
        healthPayloadJson,
        verifiedAt,
      });
    }
    // 4. Push Heartbeats & Dead-Man's Switch (Cron job heartbeats)
    else if (svc.type === "push" || svc.type === "deadman-cron") {
      const expectedSec = Number(svc.expected_interval_sec || 0);
      const graceSec = Number(svc.grace_period_sec || 300);

      if (expectedSec > 0 && svc.last_ping_at) {
        const elapsedMs = now - Number(svc.last_ping_at);
        const allowedMs = (expectedSec + graceSec) * 1000;
        if (elapsedMs > allowedMs) {
          result.polledCount++;
          const overdueSec = Math.round((elapsedMs - allowedMs) / 1000);
          const errorMessage = `Heartbeat overdue by ${overdueSec}s (expected every ${expectedSec}s + ${graceSec}s grace)`;
          await handleTargetEvaluation(db, svc, false, 0, 0, errorMessage, now, result, {
            updateLastPing: false,
          });
        }
        continue;
      }

      if (svc.type === "deadman-cron") {
        const fallbackExpectedSec = expectedSec || 86400;
        const deadlineMs = (svc.last_ping_at || svc.created_at) + (fallbackExpectedSec + graceSec) * 1000;

        if (now > deadlineMs) {
          await db.execute({
            sql: "UPDATE services SET status = 'critical' WHERE id = ?",
            args: [svc.id],
          });

          const title = `Dead-Man's Switch: Missed Heartbeat`;
          const dedupe = checkAndRegisterAlert(svc.id, title);

          if (!dedupe.isSuppressed) {
            const incId = `inc-cron-${Date.now().toString(36)}`;
            await db.execute({
              sql: `INSERT INTO incidents (id, service_id, severity, title, message, fingerprint, status, occurrences_count, first_seen_at, last_seen_at)
                    VALUES (?, ?, 'critical', ?, ?, ?, 'active', 1, ?, ?)`,
              args: [
                incId,
                svc.id,
                title,
                `Cron task ${svc.name} missed expected ping interval of ${fallbackExpectedSec}s.`,
                dedupe.fingerprint,
                now,
                now,
              ],
            });

            await db.execute({
              sql: "INSERT INTO incident_updates (id, incident_id, status, message, created_at) VALUES (?, ?, 'investigating', ?, ?)",
              args: [
                `upd-${Date.now().toString(36)}-init`,
                incId,
                `Dead-man missed heartbeat: expected ping interval of ${fallbackExpectedSec}s expired.`,
                now,
              ],
            });

            await sendTelegramAlert({
              serviceName: svc.name,
              severity: "critical",
              title,
              message: `Scheduled worker failed to check in on time.`,
              timestamp: now,
            });

            await sendDiscordWebhookAlert({
              serviceName: svc.name,
              severity: "critical",
              title,
              message: `Scheduled worker failed to check in on time.`,
              timestamp: now,
            });
          }
        }
      }
    }
  }

  // Trigger real-time status push to all active SSE subscribers
  broadcastStatusUpdate({ event: "poll_completed", summary: result });

  return result;
}
