# TuitionPath Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **TuitionPath**, a full-stack TypeScript 4-year college financial simulator, knapsack aid/work optimizer, and What-If stress tester for Cosmo Hacks 2026 (College/University division + GradBuddy Best Overall track).

**Architecture:** Single TypeScript workspace (`C:\Hackathon\tuition-path`) with a shared pure-function financial engine (`src/core/`), a hardened Node/Express REST API with atomic JSON persistence (`src/server/`), and a responsive React + Vite dashboard (`src/client/`) featuring pure SVG comparison charts and 1-click preset profiles.

**Tech Stack:** TypeScript 5, Node 24 (`node:test`), Express 5, React 19, Vite 6, Playwright (for E2E verification).

**Spec:** `docs/superpowers/specs/2026-12-23-tuition-path-design.md`

## Global Constraints
- Division: `College/University` (Cosmo Hacks 2026); $0 cost to run locally (`npm install && npm run dev`), zero external API keys required.
- Strict TypeScript (`strict: true`), Windows-safe paths (`path.join`), UTF-8 I/O.
- Core finance math & exporters MUST follow Red-Green TDD (`node:test`, `node:assert/strict`).
- Security gates before shipping: `sharp-edges` + `differential-review` + `verification-before-completion`.

## Review Focus
1. **0% APR or $0 loan principal:** `calculateMonthlyLoanPayment` must not divide by zero or return `NaN`/`Infinity`; returns `principal / months` for 0% APR and `0` for `principal <= 0`.
2. **Mid-degree scholarship loss (What-If):** Losing merit aid in Year 2+ must increase loan need for affected years and emit a `CASHFLOW_ALERT` warning when annual shortfall exceeds safe debt threshold.
3. **CSV formula injection:** Any school/plan name starting with `=`, `+`, `-`, `@`, `\t`, or `\r` must be neutralized (prefixed with `'`) in CSV export.
4. **Path traversal / unsafe IDs in `/api/plans/:id`:** Reject any ID not matching `^[a-zA-Z0-9_-]{1,64}$` with HTTP `400`.
5. **Malformed / out-of-range API payloads:** Negative tuition, `workHoursPerWeek > 40`, or non-finite numbers to `/api/simulate` or `/api/plans` must return HTTP `400` with clear validation error JSON.

---

### Task 1: Project Scaffold & Tooling

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`

**Interfaces:**
- Produces: npm scripts `dev`, `dev:server`, `dev:client`, `build`, `typecheck`, `test`

- [ ] **Step 1:** Create `package.json` (`"type": "module"`, deps: `express`, `react`, `react-dom`; devDeps: `typescript`, `tsx`, `vite`, `@vitejs/plugin-react`, `@types/express`, `@types/node`, `@types/react`, `@types/react-dom`), `tsconfig.json`, `vite.config.ts` (proxying `/api` to `http://127.0.0.1:4177`), `index.html`, and `.gitignore`.
- [ ] **Step 2:** Run `npm install` and `npm run typecheck` to verify clean toolchain.
- [ ] **Step 3:** Commit scaffold.

---

### Task 2: Deterministic Financial Core & Knapsack Optimizer (TDD)

**Files:**
- Create: `src/core/types.ts`, `src/core/finance.ts`, `src/core/presets.ts`
- Test: `tests/finance.test.ts`

**Interfaces:**
- Produces:
  - `calculateMonthlyLoanPayment(principal: number, annualAprPercent: number, termYears?: number): number`
  - `simulateCollegeOption(option: CollegeOption, profile: StudentProfile, whatIf?: WhatIfParams): SimulationResult`
  - `compareOptions(options: CollegeOption[], profile: StudentProfile, whatIf?: WhatIfParams): ComparisonSummary`
  - `optimizeAidKnapsack(grants: AidItem[], maxWeeklyHours: number, targetGapUsd: number): OptimizationResult`
  - `STUDENT_PRESETS: StudentPreset[]` (3 curated College/University presets)

- [ ] **Step 1 (RED):** Write failing tests in `tests/finance.test.ts` covering:
  - 0% APR and $0 principal edge cases (`calculateMonthlyLoanPayment`)
  - 4-year tuition inflation compounding + family/work offsets + 10-year loan interest & ROI break-even years (`simulateCollegeOption`)
  - What-If scholarship loss in Year 2 emitting `CASHFLOW_ALERT`
  - Knapsack optimizer maximizing dollar funding within `maxWeeklyHours` cap without exceeding study-safe limit
- [ ] **Step 2:** Run `npm test` — verify FAIL (module/functions not yet implemented).
- [ ] **Step 3 (GREEN):** Implement `src/core/types.ts`, `src/core/finance.ts`, and `src/core/presets.ts`.
- [ ] **Step 4:** Run `npm test` — verify PASS (0 failures).
- [ ] **Step 5:** Commit.

---

### Task 3: Safe Markdown & CSV Exporter (TDD)

**Files:**
- Create: `src/core/export.ts`
- Test: `tests/export.test.ts`

**Interfaces:**
- Consumes: `ComparisonSummary`, `StudentProfile` from `src/core/types.ts`
- Produces:
  - `exportComparisonMarkdown(profile: StudentProfile, summary: ComparisonSummary): string`
  - `exportComparisonCsv(summary: ComparisonSummary): string`

- [ ] **Step 1 (RED):** Write failing tests in `tests/export.test.ts` covering Markdown table formatting and CSV formula-injection neutralization (`=CMD()`, `+1+1`, `-2`, `@SUM`).
- [ ] **Step 2:** Run `npm test` — verify FAIL.
- [ ] **Step 3 (GREEN):** Implement `src/core/export.ts`.
- [ ] **Step 4:** Run `npm test` — verify PASS.
- [ ] **Step 5:** Commit.

---

### Task 4: Hardened Express API & Atomic Plan Store (TDD)

**Files:**
- Create: `src/server/validation.ts`, `src/server/store.ts`, `src/server/app.ts`, `src/server/index.ts`
- Test: `tests/api.test.ts`

**Interfaces:**
- Consumes: `src/core/finance.ts`, `src/core/presets.ts`, `src/core/export.ts`
- Produces:
  - `createApp(options?: { dataDir?: string }): express.Express`
  - Endpoints: `GET /api/health`, `GET /api/presets`, `POST /api/simulate`, `POST /api/optimize`, `GET /api/plans`, `POST /api/plans`, `DELETE /api/plans/:id`

- [ ] **Step 1 (RED):** Write failing integration tests in `tests/api.test.ts` (using ephemeral port on `127.0.0.1` + temp `dataDir`) covering:
  - `/api/health` and `/api/presets` return 3 presets
  - `/api/simulate` returns ranked comparison; rejects negative tuition / `workHoursPerWeek > 40` with `400`
  - `/api/plans` CRUD round-trip + rejects path traversal ID `../secret` with `400`
- [ ] **Step 2:** Run `npm test` — verify FAIL.
- [ ] **Step 3 (GREEN):** Implement `validation.ts`, `store.ts` (atomic write via temp file + rename), `app.ts` (JSON size limit `64kb`, security headers, strict ID regex), and `index.ts`.
- [ ] **Step 4:** Run `npm test` — verify PASS.
- [ ] **Step 5:** Commit.

---

### Task 5: React + Vite Interactive Dashboard

**Files:**
- Create: `src/client/main.tsx`, `src/client/App.tsx`, `src/client/styles.css`, `src/client/components/ComparisonChart.tsx`, `src/client/components/WhatIfPanel.tsx`, `src/client/components/KnapsackPanel.tsx`

**Interfaces:**
- Consumes: `/api/presets`, `/api/simulate`, `/api/optimize`, `/api/plans` + shared types from `src/core/types.ts`

- [ ] **Step 1:** Build responsive, clean dashboard UI:
  - Header with Cosmo Hacks 2026 (`College/University`) badge + 3 one-click Preset buttons
  - Top KPI recommendation banner ("Lowest Debt Path" & "Fastest ROI Path" + savings delta)
  - Side-by-side 3-scenario cards with editable tuition/aid inputs
  - Interactive What-If Stress Test sliders (Lose merit aid in Year 2 toggle, Loan APR %, Part-time hours/wk, Tuition inflation %)
  - Pure SVG 4-Year Cumulative Debt & Cash-Flow bar/line chart
  - GradBuddy-inspired Knapsack Aid & Work Optimizer panel
  - Save Plan to backend + Export Markdown / Export CSV download buttons
- [ ] **Step 2:** Run `npm run typecheck` and `npm run build` — verify exit code 0.
- [ ] **Step 3:** Commit.

---

### Task 6: Playwright E2E, Security Audit & Submission Docs

**Files:**
- Create: `README.md`, `docs/DEMO_SCRIPT.md`

- [ ] **Step 1:** Start local server + Vite preview, run Playwright E2E script verifying preset switching, What-If slider recalculation, Knapsack optimization, Save Plan, and capture screenshots (`docs/screenshots/`).
- [ ] **Step 2:** Run security audit following `sharp-edges` + `differential-review` checklists; fix any findings.
- [ ] **Step 3:** Write submission-ready `README.md` (with College/University division header, quickstart, architecture, GradBuddy track alignment) and `docs/DEMO_SCRIPT.md` (2:30 script starting with required division statement).
- [ ] **Step 4:** Run fresh `npm run typecheck`, `npm test`, and `npm run build` (`verification-before-completion`) and commit.
