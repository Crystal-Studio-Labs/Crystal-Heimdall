# 🏛️ Crystal Heimdall — Architecture & System Design

<div align="center">

[![Vercel Deployment](https://img.shields.io/badge/Vercel-LIVE%20PRODUCTION-000000?style=for-the-badge&logo=vercel&logoColor=white&labelColor=000000)](https://crystal-heimdall.vercel.app)
[![Architecture Spec](https://img.shields.io/badge/Architecture-LIQUID%20GLASS%20SENTINEL-10b981?style=for-the-badge&logo=diagramsdotnet&logoColor=10b981&labelColor=000000)](https://crystal-heimdall.vercel.app)
[![Database](https://img.shields.io/badge/Database-TURSO%20LIBSQL%20EDGE-000?style=for-the-badge&logo=sqlite&logoColor=34d399&labelColor=000000)](https://turso.tech)
[![Push Spec](https://img.shields.io/badge/Push%20Protocol-W3C%20RFC%208292-f59e0b?style=for-the-badge&logo=pwa&logoColor=f59e0b&labelColor=000000)](https://datatracker.ietf.org/doc/html/rfc8292)
[![Cryptography](https://img.shields.io/badge/Cipher-AES--256--GCM-06b6d4?style=for-the-badge&labelColor=000000)](./SECURITY.md)

</div>

> **🔒 DEFENSE-GRADE OBSERVABILITY APPARATUS // CRYSTAL STUDIO LABS**  
> *Architectural reference and subsystem topology for Crystal Studio Labs internal engineering.*

---

## 1. System Topology Overview

Crystal Heimdall serves as the central reliability sentinel for all internal microservices, workers, databases, APIs, and batch cron tasks across Crystal Studio Labs.

```mermaid
graph TD
    subgraph Target Workloads [Target Microservices & Daemons]
        AuthSvc[Crystal Auth Gateway] -->|Passive Sentry Telemetry| Sink[POST /api/v1/telemetry/errors]
        ApiSvc[Crystal Studio Labs API] -->|Active Synthetic Probing| Poller[Synthetic Poller Loop]
        CronSvc[Nightly Backup Cron] -->|Dead-Man Heartbeat| Heartbeat[POST /api/v1/ping/:key]
        PgPooler[Postgres Pooler 6543] -->|Raw TCP Socket Check| TCPProbe[Direct TCP Socket Prober]
    end

    subgraph Core Engine [Crystal Heimdall Core Sentinel]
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
        DB --> Showcase[GitHub Pages Showcase Site]
    end
```

---

## 2. Core Subsystems

### A. Dual-Engine Observability Matrix
1. **Active Synthetic HTTP/HTTPS Prober:**
   * Periodically checks endpoint availability (configurable 10s–300s).
   * Measures precise DNS, TCP, and TLS round-trip latencies.
   * Compares HTTP status codes against accepted response lists (e.g., `200, 201, 204`).
   * Evaluates custom response body assertion keywords to catch soft errors.
2. **Inverted "Dead-Man's Snitch" Cron Poller:**
   * For background batch tasks and nightly database backups that cannot be directly queried.
   * Expects pings at specified intervals. Triggers an incident if the heartbeat is overdue.

### B. Closed-Browser W3C Web Push Engine (RFC 8292 VAPID)
* Dispatches push notifications to on-call mobile and desktop operating systems even when browser tabs are completely closed.
* Built-in auto-generating RFC 8292 VAPID keypair manager with AES-256-GCM encrypted persistence in `operator_auth`.
* Connects directly to Google FCM, Apple Push Notification service (APNs), and Mozilla Push services without third-party push brokers.
* Self-healing subscriber pool that automatically cleans up `410 Gone` and `404 Not Found` subscriptions upon dispatch.

### C. Passive Crash Sentinel & Telemetry Sink
* Compatible with standard error loggers and Sentry-style clients (`POST /api/v1/telemetry/errors`).
* Automatically extracts stack traces, normalizes error signatures, generates automated fingerprints, and tracks occurrence counts without third-party cloud data leakage.

### D. 15-Minute Sliding Window Deduplication
* Prevents alert storms during cascading service outages.
* Groups recurring failures under an existing incident record within a 15-minute window while silently incrementing event counters.

### E. Native TCP Socket & TLS/SSL Peer Certificate Prober
* Probes raw TCP ports using non-blocking Node.js `net.Socket` connections with strict timeout enforcement.
* Performs deep TLS handshakes via `tls.connect` to inspect remote peer X.509 certificates and calculate actual days remaining to expiry without depending on external SSL APIs.

### F. Dynamic SVG Status Shields & Public RSS Syndicate
* Generates pixel-crisp, Shields.io-compatible SVG status shields directly from server memory (`/api/v1/badge/:id.svg`) supporting `flat`, `flat-square`, and `pill` styles with optional pulsating radar beacons.
* Syndicates public incident updates via standard RSS 2.0 XML (`/api/v1/rss`) for external feed readers, Slack RSS integrations, and enterprise dashboard feeds.

### G. Mobile Sentinel & Lockscreen Audio Pipeline
* Combines PWA Service Worker push notifications (`ServiceWorkerRegistration.showNotification()`), multi-pulse tactile vibration, and continuous looping Web Audio klaxons.
* Uses the W3C `navigator.mediaSession` standard to preserve audio playback priority across mobile lock screens, alongside Screen Wake Lock API (`navigator.wakeLock`) support.

### H. Role-Based Navigation & Strict Access Control
* **Public Tier:** Unauthenticated visitors only see public status monitors, 30-day uptime bars, incident postmortems, and an `[ OPERATOR LOGIN ]` action.
* **Operator Tier:** Privileged navigation tabs (`[01] DASHBOARD`, `[02] ANALYTICS`, `[03] SETTINGS`, `[04] INCIDENTS`, `[05] DOCS`) are strictly hidden behind HMAC-SHA256 authenticated sessions.

---

## 3. Database Schema (Turso LibSQL Edge / SQLite)

The embedded LibSQL database stores configuration and state across optimized tables with composite performance indexing:

1. **`services`**: Monitored endpoints, check types (`http-poll`, `tcp-socket`, `heartbeat`), poll intervals, port numbers, keyword assertions, status (`healthy`, `degraded`, `critical`, `maintenance`), project tags (`group_name`), isolated API keys, `health_check_mode` (`standard` | `signed`), `last_verified_at`, and `last_health_payload`.
2. **`incidents`**: Identified outages, severity (`info`, `warning`, `critical`), triage state (`investigating`, `acknowledged`, `resolved`), and resolution timestamps.
3. **`incident_updates`**: Chronological multi-stage operational updates (`investigating`, `identified`, `monitoring`, `resolved`) with composite index `idx_incident_updates_inc_time`.
4. **`telemetry_points`**: Time-series log of all synthetic probes and response times for SLA graphing, backed by composite index `idx_telemetry_svc_time (service_id, recorded_at)`.
5. **`status_settings`**: Configurable branding, announcement banners, SLA toggles, and engine tuning.
6. **`error_issues`**: Passive crash reports with stack traces, environment tags, and triage status.
7. **`subscribers`**: Email, webhook, and W3C Web Push push endpoints with AES-256-GCM encrypted persistence.
8. **`operator_auth`**: RFC 8292 VAPID keypairs and operator authentication records encrypted at rest.
9. **`rate_limit_buckets`**: Distributed sliding-window counters shared across Vercel serverless instances for `/api/v1/auth` and `/api/v1/ping/:key`.

---

## 4. Apple Liquid Frost Glass & OLED Plasma Design System

The web interface (`client/src/`) and standalone GitHub Pages showcase (`docs/index.html`) share a unified **Apple Liquid Frost Glass** design language:
* **Dark Liquid Glass (default):** True OLED black canvas (`#000000`), neutral smoked glass surfaces (`rgba(20, 20, 22, 0.58)` / `rgba(14, 14, 16, 0.84)`), `backdrop-filter: blur(22px) saturate(180%)`, 1px specular top-edge highlights (`inset 0 1px 0 rgba(255, 255, 255, 0.18)`), and a pure-CSS flowing monochrome **Plasma** backdrop (`.liquid-plasma` counter-rotating conic ribbons + `plasmaPulse`, zero WebGL/JS bloat, honors `prefers-reduced-motion`).
* **Light Frost Glass toggle:** Crisp `#eef2f8` pearl canvas, frosted white translucent cards (`rgba(255, 255, 255, 0.68)`), and WCAG AA foreground tokens (`#0f172a` / `#334155` / `#475569`). Powered by Tailwind `darkMode: "class"` (loaded from root `tailwind.config.js` via `client/postcss.config.js`).
* **Geometry:** Generous rounded corners (`20px` cards, `24px` panels, `28px` modals, `9999px` capsule pills and floating navigation).
* **Typography:** Apple SF / `Inter` sans-serif for UI copy and headings; `JetBrains Mono` (`tabular-nums`) strictly for telemetry numbers, latency, uptime %, timestamps, API keys, and code blocks.
* **Bundle & CSP Hygiene:** Route-level `React.lazy` + `Suspense` keeps the initial JS bundle ~259 KB (~78 KB gzipped); Service Worker registration runs cleanly in `client/src/main.tsx` with zero inline `<script>` tags.
* **Typography:** `Space Grotesk` for display headings and `Space Mono` / `JetBrains Mono` for all diagnostic meters, badges, and telemetry logs.
