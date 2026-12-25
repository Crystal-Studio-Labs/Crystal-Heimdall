<div align="center">

<a href="https://crystal-heimdall.vercel.app">
  <img src="client/public/icon-192.png" alt="Crystal Heimdall Logo" width="96" height="96" />
</a>

# Crystal Heimdall

**Autonomous Uptime Monitoring, Signed Two-Way Health Checks & Real-Time Status Platform.**  
Built by **[Crystal Studio Labs](https://github.com/Crystal-Studio-Labs)** with **React 18**, **TypeScript**, **Express**, **Turso (LibSQL)**, **W3C Web Push**, and **Apple Liquid Frost Glass**.

<p>
  <a href="https://crystal-heimdall.vercel.app">🌐 Live Status</a> •
  <a href="https://crystal-studio-labs.github.io/Crystal-Heimdall/">🏛️ Showcase</a> •
  <a href="#-key-capabilities">✨ Features</a> •
  <a href="#-architecture">⚙️ Architecture</a> •
  <a href="#-quick-start">🚀 Quick Start</a> •
  <a href="#-documentation-index">📚 Docs</a>
</p>

<!-- Core Tech Stack -->
[![React 18](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![Turso LibSQL](https://img.shields.io/badge/Turso-LibSQL-4FF8D2?style=for-the-badge&logo=sqlite&logoColor=black)](https://turso.tech)
[![Vercel](https://img.shields.io/badge/Vercel-Serverless-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://crystal-heimdall.vercel.app)

<!-- Project Health & Verification Metadata -->
[![Live Status](https://img.shields.io/badge/Status-LIVE%20PRODUCTION-10b981?style=for-the-badge&logo=statuspage&logoColor=white)](https://crystal-heimdall.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/Crystal-Studio-Labs/Crystal-Heimdall/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall/actions/workflows/ci.yml)
[![Smoke Suite](https://img.shields.io/badge/Smoke-39%20%2F%2039%20PASS-10b981?style=for-the-badge&logo=vitest&logoColor=white)](./test-smoke.mjs)
[![Pentest](https://img.shields.io/badge/Pentest-44%20%2F%2044%20HARDENED-06b6d4?style=for-the-badge&logo=shieldsdotio&logoColor=white)](./test-pentest.mjs)
[![License](https://img.shields.io/badge/License-MIT-34d399?style=for-the-badge)](./LICENSE)
[![Stars](https://img.shields.io/github/stars/Crystal-Studio-Labs/Crystal-Heimdall?style=for-the-badge&color=FFD700&logo=star)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall/stargazers)
[![Forks](https://img.shields.io/github/forks/Crystal-Studio-Labs/Crystal-Heimdall?style=for-the-badge&color=E91E63&logo=git)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall/network/members)
[![Last Commit](https://img.shields.io/github/last-commit/Crystal-Studio-Labs/Crystal-Heimdall?style=for-the-badge&color=10b981&logo=git)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall/commits/main)

<br />

<img src="https://count.getloli.com/@Crystal-Heimdall?theme=3d-num&darkmode=1" alt="Crystal Heimdall Visitor Counter" />

</div>

---

> [!TIP]
> **Self-Hosted Observability — Zero Third-Party Telemetry Bloat**  
> Crystal Heimdall runs cleanly on **Vercel Serverless + Turso LibSQL** or **Docker / Fly.io / Render** with **fail-closed secrets**, **zero master passwords** (2FA-only RFC 6238 TOTP), and optional **HMAC-SHA256 signed two-way health checks**.

---

## 🖼️ Preview Gallery

<table align="center">
  <thead>
    <tr>
      <th width="72%">3D Liquid Glass Social Card (<code>1200×630</code>)</th>
      <th width="28%">iOS / PWA Splash Screen</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center" valign="middle">
        <img src="client/public/og-image.jpg" alt="Crystal Heimdall 3D Liquid Glass OG Card" width="100%" />
      </td>
      <td align="center" valign="middle">
        <img src="client/public/splash-screen.png" alt="Crystal Heimdall Splash Screen from Crystal Studio Labs" width="190" />
      </td>
    </tr>
  </tbody>
</table>

---

## 🌐 Live Deployments & Feeds

| Surface | URL | Description |
| :--- | :--- | :--- |
| **Production Status App** | [crystal-heimdall.vercel.app](https://crystal-heimdall.vercel.app) | Public status board, service diagnostics & 2FA operator deck |
| **Public Showcase** | [crystal-studio-labs.github.io/Crystal-Heimdall](https://crystal-studio-labs.github.io/Crystal-Heimdall/) | Standalone OLED Liquid Frost Glass showcase site (`docs/`) |
| **Telemetry JSON API** | [`/api/v1/status`](https://crystal-heimdall.vercel.app/api/v1/status) | Live fleet health, uptime SLA & grouped public monitors |
| **Incident RSS 2.0 Feed** | [`/api/v1/rss`](https://crystal-heimdall.vercel.app/api/v1/rss) | XML syndication for RSS readers, Slack & Discord feeds |
| **Fleet SVG Badge** | [`/api/v1/badges/fleet/status.svg`](https://crystal-heimdall.vercel.app/api/v1/badges/fleet/status.svg) | Embeddable live shield (`flat`, `flat-square`, `pill`, `pulse=true`) |
| **AI Discovery (`llms.txt`)** | [`/llms.txt`](https://crystal-heimdall.vercel.app/llms.txt) | Structured facts & endpoints for AEO/GEO search engines |

---

## ✨ Key Capabilities

| Area | Capabilities Included |
| :--- | :--- |
| **Synthetic Health Probing** | HTTP/HTTPS polling with expected status codes & keyword assertions, raw TCP socket checks (`5432`, `6543`, `6379`), TLS/SSL expiry inspection, and dead-man's cron heartbeats. |
| **Signed Bidirectional Health Kit** | Zero-dependency HMAC-SHA256 sync (`server/signature.ts`, ±5-min replay window) across **Node.js, Next.js, Python, Go, and cURL**: push signed `online`/`heartbeat`/`offline` updates to `/api/v1/ping/:key` *and* verify signed `/health` reverse-pings from Heimdall. |
| **Serverless Security** | Hybrid in-memory + Turso `rate_limit_buckets` limiting, split CORS (`*` public read/ingest, `ALLOWED_ORIGINS` + same-origin for auth/admin), strict `Content-Security-Policy` (`script-src 'self'`, zero inline scripts), fail-closed `JWT_SECRET`/`ENCRYPTION_KEY`, and `x-vercel-cron` gated on Vercel runtime. |
| **2FA-Only Operator Gate** | Zero master passwords and zero third-party OAuth dependencies — 6-cell segmented frosted OTP login using RFC 6238 TOTP from your paired authenticator app (`000000` strictly rejected). |
| **Alerts & Web Push** | Closed-browser **W3C Web Push (RFC 8292 VAPID)** with AES-256-GCM encrypted keys, Discord/Telegram/generic webhooks, transactional email alerts, 15-min deduplication window, and synthesized Web Audio siren alarms. |
| **Liquid Frost Glass UI** | True **OLED black (`#000000`)** smoked glass with a pure-CSS pulsating monochrome **Plasma** backdrop (`prefers-reduced-motion` safe), plus a crisp **Light Frost Glass** toggle (`#eef2f8`). SF/Inter sans UI + `JetBrains Mono` (`tabular-nums`) for telemetry. |
| **Performance & PWA** | Route-level `React.lazy` + `Suspense` code splitting (`~259 KB` initial bundle, down 74%), Edge CDN caching (`s-maxage=10`), instant `localStorage` first paint, 3D shield icons (`?v=9`), and CSP-clean Service Worker in `client/src/main.tsx`. |
| **Analytics & Postmortems** | Hourly P95 latency heatmap (`LatencyHeatmap.tsx`), peak-preserving smoothed SVG latency charts, multi-window SLAs (`24h` / `7d` / `30d`), MTTR metrics, and automated Markdown RCA postmortem export. |

---

## ⚙️ Architecture

```mermaid
flowchart TD
    subgraph Targets["Target Workloads & Projects"]
        HTTP["HTTP/HTTPS Services"]
        TCP["TCP / Postgres / Redis Ports"]
        PUSH["Signed Push Heartbeats\n(POST /api/v1/ping/:key)"]
        CRASH["Crash Telemetry Sink\n(POST /api/v1/telemetry/errors)"]
    end

    subgraph Core["Crystal Heimdall Core (Vercel / Node)"]
        RL["Hybrid Rate Limiter\n(Memory + Turso Buckets)"]
        SIG["HMAC-SHA256 Verifier\n(server/signature.ts)"]
        POLLER["Synthetic Poller & SSL Inspector\n(server/poller.ts)"]
        DEDUP["15m Deduplication Window"]
        DB[("Turso LibSQL Edge DB")]
        WP["RFC 8292 Web Push & Webhooks"]
    end

    subgraph Clients["Web App, PWA & Showcase"]
        UI["React 18 Code-Split SPA\n(OLED Liquid Frost Glass + Plasma)"]
        DOCS["GitHub Pages Showcase\n(docs/index.html)"]
        SW["CSP-Clean Service Worker\n(client/src/main.tsx)"]
    end

    PUSH --> RL --> SIG --> DB
    CRASH --> RL --> DEDUP --> DB
    POLLER --> HTTP
    POLLER --> TCP
    POLLER --> SIG
    POLLER --> DEDUP
    DB --> WP --> SW
    DB --> UI
    DB --> DOCS
```

---

## 🚀 Quick Start

```bash
# 1. Clone repository
git clone https://github.com/Crystal-Studio-Labs/Crystal-Heimdall.git
cd Crystal-Heimdall

# 2. Install dependencies
npm ci

# 3. Configure environment
cp .env.example .env

# 4. Build client and server bundles
npm run build

# 5. Run development server with hot-reload (Port 3030)
npm run dev
```

### Verification Suites (matches [GitHub Actions CI](./.github/workflows/ci.yml))
```bash
# TypeScript strict check
npx tsc --noEmit -p client/tsconfig.json

# 39 Subsystem smoke tests (isolated temp SQLite DB)
TURSO_DATABASE_URL="file:/tmp/heimdall-smoke.db" \
JWT_SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')" \
npm test

# 44 Security & penetration tests (isolated temp SQLite DB)
TURSO_DATABASE_URL="file:/tmp/heimdall-pentest.db" \
JWT_SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')" \
npm run test:pentest
```

---

## 📁 Project Structure

```text
Crystal-Heimdall/
├── .github/workflows/      # ci.yml (Build, Smoke, Pentest) & poller.yml
├── api/                    # Vercel serverless Express entry adapter
├── client/
│   ├── index.html          # SEO/GEO/AEO metadata, JSON-LD @graph & OG tags
│   ├── public/             # 3D Liquid Glass icons (?v=9), og-image.jpg, splash-screen.png, llms.txt, sw.js
│   └── src/                # React 18 code-split SPA (OLED Liquid Frost Glass + Plasma)
├── server/
│   ├── app.ts              # Express app, split CORS, CSP, signed /ping & cron routes
│   ├── db.ts               # Turso LibSQL schema + fast-path cold-start bootstrap
│   ├── poller.ts           # Signed HTTP/TCP/SSL probing & dead-man overdue detection
│   ├── rateLimiter.ts      # Hybrid memory + Turso sliding-window limiter
│   ├── signature.ts        # HMAC-SHA256 signing & replay-safe verification
│   └── routes/             # auth, services, status, incidents, badges, push, analytics, etc.
├── docs/                   # Standalone GitHub Pages showcase (synced OLED Liquid Glass + 3D assets)
├── scripts/                # Turso migration & Vercel verification scripts
├── test-smoke.mjs          # 39-test subsystem smoke suite
├── test-pentest.mjs        # 44-check automated penetration test suite
└── vercel.json             # Headers, rewrites, redirects & Vercel cron config
```

---

## 📚 Documentation Index

| Document | Description |
| :--- | :--- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System topology, database schema, and Apple Liquid Frost Glass design system. |
| [API.md](./API.md) | REST API reference, signed bidirectional Health Kit headers, and Web Push routes. |
| [SECURITY.md](./SECURITY.md) | 2FA-only TOTP access model, fail-closed secrets, CSP, split CORS, and threat matrix. |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Vercel, GitHub Pages, Docker, Fly.io, and Render deployment runbook. |
| [DECISIONS.md](./DECISIONS.md) | Architecture Decision Records (`ADR-001` – `ADR-023`). |
| [FLOW.md](./FLOW.md) | End-to-end execution flow across probing, push, auth, and showcase streaming. |
| [SITEMAP.md](./SITEMAP.md) | Public/private route catalog, `robots.txt`, and `llms.txt` AEO/GEO index. |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Design guidelines, branching workflow, and CI verification commands. |

---

## ⭐ Star History

<div align="center">
  <a href="https://www.star-history.com/#Crystal-Studio-Labs/Crystal-Heimdall&Date">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=Crystal-Studio-Labs/Crystal-Heimdall&type=Date&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=Crystal-Studio-Labs/Crystal-Heimdall&type=Date" />
      <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=Crystal-Studio-Labs/Crystal-Heimdall&type=Date" />
    </picture>
  </a>
</div>

---

<div align="center">
  <p><strong>© 2026 <a href="https://github.com/Crystal-Studio-Labs">Crystal Studio Labs</a></strong> • Built by <a href="https://github.com/SahooShuvranshu">Shuvransu Sekhar Sahoo</a></p>
  <p>
    <a href="LICENSE">MIT License</a> •
    <a href="CONTRIBUTING.md">Contributing</a> •
    <a href="SECURITY.md">Security Policy</a> •
    <a href="https://crystal-studio-labs.github.io/Crystal-Heimdall/">Showcase</a> •
    <a href="https://crystal-heimdall.vercel.app">Live Status</a> •
    <a href="https://crystal-heimdall.vercel.app/api/v1/rss">RSS Feed</a>
  </p>
</div>
