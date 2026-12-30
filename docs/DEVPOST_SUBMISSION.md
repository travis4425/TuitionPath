# UniAtlas — Cosmo Hacks 2026 Devpost Submission Copy (V14)

> Copy and paste each section directly into the Devpost submission form for **Cosmo Hacks 2026**.  
> **Division:** `College/University` (`College+`) — verify both your Devpost registration answers and Cosmo Hacks Discord profile before submitting!  
> **Target Tracks / Prizes:** `College+ Main Division` · **`GradBuddy — Best Overall Project ($300 track)`** · `Best Technical Implementation`  
> **Submission Deadline:** **January 18, 2027 at 4:00 PM CST** *(January 19, 2027 at 5:00 AM GMT+7)*

---

## Project Name
**UniAtlas**

## Elevator Pitch / Tagline (191 / 200 chars)
Evidence-based study-abroad affordability & risk simulator: 112 university programs (104 schools), 117 scholarships (4-state gating), 35 `.gov` work/visa laws & Multiple-Choice Knapsack DP.

## Try It Out Links
- **Live Web App (Vercel + Supabase):** https://uniatlas-eight.vercel.app
- **Public GitHub Repository:** https://github.com/travis4425/TuitionPath

---

## Inspiration
Choosing a university or planning to study abroad is one of the highest-stakes financial optimization problems a student and their family will ever face — yet existing college directories and calculators (like Studyportals or generic ROI widgets) act as static sticker-price listings that hide four real traps:

1. **Published Sticker Prices ≠ Simulated Reality:** A student taking 15 credits/semester in a 132-credit program (like HUST Vietnam) graduates in **4.5 years (9 semesters)**, not 4.0 years — changing both Year-1 cashflow and Year-5 tuition. Worse, universities publish very different tuition tiers under the same school name (e.g., HUST Standard 28–35M VND vs. ELITECH 35–45M VND vs. IT-E10 Data Science & AI 64–67M VND), and fixed-semester institutions (UTokyo, TUM) **do not** prorate tuition down on a light final term.
2. **False-Positive Scholarship Promises:** Many sites advertise *"up to 100% scholarships"* without checking whether an award is **Master's-only** for a student's country (e.g., Australia Awards DFAT Vietnam, Manaaki NZ Vietnam, Ireland GOI-IES, Bologna International Talents), requires uncollected **SAT/GRE/TOLC** exams, carries a **3-year work bond** (NUS MOE Tuition Grant), or cannot legally stack with another 100% tuition award (GKS + KAIST Full).
3. **Unlawful Student-Work & Fake Bank-Loan Assumptions:** Generic calculators assume students can work 20 hrs/week from Day 1 or take bank loans with invented APRs — ignoring real `.gov` laws such as **6-month waiting periods** in South Korea & Switzerland (`$0` off-campus work in Semester 1), **12-month waiting periods** in Turkey, **16 hr/week caps** in Singapore & the Netherlands, and mandatory **Year-1 Visa Proof-of-Funds** (e.g., Germany's €11,904 blocked account).
4. **Unconfirmed Aid Distorting Financial Decisions:** Treating a *hypothetical* competitive scholarship as guaranteed money tricks families into choosing a school with a $0 fake funding gap over a truly affordable baseline option.

Inspired directly by **GradBuddy's Cosmo Hacks workshop ("Packing Your Knapsack for College: Big Life Decisions as Optimization Problems")**, we built **UniAtlas** — not as another university search directory, but as an **evidence-based education affordability and risk simulator** where every number is auditable, every legal constraint is enforced in code, and every assumption is transparent.

---

## What It Does
UniAtlas is a 100%-independent full-stack TypeScript platform organized into **3 streamlined workspaces** + an expandable **Decision Copilot** (`Ctrl/Cmd+K`):

### 1. Tuition Explorer & 5-Tab Comparison Dashboard (`#tuition`)
- Filter **112 university programs across 104 distinct universities** (**65/112 = 58.0% directly `.edu`-verified schedules & ranges** · 47 regional benchmarks) spanning **35 countries, all 6 inhabited continents**, and **8 major fields** (`CS & AI`, `Engineering`, `Business & Finance`, `Medicine & Health`, `Natural Sciences`, `Design & Architecture`, `Law & Policy`, `Humanities & Media`).
- **Free 1-to-5 Side-by-Side Comparison Matrix** with a collapsible selector (6 programs/page pagination + instant jump), 5 structured tabs (*Overview*, *Tuition & Fees*, *Scholarships*, *Visa & Work*, *All Metrics*), *"Differences only"* toggle, *"Pin baseline"* (`+$X` / `-$X` deltas), and a **Horizontal Grouped Tuition Diff Chart**.
- **Zero-Drift Billing & Pacing Transparency:** Explicitly separates **Published Annual Tuition (Y1)** vs. **Simulated Annual Tuition (Y1)** with the exact credit-pacing formula (`15 / 16.5 cr/sem`), **Standard Duration (`4.0 yrs · 8 sems`)** vs. **Projected Completion (`4.5 yrs · 9 sems`)**, **Tuition vs. One-Time Admission Fees vs. Mandatory Semester Fees** (e.g., UTokyo ¥642,960 + ¥282,000 admission; RWTH Aachen / HU Berlin / TU Berlin €0 tuition + separated Semesterbeitrag), and **Full Dynamic Years 1..N Schedules** (including Year 5 partial semesters).

### 2. Global Scholarship Hub & 4-State Eligibility Engine (`#scholarships`)
- **117 scholarships with official HTTPS links** (**38/117 = 32.5% claim-level verified** against official 2025–2026 calls · 79 source-linked), paginated cleanly with sticky filters and a slide-out 5-stage Hunting Guide drawer.
- **Strict 4-State Eligibility Engine (`ELIGIBLE` · `INELIGIBLE` · `INSUFFICIENT_INFORMATION` · `MANUAL_REVIEW_REQUIRED`):** Evaluates GPA (4.0 & Vietnam 10-point converter), IELTS, degree level (`bachelor` vs. `master`), incoming vs. current stage, SAT/GRE/TOLC gates, admission offer status, portfolio/Olympiad, leadership, and financial need — **never** marking exam-gated or committee-interview awards as `ELIGIBLE`, and blocking undergrads cleanly from Master's-only awards.
- **Counterfactual Scholarship Unlock Coach (`computeProfileUpgradeImpacts`):** Quantifies exact scholarship dollars unlocked by raising GPA (+0.2 / +0.5), IELTS (+0.5 / +1.0), or building research/leadership credentials.

### 3. Degree Stress-Test, `.gov` Legal Work Laws & Multiple-Choice Knapsack Optimizer (`#simulator`)
- **5 Focused Tabs:** *Financial Simulator*, *Visa & Work Rights*, *Degree Timeline*, *Funding Optimizer*, and *Decision Playbook*.
- **35/35 Countries' `.gov` Policy Database (140 official `.gov` HTTPS URLs):** Enforces real statutory minimum wages, legal term/holiday work-hour caps, mandatory waiting periods (`$0` legally enforced during Sem 1 in KR/CH and Year 1 in TR), prohibited sectors, Year-1 Visa Proof-of-Funds, and Post-Study Work Visas.
- **Honest Applied vs. Available vs. Surplus Funding Accounting (Zero Fake Bank Loans):** UniAtlas does **not** partner with banks or fabricate loan APR/DTI ratios. Every simulation strictly satisfies `Aid Applied + Self-Funding Applied + Funding Gap = 100% Total Cost` — displaying unused family/work budget transparently as **Surplus Funding** (`+$X`) instead of overflowing the cost chart.
- **Baseline vs. Hypothetical Separation:** Unconfirmed simulated scholarships **never** corrupt **Baseline Funding Gap** or **Baseline Net Economic Cost** — recommendations always show *Without Confirmed Scholarship* first and *With Hypothetical Scholarship* separately.
- **Exact Multiple-Choice Knapsack Optimizer (`POST /api/optimize`):** Implements **Exact Branch-and-Bound** (with a **Multi-Sum Pareto DP** fallback for large catalogs) enforcing mutual exclusion groups (`primary_tuition_award` preventing GKS + KAIST 100% double-counting), `<=100%` combined tuition-waiver caps, immediate stop when `gap = $0`, minimum work hours, minimum aid overshoot, and **1-Click Apply + Undo** with strict Baseline invariance.

### 4. Grounded Decision Copilot v2 (`Ctrl/Cmd+K`) & Global Accessibility
- **5 Guided Multi-Turn Workflows** (*5-School Portfolio Builder*, *Scholarship Gap Coach*, *Deep Country Compare*, *Live What-If Stress-Test Runner*, *Admission/Visa Checklist Brief*) running 100% offline at `$0` by default — plus an optional LLM synthesis layer gated by `verifyGroundedReply()` (rejects any unverified URL, invented figure, or bank-loan claim).
- **16 Verified 100%-Offline Languages (`683 UI keys × 16 languages`**, including RTL Arabic), live **`USD $` ⇄ `VND ₫`** toggle, Light/Dark themes, interactive **3D World Globe** overview, **Supabase PostgreSQL RLS** saved plans, shareable URLs, formula-proof **CSV / Markdown / GradBuddy JSON** exports, and **1-Click Print / PDF Executive Briefs**.

---

## How We Built It
- **Frontend:** React 19, TypeScript (strict mode), Vite 6 with dynamic code-splitting across 16 offline language packs and lazy-loaded analytical panels (`477 kB` main chunk / `152 kB` gzip, `Be Vietnam Pro` typography, responsive down to `390px` mobile with `overflow-x: clip`).
- **Backend & Cloud:** Express 5 REST API deployed as a **Vercel Serverless Function** (`api/index.ts`, Node.js 26 Fluid Compute, pinned to **`sin1` Singapore**) + Vercel Global Edge CDN.
- **Database & Security:** **Supabase PostgreSQL** (`ap-southeast-1` Singapore) with `SECURITY INVOKER` header-scoped **Row Level Security (RLS)** via `X-UniAtlas-Session`, atomic `pg_advisory_xact_lock` 20-plan/session trigger cap, and a locked-down `partner_referrals` table (`401` public) ready for future opt-in agency handoffs. **0 warnings and 0 errors in Supabase Security Advisor**, with automatic `$0` local disk fallback offline.
- **GradBuddy Adapter:** Optional, SSRF-hardened (`node:net` `isIP` + FQDN lockdown) GradBuddy API bridge (`GET /api/gradbuddy/status`, `POST /api/gradbuddy/benchmark`) with 5s timeout and `$0` verified-offline fallback.
- **Verification & Quality Engineering:** **158 automated tests across 23 suites** (`node:test`) including `tests/golden-accuracy.test.ts` (independent `.edu`/`.gov` golden checks + **672/672 live accounting identity assertions** across all 112 programs × 3 budget tiers × 2 living-cost modes + CSV Co-op parity + 16-language 683-key parity + Knapsack exactness + Supabase RLS + Express security), plus `npm run verify-links` two-stage provenance & URL reachability auditor.

---

## Challenges We Ran Into & How Iterative Auditing Improved UniAtlas
We ran **14 rounds of adversarial auditing** (simulating strict hackathon judges and real student edge cases) — and every failure taught us to build stronger mathematical invariants rather than surface patches:
1. **Eliminating Unverified Claims & Separating Provenance:** Early builds labeled the entire catalog "verified." We introduced an explicit 4-tier provenance model (`verified`, `verified_range`, `estimated`, `unverified`), audited **65/112 programs (58.0%)** and **38/117 scholarships (32.5%)** directly against 2025–2026 `.edu`/`.gov` schedules (catching real errors such as UTokyo's AY2025+ ¥642,960 hike, UC Berkeley not participating in TAG, HUST IT-E10 AI's 64–67M VND tier vs. standard ELITECH 35–45M VND, and 4 Master's-only government scholarships), and labeled remaining entries honestly as regional benchmarks via a single source of truth (`CATALOG_METADATA` / `GET /api/metadata`).
2. **Preventing Scholarship Double-Counting & Baseline Contamination:** Early optimizer prototypes used a greedy heuristic that could stack two 100% waivers (GKS + KAIST) or leak hypothetical awards into Baseline Funding Gap. We replaced it with an exact **Multiple-Choice Branch-and-Bound + Multi-Sum Pareto DP** solver with mutual-exclusion groups and strict `baselineFundingGapUsd` / `baselineTrueNetEconomicCostUsd` invariance verified by multi-school Apply → Switch → Undo regression tests.
3. **Zero-Drift Accounting & Credit-Pacing Parity:** Rounding `132 / 8 = 16.5` credits/semester to `17` caused subtle Year-1 tuition drift, and plotting raw family capacity > total cost made charts look inconsistent. We fixed exact `standardCreditsPerYear = (totalDegreeCredits / standardSemesters) * 2`, exposed `Published` vs. `Simulated` Y1 tuition & `Standard` vs. `Projected` duration side-by-side, and enforced `Aid + Applied Self-Funding + Gap = Total Cost` + separate `Surplus Funding` across UI, Markdown, and CSV exports (**672/672 passing checks**).

---

## Accomplishments That We're Proud Of
- **Turning an Idea into an Audit-Grade Financial Engine (14 Adversarial Rounds):** Evolved UniAtlas from a basic tuition tracker into a decision-grade simulator backed by **158 passing automated tests across 23 suites** and **672/672 live accounting-identity checks** (`Aid + Applied Self-Funding + Gap = Total Cost` across all 112 programs, 3 budget tiers, and 2 living-cost modes — zero violations).
- **Honest, Primary-Source Provenance at Global Scale:** Audited **65/112 (58.0%) university programs** and **38/117 (32.5%) scholarships** directly against 2025–2026 `.edu`/`.gov` schedules — catching real-world edge cases like UTokyo's AY2025+ ¥642,960 hike, HUST's separate IT-E10 Data Science & AI tier (64–67M VND vs. 35–45M ELITECH), German public €0 tuition vs. mandatory Semesterbeitrag separation, and 4 Master's-only government scholarships — while tagging remaining entries transparently as regional benchmarks rather than inflating claims.
- **Real `.gov` Legal Enforcement + Exact Multiple-Choice Knapsack DP:** Compiled **140 official `.gov` links across all 35 countries** to enforce legal work-hour caps, mandatory waiting periods (`KR`/`CH` 6 months, `TR` 12 months), and Year-1 Visa Proof-of-Funds, paired with an exact **Multiple-Choice Branch-and-Bound + Multi-Sum Pareto DP** solver that prevents 100% scholarship double-counting and protects Baseline invariance with 1-click Apply & Undo.
- **Production Cloud & True Global Accessibility at `$0` Runtime Cost:** Shipped live on **Vercel (`sin1`) + Supabase PostgreSQL RLS (`ap-southeast-1`)** with **0 Supabase Security Advisor warnings**, **0 Vite build warnings**, **16 complete offline languages (`683 × 16` keys, including RTL Arabic)**, Light/Dark themes, an interactive 3D Globe, and an offline-first Decision Copilot guarded by `verifyGroundedReply()`.

---

## What We Learned
- **Accuracy and honesty beat feature count in student finance:** Showing a student *"Australia Awards Vietnam is Master's-only (Ineligible)"*, *"South Korea prohibits off-campus work for your first 6 months (`.gov` link)"*, or *"16 credits/semester on a 132-credit degree adds a Year-5 term"* is infinitely more helpful than flashing optimistic sticker numbers or invented bank-loan sliders.
- **Unconfirmed aid must never contaminate baseline decisions:** Mixing hypothetical competitive scholarships into a school's baseline Funding Gap or net cost silently distorts recommendations — enforcing strict `Baseline (without confirmed scholarship)` vs. `Hypothetical` separation across the math engine, Optimizer, Playbook, and exports fixed an entire class of misleading edge cases.
- **Mathematical invariants catch bugs that spot-checks miss:** Writing global property tests across all 112 programs (like `tuitionStepSchedule[0] === annualTuitionYears1To2`, exact `per_credit` pacing parity, and 672-combination Applied/Surplus accounting checks across UI + CSV) caught subtle real defects — such as CSV exports dropping Co-op earnings and `Math.round(16.5) = 17` credit drift — before users or judges ever encountered them.
- **Adversarial self-auditing compounds quality fast:** Treating every version like a strict independent audit forced us to move from *"it works on the happy path"* to single-source metadata (`CATALOG_METADATA`), deterministic schema migration (`DATASET_VERSION`), and clean progressive disclosure (5-tab Matrix, 5-tab Simulator, paginated 9-card Scholarship Hub).

---

## Verification, Audits & Evidence Summary
Rather than relying on unverified claims, UniAtlas underwent **14 rounds of adversarial QA** simulating strict hackathon judging and real student edge cases:
- **158 / 158 automated tests passing across 23 suites** (`npm test`), including `tests/golden-accuracy.test.ts` validating primary-source `.edu`/`.gov` fixtures independently of catalog code.
- **672 / 672 live accounting-identity checks** (`112 programs × 3 family-budget tiers × 2 living-cost modes`, `0` violations) proving `Aid Applied + Self-Funding Applied + Funding Gap === Total Cost` across UI, Markdown, and CSV exports.
- **65 / 112 (58.0%) university programs** directly audited against 2025–2026 `.edu` fee schedules & **38 / 117 (32.5%) scholarships** audited claim-by-claim against official 2025–2026 calls (`CATALOG_METADATA` / `GET /api/metadata`).
- **683 UI keys × 16 offline languages** verified with `0` missing keys and `0` placeholder mismatches (`tests/i18n.test.ts`).
- **0 Supabase Security Advisor warnings/errors** on production PostgreSQL RLS (`ap-southeast-1`) and `0` build warnings on Vercel (`sin1`).

---

## Honest Limitations & Data Scope
- **Partial Claim-Level Coverage:** `65/112` (58.0%) university programs and `38/117` (32.5%) scholarships are audited claim-by-claim against 2025–2026 `.edu`/`.gov` schedules; the remaining `47` programs and `79` scholarships are explicitly tagged as regional benchmarks / source-linked entries with direct official URLs for user verification.
- **Indicative FX Rates:** Native tuition amounts (`VND`, `EUR`, `GBP`, `JPY`, `KRW`, `SGD`, `CHF`, `AUD`, `CAD`, `HKD`, `CNY`, `TWD`, `SEK`) are converted using dated snapshot FX rates (`fxAsOf: 2026-12-29`) rather than a live paid FX feed.
- **Advisory Planning Only:** UniAtlas is an independent educational planning simulator, not an admissions office, immigration attorney, or licensed financial advisor.

---

## What's Next for UniAtlas
- **Expand Claim-Level Verification to 100%:** Complete claim-by-claim audits for the remaining 47 regional benchmark programs and 79 source-linked scholarships with automated yearly cohort refresh checks.
- **Opt-In Study-Abroad Advisor Handoff (`partner_referrals` schema already provisioned):** Allow students who explicitly opt in (`consent_given = true`) to export their verified 5-school comparison and profile snapshot to vetted education advisors while keeping UniAtlas's core data 100% independent.
- **Live Daily FX Feed & Granular Per-Major Tuition Schedules:** Add cached daily multi-currency FX rates and separate faculty-specific tracks (Medicine, Architecture, Engineering, Business) for all multi-tier universities.

---

## Built With (Devpost Tags)
`typescript`, `react`, `vite`, `express`, `nodejs`, `postgresql`, `supabase`, `vercel`, `html5`, `css3`

---

## AI Usage Disclosure (Cosmo Hacks 2026 Requirement)
Per Cosmo Hacks 2026 rules, AI coding assistants were used during the official build period (Dec 19, 2026 – Jan 18, 2027) to accelerate TypeScript architecture, primary-source verification workflows, 16-language localization packs, automated regression tests, UI/UX polish, security auditing, and neural text-to-speech English narration for the demo video. Every architecture choice, primary-source `.edu`/`.gov` audit, cloud deployment decision, and adversarial bug closure was directed, reviewed, and verified by us — backed by **158 automated tests (23 suites)**, `0` Supabase Security Advisor warnings, and live production verification at https://uniatlas-eight.vercel.app.
