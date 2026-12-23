# TuitionPath — Design Specification

**Date:** 2026-12-23
**Target Event:** Cosmo Hacks 2026 (Division: College/University)
**Target Tracks:** College+ Main Division ($400 / $200 / $100) + GradBuddy Best Overall Project ($200 cash)
**Project Root:** `C:\Hackathon\tuition-path`

## Intent & Why
Students comparing college funding paths (private university with merit aid, public in-state, or 2+2 community-to-university transfer) rarely see the compounding impact of tuition inflation, scholarship renewal risk, part-time work trade-offs, and post-graduation loan amortization in one place. **TuitionPath** solves this by combining a deterministic 4-year financial simulation & knapsack aid optimizer with instant What-If stress testing so students and families can pick the lowest-debt, highest-ROI education plan.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Load 3 realistic pre-built student profiles in 1 click so judges can evaluate in <10 seconds.
  - Compare up to 3 funding scenarios side-by-side over 4 academic years (8 semesters): net out-of-pocket cost, total debt at graduation, monthly loan payment, 10-year total interest, and break-even ROI years.
  - Run a deterministic **Aid & Work Knapsack Optimizer** that allocates eligible scholarships, grants, and sustainable work-study hours without exceeding a weekly study-safe cap.
  - Provide interactive **What-If Stress Tests** (e.g., lose merit scholarship in Year 2, change loan APR, increase/decrease part-time hours, tuition inflation bump) with instant recalculation and semester-level cash-flow risk alerts.
  - Persist custom plans via a clean Node/TypeScript API and export a shareable Markdown/CSV summary for students & parents.
- **Non-Goals:**
  - No user authentication wall or paid third-party APIs required to run locally (judges must be able to run `npm install && npm run dev` with $0 cost and zero API keys).
  - No scraping of live university portals (use curated realistic benchmark datasets + optional GradBuddy-compatible JSON import/export).
- **Anti-Goals:**
  - Floating-point rounding bugs in currency or loan amortization math.
  - Overcrowded UI that hides the winning comparison numbers behind multiple forms.
  - Security footguns (path traversal on export, unvalidated JSON payloads, XSS in Markdown/CSV export, leaked secrets).

## Constraints
- Full-stack TypeScript (React + Vite frontend, Node + Express backend, zero native C++ DB build issues on Windows via atomic JSON file store).
- 100% deterministic financial core tested via Red-Green TDD (`node:test`).
- Automated browser E2E verification + screenshots via Playwright.
- Security audit pass via `sharp-edges` + `differential-review`.
- Public GitHub repo with clear `README.md`, division callout (`College/University`), and 2–3 min demo script.

## Approaches Considered
1. **Static Client-Only Calculator:** Fastest to build, but weak on `Technical implementation (20/20)` — no backend persistence, no API design, no shareable saved plans.
2. **Full-Stack TypeScript (React + Vite + Node/Express + Shared Finance Core) [SELECTED]:** Clean monorepo-style single package with shared strictly-typed financial engine (`src/core/`), REST API (`src/server/`) with strict input validation & atomic JSON storage, and responsive React dashboard (`src/client/`). Maximizes Technical Implementation + Functionality + Presentation while staying fast to run locally on Windows.
3. **Next.js + PostgreSQL + Auth:** Heavy setup overhead for judges running locally from GitHub without Docker/DB credentials.

## Architecture & What's Left to the Builder
- `src/core/types.ts` — Shared domain models (`StudentProfile`, `CollegeOption`, `WhatIfParams`, `SimulationResult`, `OptimizationResult`).
- `src/core/finance.ts` — Pure deterministic 4-year cash-flow simulator, standard loan amortization (`PMT`), break-even ROI, cash-flow risk detector, and scholarship/work knapsack optimizer.
- `src/core/presets.ts` — 3 curated College/University profiles (CS Transfer 2+2 vs Public vs Private Merit, First-Gen Nursing Student, International/STEM Grad-Ready).
- `src/core/export.ts` — Safe Markdown report & CSV formula-injection-proof exporter.
- `src/server/index.ts` — Express API (`/api/health`, `/api/presets`, `/api/simulate`, `/api/optimize`, `/api/plans` GET/POST/DELETE) with strict schema validation, safe ID sanitization, and helmet-like security headers.
- `src/client/` — Clean, high-contrast React + Vite dashboard with Preset Switcher, Side-by-Side Scenario Cards, Interactive What-If Sliders, Year-by-Year Debt & Cashflow Chart (pure SVG — zero heavy chart bloat), Knapsack Optimizer panel, and Export buttons.
