import React, { useState, useEffect } from "react";
import {
  X,
  Copy,
  Check,
  Terminal,
  Database,
  Cpu,
  Radio,
  Zap,
  ShieldCheck,
  ShieldAlert,
  Layers,
  FileCode,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { useToast } from "../lib/ToastContext";

type PlatformType = "nodejs" | "python" | "go" | "rust" | "php" | "nextjs" | "curl" | "supabase";
type HealthCheckMode = "standard" | "signed";

interface PlatformConfig {
  id: PlatformType;
  label: string;
  icon: LucideIcon;
  desc: string;
}

interface GroupItem {
  id?: string;
  name: string;
}

interface RuntimeMeta {
  uptime?: number;
  memoryMB?: number;
  version?: string;
  verified?: boolean;
  checks?: Record<string, unknown>;
}

interface ServiceSummary {
  id: string;
  name: string;
  api_key: string;
  endpoint?: string;
  health_check_mode?: HealthCheckMode;
  last_ping_at?: number | string | null;
  last_verified_at?: number | string | null;
  runtime_meta?: string | null;
}

interface ConnectProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  initialService?: ServiceSummary | null;
}

const PLATFORMS: PlatformConfig[] = [
  { id: "nodejs", label: "Node.js", icon: Terminal, desc: "Express / TypeScript" },
  { id: "python", label: "Python", icon: Cpu, desc: "FastAPI / Flask" },
  { id: "go", label: "Go", icon: Zap, desc: "net/http / Gin" },
  { id: "rust", label: "Rust", icon: ShieldCheck, desc: "Axum / Tokio" },
  { id: "php", label: "PHP", icon: FileCode, desc: "Laravel / Symfony" },
  { id: "nextjs", label: "Next.js", icon: Layers, desc: "App Router / Edge" },
  { id: "curl", label: "cURL / Docker", icon: Radio, desc: "Shell / Healthcheck" },
  { id: "supabase", label: "Supabase", icon: Database, desc: "REST / TCP Pooler" },
];

export default function ConnectProjectModal({ isOpen, onClose, onCreated, initialService }: ConnectProjectModalProps) {
  const toast = useToast();
  const [step, setStep] = useState<"configure" | "snippet">("configure");
  const [platform, setPlatform] = useState<PlatformType>("nodejs");

  // Project Info
  const [name, setName] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [groupName, setGroupName] = useState("Production");
  const [healthCheckMode, setHealthCheckMode] = useState<HealthCheckMode>("signed");
  const [supabaseMode, setSupabaseMode] = useState<"rest" | "tcp">("rest");
  const [supabaseProjectRef, setSupabaseProjectRef] = useState("");
  const [supabaseAnonKey, setSupabaseAnonKey] = useState("");
  const [supabasePoolerHost, setSupabasePoolerHost] = useState("");
  const [supabasePort, setSupabasePort] = useState("6543");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generatedService, setGeneratedService] = useState<ServiceSummary | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [handshakeStatus, setHandshakeStatus] = useState<"waiting" | "connected">("waiting");
  const [liveMeta, setLiveMeta] = useState<RuntimeMeta | null>(null);
  const [availableGroups, setAvailableGroups] = useState<string[]>(["Production"]);

  useEffect(() => {
    if (isOpen) {
      fetch("/api/v1/groups")
        .then((r) => r.json())
        .then((data: { groups?: GroupItem[] }) => {
          if (data && data.groups && Array.isArray(data.groups)) {
            const names = data.groups.map((g: GroupItem) => g.name);
            if (!names.includes("Production")) names.unshift("Production");
            setAvailableGroups(names);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Reset / initialize states on open/close
  useEffect(() => {
    if (isOpen) {
      if (initialService) {
        setGeneratedService({
          id: initialService.id,
          name: initialService.name,
          api_key: initialService.api_key,
          endpoint: initialService.endpoint || "",
          health_check_mode: initialService.health_check_mode || "standard",
        });
        setHealthCheckMode(initialService.health_check_mode || "standard");
        setStep("snippet");
      } else {
        setStep("configure");
        setGeneratedService(null);
        setHealthCheckMode("signed");
      }
      setHandshakeStatus("waiting");
      setLiveMeta(null);
    }
  }, [isOpen, initialService]);

  // Polling beacon for live handshake confirmation
  useEffect(() => {
    if (step !== "snippet" || !generatedService || handshakeStatus === "connected") return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/v1/services");
        if (res.ok) {
          const data: { services?: ServiceSummary[] } = await res.json();
          const target = data.services?.find((s: ServiceSummary) => s.id === generatedService.id);
          if (target && (target.last_ping_at || target.runtime_meta)) {
            setHandshakeStatus("connected");
            if (target.runtime_meta) {
              try {
                setLiveMeta(JSON.parse(target.runtime_meta) as RuntimeMeta);
              } catch {}
            }
            toast.success(`Handshake established with ${target.name}! Two-way sync live.`);
          }
        }
      } catch {}
    }, 2500);

    return () => clearInterval(interval);
  }, [step, generatedService, handshakeStatus, toast]);

  if (!isOpen) return null;

  const originUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3030";

  const handleCreateAndGetSnippet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a project name");
      return;
    }

    setIsSubmitting(true);
    try {
      let finalEndpoint = endpoint.trim();
      let targetType = "http-poll";
      let targetPort: number | undefined = undefined;

      if (platform === "supabase") {
        if (supabaseMode === "rest") {
          const ref = supabaseProjectRef.trim().replace(/^https?:\/\//, "").replace(/\.supabase\.co.*$/, "");
          finalEndpoint = `https://${ref}.supabase.co/rest/v1/`;
          targetType = "http-poll";
        } else {
          finalEndpoint = `tcp://${supabasePoolerHost.trim()}:${supabasePort.trim()}`;
          targetType = "port-check";
          targetPort = Number(supabasePort.trim()) || 6543;
        }
      }

      const res = await fetch("/api/v1/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type: targetType,
          endpoint: finalEndpoint || null,
          port: targetPort,
          group_name: groupName.trim() || "Production",
          health_check_mode: healthCheckMode,
          poll_interval_sec: 60,
          retry_count: 2,
          is_public: 1,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to register target");
      }

      const data: { service: ServiceSummary } = await res.json();
      setGeneratedService(data.service);
      setStep("snippet");
      onCreated();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create target");
    } finally {
      setIsSubmitting(false);
    }
  };

  const apiKey = generatedService?.api_key || "kh_live_key_sample_8f92a";
  const activeMode: HealthCheckMode = generatedService?.health_check_mode || healthCheckMode;
  const isStrictMode = activeMode === "signed";

  const nodeSnippet = `// Drop-in Bidirectional Health Kit: heimdall-sentinel.mjs
// Zero npm dependencies (Node 18+ built-in fetch + node:crypto)
import crypto from "node:crypto";

const HEIMDALL_URL = "${originUrl}";
const HEIMDALL_KEY = "${apiKey}";
const STRICT_HMAC = ${isStrictMode ? "true" : "false"}; // ${isStrictMode ? "Strict HMAC-SHA256 Signed" : "Standard (Unsigned OK)"}
const APP_VERSION = process.env.APP_VERSION || "1.0.0";
const MAX_SKEW_MS = 5 * 60 * 1000;

function signPayload(timestamp, body) {
  const digest = crypto
    .createHmac("sha256", HEIMDALL_KEY)
    .update(\`\${timestamp}.\${body}\`, "utf8")
    .digest("hex");
  return \`sha256=\${digest}\`;
}

function verifyHeimdallRequest(headers, rawBody = "") {
  const ts = headers["x-heimdall-timestamp"];
  const sig = headers["x-heimdall-signature"];
  if (!ts || !sig) return !STRICT_HMAC;
  const parsed = Number(ts);
  if (!Number.isFinite(parsed) || parsed <= 0) return false;
  const tsMs = parsed < 1e12 ? parsed * 1000 : parsed;
  if (Math.abs(Date.now() - tsMs) > MAX_SKEW_MS) return false;
  const expected = Buffer.from(signPayload(String(ts), rawBody), "utf8");
  const provided = Buffer.from(String(sig).trim(), "utf8");
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

// (a) Push Heartbeat Sender -> POST /api/v1/ping/:key
async function notifyHeimdall(event, details = {}) {
  const body = JSON.stringify({
    event, // "online" | "heartbeat" | "offline"
    uptime: Math.round(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    version: APP_VERSION,
    ...details,
  });
  const timestamp = String(Date.now());
  try {
    await fetch(\`\${HEIMDALL_URL}/api/v1/ping/\${HEIMDALL_KEY}\`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Heimdall-Timestamp": timestamp,
        "X-Heimdall-Signature": signPayload(timestamp, body),
      },
      body,
    });
  } catch {
    // Fail-safe: telemetry errors never interrupt your app
  }
}

// (b) Reverse-Ping /health Receiver (Express / Connect handler)
export function heimdallHealthHandler(req, res) {
  if (!verifyHeimdallRequest(req.headers, "")) {
    return res.status(401).json({ status: "unauthorized", error: "Invalid Heimdall HMAC signature" });
  }
  const payload = JSON.stringify({
    status: "healthy",
    uptime: Math.round(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    version: APP_VERSION,
    checks: { process: "ok" },
  });
  const timestamp = String(Date.now());
  res.setHeader("Content-Type", "application/json");
  res.setHeader("X-Heimdall-Timestamp", timestamp);
  res.setHeader("X-Heimdall-Response-Signature", signPayload(timestamp, payload));
  return res.status(200).send(payload);
}

export function initHeimdall() {
  notifyHeimdall("online");
  const timer = setInterval(() => notifyHeimdall("heartbeat"), 60000);
  if (timer.unref) timer.unref();
  const shutdown = async (signal) => {
    await notifyHeimdall("offline", { reason: \`Graceful shutdown (\${signal})\` });
    process.exit(0);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

// Usage in server.js:
// app.get("/health", heimdallHealthHandler);
// app.listen(3000, () => initHeimdall());`;

  const pythonSnippet = `# Drop-in Bidirectional Health Kit: heimdall_sentinel.py
# Python standard library only - ZERO pip packages required

import hashlib
import hmac
import json
import os
import time
import urllib.request

HEIMDALL_URL = "${originUrl}"
HEIMDALL_KEY = "${apiKey}"
STRICT_HMAC = ${isStrictMode ? "True" : "False"}  # ${isStrictMode ? "Strict HMAC-SHA256 Signed" : "Standard (Unsigned OK)"}
APP_VERSION = os.getenv("APP_VERSION", "1.0.0")
MAX_SKEW_MS = 5 * 60 * 1000
START_TIME = time.time()


def sign_payload(timestamp: str, body: str) -> str:
    digest = hmac.new(
        HEIMDALL_KEY.encode("utf-8"),
        f"{timestamp}.{body}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"sha256={digest}"


def verify_heimdall_request(headers: dict, raw_body: str = "") -> bool:
    norm = {k.lower(): v for k, v in headers.items()}
    ts = norm.get("x-heimdall-timestamp")
    sig = norm.get("x-heimdall-signature")
    if not ts or not sig:
        return not STRICT_HMAC
    try:
        parsed = float(ts)
        ts_ms = parsed * 1000 if parsed < 1e12 else parsed
    except ValueError:
        return False
    if abs(time.time() * 1000 - ts_ms) > MAX_SKEW_MS:
        return False
    return hmac.compare_digest(sign_payload(str(ts), raw_body), sig.strip())


# (a) Push Heartbeat Sender -> POST /api/v1/ping/:key
def notify_heimdall(event: str, reason: str | None = None, memory_mb: int = 0):
    payload = {
        "event": event,  # "online" | "heartbeat" | "offline"
        "uptime": int(time.time() - START_TIME),
        "memoryMB": memory_mb,
        "version": APP_VERSION,
    }
    if reason:
        payload["reason"] = reason
    body = json.dumps(payload, separators=(",", ":"))
    timestamp = str(int(time.time() * 1000))
    try:
        req = urllib.request.Request(
            f"{HEIMDALL_URL}/api/v1/ping/{HEIMDALL_KEY}",
            data=body.encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Heimdall-Timestamp": timestamp,
                "X-Heimdall-Signature": sign_payload(timestamp, body),
            },
            method="POST",
        )
        urllib.request.urlopen(req, timeout=3.0)
    except Exception:
        pass  # Fail-safe: never crash the parent application


# (b) Reverse-Ping /health Receiver (FastAPI example)
# from fastapi import FastAPI, Request, Response
# app = FastAPI()
#
# @app.get("/health")
# async def health(request: Request):
#     if not verify_heimdall_request(dict(request.headers), ""):
#         return Response(content='{"status":"unauthorized"}', status_code=401, media_type="application/json")
#     body = json.dumps({
#         "status": "healthy",
#         "uptime": int(time.time() - START_TIME),
#         "memoryMB": 0,
#         "version": APP_VERSION,
#         "checks": {"process": "ok"},
#     }, separators=(",", ":"))
#     ts = str(int(time.time() * 1000))
#     return Response(
#         content=body,
#         media_type="application/json",
#         headers={
#             "X-Heimdall-Timestamp": ts,
#             "X-Heimdall-Response-Signature": sign_payload(ts, body),
#         },
#     )`;

  const goSnippet = `// Drop-in Bidirectional Health Kit: heimdall/sentinel.go
// Standard Library Only - ZERO external dependencies

package heimdall

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"math"
	"net/http"
	"os"
	"os/signal"
	"runtime"
	"strconv"
	"syscall"
	"time"
)

const (
	HeimdallURL = "${originUrl}"
	HeimdallKey = "${apiKey}"
	StrictHMAC  = ${isStrictMode ? "true" : "false"} // ${isStrictMode ? "Strict HMAC-SHA256 Signed" : "Standard (Unsigned OK)"}
	AppVersion  = "1.0.0"
	maxSkewMs   = 5 * 60 * 1000
)

var startTime = time.Now()

func SignPayload(timestamp, body string) string {
	mac := hmac.New(sha256.New, []byte(HeimdallKey))
	mac.Write([]byte(timestamp + "." + body))
	return "sha256=" + hex.EncodeToString(mac.Sum(nil))
}

func VerifyHeimdallRequest(r *http.Request, rawBody string) bool {
	ts := r.Header.Get("X-Heimdall-Timestamp")
	sig := r.Header.Get("X-Heimdall-Signature")
	if ts == "" || sig == "" {
		return !StrictHMAC
	}
	parsed, err := strconv.ParseFloat(ts, 64)
	if err != nil || parsed <= 0 {
		return false
	}
	tsMs := parsed
	if parsed < 1e12 {
		tsMs = parsed * 1000
	}
	if math.Abs(float64(time.Now().UnixMilli())-tsMs) > maxSkewMs {
		return false
	}
	return hmac.Equal([]byte(SignPayload(ts, rawBody)), []byte(sig))
}

func memoryMB() uint64 {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	return m.Alloc / 1024 / 1024
}

// (a) Push Heartbeat Sender -> POST /api/v1/ping/:key
func Notify(event string, reason string) {
	payload := map[string]any{
		"event":    event, // "online" | "heartbeat" | "offline"
		"uptime":   int(time.Since(startTime).Seconds()),
		"memoryMB": memoryMB(),
		"version":  AppVersion,
	}
	if reason != "" {
		payload["reason"] = reason
	}
	bodyBytes, _ := json.Marshal(payload)
	body := string(bodyBytes)
	ts := strconv.FormatInt(time.Now().UnixMilli(), 10)
	req, err := http.NewRequest("POST", HeimdallURL+"/api/v1/ping/"+HeimdallKey, bytes.NewBuffer(bodyBytes))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Heimdall-Timestamp", ts)
	req.Header.Set("X-Heimdall-Signature", SignPayload(ts, body))
	client := &http.Client{Timeout: 3 * time.Second}
	_, _ = client.Do(req)
}

// (b) Reverse-Ping /health Receiver
func HealthHandler(w http.ResponseWriter, r *http.Request) {
	if !VerifyHeimdallRequest(r, "") {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(\`{"status":"unauthorized"}\`))
		return
	}
	bodyBytes, _ := json.Marshal(map[string]any{
		"status":   "healthy",
		"uptime":   int(time.Since(startTime).Seconds()),
		"memoryMB": memoryMB(),
		"version":  AppVersion,
		"checks":   map[string]string{"process": "ok"},
	})
	ts := strconv.FormatInt(time.Now().UnixMilli(), 10)
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Heimdall-Timestamp", ts)
	w.Header().Set("X-Heimdall-Response-Signature", SignPayload(ts, string(bodyBytes)))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(bodyBytes)
}

func Start() {
	Notify("online", "")
	ticker := time.NewTicker(60 * time.Second)
	go func() {
		for range ticker.C {
			Notify("heartbeat", "")
		}
	}()
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)
	go func() {
		sig := <-sigChan
		Notify("offline", "Graceful shutdown ("+sig.String()+")")
		os.Exit(0)
	}()
}

// In main.go:
// http.HandleFunc("/health", heimdall.HealthHandler)
// heimdall.Start()`;

  const rustSnippet = `// Drop-in file: src/heimdall.rs
// Lightweight async sentinel using Reqwest & Tokio

use std::time::Instant;

const HEIMDALL_URL: &str = "${originUrl}";
const HEIMDALL_KEY: &str = "${apiKey}";

pub async fn notify_heimdall(event: &str, uptime_secs: u64, reason: Option<&str>) {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(3))
        .build()
        .unwrap_or_default();

    let mut payload = serde_json::json!({
        "event": event, // "online" | "heartbeat" | "offline"
        "uptime": uptime_secs,
    });
    if let Some(r) = reason {
        payload["reason"] = serde_json::json!(r);
    }

    let url = format!("{}/api/v1/ping/{}", HEIMDALL_URL, HEIMDALL_KEY);
    let _ = client.post(&url).json(&payload).send().await;
}

pub fn spawn_sentinel() {
    tokio::spawn(async {
        let start = Instant::now();
        notify_heimdall("online", 0, None).await;
        let mut interval = tokio::time::interval(tokio::time::Duration::from_secs(60));
        loop {
            interval.tick().await;
            notify_heimdall("heartbeat", start.elapsed().as_secs(), None).await;
        }
    });
}

// In main():
// heimdall::spawn_sentinel();`;

  const phpSnippet = `<?php
// Drop-in sentinel function: heimdall.php
// Native cURL - Zero composer packages needed

function notify_heimdall(string $event, ?string $reason = null): void {
    $url = "${originUrl}/api/v1/ping/${apiKey}";
    $payload = [
        'event' => $event, // "online" | "heartbeat" | "offline"
        'uptime' => (int)shell_exec('cat /proc/uptime 2>/dev/null') ?: 0,
        'timestamp' => gmdate('Y-m-d\\TH:i:s\\Z'),
    ];
    if ($reason) {
        $payload['reason'] = $reason;
    }

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_TIMEOUT_MS => 3000,
        CURLOPT_RETURNTRANSFER => true,
    ]);
    curl_exec($ch);
    curl_close($ch);
}

// In Laravel (app/Providers/AppServiceProvider.php boot):
// notify_heimdall('online');
//
// In Console Kernel / Scheduled Task:
// notify_heimdall('heartbeat');`;

  const nextjsSnippet = `// app/api/health/route.ts (Next.js 13+ App Router — Bidirectional Health Kit)
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const HEIMDALL_URL = "${originUrl}";
const HEIMDALL_KEY = "${apiKey}";
const STRICT_HMAC = ${isStrictMode ? "true" : "false"}; // ${isStrictMode ? "Strict HMAC-SHA256 Signed" : "Standard (Unsigned OK)"}
const APP_VERSION = process.env.APP_VERSION || "1.0.0";
const MAX_SKEW_MS = 5 * 60 * 1000;

function signPayload(timestamp: string, body: string): string {
  const digest = crypto
    .createHmac("sha256", HEIMDALL_KEY)
    .update(\`\${timestamp}.\${body}\`, "utf8")
    .digest("hex");
  return \`sha256=\${digest}\`;
}

function verifyHeimdallRequest(req: NextRequest): boolean {
  const ts = req.headers.get("x-heimdall-timestamp");
  const sig = req.headers.get("x-heimdall-signature");
  if (!ts || !sig) return !STRICT_HMAC;
  const parsed = Number(ts);
  if (!Number.isFinite(parsed) || parsed <= 0) return false;
  const tsMs = parsed < 1e12 ? parsed * 1000 : parsed;
  if (Math.abs(Date.now() - tsMs) > MAX_SKEW_MS) return false;
  const expected = Buffer.from(signPayload(ts, ""), "utf8");
  const provided = Buffer.from(sig.trim(), "utf8");
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

// (a) Signed non-blocking heartbeat push -> POST /api/v1/ping/:key
function pushSignedHeartbeat(event: "online" | "heartbeat" | "offline") {
  const body = JSON.stringify({
    event,
    uptime: Math.round(process.uptime?.() ?? 0),
    memoryMB: Math.round((process.memoryUsage?.().heapUsed ?? 0) / 1024 / 1024),
    version: APP_VERSION,
  });
  const ts = String(Date.now());
  fetch(\`\${HEIMDALL_URL}/api/v1/ping/\${HEIMDALL_KEY}\`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Heimdall-Timestamp": ts,
      "X-Heimdall-Signature": signPayload(ts, body),
    },
    body,
  }).catch(() => {});
}

// (b) Reverse-Ping /api/health Receiver
export async function GET(req: NextRequest) {
  if (!verifyHeimdallRequest(req)) {
    return NextResponse.json({ status: "unauthorized" }, { status: 401 });
  }
  pushSignedHeartbeat("heartbeat");

  const payload = JSON.stringify({
    status: "healthy",
    uptime: Math.round(process.uptime?.() ?? 0),
    memoryMB: Math.round((process.memoryUsage?.().heapUsed ?? 0) / 1024 / 1024),
    version: APP_VERSION,
    checks: { runtime: "ok" },
  });
  const ts = String(Date.now());
  return new NextResponse(payload, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "X-Heimdall-Timestamp": ts,
      "X-Heimdall-Response-Signature": signPayload(ts, payload),
    },
  });
}`;

  const curlSnippet = `# Bidirectional Health Kit (cURL + OpenSSL HMAC-SHA256)
# Mode: ${isStrictMode ? "Strict HMAC-SHA256 Signed" : "Standard (Unsigned OK)"}
HEIMDALL_URL="${originUrl}"
HEIMDALL_KEY="${apiKey}"

# (a) Signed Push Heartbeat -> POST /api/v1/ping/:key ("online" | "heartbeat" | "offline")
TS=$(date +%s%3N)
BODY='{"event":"online","uptime":120,"memoryMB":64,"version":"1.0.0"}'
SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$HEIMDALL_KEY" -hex | awk '{print $NF}')"

curl -s -X POST "$HEIMDALL_URL/api/v1/ping/$HEIMDALL_KEY" \\
  -H "Content-Type: application/json" \\
  -H "X-Heimdall-Timestamp: $TS" \\
  -H "X-Heimdall-Signature: $SIG" \\
  -d "$BODY"

# (b) Reverse-Ping /health Receiver Contract (simulate Heimdall probing your app)
PROBE_TS=$(date +%s%3N)
PROBE_SIG="sha256=$(printf '%s.' "$PROBE_TS" | openssl dgst -sha256 -hmac "$HEIMDALL_KEY" -hex | awk '{print $NF}')"

# Your /health endpoint should verify X-Heimdall-Signature + X-Heimdall-Timestamp
# and return JSON {"status":"healthy","uptime":120,"memoryMB":64,"version":"1.0.0","checks":{...}}
# with headers: X-Heimdall-Timestamp and X-Heimdall-Response-Signature (HMAC over "$RESP_TS.$RESP_BODY")
curl -i -s "https://your-app.example.com/health" \\
  -H "X-Heimdall-Timestamp: $PROBE_TS" \\
  -H "X-Heimdall-Signature: $PROBE_SIG"

# Tip: In Dockerfile HEALTHCHECK or crontab, run (a) with event="heartbeat".`;

  const supabaseSnippet = `// Supabase Database Connection & Monitoring Configuration
// Target Type: ${supabaseMode === "rest" ? "HTTP-Poll (REST API)" : "TCP Port Check (Connection Pooler)"}

${supabaseMode === "rest" ? `// Endpoint Monitored by Heimdall:
// URL: https://${supabaseProjectRef.trim() || "<project-ref>"}.supabase.co/rest/v1/
// Method: GET
// Headers:
//   apikey: ${supabaseAnonKey.trim() || "<SUPABASE_ANON_KEY>"}
// Expected Status: 200

// In your application, verify PostgREST or deep query:
app.get("/health/db", async (req, res) => {
  const start = performance.now();
  const { data, error } = await supabase.from("_health").select("count").limit(1);
  const latency = Math.round(performance.now() - start);
  
  if (error) {
    return res.status(503).json({ status: "database_error", error: error.message });
  }
  return res.json({ status: "healthy", db_latency_ms: latency });
});` : `// Native TCP Socket Probe Configured:
// Host: ${supabasePoolerHost.trim() || "aws-0-ap-south-1.pooler.supabase.com"}
// Port: ${supabasePort.trim() || "6543"}
// Protocol: Raw TCP Socket Handshake

// Heimdall verifies that the Supabase transaction pooler socket opens
// in under 4000ms. If the connection pool exhausts or AWS route drops,
// Heimdall immediately triggers the Mobile Sentinel siren.`}`;

  const activeSnippet =
    platform === "nodejs" ? nodeSnippet :
    platform === "python" ? pythonSnippet :
    platform === "go" ? goSnippet :
    platform === "rust" ? rustSnippet :
    platform === "php" ? phpSnippet :
    platform === "nextjs" ? nextjsSnippet :
    platform === "curl" ? curlSnippet : supabaseSnippet;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(activeSnippet);
    setCopiedCode(true);
    toast.success(`Copied ${platform.toUpperCase()} drop-in snippet!`);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyKey = () => {
    navigator.clipboard.writeText(apiKey);
    setCopiedKey(true);
    toast.success("Copied API key!");
    setTimeout(() => setCopiedKey(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/45 dark:bg-black/65 backdrop-blur-md overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-modal rounded-3xl w-full max-w-2xl my-auto max-h-[90vh] flex flex-col overflow-hidden relative animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-[var(--glass-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)] truncate">
                Two-Way Sentinel Sync &amp; SDK (Optional)
              </h2>
              <span className="text-xs text-[var(--text-muted)] block truncate">
                Drop-in lifecycle sync: startup, heartbeats &amp; graceful shutdowns
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="glass-pill w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="px-5 py-5 sm:px-6 overflow-y-auto flex-1 space-y-5">
          {/* Global Optional SDK Reminder Banner */}
          <div className="rounded-2xl border border-purple-500/25 bg-purple-500/10 p-3.5 flex items-start gap-3 text-xs text-[var(--text-secondary)]">
            <Radio className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-[var(--text-primary)] font-semibold">
                Zero code required for synthetic health:{" "}
              </strong>
              Heimdall monitors your endpoints automatically via outbound synthetic probes. Integrating this SDK into your application is 100% optional — use it if you want your backend server to report startup, send periodic heartbeats, or notify Heimdall during graceful restarts.
            </p>
          </div>

          {step === "configure" ? (
            <form onSubmit={handleCreateAndGetSnippet} className="space-y-5">
              {/* Step 1: Platform Presets */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-2">
                  <span className="glass-pill px-2 py-0.5 text-[10px] font-mono tabular-nums text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 bg-cyan-500/10">
                    1
                  </span>
                  <span>Select Platform / Database Architecture</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PLATFORMS.map((item) => {
                    const Icon = item.icon;
                    const isSelected = platform === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPlatform(item.id)}
                        className={`rounded-2xl p-3 border flex flex-col items-center justify-center gap-1 text-center transition ${
                          isSelected
                            ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-700 dark:text-cyan-300 shadow-sm"
                            : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-xs font-semibold">{item.label}</span>
                        <span className="text-[10px] text-[var(--text-muted)]">{item.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Target Project Details */}
              <div className="space-y-4 pt-4 border-t border-[var(--glass-border)]">
                <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-2">
                  <span className="glass-pill px-2 py-0.5 text-[10px] font-mono tabular-nums text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 bg-cyan-500/10">
                    2
                  </span>
                  <span>Configure Target Information</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Project Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Platform API Gateway"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="glass-input w-full px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Project Group / Tag
                    </label>
                    <input
                      type="text"
                      placeholder="Production, Campus Relay, KrishiSetu..."
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      className="glass-input w-full px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {availableGroups.map((tag) => (
                        <button
                          type="button"
                          key={tag}
                          onClick={() => setGroupName(tag)}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition ${
                            groupName === tag
                              ? "bg-cyan-500/15 border-cyan-500/45 text-cyan-700 dark:text-cyan-300"
                              : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {platform !== "supabase" ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] block">
                      Project Host URL (Heimdall probes this outbound)
                    </label>
                    <input
                      type="text"
                      placeholder="https://campusrelay.internal or http://localhost:4000"
                      value={endpoint}
                      onChange={(e) => setEndpoint(e.target.value)}
                      className="glass-input w-full px-3.5 py-2 text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                    />
                    <p className="text-[11px] text-[var(--text-muted)] pt-0.5">
                      Heimdall probes this URL every 60s while listening for inbound startup, heartbeat, and shutdown events.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSupabaseMode("rest")}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                          supabaseMode === "rest"
                            ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-700 dark:text-emerald-300"
                            : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        Mode 1: HTTPS REST API Probe
                      </button>
                      <button
                        type="button"
                        onClick={() => setSupabaseMode("tcp")}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                          supabaseMode === "tcp"
                            ? "bg-cyan-500/15 border-cyan-500/45 text-cyan-700 dark:text-cyan-300"
                            : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        Mode 2: TCP Pooler Socket (6543)
                      </button>
                    </div>

                    {supabaseMode === "rest" ? (
                      <div className="space-y-2.5">
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-[var(--text-secondary)] block">
                            Supabase Project Ref
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. xyzabcdefghijklmnopqrst"
                            value={supabaseProjectRef}
                            onChange={(e) => setSupabaseProjectRef(e.target.value)}
                            className="glass-input w-full px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-[var(--text-secondary)] block">
                            Anon Public API Key
                          </label>
                          <input
                            type="password"
                            placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                            value={supabaseAnonKey}
                            onChange={(e) => setSupabaseAnonKey(e.target.value)}
                            className="glass-input w-full px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="col-span-2 space-y-1">
                          <label className="text-xs font-medium text-[var(--text-secondary)] block">
                            Pooler Host
                          </label>
                          <input
                            type="text"
                            placeholder="aws-0-ap-south-1.pooler.supabase.com"
                            value={supabasePoolerHost}
                            onChange={(e) => setSupabasePoolerHost(e.target.value)}
                            className="glass-input w-full px-3 py-2 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-[var(--text-secondary)] block">
                            Port
                          </label>
                          <input
                            type="text"
                            value={supabasePort}
                            onChange={(e) => setSupabasePort(e.target.value)}
                            className="glass-input w-full px-3 py-2 text-xs font-mono tabular-nums text-[var(--text-primary)]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Health Check Security Mode Toggle */}
                <div className="space-y-2.5 pt-4 border-t border-[var(--glass-border)]">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-2">
                    <span className="glass-pill px-2 py-0.5 text-[10px] font-mono tabular-nums text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 bg-cyan-500/10">
                      3
                    </span>
                    <span>Health Check Verification Mode</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setHealthCheckMode("signed")}
                      className={`rounded-2xl p-3.5 border text-left transition ${
                        healthCheckMode === "signed"
                          ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-200 shadow-sm"
                          : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Strict HMAC-SHA256 Signed</span>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)] block mt-1 leading-snug">
                        Requires X-Heimdall-Signature &amp; X-Heimdall-Timestamp on inbound pings and reverse-ping /health responses.
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHealthCheckMode("standard")}
                      className={`rounded-2xl p-3.5 border text-left transition ${
                        healthCheckMode === "standard"
                          ? "bg-amber-500/15 border-amber-500/50 text-amber-800 dark:text-amber-200 shadow-sm"
                          : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>Standard (Unsigned OK)</span>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)] block mt-1 leading-snug">
                        Verifies signatures when provided; accepts unsigned legacy pings and /health responses.
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Action */}
              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto btn-cyan rounded-full px-5 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 min-h-[40px]"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? "Generating…" : "Generate Key & Get SDK"}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Confirmation Banner */}
              <div className="rounded-2xl p-4 bg-emerald-500/12 border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--text-primary)] text-sm block truncate">
                      Target Registered: {generatedService?.name}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] block font-mono tabular-nums break-all">
                      API Key:{" "}
                      <code className="text-emerald-700 dark:text-emerald-300 font-semibold">
                        {apiKey}
                      </code>
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleCopyKey}
                  className="btn-secondary rounded-full px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 self-start sm:self-auto shrink-0"
                >
                  {copiedKey ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                  <span>{copiedKey ? "Copied" : "Copy Key"}</span>
                </button>
              </div>

              {/* Live Handshake Radar Beacon */}
              <div
                className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                  handshakeStatus === "connected"
                    ? "bg-emerald-500/10 border-emerald-500/40"
                    : "bg-[var(--glass-surface)] border-[var(--glass-border)]"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative flex h-3 w-3 shrink-0">
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        handshakeStatus === "connected" ? "bg-emerald-400" : "bg-cyan-400"
                      }`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-3 w-3 ${
                        handshakeStatus === "connected" ? "bg-emerald-500" : "bg-cyan-500"
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`font-semibold text-xs block ${
                        handshakeStatus === "connected"
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {handshakeStatus === "connected"
                        ? "Two-way handshake confirmed — live sync active"
                        : "Waiting for first inbound handshake…"}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] block mt-0.5 leading-snug">
                      {handshakeStatus === "connected" ? (
                        <span className="font-mono tabular-nums">
                          Uptime ~{liveMeta?.uptime || 0}s · Memory: {liveMeta?.memoryMB || 0}MB
                          {liveMeta?.version ? ` · v${liveMeta.version}` : ""}
                        </span>
                      ) : (
                        `Drop the ${isStrictMode ? "HMAC-signed " : ""}Bidirectional Health Kit into your project and start your app to establish two-way sync.`
                      )}
                    </span>
                  </div>
                </div>

                {handshakeStatus === "connected" && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {liveMeta?.verified === true ? (
                      <span className="rounded-full px-2.5 py-1 bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px] flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        HMAC-Verified
                      </span>
                    ) : (
                      <span className="rounded-full px-2.5 py-1 bg-amber-500/15 border border-amber-500/40 text-amber-800 dark:text-amber-300 font-semibold text-[11px] flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Unsigned
                      </span>
                    )}
                    <span className="rounded-full px-2.5 py-1 bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]">
                      Nominal
                    </span>
                  </div>
                )}
              </div>

              {/* Multi-Language Selector Tabs */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Language / Runtime
                  </span>
                  <button
                    onClick={handleCopyCode}
                    className="btn-secondary rounded-full px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 text-cyan-700 dark:text-cyan-300"
                  >
                    {copiedCode ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedCode ? "Copied" : "Copy Code"}</span>
                  </button>
                </div>

                {/* Horizontal scrolling tab bar for 8 languages */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {PLATFORMS.map((item) => {
                    const isSelected = platform === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPlatform(item.id)}
                        className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap border transition ${
                          isSelected
                            ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-700 dark:text-cyan-300"
                            : "bg-[var(--glass-surface)] border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative">
                  <pre className="rounded-2xl p-4 bg-slate-950/90 border border-white/10 text-[11px] text-slate-100 font-mono overflow-x-auto max-h-60 leading-relaxed shadow-inner">
                    <code>{activeSnippet}</code>
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Action Footer */}
        <div className="px-5 py-4 sm:px-6 border-t border-[var(--glass-border)] bg-[var(--glass-surface)] backdrop-blur-xl shrink-0 flex items-center justify-between gap-3">
          {step === "snippet" ? (
            <button
              type="button"
              onClick={() => setStep("configure")}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            >
              &larr; Configure another target
            </button>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              Ready to generate API key
            </span>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary rounded-full px-4 py-2 text-xs font-medium min-h-[38px]"
            >
              Close
            </button>
            {step === "snippet" && (
              <button
                type="button"
                onClick={onClose}
                className="btn-primary rounded-full px-5 py-2 text-xs font-semibold min-h-[38px]"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
