# UniAtlas — Global University Tuition, Scholarship Intelligence & `.gov` Study-Abroad Planner

[![Live Demo](https://img.shields.io/badge/Live%20Demo-uniatlas--eight.vercel.app-0B1F3A?logo=vercel)](https://uniatlas-eight.vercel.app)
[![Cosmo Hacks 2026](https://img.shields.io/badge/Cosmo%20Hacks%202026-College%2FUniversity-F59E0B)](https://cosmohacks.devpost.com/)
[![Languages](https://img.shields.io/badge/Languages-16%20Verified%20Offline-047857)](#16-verified-offline-languages)
[![Tests](https://img.shields.io/badge/Tests-158%20passing%20(23%20suites)-059669)](#verification--security)
[![Database](https://img.shields.io/badge/Supabase-PostgreSQL%20RLS-3ECF8E?logo=supabase)](#cloud-architecture-vercel--supabase)

> **Cosmo Hacks 2026 Submission · Division: `College/University`**  
> **Live Production App:** https://uniatlas-eight.vercel.app  
> **Target Tracks:** College/University Main Division + **GradBuddy Best Overall Project** (Helping students make informed decisions about paying for education)

**UniAtlas** is an **evidence-based education affordability & study-abroad risk simulator** — a 100%-independent full-stack TypeScript platform that helps students compare **112 university programs across 104 distinct universities (65/112 · 58.0% `.edu`-verified · 47 estimated benchmarks) across 35 countries and 6 continents**, evaluate **117 scholarships (38/117 · 32.5% claim-verified · 79 source-linked)** under a strict **4-state eligibility engine** (`ELIGIBLE`, `INELIGIBLE`, `INSUFFICIENT_INFORMATION`, `MANUAL_REVIEW_REQUIRED`), model **fixed vs. variable billing & stress-test risks**, verify **35 countries' `.gov` student-work & Visa Proof-of-Funds laws**, and run multi-step planning workflows with a **hallucination-guarded Decision Copilot** — live on **Vercel (`sin1`) + Supabase PostgreSQL RLS (`ap-southeast-1`)** with **$0 offline fallback**.

---

## Core Capabilities

### 1. Side-by-Side Comparison Matrix & Visual Tuition Diff (`src/core/comparison-matrix.ts` + `ComparisonMatrix.tsx`)
- **Free 1-to-5 Program Comparison:** Filter **112 university programs across 104 distinct universities (65 `.edu`-verified · 47 estimated benchmarks)** across **6 continents, 35 countries** (including 15 Vietnamese programs across 5 cities — with separate HUST Standard, HUST ELITECH Standard, and HUST Data Science & AI IT-E10 tiers — and 48 European programs across Western, Northern, Southern & Central Europe), and **8 major fields** (`CS & AI`, `Engineering`, `Business & Finance`, `Medicine & Health`, `Natural Sciences`, `Design & Architecture`, `Law & Policy`, `Humanities & Media`).
- **Real Decision Matrix (not just cards):** Sticky metric column comparing **Published vs. Simulated Annual Tuition (Y1)** with explicit credit-pacing notes (`15 / 16.5 cr/sem`), **Full Dynamic Annual Tuition Schedules (Years 1..N including partial final years)**, **Standard Program Duration vs. Projected Completion at Your Pace**, **Best Eligible Scholarship** (with 1-click Apply), **Potential Net Tuition**, **Billing Structure** (per-credit, per-course, per-semester block, and multi-year tuition step schedules), **Co-op/OJT**, **Year-1 Visa Proof-of-Funds (`.gov`)**, **Legal Work Caps & Waiting Periods (`.gov`)**, and **Post-Study Work Visas (`.gov`)**.
- **Interactive Analytical Controls:** *"Differences only"* toggle, *"Pin baseline"* (`+$X` / `-$X` deltas), Best-in-Row highlights, Quick Verdict Strip, and an interactive **Tuition Visual Diff Chart** (`TuitionVisualDiffChart.tsx`).

### 2. Global Scholarship Hub & Counterfactual Upgrade Coach (`src/core/scholarships.ts` + `ScholarshipHubPanel.tsx`)
- **117 Scholarships with Official HTTPS Source Links (38/117 claim-verified · 79 source-linked)** (university, government, corporate, need-based, and tuition waivers) audited via `npm run verify-links` and evaluated under a 4-state eligibility engine.
- **Honest Eligibility Gating:** Evaluates GPA (4.0 & VN 10-point converter), IELTS, incoming vs. current student stage, research/Olympiad portfolio, leadership/essays, and financial need — displaying exact criteria met counts, blocking reasons, renewal GPA rules, and bond warnings (e.g., NUS 3-year MOE service obligation).
- **Counterfactual Scholarship Unlock Bar (`computeProfileUpgradeImpacts`):** Shows students the exact dollar value unlocked by improving GPA (+0.2 / +0.5), IELTS (+0.5 / +1.0), or building a leadership/research portfolio.

### 3. `.gov` Legal Student-Work Laws, Visa Proof-of-Funds & Honest Funding Gap (`src/core/country-policies.ts` + `finance.ts`)
- **35/35 Countries Verified with 140 Official `.gov` Links:** Statutory minimum wages, legal term/holiday work-hour caps (`SG`/`NL` 16h, `CH` 15h, `SA`/`IN` 0h), mandatory waiting periods (`KR`/`CH` 6-month Sem 1 `$0`, `TR` 12-month Year 1 `$0`, `US` F-1 Year-1 on-campus restriction), prohibited jobs, Year-1 Visa Proof-of-Funds, and Post-Study Work Visas.
- **Zero Assumed Bank Loans or Fabricated DTI:** UniAtlas does **not** partner with banks or assume student loans/APR. Instead, `FundingGapReadinessPanel.tsx` and `ComparisonChart.tsx` report strict **Applied vs. Available Self-Funding + Unused Surplus** (`Aid Applied + Self-Funding Applied + Uncovered Gap = 100% of Total Cost`) alongside **Year-1 `.gov` Visa Proof-of-Funds readiness** and an explicit independence disclosure.
- **Semester-by-Semester Degree Stress-Test & 0/1 Knapsack Optimizer:** Models accelerated graduation (AP/transfer credits & flat-rate overloads), failed/retaken credits spilling past Semester 8 where scholarships expire, paid Co-op/OJT `$0`-tuition semesters, and an exact **0/1 Knapsack DP optimizer** (`POST /api/optimize`) with **1-Click Apply + Undo**.

### 4. UniAtlas Decision Copilot v2 (`src/server/copilot-workflows.ts` + `copilot-llm.ts` + `AssistantChatbox.tsx`)
- **5 Guided Multi-Turn Workflows (100% Free Offline Default):**
  1. `portfolio_builder` — 3-step balanced 5-school portfolio (1 Dream · 2 Target · 2 Safety)
  2. `gap_coach` — Ranked GPA / IELTS / portfolio upgrades by exact scholarship dollars unlocked
  3. `deep_compare` — Side-by-side matrix with `.gov` Visa PoF, legal work caps & post-study visas
  4. `what_if_runner` — Live semester-by-semester stress-test (`compareOptions()` math parity) + 1-click Apply
  5. `checklist_brief` — Personalized admission/visa checklist + Markdown/Print PDF export
- **Expandable Drawer (`Ctrl/Cmd+K`)** with rich interactive cards (`CopilotCardRenderer.tsx`), `localStorage` 30-turn persistence, and an optional LLM synthesis layer gated by **`verifyGroundedReply()`** (rejects any unverified URL, invented tuition/salary figure, or unprompted bank-loan claim and falls back cleanly to deterministic verified output).

### 5. 16 Verified Offline Languages & Exports (`src/client/i18n.tsx`)
- `vi`, `en`, `fr`, `de`, `es`, `ja`, `ko`, `zh-CN`, `zh-TW`, `pt`, `it`, `ru`, `ar` (full RTL `dir="rtl"`), `th`, `id`, `nl`.
- **100% key parity across all 683 UI keys × 16 languages** and the 5-stage hunting roadmap via lazy-loaded Vite chunks (zero runtime translation API calls, zero HTTP 429 failures, main JS bundle `477 kB` / `152 kB` gzip).
- Live **`USD $` ⇄ `VND ₫`** toggle, Light/Dark themes, **Shareable URL links**, **Saved Plans persisted to Supabase PostgreSQL**, formula-proof **CSV**, **Markdown**, **GradBuddy JSON**, and ink-friendly **1-Click Print / PDF Executive Brief**.

---

## Cloud Architecture (Vercel + Supabase)

```text
Browser (Vite React 19 SPA · 16 lazy i18n packs · Be Vietnam Pro)
  ├── Static Assets & SPA ──▶ Vercel Global Edge CDN (dist/)
  └── /api/* Requests ──────▶ Vercel Serverless Function (api/index.ts · Node 26 · Fluid Compute · sin1 Singapore)
                                ├── Core Engines: 112 Programs / 104 Universities (65 .edu-verified · 47 benchmarks) · 117 Scholarships (38 claim-verified) · 35 .gov Policies · Exact Multiple-Choice Knapsack DP · Copilot v2
                                ├── Saved Plans ─▶ Supabase PostgreSQL (ap-southeast-1 Singapore)
                                │                    ├── public.saved_plans (Header-scoped RLS via X-UniAtlas-Session + 20-plan trigger cap)
                                │                    └── public.partner_referrals (Future opt-in agency handoff · RLS locked 401 public)
                                └── Optional Bridges: GradBuddy API (SSRF-hardened FQDN gate) · LLM Synthesis (verifyGroundedReply gate)
```

### API Endpoints

| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health & `College/University` division metadata |
| `GET` | `/api/metadata` | Single-source catalog metadata (`CATALOG_METADATA`: 112 programs across 104 distinct universities, 65 verified [58.0%], 47 benchmarks, 117 scholarships [38 claim-verified · 32.5%], 35 countries) |
| `GET` | `/api/institutions` | 112 university programs across 104 distinct universities (65 `.edu`-verified · 47 regional benchmarks) across 35 countries & 6 continents |
| `GET` | `/api/scholarships` | 117 scholarships with official HTTPS links + 5-stage hunting playbook |
| `GET` | `/api/country-policies` | All 35 countries' verified 2025–2026 `.gov` work, wage & Visa PoF policies |
| `GET` | `/api/presets` | Baseline profile & configuration templates |
| `GET` | `/api/i18n/:lang` | Serves any of the 16 verified offline language bundles |
| `GET` | `/api/chat/capabilities` | Reports Copilot v2 mode (`verified_offline` or `grounded_llm`) & 5 workflows |
| `POST` | `/api/chat` | Multi-turn Decision Copilot v2 with structured cards & 1-click UI actions (rate-limited) |
| `POST` | `/api/simulate` | Semester-by-semester simulation, Playbook, Markdown & CSV exports |
| `POST` | `/api/optimize` | Exact 0/1 Knapsack DP aid & legal work-hour optimizer |
| `GET` | `/api/gradbuddy/status` | Reports GradBuddy adapter mode (`offline_verified` or `live`; never exposes secrets) |
| `POST` | `/api/gradbuddy/benchmark` | Cross-checks pathways with optional HTTPS GradBuddy API (5s timeout + $0 offline fallback) |
| `GET` / `POST` / `DELETE` | `/api/plans` | Per-session isolated saved plans (Supabase PostgreSQL RLS in cloud; atomic local disk fallback offline) |

---

## Quickstart ($0 Local Setup · Zero API Keys Required)

```bash
npm install
npm run dev
```

- **Frontend (Vite):** `http://127.0.0.1:5173` (proxies `/api` to `http://127.0.0.1:4177`)
- **Single-port local production build:** `npm run build` then `npx tsx src/server/index.ts` → `http://127.0.0.1:4177`
- **Catalog URL audit:** `npm run verify-links`
- **Optional Cloud Environment Variables (see `.env.example`):**
  - `SUPABASE_URL` & `SUPABASE_PUBLISHABLE_KEY` — enables Supabase PostgreSQL persistence with session-scoped RLS (automatically falls back to local disk when unset).
  - `GRADBUDDY_API_URL` & `GRADBUDDY_API_KEY` — enables live cross-checking against a GradBuddy HTTPS endpoint (strict `net.isIP` SSRF FQDN lockdown; falls back cleanly to verified offline mode).
  - `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` — optional LLM phrasing layer strictly audited by `verifyGroundedReply()`.

---

## Data Integrity, Provenance & Verification Policy

UniAtlas strictly separates **URL reachability** from **claim-level data verification**:

1. **Explicit Claim-Level Provenance (`verificationStatus`):**
   - **`✓ Source-verified` (65/112 flagship university programs [58.0%] & 38/117 flagship scholarships [32.5%]):** Directly audited against 2025–2026 / 2026–2027 official `.edu` & `.gov` fee schedules and scholarship calls with stored `nativeTuitionAmount`, `nativeTuitionCurrency`, `fxRateToUsd`, `fxAsOf`, `entryCohort`, `degreeLevel`, `studentCategory`, `verifiedAt`, and `evidenceExcerpt` (including UTokyo AY2025+ ¥642,960 + ¥282,000 admission fee, Kyoto Univ. ¥535,800 + ¥282,000 admission fee, TUM Non-EU BSc €2,000–€3,000/sem, RWTH Aachen / HU Berlin / TU Berlin €0 tuition + separated mandatory semester contributions, Bologna €2,040 max + €157 mandatory fee, NUS AY25/26 S$27,650 ASEAN MOE cohort-locked rate, ETH Zurich CHF 2,190/sem, EPFL CHF 2,190/sem, TU Delft €17,310/yr, Imperial/UCL/Edinburgh, Harvard/MIT/Georgia Tech/UC Berkeley, UBC/McGill/USyd/UNSW/Auckland, HUST Standard / ELITECH / IT-E10 Data Science & AI separated by official K70 fee tiers, VinUni/RMIT VN/Fulbright VN/FPT, plus 38 claim-verified government & university scholarships with strict Master's-only gating for Australia Awards, Manaaki NZ, GOI-IES Ireland, Helsinki, ETH ESOP, Eiffel & Bologna Talents).
   - **`≈ Estimated benchmark` (remaining catalog entries):** Displayed honestly as estimated benchmarks with direct links to official fee schedules — never falsely labeled as source-verified until individually re-audited.
2. **Strict Fixed vs. Variable Billing (`src/core/finance.ts`):**
   - `fixed_annual`, `fixed_semester`, and `per_semester_block` institutions **never** silently prorate tuition downward on light final semesters. Underload proration occurs strictly for `per_credit`, `per_course`, or `flat_rate_band` institutions with `allowUnderloadProration: true` (e.g., USC `$2,467/unit`).
3. **4-State Scholarship Eligibility Engine (`src/core/scholarship-utils.ts`):**
   - Never returns `ELIGIBLE` when mandatory standardized exams (`SAT`, `GRE`, `TOLC`, `MEXT`) are uncollected (`INSUFFICIENT_INFORMATION`), when external admission/embassy/ISEE gates apply (`MANUAL_REVIEW_REQUIRED`), or when an undergraduate student views a Master's-only award (`INELIGIBLE`).
   - All scholarship simulations are explicitly labeled **Hypothetical Scenarios** (`canSimulateHypothetical`), separating application eligibility from actual award receipt.
4. **Two-Stage Audit Script (`npm run verify-links`):**
   - Stage 1 reports offline claim provenance across all 112 university programs (104 distinct universities), 117 scholarships, and 35 country policies.
   - Stage 2 audits live HTTP reachability across all unique official URLs (institutions + scholarships + all 35 `.gov` country policies), explicitly noting that HTTP `200` confirms reachability only and `403`/`429` bot-walled hosts require manual browser review.

---

## Verification & Security

```bash
npm run typecheck    # tsc --noEmit (strict mode incl. api/index.ts) -> exit 0
npm test             # 158/158 pass across 23 suites (incl. tests/golden-accuracy.test.ts) -> exit 0
npm run build        # Vite production bundle (0 warnings) -> exit 0
npm run verify-links # Offline claim provenance + live HTTP reachability across all 319 unique URLs
```

- **Supabase Security Advisor:** **0 warnings, 0 errors** — `saved_plans` protected by `SECURITY INVOKER` header-scoped RLS (`X-UniAtlas-Session`) + atomic `pg_advisory_xact_lock` 20-plan trigger cap; `partner_referrals` locked down (`401` for public/anon).
- **Hardened Express 5 Backend:** Zero hardcoded secrets; `x-powered-by` disabled; security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`); `64kb` JSON payload cap; `PLAN_ID_REGEX` & `SESSION_ID_REGEX` validation; sliding-window IP rate limiting (`429 Retry-After`); `net.isIP` SSRF lockdown on optional GradBuddy URLs; formula-proof CSV & escaped Markdown exports.

---

## Near-Future Roadmap

- **Opt-In Study-Abroad Partner Handoff (`partner_referrals` schema ready):** Allow students who explicitly opt in (`consent_given = true`) to send their verified 5-school comparison, GPA/IELTS snapshot, and target scholarships directly to a partner education agency via Supabase Database Webhooks — while keeping UniAtlas's core data 100% independent.
- **Live Daily FX Feed & Major-Specific Tuition Tiers:** Complement published base schedules with cached daily exchange rates across native school currencies (`EUR`, `GBP`, `JPY`, `KRW`, `AUD`, `CAD`, `VND`, `USD`) and granular per-major pricing.
- **Scholarship Description Full Localization:** Pre-compile verified native translations for all 117 international scholarship descriptions across priority languages at build time.

---

## AI Usage Disclosure

Per Cosmo Hacks 2026 rules, AI coding assistants were used to accelerate TypeScript architecture, research verification workflows, 16-language localization packs, automated test suites, UI/UX polish, and security auditing. Every university program tuition figure (explicitly tagged as 65 `.edu`-verified schedules/ranges or 47 estimated regional benchmarks across 112 programs / 104 distinct universities), scholarship eligibility rule (38 claim-verified · 79 source-linked), and 35-country student-work / Visa Proof-of-Funds law links directly to its official `.edu` or `.gov` source, and all financial calculations, 16-language parity (`683 × 16`), Supabase RLS isolation, and live user flows are verified by **158 automated tests** (23 suites) and live production browser QA.
