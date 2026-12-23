# ⚡ CRYSTAL HEIMDALL // Autonomous Reliability Sentinel

![Crystal Heimdall Banner](./client/public/banner.svg)

<div align="center">

[![Vercel Deployment](https://img.shields.io/badge/Vercel-LIVE%20PRODUCTION-000000?style=for-the-badge&logo=vercel&logoColor=white&labelColor=070a0f)](https://crystal-heimdall.vercel.app)
[![Showcase Site](https://img.shields.io/badge/Showcase-GITHUB%20PAGES-10b981?style=for-the-badge&logo=githubpages&logoColor=white&labelColor=070a0f)](https://crystal-studio-labs.github.io/Crystal-Heimdall/)
[![Poller CI](https://img.shields.io/github/actions/workflow/status/Crystal-Studio-Labs/Crystal-Heimdall/poller.yml?branch=main&label=Poller%20CI&logo=github&style=for-the-badge&color=10b981&labelColor=070a0f)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall/actions)
[![Smoke Test Suite](https://img.shields.io/badge/Smoke%20Suite-39%20%2F%2039%20PASSING-10b981?style=for-the-badge&logo=vitest&logoColor=10b981&labelColor=070a0f)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall/blob/main/test-smoke.mjs)
[![Pentest Hardened](https://img.shields.io/badge/Pentest-44%20%2F%2044%20HARDENED-06b6d4?style=for-the-badge&logo=shieldsdotio&logoColor=06b6d4&labelColor=070a0f)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall/blob/main/test-pentest.mjs)
[![Signed Health Kit](https://img.shields.io/badge/Health%20Kit-HMAC--SHA256%20TWO--WAY-10b981?style=for-the-badge&logo=lock&logoColor=10b981&labelColor=070a0f)](./API.md#4-inbound-telemetry--signed-bidirectional-health-kit)

[![Web Push](https://img.shields.io/badge/Web%20Push-RFC%208292%20VAPID-f59e0b?style=for-the-badge&logo=pwa&logoColor=f59e0b&labelColor=070a0f)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall#closed-browser-w3c-web-push-notifications)
[![2FA Security](https://img.shields.io/badge/2FA%20Auth-RFC%206238%20TOTP-10b981?style=for-the-badge&logo=auth0&logoColor=10b981&labelColor=070a0f)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall/blob/main/SECURITY.md)
[![Database](https://img.shields.io/badge/Database-TURSO%20LIBSQL-000?style=for-the-badge&logo=sqlite&logoColor=34d399&labelColor=070a0f)](https://turso.tech)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D%2018.0.0-339933?style=for-the-badge&logo=nodedotjs&logoColor=white&labelColor=070a0f)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white&labelColor=070a0f)](https://www.typescriptlang.org)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge&labelColor=070a0f)](./LICENSE)
[![Organization](https://img.shields.io/badge/Organization-Crystal%20Studio%20Labs-000000?style=for-the-badge&logo=crystal&logoColor=06b6d4&labelColor=070a0f)](https://github.com/Crystal-Studio-Labs)

</div>

> **🔒 DEFENSE-GRADE OBSERVABILITY APPARATUS // CRYSTAL STUDIO LABS**  
> *Autonomous infrastructure reliability sentinel featuring HMAC-SHA256 signed bidirectional health checks, multi-protocol synthetic probing, hybrid Turso-backed serverless rate limiting, closed-browser W3C Web Push alerts (RFC 8292), and an RFC 6238 2FA-only operator command deck.*

---

## 🌐 Live Deployments & Portals

* **⚡ Production Status Hub (Vercel Serverless):** [https://crystal-heimdall.vercel.app](https://crystal-heimdall.vercel.app)
* **🏛️ Public Showcase Website (GitHub Pages):** [https://crystal-studio-labs.github.io/Crystal-Heimdall/](https://crystal-studio-labs.github.io/Crystal-Heimdall/)
* **📦 Official GitHub Repository:** [https://github.com/Crystal-Studio-Labs/Crystal-Heimdall](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall)
* **📡 Public JSON Telemetry API:** [https://crystal-heimdall.vercel.app/api/v1/status](https://crystal-heimdall.vercel.app/api/v1/status)
* **📢 Incident RSS 2.0 Feed:** [https://crystal-heimdall.vercel.app/api/v1/rss](https://crystal-heimdall.vercel.app/api/v1/rss)

---

## 🏛️ System Overview

**Crystal Heimdall 2.0** is the central reliability sentinel and telemetry platform engineered exclusively for **Crystal Studio Labs**. Built with an uncompromising **Industrial Brutalism** design system (`border-radius: 0px !important`), pitch-black `#070a0f` aesthetic, heavy mechanical shadows, and zero third-party telemetry bloat, Heimdall delivers continuous multi-protocol health monitoring, TLS certificate inspection, passive Sentry crash collection, two-way sentinel sync, and Web Audio emergency siren alarms.

```mermaid
graph TD
    subgraph Target Workloads [Target Microservices & Workers]
        AuthSvc[Crystal Auth Gateway] -->|Passive Sentry Telemetry| Sink[POST /api/v1/telemetry/errors]
        ApiSvc[Crystal Studio Labs API] -->|Active Synthetic Probing| Poller[Synthetic Poller Loop]
        CronSvc[Nightly Database Backup] -->|Dead-Man Heartbeat| Heartbeat[POST /api/v1/ping/:key]
        PgPooler[Postgres Pooler 6543] -->|Raw TCP Socket Check| TCPProbe[Direct TCP Socket Prober]
    end

    subgraph Core Engine [Crystal Heimdall Sentinel Core]
        Poller --> Dedup[15m Sliding Deduplication Window]
        Sink --> Dedup
        Heartbeat --> Dedup
        TCPProbe --> Dedup
        Dedup --> DB[(Turso LibSQL Edge Database)]
        DB --> WebPush[RFC 8292 VAPID Web Push Engine]
        DB --> Dispatcher[Discord & Telegram Conduits]
    end

    subgraph Client Surfaces [Client Surfaces & Dashboards]
        DB --> PublicUI[Public Status Page & 30-Day Strips]
        DB --> IncidentLedger[Incident Lifecycle Stepper]
        DB --> OperatorDeck[2FA Operator Command Console]
        DB --> PWAShell[Offline Service Worker PWA]
    end
```

---

## 🚀 Core Architectural Milestones & Capabilities

### 1. Dual-Engine Synthetic Health Probing (Zero Code Required)
* **Synthetic HTTP/HTTPS Prober:** Proactively pings remote targets on configurable 20s–300s intervals with custom headers, expected status codes (`200-299`), and assertion keyword matching.
* **Native TCP Socket Checker:** Directly probes raw TCP ports (PostgreSQL `5432`, Supabase Pooler `6543`, Redis `6379`, MySQL `3306`, SSH `22`) to detect connection pool exhaustion or routing failures in milliseconds.
* **TLS / SSL Certificate Inspection:** Automatically inspects TLS certificate chains, extracts days until expiration, and triggers advance warnings before certificates lapse.
* **Dead-Man's Cron Heartbeats:** Listens for inbound pings (`POST /api/v1/ping/:key`) from recurring cron jobs and background workers with configurable grace periods.
* **Passive Crash Sink (Sentry-Compatible):** Ingests runtime exceptions (`POST /api/v1/telemetry/errors`) with stack trace demangling, automated fingerprint grouping, and triage drawers.

### 2. Closed-Browser W3C Web Push Notifications (RFC 8292 VAPID)
* **Background Device Wakeup:** Dispatches push notifications directly to on-call mobile and desktop operating systems even when the browser application is completely closed.
* **Cryptographic VAPID Keypair Management:** Built-in auto-generating RFC 8292 keypair generator with AES-256-GCM encrypted persistence in the database.
* **Zero External Middlemen:** Connects directly to Google FCM, Apple Push Notification service (APNs), and Mozilla Push services without third-party subscriptions or tracking.
* **Self-Healing Subscription Pool:** Automatically purges expired (`410 Gone`, `404 Not Found`) push endpoints upon notification dispatch.

### 3. Signed Bidirectional Health Kit (HMAC-SHA256)
External application integration is 100% **optional** (synthetic health probing begins immediately without code changes). When two-way sync is enabled, Heimdall's **Connect Project** modal generates zero-dependency drop-in Health Kits featuring **both** directions authenticated with **HMAC-SHA256** (`X-Heimdall-Timestamp` + `X-Heimdall-Signature`, 5-minute replay-protection window):
* **Push Heartbeat Sender (Project → Heimdall):** Signed `online` / `heartbeat` / `offline` updates carrying `uptime`, `memoryMB`, `version`, and graceful `SIGTERM`/`SIGINT` shutdowns to `POST /api/v1/ping/:key`.
* **Reverse-Ping `/health` Receiver (Heimdall → Project):** Verifies Heimdall's signed probe and replies with signed JSON health metrics (`X-Heimdall-Response-Signature`).
* **Per-Service Verification Mode:** `standard` (accepts legacy unsigned pings flagged `verified: false`) or `signed` (strict HMAC enforcement, rejects unsigned/invalid requests with `401`).
* **Supported Runtimes:** Node.js / TypeScript, Next.js (App Router), Python (FastAPI / Flask), Go (`net/http`), Rust, PHP, cURL / Docker, and Supabase / PostgreSQL.

### 3.1. Serverless Security & Edge Reliability
* **Hybrid Distributed Rate Limiting:** Fast in-memory sliding window paired with Turso-backed `rate_limit_buckets` on sensitive routes (`/api/v1/auth` 30/min, `/api/v1/ping/:key` 120/min) and trusted proxy IP extraction.
* **Split CORS & CSP:** Public status, badge, RSS, and ping routes remain open (`*`); auth and admin routes enforce `ALLOWED_ORIGINS` + same-origin checks (`403` for disallowed foreign origins). Enforces `Content-Security-Policy` and drops legacy `X-XSS-Protection`.
* **Expanded Cold-Start Bypass:** Health and all badge route aliases bypass `initDb()` immediately; `ensureBidirectionalSchema()` runs idempotently once per cold start.
* **Hardened Cron Trigger:** `x-vercel-cron` is trusted only when `process.env.VERCEL` is set.

### 4. Simplified Status Page (Uptime Robot & Uptime Kuma Style)
* **Single High-Impact Status Hero:** Clean, bold status banner (`● ALL SYSTEMS OPERATIONAL` or `● ACTIVE SERVICE OUTAGE`) with overall 30-day fleet uptime percentage.
* **Active Incident Alert:** Prominently highlights ongoing incidents directly under the hero banner with real-time status updates.
* **Grouped Monitor Rows:** Monitors organized by environment tags (`[ Production ]`, `[ Campus Relay ]`, `[ KrishiSetu ]`), featuring embedded compact 30-day heartbeat strips with hover tooltips, response latency pills, and operational badges.
* **30-Day Historical Ledger:** Clean, transparent record of resolved incidents and maintenance windows.

### 5. Dynamic SVG Status Badges & RSS 2.0 Feed
* **Embeddable Markdown Badges:** Live SVG shields for READMEs and dashboards:
  * Overall Fleet: `GET /api/v1/badge/overall.svg`
  * Specific Target: `GET /api/v1/badge/:serviceId.svg`
  * Options: `?style=flat` or `?style=pill`, `?label=Uptime`
* **Public RSS 2.0 Incident Feed:** Standard XML feed at `/api/v1/rss` for RSS readers, Slack feeds, and automated notification bridges.

### 6. Mobile PWA & Lockscreen Emergency Siren
* **Progressive Web App:** Fully installable to iOS and Android home screens (`manifest.webmanifest`, service worker caching, and theme color `#070a0f`).
* **Multi-Oscillator Audio Klaxon:** Synthesized Web Audio klaxon alarm that immediately alerts on-call operators when a monitored target fails.
* **Responsive Viewport Ratios:** All modals constrained to `max-h-[90vh]` with fixed headers, internal scrollable bodies, collapsible advanced settings, and sticky action buttons.

---

## 🔒 Security Policy & Operator Access Model

### 1. Operator 2FA Enrollment (Zero Master Passwords)
Crystal Heimdall does not use master passwords or third-party OAuth. Operators log in via **RFC 6238 TOTP**:
* In production, each authorized engineer scans their provisioned TOTP QR code into an authenticator app (Google Authenticator, Ente Auth, 1Password).
* In local development or isolated staging environments, emergency code `000000` is accepted for rapid testing.
* **Zero Third-Party OAuth Downtime:** External identity provider outages will never lock you out of your monitoring apparatus.

### 2. Perimeter Access Segmentation
* **Public Tier:** The Status Page (`/`), Showcase (`/docs`), and Incident Ledger (`/incidents`) are publicly visible for transparency.
* **Operator Tier:** The Command Deck (`/dashboard*`) and administrative routes (`/api/v1/services*`) require signed, time-limited JWT tokens with HMAC-SHA256 verification.
* **Crawler Disallow:** Private operator endpoints are blocked from search engines via `robots.txt` and `<meta name="robots" content="noindex, nofollow" />`.

---

## 🧭 Routes & Access Directory

| Route | Classification | Description |
|---|---|---|
| [`/`](./client/src/pages/StatusPage.tsx) | **Public** | Simplified Uptime Robot/Kuma status board, grouped monitors, 30-day strips. |
| [`/overview`](./client/src/pages/LandingPage.tsx) | **Public** | Architectural showcase and telemetry platform capabilities. |
| [`/incidents`](./client/src/pages/IncidentsPage.tsx) | **Public** | Historical incident ledger with severity/status filters and MTTR metrics. |
| [`/incidents/:id`](./client/src/pages/IncidentDetailPage.tsx) | **Public** | Deep-dive postmortem and incident timeline breakdown. |
| [`/docs`](./client/src/pages/DocsPage.tsx) | **Public** | Developer API reference and client code snippets (Node, Python, Go, cURL). |
| [`/login`](./client/src/pages/LoginPage.tsx) | **Public** | 2FA-Only operator authentication gate (6-digit TOTP). |
| [`/dashboard`](./client/src/pages/DashboardPage.tsx) | **Operator** | Command deck, monitor cards, instant probe trigger, maintenance mode toggles. |
| [`/dashboard/analytics`](./client/src/pages/AnalyticsPage.tsx) | **Operator** | Multi-period availability table (24h, 7d, 30d) and latency distributions. |
| [`/dashboard/settings`](./client/src/pages/SettingsPage.tsx) | **Operator** | Engine settings, notification conduits, and database maintenance. |
| [`/api/v1/badge/:id.svg`](./server/routes/badges.ts) | **Public** | Real-time dynamic SVG availability shield for READMEs and web pages. |
| [`/api/v1/push/vapid-public-key`](./server/routes/push.ts) | **Public** | Retrieves application VAPID public key for browser push subscriptions. |
| [`/api/v1/push/subscribe`](./server/routes/push.ts) | **Public** | Registers W3C push notification device subscription endpoint. |
| [`/api/v1/rss`](./server/routes/status.ts) | **Public** | RSS 2.0 XML incident feed for subscribers, Slack, and Discord feeds. |
| [`/sitemap.xml`](./client/public/sitemap.xml) | **Public** | Search engine discovery sitemap with priorities and change frequencies. |
| [`/robots.txt`](./client/public/robots.txt) | **Public** | Web crawler indexation policies (allows public, disallows /dashboard). |

---

## 🛠️ Quick Start (Local Development)

```bash
# 1. Clone repository
git clone https://github.com/Crystal-Studio-Labs/Crystal-Heimdall.git
cd Crystal-Heimdall

# 2. Install dependencies (Drive D: cache enforced)
npm ci

# 3. Configure environment
cp .env.example .env

# 4. Build client and server bundles
npm run build

# 5. Launch test suite
node test-smoke.mjs
node test-pentest.mjs

# 6. Launch development server with hot-reload (Port 3030)
npm run dev
```

---

## 🧪 Comprehensive Verification Suite

Execute the dual automated verification suites:

### 1. Subsystem Smoke Test Suite (39 Tests)
```powershell
node test-smoke.mjs
```
Validates:
* **Asset & PWA Integrity:** Favicons, SVG/PNG icons, web manifest, service worker.
* **Public Status Contracts:** Health payload, 30-day heartbeat history, grouped monitors.
* **TCP Socket Prober:** Port resolution, connection timeouts, and state machines.
* **TLS Certificate Inspector:** SSL expiry calculation and alerting thresholds.
* **Drop-In Sentinel Handshake:** Inbound `POST /api/v1/ping/:key` telemetry ingestion.
* **W3C Web Push Notification Engine:** VAPID key retrieval, device registration, and push payload generation.
* **Dynamic Badges & RSS:** SVG shield generation and valid XML RSS 2.0 output.
* **Audio Klaxon & Notifications:** Alert triggers and rate limiting.

### 2. Security Penetration & Vulnerability Suite (44 Checks)
```bash
node test-pentest.mjs
```
Validates:
* **OWASP Injection Defense:** SQL injection on search endpoints, XSS payload neutralization.
* **Security Headers & CSP:** `Content-Security-Policy` enforced (`default-src 'self'`), legacy `X-XSS-Protection` removed, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
* **Cryptographic Hardening:** 2FA TOTP brute-force defense, timing-safe HMAC-SHA256 equality, AES-256-GCM cipher verification.
* **Rate Limiting & DoS:** Hybrid in-memory + Turso distributed sliding windows, payload size boundaries.
* **Access Control Integrity:** Split CORS enforcement, unauthorized operator route gating, bearer token isolation.

---

## 📄 License & Attribution

&copy; 2026 **Crystal Studio Labs**. Released under the [MIT License](./LICENSE).  
Lead System Architect & Maintainer: **Shuvransu Sekhar Sahoo**.
