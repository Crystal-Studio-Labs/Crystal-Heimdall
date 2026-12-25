# 🛠️ Contributing to Crystal Heimdall

<div align="center">

[![Contributing Guide](https://img.shields.io/badge/Contributing-GUIDELINES-10b981?style=for-the-badge&logo=github&logoColor=10b981&labelColor=000000)](https://github.com/Crystal-Studio-Labs/Crystal-Heimdall)
[![Code Style](https://img.shields.io/badge/Design-APPLE%20LIQUID%20GLASS-fafafa?style=for-the-badge&labelColor=000000)](./ARCHITECTURE.md)
[![Verification](https://img.shields.io/badge/Verification-39%20SMOKE%20%2B%2044%20PENTEST-f59e0b?style=for-the-badge&labelColor=000000)](./README.md)

</div>

> Thank you for contributing to **Crystal Heimdall 2.0**!  
> This document details standards, workflows, and quality requirements for engineers contributing to the Crystal Studio Labs reliability sentinel.

---

## 🏛️ Engineering Philosophy & Aesthetic Constraints

1. **Apple Liquid Frost Glass Design System:**
   * Dark Liquid Glass (default): OLED black (`#000000`), neutral smoked glass surfaces (`.glass-panel`, `.glass-card`, `.glass-modal`, `.glass-pill`), 1px specular highlights, and pure-CSS pulsating monochrome **Plasma** (never use React Aurora).
   * Light Frost Glass: `#eef2f8` pearl canvas with WCAG AA contrast (`dark:` class utilities following `darkMode: "class"`).
   * Typography: Apple SF / `Inter` sans-serif for UI copy; `JetBrains Mono` (`tabular-nums`) for telemetry metrics, timestamps, API keys, and code.

2. **Zero Third-Party Telemetry Bloat & Clean CSP:**
   * No third-party analytics trackers, cookies, or inline `<script>` tags inside `client/index.html`.
   * Register browser Service Workers in module code (`client/src/main.tsx`).

3. **Keep Repo & Secrets Clean:**
   * Never commit `.env*` (except `.env.example`), `.vercel/`, `node_modules/`, build outputs, or local SQLite DB files.

---

## 🔄 Development & Branching Workflow

1. **Fork or Branch:**
   ```bash
   git checkout -b feat/your-feature-name
   ```

2. **Install Dependencies:**
   ```bash
   npm ci
   ```

3. **Run Local Development Server:**
   ```bash
   npm run dev
   ```
   Access the local status page at `http://localhost:3030`.

4. **Run Verification Suites (matches GitHub Actions CI):**
   Every Pull Request runs `.github/workflows/ci.yml` automatically. Verify locally with isolated temp DBs:
   ```bash
   # 1. Verify zero-error production build & TypeScript checks
   npm run build && npx tsc --noEmit -p client/tsconfig.json

   # 2. Run all 39 subsystem smoke tests
   TURSO_DATABASE_URL="file:/tmp/heimdall-smoke.db" JWT_SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')" npm test

   # 3. Run all 44 security and penetration tests
   TURSO_DATABASE_URL="file:/tmp/heimdall-pentest.db" JWT_SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')" npm run test:pentest
   ```

---

## 🔒 Security & Code Standards

* **No Master Passwords:** Operator authentication is strictly RFC 6238 TOTP. Never introduce database passwords or bypass backdoors.
* **Timing-Safe Equality:** Any token or hash validation must use `crypto.timingSafeEqual()`.
* **Parameterized Queries:** All SQL queries to LibSQL/SQLite must use parameterized placeholders (`?`). Never concatenate raw strings into SQL statements.
* **Clean Access Control:** Ensure public users never have access to operator console routes or administrative actions.

---

## 📄 License & Attribution

By submitting a contribution to this repository, you agree that your contribution will be licensed under the project's [MIT License](./LICENSE).  
Copyright &copy; 2026 **Crystal Studio Labs**.
