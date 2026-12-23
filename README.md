# TuitionPath

**4-Year College Finance & Aid Optimizer**

[![Cosmo Hacks 2026](https://img.shields.io/badge/Cosmo%20Hacks%202026-College%2FUniversity%20Division-2563eb)](#cosmo-hacks-2026-alignment)
[![Track](https://img.shields.io/badge/Track-GradBuddy%20Best%20Overall%20(%24200)-059669)](#cosmo-hacks-2026-alignment)
[![Tests](https://img.shields.io/badge/Tests-40%20passing%20(node%3Atest)-059669)](#quickstart-zero-cost-local-run)
[![Runtime Cost](https://img.shields.io/badge/Runtime%20Cost-%240%20%7C%20Zero%20API%20Keys-475569)](#quickstart-zero-cost-local-run)

> **Division:** We are competing in the **College/University division** of **Cosmo Hacks 2026**.

---

## Cosmo Hacks 2026 Alignment

- **Event:** Cosmo Hacks 2026
- **Division:** **College/University Division** (College+ Main Division: $400 / $200 / $100)
- **Sponsor Track:** **GradBuddy Best Overall Project ($200 cash)** — TuitionPath models the exact optimization problem GradBuddy champions: helping students compare real-world education funding paths, quantify scholarship renewal risk, and mathematically allocate limited weekly work hours across grants, scholarships, assistantships, and work-study using a deterministic **0/1 dynamic-programming knapsack optimizer**.

---

## Problem & Solution

**The Problem:** Students and families comparing a 2+2 community-to-university transfer, an in-state public flagship, and a private merit-aid offer almost never see the full 4-year financial picture in one place. Annual tuition inflation compounds quietly, a single missed GPA cutoff can erase a $26,000–$34,000/yr merit scholarship starting Year 2, part-time work trades study hours for loan reduction, and headline sticker prices hide 10-year loan interest.

**The Solution:** **TuitionPath** is a fast, local-first, full-stack TypeScript web application powered by a deterministic financial engine (`src/core/`). Load a realistic student preset in one click, compare up to three pathways side-by-side over Years 1–4, toggle What-If stress tests to watch live cashflow risk alerts fire, run the 0/1 Knapsack Aid & Work Optimizer within your sustainable weekly hour cap, save snapshots atomically to disk, and export safe Markdown or formula-proof CSV reports for advising sessions.

---

## Key Features

- **3 One-Click Student Presets** — Evaluate TuitionPath in under 10 seconds with curated College/University scenarios:
  - *CS Transfer (2+2 vs State vs Private Merit)* — Maya Lin
  - *First-Gen Nursing Student* — Sofia Morales
  - *STEM Researcher (Honors vs Public vs Co-op)* — Jordan Patel
- **Side-by-Side 4-Year Simulation** — Computes compounded annual tuition (separate Year 1–2 and Year 3–4 base rates), flat living costs, merit/need aid, family + work contributions, cumulative debt at graduation, standard amortizing monthly payment (`PMT`), 10-year total interest, total repayment, and break-even ROI years *(modeled cleanly at annual Year 1–4 granularity for transparent mental math)*. Includes inline per-school assumption editors with clamped bounds.
- **Interactive What-If Stress Testing** — Toggle **"Lose Merit Scholarship After Year 1"** (simulating a missed GPA renewal cliff) and drag sliders for **Loan APR (%)**, **Part-Time Work (hrs/week)**, and **Tuition Inflation (%)** to trigger instant recalculation and risk alerts (`SCHOLARSHIP_LOSS`, `ANNUAL_LOAN_SPIKE`, `HIGH_DEBT_TO_INCOME`).
- **0/1 Knapsack Aid & Work Optimizer** — Aligned with the GradBuddy optimization framing, runs exact 0/1 dynamic programming to maximize annual scholarship, grant, assistantship, and work-study funding within a student's weekly hour cap. Zero-hour grants/scholarships are always selected; fractional hours are conservatively rounded up (`Math.ceil`) so actual work never exceeds the cap.
- **Pure SVG Debt & Cost Breakdown Charts** — Lightweight, accessible SVG grouped bar chart (cumulative debt across Years 1–4) plus stacked 4-year cost breakdown bars (Aid vs. Family + Work vs. Loan Debt). Zero heavy charting dependencies.
- **Atomic Saved Plans API** — Snapshot, reload, and delete custom comparisons via REST endpoints backed by atomic temp-file writes and automatic quarantine recovery if `plans.json` is ever corrupted.
- **Formula-Proof CSV & Safe Markdown Exports** — Download shareable reports formatted with RFC-4180 quoting, spreadsheet formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`, and leading whitespace), and Markdown table escaping (backslashes escaped before pipes, CR/LF stripped).

---

## Screenshots

### Dashboard Overview — Presets, Winner Banner & Scenario Cards
![TuitionPath Dashboard Overview](docs/screenshots/dashboard-overview.png)

### What-If Sliders, Cumulative Debt Chart & 0/1 Knapsack Aid Optimizer
![TuitionPath What-If Stress Tester and Knapsack Optimizer](docs/screenshots/what-if-optimizer.png)

---

## Architecture

TuitionPath is a single-package full-stack TypeScript app with a shared, pure financial core (`src/core/`) imported by both the Express 5 API (`src/server/`) and tested directly with `node:test`.

```mermaid
flowchart LR
    UI["React 19 + Vite Dashboard<br/>(src/client/)"] -->|"/api/* (JSON)"| API["Express 5 API<br/>(src/server/app.ts)"]
    API --> VAL["Strict Schema Validator<br/>(src/server/validation.ts)"]
    API --> CORE["Deterministic Finance Core<br/>(src/core/finance.ts & presets.ts)"]
    API --> EXP["Safe CSV & Markdown Exporter<br/>(src/core/export.ts)"]
    API --> STORE["Atomic JSON PlanStore<br/>(src/server/store.ts)"]
    STORE --> DISK[("data/plans.json")]
```

```text
tuition-path/
├── src/
│   ├── core/
│   │   ├── types.ts          # Shared TypeScript domain interfaces
│   │   ├── finance.ts        # round2, PMT, 4-yr simulator, compareOptions, 0/1 knapsack DP
│   │   ├── presets.ts        # 3 curated College/University student presets
│   │   └── export.ts         # Safe Markdown & formula-proof RFC-4180 CSV exporters
│   ├── server/
│   │   ├── index.ts          # Entry point (binds 127.0.0.1:4177 by default)
│   │   ├── app.ts            # Express 5 routes, security headers, 64kb limit, error handling
│   │   ├── validation.ts     # Allowlist object validation, numeric bounds, PLAN_ID_REGEX
│   │   └── store.ts          # Atomic write-via-rename JSON persistence & corrupt-file backup
│   └── client/
│       ├── main.tsx          # React root mount
│       ├── App.tsx           # Dashboard state, presets, inline editors, exports, saved plans
│       ├── styles.css        # High-contrast responsive CSS (zero external CDN dependencies)
│       └── components/
│           ├── ComparisonChart.tsx   # Pure SVG cumulative debt chart & stacked cost breakdown
│           ├── WhatIfPanel.tsx       # GPA-cliff toggle & APR/work/inflation sliders
│           └── KnapsackPanel.tsx     # Interactive 0/1 knapsack optimizer panel
├── scripts/
│   └── dev.mjs               # Cross-platform dev runner (server + Vite client, clean shutdown)
├── tests/
│   ├── finance.test.ts       # Unit tests for rounding, PMT, simulation, alerts, knapsack
│   ├── export.test.ts        # Markdown escaping (incl. backslash-before-pipe) & CSV injection tests
│   └── api.test.ts           # API integration, bounds, path traversal, corruption recovery tests
└── docs/
    ├── DEMO_SCRIPT.md        # 2:30 async demo video script + Cosmo Hacks checklist
    └── screenshots/          # Captured live browser screenshots
```

### API Endpoints

| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check returning `{ ok: true, division: "College/University" }` |
| `GET` | `/api/presets` | Returns the 3 built-in College/University student presets |
| `POST` | `/api/simulate` | Runs 4-year comparison and returns `{ summary, markdown, csv }` |
| `POST` | `/api/optimize` | Runs 0/1 knapsack DP aid/work optimizer within `maxWeeklyHours` |
| `GET` | `/api/plans` | Lists locally saved comparison snapshots |
| `POST` | `/api/plans` | Validates, simulates server-side, and atomically saves a new plan |
| `DELETE` | `/api/plans/:id` | Validates ID against `^[a-zA-Z0-9_-]{1,64}$` and removes the plan |

---

## Quickstart (Zero-Cost Local Run)

No database, Docker container, account signup, or paid API keys are required. Everything runs locally on Node.js (`>= 20` recommended; built and verified with Node 24 + TypeScript 5.8).

```bash
# 1. Install dependencies
npm install

# 2. Start both the Express API (127.0.0.1:4177) and Vite client (localhost:5173)
npm run dev
```

Open **http://localhost:5173** in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:4177`.

### Production Build & Verification Commands

```bash
# Type-check strict TypeScript across core, server, client, and tests
npm run typecheck

# Run all 40 unit, export-security, and API integration tests (node:test)
npm test

# Build optimized static client bundle into dist/
npm run build
```

When `dist/` exists, the Express server (`npx tsx src/server/index.ts`) serves both the REST API and the built SPA from `http://127.0.0.1:4177`.

---

## Security & Reliability Summary

TuitionPath was audited against `sharp-edges` and `differential-review` checklists prior to submission:

- **Deterministic, Tested Finance Core** — 40/40 automated tests (`node:test`) covering magnitude-scaled currency rounding (`round2` avoiding `-0` and IEEE-754 half-up drift), `PMT` edge cases (0% APR, overflow, non-positive inputs), multi-year compounding, cashflow alerts, and 0/1 knapsack capacity guarantees.
- **Spreadsheet Formula-Injection Protection** — `csvCell()` prefixes any string whose raw or left-trimmed value starts with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'` before RFC-4180 double-quoting.
- **Safe Markdown Escaping** — `escapeMarkdownText()` strips CR/LF and escapes `\` **before** `|` so payloads like `School\|Name` become `School\\\|Name` and cannot break table delimiters or inject headings.
- **Strict Input Validation & Mass-Assignment Prevention** — Every API endpoint constructs fresh allowlisted objects with finite-number checks, integer checks on `loanTermYears`, and explicit upper bounds (`options <= 10`, `items <= 50`, money `<= $10M`, hourly wage `<= $500`, weekly hours `<= 40`, string lengths `64/120/300`). Raw `req.body` is never persisted.
- **Path-Traversal & Disk Safety** — `DELETE /api/plans/:id` enforces `PLAN_ID_REGEX` (`/^[a-zA-Z0-9_-]{1,64}$/`), and `PlanStore` always writes to the fixed `plans.json` path via atomic temp-file write + rename. Corrupt or non-array JSON files are backed up to `plans.corrupt.<ts>.<hex>.json` instead of crashing the server.
- **Hardened HTTP Defaults** — `x-powered-by` disabled; `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer` set on every response; `64kb` JSON payload cap; clean `400`/`413`/`404`/`500` JSON errors with zero stack-trace leakage; binds to `127.0.0.1` by default.
- **Zero Dangerous Sinks or Secrets** — Zero hardcoded API keys, zero external CDN/font dependencies, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`new Function`, and zero user-controlled shell invocations.

---

## AI Usage Disclosure

In accordance with **Cosmo Hacks 2026** rules, AI-assisted engineering tools were used during development to accelerate scaffolding, iterative coding, documentation drafting, and code/security review checklists. All core architecture decisions, financial formulas (`PMT`, compounding tuition inflation, break-even ROI, 0/1 knapsack dynamic programming), API validation bounds, CSV/Markdown escaping rules, and automated tests were structured around a written design specification (`docs/superpowers/specs/2026-12-23-tuition-path-design.md`) and verified directly via:

- `npm run typecheck` (`tsc --noEmit` — 0 errors)
- `npm test` (`node:test` — 40/40 tests passing across `finance`, `export`, and `api` suites)
- `npm run build` (`vite build` — clean production bundle)
- Manual security audit (`sharp-edges` + `differential-review`) covering every source file, leading to targeted fixes for Markdown backslash-before-pipe escaping, `taskkill` error handling in `scripts/dev.mjs`, and simulation-spinner reset when loading saved plans.

---

*Built for **Cosmo Hacks 2026 · College/University Division** — zero runtime cost, zero external API keys.*
