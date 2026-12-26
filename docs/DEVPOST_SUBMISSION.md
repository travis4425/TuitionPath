# UniAtlas — Cosmo Hacks 2026 Devpost Submission Copy

> Copy and paste each section directly into the Devpost submission form for **Cosmo Hacks 2026**.  
> **Division:** `College/University` (double-check your Devpost registration profile + Discord before submitting!)  
> **Prizes / Tracks to Select:** `College+ Division` + `GradBuddy — Best Overall Project`

---

## Project Name
**UniAtlas**

## Elevator Pitch / Tagline (max 200 chars)
Compare 111 verified global universities, 116 official scholarships, and 35 countries' `.gov` student-work & Visa Proof-of-Funds laws — with a citation-grounded AI Copilot.

## Try It Out Links
- **Live Web App (Vercel + Supabase):** https://uniatlas-eight.vercel.app
- **Public GitHub Repository:** https://github.com/travis4425/TuitionPath

---

## Inspiration
Choosing a university or planning to study abroad is one of the highest-stakes financial decisions a student and their family ever make — yet the information students rely on is fragmented, outdated, and misleading:
- **Sticker prices hide real mechanics:** 3-year European/Australian degrees vs. 4-year US/Vietnamese degrees, multi-year tuition step escalations, per-credit vs. per-course billing (e.g., RMIT's 24-course model), and what happens if a student accelerates with AP credits or fails/retakes a semester past an 8-semester scholarship cap.
- **Fake or unverified scholarship promises:** Students routinely see "up to 100% scholarship" ads without knowing whether incoming vs. current students qualify, what GPA/IELTS threshold blocks them, or whether a scholarship carries a 3-year work bond (like Singapore's MOE Tuition Grant).
- **Hidden legal work & visa walls:** Many calculators casually assume students can work 20 hours/week from Day 1 or take bank loans that international students cannot legally access — ignoring real `.gov` laws like South Korea & Switzerland's **6-month waiting period**, Turkey's **12-month waiting period**, US F-1 **on-campus Year-1 limits**, Singapore/Netherlands **16 hr/week caps**, and mandatory **Year-1 Visa Proof-of-Funds** (e.g., Germany's €11,904 Sperrkonto).

We built **UniAtlas** so any student — whether comparing domestic Vietnamese universities or 35 study-abroad destinations across 6 continents — can run real, transparent, **citation-backed** math before committing a single dollar.

---

## What It Does
UniAtlas is an independent, full-stack decision platform organized into **3 focused workspaces** plus an interactive **Decision Copilot**:

1. **Tuition & Side-by-Side Comparison Matrix (`#tuition`)**
   - Browse and filter **111 verified universities** across **35 countries and all 6 inhabited continents** by continent, country, search query, and **8 major fields** (`CS & AI`, `Engineering`, `Business & Finance`, `Medicine & Health`, `Natural Sciences`, `Design & Architecture`, `Law & Policy`, `Humanities & Media`).
   - Compare **1 to 5 schools side by side** in an analytical matrix with a sticky metric column, *"Differences only"* filter, *"Pin baseline"* (`+$X` / `-$X` deltas), Best-in-Row highlights, Quick Verdict Strip, dynamic **Best Eligible Scholarship** + 1-click Apply, **Potential Net Tuition**, and an interactive **Tuition Visual Diff Chart**.

2. **Global Scholarship Hub & Counterfactual Unlock Coach (`#scholarships`)**
   - Search **116 verified HTTPS scholarships** (university, government, corporate, need-based, and tuition waivers) across 3 tabs: *Global Finder*, *Your Compared Schools*, and *5-Stage Hunting Guide*.
   - Instant eligibility gating against your GPA (4.0 & Vietnam 10-point converter), IELTS, student stage, research/Olympiad portfolio, leadership/essays, and financial need — showing exact blocking reasons and service-bond warnings.
   - **Counterfactual Upgrade Unlock Bar:** Quantifies exactly how many scholarship dollars unlock if you raise your GPA (+0.2 / +0.5), IELTS (+0.5 / +1.0), or add leadership/research credentials.

3. **Degree Stress-Test, `.gov` Legal Work Timeline & 0/1 Knapsack Optimizer (`#simulator`)**
   - **35/35 Countries' `.gov` Policy Database (140 verified `.gov` HTTPS URLs):** Statutory minimum wages, legal work-hour caps, mandatory waiting periods (`$0` legally enforced during Sem 1 in KR/CH or Year 1 in TR), prohibited job sectors, Year-1 Visa Proof-of-Funds, and Post-Study Work Visas.
   - **Honest Funding Gap Readiness (Zero Assumed Bank Loans):** Instead of fabricating bank loan APRs or debt-to-income ratios for students who have no bank partner, UniAtlas transparently computes your **Net Funding Gap** and **Year-1 `.gov` Visa Proof-of-Funds readiness**.
   - **Semester-by-Semester What-If Stress-Test + 0/1 Knapsack Optimizer:** Simulate fast-track graduation (AP/transfer credits), retake cliffs (failed credits spilling into Semester 9 after aid expires), paid Co-op/OJT semesters, and optimize legal aid/work mixes under your country's exact legal hour cap with **1-Click Apply + Undo**.

4. **UniAtlas Decision Copilot v2 (`Ctrl/Cmd+K`)**
   - Expandable right-side assistant with **5 structured multi-turn workflows** (*5-School Portfolio Builder*, *Scholarship Gap Coach*, *Deep Country & Policy Compare*, *Live What-If Runner*, and *Admission/Visa Checklist Brief*) running 100% offline at `$0` by default — plus an optional LLM synthesis layer strictly audited by `verifyGroundedReply()` so it can never hallucinate tuition numbers, URLs, or bank loans.

5. **Built for Global Students**
   - **16 verified 100%-offline languages** (including RTL Arabic), live **`USD $` ⇄ `VND ₫`** currency toggle, Light/Dark themes, **Supabase PostgreSQL** cloud saved plans (isolated per browser session via RLS), shareable URL links, formula-proof **CSV / Markdown / GradBuddy JSON** exports, and **1-Click Print / PDF Executive Briefs**.

---

## How We Built It
- **Frontend:** React 19, TypeScript (strict mode), Vite 6 with dynamic code-splitting across 16 offline language packs and lazy-loaded analytical panels (`436 kB` main chunk / `138 kB` gzip, `Be Vietnam Pro` typography, Deep Navy `#0B1F3A` + Gold `#F59E0B` palette).
- **Backend & Compute:** Express 5 REST API deployed as a **Vercel Serverless Function** (`api/index.ts`, Node.js 26 on Fluid Compute, pinned to **`sin1` Singapore**) alongside Vercel CDN static hosting.
- **Database & Security:** **Supabase PostgreSQL** (`ap-southeast-1` Singapore) with header-scoped **Row Level Security (RLS)** via `X-UniAtlas-Session`, an atomic `pg_advisory_xact_lock` trigger capping 20 plans/session, and a locked-down `partner_referrals` table (`401` public) ready for future opt-in study-abroad agency handoffs. Local development falls back cleanly to atomic disk JSON storage (`$0` offline).
- **GradBuddy Integration:** Built an optional, SSRF-hardened (`node:net` `isIP` + public FQDN check) **GradBuddy API bridge** (`GET /api/gradbuddy/status`, `POST /api/gradbuddy/benchmark`) with a 5-second timeout and seamless `$0` verified-offline fallback.
- **Testing & Link Auditing:** **122 automated tests across 22 suites** (`node:test`) covering finance math, 35-country `.gov` policies, 16-language 665-key parity, Copilot v2 workflows, hallucination guards, Supabase RLS adapter, and Express security — plus an automated `verify-links.ts` link checker.

---

## Challenges We Ran Into
1. **Eliminating Unverified Assumptions & "Hidden Traps" in Education Calculators:** Early prototypes included estimated living costs and generic loan/DTI projections. Auditing our own product revealed those figures weren't backed by official bank partners or real student-work laws — so we completely stripped bank loan/DTI speculation and built a **35-country `.gov` legal work & Visa Proof-of-Funds database (140 verified `.gov` URLs)** that enforces real waiting periods (`KR`/`CH` 6 months, `TR` 12 months) and country hour caps right inside the math engine.
2. **Preventing Runtime Translation Rate-Limits & Mixed-Language Leaks:** Runtime third-party translation hit HTTP `429` errors and produced mixed-language screens. We engineered **16 complete, build-time code-split offline language packs (`665 keys × 16 languages`)** enforced by automated parity tests.
3. **Zero-Warning Supabase RLS + Node 26 ESM on Vercel:** Securing per-session `saved_plans` without exposing a service-role key or triggering Supabase `SECURITY DEFINER` advisories required switching to `SECURITY INVOKER` header-scoped RLS (`uniatlas_request_session_id()`) — achieving **0 warnings in Supabase Security Advisor**. Deploying Express 5 on Vercel's Node 26 ESM runtime also surfaced strict `.js` relative import resolution, which we fixed across 28 server/core modules and verified via raw Node ESM loading before shipping.

---

## Accomplishments That We're Proud Of
- **100% Citation-Backed Global Coverage:** 111 universities, 116 scholarships, and 35 countries' `.gov` laws (140 `.gov` URLs) — zero fabricated prices, zero broken links, zero assumed loans.
- **Production Cloud Deployment in Asia-Pacific:** Live on **https://uniatlas-eight.vercel.app** (`Vercel sin1` + `Supabase ap-southeast-1`) with **0 runtime errors**, **0 Supabase Security Advisor lints**, and **122/122 automated tests passing**.
- **True Multi-Turn Decision Copilot at `$0` Runtime Cost:** 5 structured workflows with interactive cards and a deterministic `verifyGroundedReply()` hallucination gate.
- **Accessible Globally:** 16 complete offline languages (including RTL Arabic), Light/Dark themes, mobile-responsive layout, and 1-click Print/PDF briefs.

---

## What We Learned
- **Honest constraints beat fake precision:** Telling a student *"South Korea prohibits off-campus work for your first 6 months (`.gov` link)"* and *"Germany requires €11,904 Visa Proof-of-Funds upfront"* is far more valuable than showing an optimistic loan slider.
- **Self-auditing with adversarial review loops works:** Running multi-round audits caught subtle math edge cases (3-year `per_credit` scaling, scholarship bond leakage when swapping awards, IPv4-mapped IPv6 SSRF edge cases in `new URL()`) long before judges ever saw the app.

---

## What's Next for UniAtlas
- **Opt-In Study-Abroad Advisor Handoff:** Activate the already-provisioned `partner_referrals` Supabase table with explicit student consent (`consent_given = true`) and Database Webhooks so students who want 1-on-1 essay/visa guidance can share their verified 5-school plan with vetted education partners in one click.
- **Live Daily Multi-Currency FX & Per-Major Tuition Schedules:** Add daily cached FX conversion across native tuition currencies and finer-grained tuition differences across Medicine, Engineering, and Business tracks.
- **Full Native Localization of Scholarship Descriptions:** Pre-compile verified translations of all 116 scholarship descriptions and hunting tips across priority markets.

---

## Built With (Devpost Tags)
`typescript`, `react`, `vite`, `express`, `nodejs`, `postgresql`, `supabase`, `vercel`, `html5`, `css3`

---

## AI Usage Disclosure (Cosmo Hacks 2026 Requirement)
AI coding assistants were used during the official Cosmo Hacks 2026 build window to accelerate TypeScript engineering, 16-language localization packs, automated test authoring, UI/UX refinement, and security auditing. All architecture decisions, product audits, data verification against official `.edu`/`.gov` sources, cloud deployment configuration, and final QA were directed and verified by us, backed by **122 automated tests** and live production verification.
