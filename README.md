# TuitionPath — Real-Data Degree Blueprint & Aid Optimizer

[![Cosmo Hacks 2026](https://img.shields.io/badge/Cosmo%20Hacks%202026-College%2FUniversity-0a1120)](https://cosmohacks.devpost.com/)
[![GradBuddy Track](https://img.shields.io/badge/Track-GradBuddy%20Best%20Overall%20(%24200)-047857)](https://cosmohacks.devpost.com/#prizes)
[![Zero API Keys](https://img.shields.io/badge/Runtime%20Cost-%240%20%7C%20No%20API%20Keys-b45309)](#quickstart)
[![Tests](https://img.shields.io/badge/Tests-50%20passing-059669)](#verification--security)

> **Cosmo Hacks 2026 Submission · Division: `College/University`**
> Targeting both **College+ Main Division** ($400 / $200 / $100) and **GradBuddy — Best Overall Project** ($200 cash).

**TuitionPath** is a full-stack TypeScript financial simulator and **semester-by-semester degree blueprint** built from **13 real, cited US (`.edu`) and Vietnam (`.edu.vn`) university tuition schedules (2025–2026 / 2026–2027)**. Instead of guessing with generic numbers or ignoring academic reality, students can compare real pathways, test graduating early via AP credits & flat-rate overloads, stress-test failing/retaking courses past Semester 8, optimize weekly aid & work hours with exact **0/1 dynamic programming**, and get a quantified **Decision Playbook**.

---

## What Makes v2 Different from Generic Tuition Calculators

1. **13 Verified US & Vietnam Universities (No Invented Tuition Numbers)**
   - **US (`.edu`):** De Anza College, De Anza → UC Berkeley (2+2 TAG), UC Berkeley (Tuition Stability Plan), Purdue University (In-State & Out-of-State frozen rates), Georgia Tech, University of Southern California (USC 2026–2027), Northeastern University (Co-op `$0` tuition).
   - **Vietnam (`.edu.vn`, USD eq. @ 25,400 VND):** ĐH Bách Khoa TP.HCM (Tiêu chuẩn & Tiên tiến/English), Đại học FPT (3 kỳ/năm + OJT + học bổng %), RMIT University Vietnam, Fulbright University Vietnam (Need-Based 30–100%).
   - Every comparison card displays its **academic year**, **billing rule badge**, **VND equivalent note** (for Vietnam schools), clickable **official source link**, and a **Swap school** modal backed by `GET /api/institutions`.
2. **Semester-by-Semester Academic Trajectory Engine (`src/core/finance.ts`)**
   - **Early graduation ("học vượt"):** Prior AP/transfer credits + 18 cr/sem inside flat-rate windows finish in **3.0 years** and quantify **early career starting-salary gains** (`+$80,000+`).
   - **Failed/retaken courses ("học lại môn"):** Adds extra credits, bills per-credit retake/overload fees, triggers **GPA renewal loss** (`>= 9` failed credits), pushes into **Semester 9+ where 8-semester merit aid expires**, and measures delayed salary cost.
   - **Nuanced scholarships:** Supports fixed annual merit awards, **% tuition waivers that scale WITH tuition inflation**, **Year-1-only front-loaded bait grants** (`FRONTLOADED_AID_DROP` warning), and **paid Co-op terms** (`$0` tuition + net earnings carry-forward).
   - **Penny-exact splitting:** Fall/Spring odd-cent conservation ensures annual totals stay exact with magnitude-scaled `round2` / `round1`.
3. **Degree Blueprint Timeline Ribbon & Dynamic Multi-Year SVG Chart**
   - Visualizes every semester (`S1 → S10+`), color-coded by *Merit Active*, *Standard Term*, *Paid Co-op (`$0`)*, *Scholarship Cliff (Sem 9+)*, and *Early Salary Unlocked (`EARN`)*.
   - Pure SVG grouped bar chart automatically scales across **3–6 year** horizons.
4. **Personalized Decision Playbook (`generateActionPlaybook`)**
   - Runs fast deterministic counterfactuals on the student's active options to output 3–4 dollar-quantified next steps (pathway arbitrage, flat-rate overload gain, retake cliff rescue, and GPA renewal protection).
5. **Exact 0/1 Knapsack Aid & Work Optimizer**
   - Maximizes annual scholarship, grant, assistantship, and work-study funding within a study-safe weekly hour cap (0-hour awards always included; fractional hours conservatively rounded up with `Math.ceil`).

---

## Screenshots

### Editorial Hero, Pathway Presets & Degree Blueprint Timeline
![TuitionPath v2 Dashboard Overview](docs/screenshots/dashboard-overview.png)

### Retake Cliff (Sem 9+), Academic Pace Studio & Dynamic Debt Chart
![TuitionPath v2 Stress Test and Dynamic Chart](docs/screenshots/what-if-optimizer.png)

---

## Architecture

```mermaid
flowchart LR
    UI["Editorial React 19 + Vite UI<br/>(src/client/)"] -->|"/api/* (JSON)"| API["Hardened Express 5 API<br/>(src/server/app.ts)"]
    API --> VAL["Allowlist Validator & Bounds<br/>(src/server/validation.ts)"]
    API --> INST["13 Verified Institutions<br/>(src/core/institutions.ts)"]
    API --> CORE["Semester/Credit Finance Core & Playbook<br/>(src/core/finance.ts & presets.ts)"]
    API --> EXP["Safe Markdown & CSV Exporter<br/>(src/core/export.ts)"]
    API --> STORE["Atomic JSON PlanStore<br/>(src/server/store.ts)"]
```

### API Endpoints
| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health & `College/University` division metadata |
| `GET` | `/api/institutions` | Full 13-school verified US & Vietnam catalog with official URLs |
| `GET` | `/api/presets` | 4 curated presets (`us-cs-pathways`, `vn-tech-pathways`, `accelerated-genius`, `retake-cliff-rescue`) |
| `POST` | `/api/simulate` | Semester-by-semester simulation, Playbook actions, Markdown & CSV exports |
| `POST` | `/api/optimize` | Exact 0/1 knapsack DP aid & work-hour optimizer |
| `GET` / `POST` / `DELETE` | `/api/plans` | Atomic on-disk snapshots with corrupt-file quarantine recovery & traversal blocking |

---

## Quickstart ($0 Local Setup · Zero API Keys)

```bash
npm install
npm run dev
```

- **Frontend (Vite):** `http://127.0.0.1:5173` (proxies `/api` to `http://127.0.0.1:4177`)
- **Production build & single-port serve:** `npm run build` then `npx tsx src/server/index.ts` → `http://127.0.0.1:4177`

---

## Verification & Security

```bash
npm run typecheck   # tsc --noEmit (strict mode) -> exit 0
npm test            # 50/50 pass across finance, v2 trajectory, export & API suites
npm run build       # Vite production bundle -> exit 0
```

- **Security highlights:** Zero hardcoded secrets; `x-powered-by` disabled; `nosniff` / `DENY` / `no-referrer` headers; `64kb` body cap; allowlist payload validation including `https:`/`http:` URL scheme checks (blocks `javascript:` XSS); `PLAN_ID_REGEX` (`^[a-zA-Z0-9_-]{1,64}$`) path-traversal protection; atomic temp-file writes with corrupt-file quarantine; RFC-4180 CSV formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`, plus leading whitespace); Markdown backslash-before-pipe escaping.

---

## AI Usage Disclosure

Per Cosmo Hacks 2026 rules, AI coding assistants were used to accelerate TypeScript scaffolding, deterministic test authoring, editorial UI implementation, and security review. All tuition benchmarks were grounded in published 2025–2026 / 2026–2027 `.edu` and `.edu.vn` institutional schedules (with direct clickable source links in the app), and every financial formula, edge case, API guard, and UI flow is verified by 50 automated tests and live browser E2E checks.
