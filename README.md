# UniAtlas — Global University Tuition, Scholarship Intelligence & Degree Simulator

[![Cosmo Hacks 2026](https://img.shields.io/badge/Cosmo%20Hacks%202026-College%2FUniversity-0B1F3A)](https://cosmohacks.devpost.com/)
[![Zero API Keys](https://img.shields.io/badge/Runtime%20Cost-%240%20%7C%20100%25%20Offline%20Ready-F59E0B)](#quickstart)
[![Languages](https://img.shields.io/badge/Languages-16%20Verified%20Offline-047857)](#16-verified-offline-languages)
[![Tests](https://img.shields.io/badge/Tests-105%20passing-059669)](#verification--security)

> **Cosmo Hacks 2026 Submission · Division: `College/University`**
> Helping students worldwide compare verified university tuition, check real scholarship eligibility criteria, and stress-test graduation timelines before committing to student debt.

**UniAtlas** is a full-stack TypeScript global higher-education planner covering **111 verified universities across 35 countries and all 6 inhabited continents**, mapped to **8 major fields** and **116 verified HTTPS scholarships** — with **16 code-split 100%-offline languages (including RTL Arabic)**, live **`USD $` ⇄ `VND ₫`** switching, Light/Dark themes, and a **citation-grounded AI Study-Abroad Assistant**.

---

## Core Capabilities

1. **111 Verified Universities Across 6 Continents & 35 Countries (`src/core/institutions.ts`)**
   - **Citation-First Tuition Policy:** Every tuition figure links directly to an official university or admissions page (published 2025–2026 / 2026–2027 schedules), with unverified living-cost guesses stripped from the comparison cards.
   - **Multi-Region Coverage:** 14 Vietnamese universities across 5 cities (`Hà Nội`, `TP.HCM`, `Đà Nẵng`, `Huế`, `Cần Thơ`), 48 European universities (Western, Northern incl. `Finland`, `Sweden`, `Denmark`, `Norway`, `Estonia`, Southern & Central Europe), 18 North America, 32 Asia, 8 Oceania, 4 Middle East & Africa, and 1 South America.
   - **8 Major Fields Filter & Free 0-to-5 Side-by-Side Comparison:** Filter by continent, country, major (`CS & AI`, `Engineering`, `Business & Finance`, `Medicine & Health`, `Natural Sciences`, `Design & Architecture`, `Law & Policy`, `Humanities & Media`), and compare up to 5 universities with real billing models (per-credit, per-course, per-semester block, and multi-year tuition step schedules).

2. **Global Scholarship Hub & Strict Eligibility Gating (`src/core/scholarships.ts` + `ScholarshipHubPanel.tsx`)**
   - **116 Verified HTTPS Scholarships** (university, government, corporate, need-based, and tuition waivers) mapped directly to institutions and majors.
   - **Transparent Criteria-Count Badges:** Evaluates GPA (4.0 & VN 10-point converter), IELTS, incoming vs. current student stage, research/Olympiad portfolio, leadership/essays, and financial need — showing exact met/total counts (e.g., `Eligible · 3/3`, `1 gap · 2/3`, `Missing 2 · 2/4`), exact blocking reasons, and bond warnings (e.g., NUS 3-year work obligation).
   - **3 Dedicated Views:** *Global Finder (116)*, *Your Compared Schools*, and *5-Stage Hunting Guide*.

3. **Semester-by-Semester Degree Stress-Test, Post-Grad DTI Gauge, Knapsack Apply & Print/PDF Brief (`src/core/finance.ts`)**
   - Models accelerated graduation (AP/transfer credits & flat-rate overloads), 3-year vs. 4-year degrees side by side, failed/retaken credits spilling past Semester 8 where scholarships expire, inflation-scaled tuition waivers, paid Co-op/OJT `$0`-tuition semesters, and **Post-Grad Monthly DTI Affordability** (`Debt-Free` / `Safe <=8%` / `Manageable 8–15%` / `High Burden >15%`) with all localized cashflow alerts.
   - Runs an exact **0/1 Knapsack DP optimizer** (`POST /api/optimize`) with **1-Click Apply to Simulator + Persistent Undo** and exports **Markdown, CSV, GradBuddy-ready JSON, shareable links, and ink-friendly Print / PDF Executive Briefs** (`@media print`).

4. **16 Verified Offline Languages with Dynamic Code-Splitting (`src/client/i18n.tsx`)**
   - `vi` (Tiếng Việt), `en` (English), `fr` (Français), `de` (Deutsch), `es` (Español), `ja` (日本語), `ko` (한국어), `zh-CN` (中文 简体), `zh-TW` (中文 繁體), `pt` (Português), `it` (Italiano), `ru` (Русский), `ar` (العربية · full `dir="rtl"`), `th` (ไทย), `id` (Bahasa Indonesia), `nl` (Nederlands).
   - Every language covers 100% of all **523 UI keys** and the **5-stage hunting roadmap** with lazy-loaded Vite chunks — zero runtime translation API calls, zero HTTP 429 rate-limit failures, and fast initial page loads.

5. **16-Language Agentic Study-Abroad Copilot (`src/server/chat.ts` + `AssistantChatbox.tsx`)**
   - Answers budget, country, major, scholarship-eligibility, and side-by-side comparison questions natively across all 16 languages strictly from verified catalog records — returning clickable official source URLs AND **agentic 1-click UI actions** (load recommended schools while preserving applied scholarships, apply catalog filters, or jump to Scholarships/Simulator).

---

## Screenshots

### Page 1 — Global Tuition Explorer & 3-Step Onboarding (Desktop `1440×900`)
![UniAtlas Global Tuition Explorer](docs/screenshots/dashboard-overview.png)

### Multilingual Deep Navy + Gold UI (`Deutsch` — 1 of 16 Verified Offline Languages)
![UniAtlas Multilingual View](docs/screenshots/multilingual-de.png)

---

## Architecture & API

| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health & `College/University` division metadata |
| `GET` | `/api/institutions` | 111 verified universities across 35 countries & 6 continents |
| `GET` | `/api/scholarships` | 116 verified HTTPS scholarships + 5-stage hunting playbook |
| `GET` | `/api/presets` | Curated baseline profile & aid catalog templates |
| `GET` | `/api/i18n/:lang` | Serves any of the 16 verified offline language bundles |
| `POST` | `/api/chat` | Citation-grounded study-abroad assistant (rate-limited) |
| `POST` | `/api/simulate` | Semester-by-semester simulation, Playbook, Markdown & CSV exports |
| `POST` | `/api/optimize` | Exact 0/1 knapsack DP aid & work-hour optimizer |
| `GET` | `/api/gradbuddy/status` | Reports GradBuddy adapter mode (`offline_verified` by default or `live` when env-configured; never exposes secrets) |
| `POST` | `/api/gradbuddy/benchmark` | Cross-checks verified pathways with optional HTTPS GradBuddy API (5s timeout + $0 offline fallback) and returns clean `uniatlas-gradbuddy-v1` JSON |
| `GET` / `POST` / `DELETE` | `/api/plans` | Per-session isolated atomic JSON snapshots (`X-UniAtlas-Session`) |

---

## Quickstart ($0 Local Setup · Zero API Keys)

```bash
npm install
npm run dev
```

- **Frontend (Vite):** `http://127.0.0.1:5173` (proxies `/api` to `http://127.0.0.1:4177`)
- **Single-port production serve:** `npm run build` then `npx tsx src/server/index.ts` → `http://127.0.0.1:4177`
- **Catalog URL audit:** `npm run verify-links`
- **Optional GradBuddy API Bridge ($0 Offline Default):** UniAtlas runs 100% offline with zero API keys by default (`mode: "offline_verified"`). To enable live cross-checking against a GradBuddy-compatible HTTPS endpoint, optionally set `GRADBUDDY_API_URL` (strict SSRF-validated HTTPS host) and `GRADBUDDY_API_KEY` before starting the server; any timeout or upstream error falls back gracefully to UniAtlas's verified local engine.

---

## Verification & Security

```bash
npm run typecheck    # tsc --noEmit (strict mode) -> exit 0
npm test             # 105/105 pass (20 suites: finance & DTI/knapsack apply, SSRF-hardened GradBuddy bridge, v2 trajectory, v3 catalog, workspace-state, 16-lang agentic chat, i18n 16-lang parity, export, API & session isolation)
npm run build        # Vite production bundle with lazy-loaded language chunks -> exit 0
```

- Zero hardcoded secrets; `x-powered-by` disabled; security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`).
- `64kb` JSON payload cap; allowlist validation incl. `https:`/`http:` URL checks; `PLAN_ID_REGEX` & `SESSION_ID_REGEX` path-traversal blocking.
- Per-browser `X-UniAtlas-Session` saved-plan isolation, sliding-window IP rate limiting (`429 Retry-After`) on chat and plan writes, atomic file writes with corrupt-file quarantine, and formula-proof CSV / escaped Markdown exports.

---

## Near-Future Roadmap

- **Study-Abroad Partner Counselor Handoff:** Optional 1-click export of a student's GPA/IELTS readiness snapshot and shortlisted universities/scholarships to partner education advisors for 1-on-1 essay, visa, and admissions support.
- **Live Multi-Currency FX & Major-Specific Tuition Tiers:** Store native school currencies (`EUR`, `GBP`, `JPY`, `KRW`, `AUD`, `VND`, `USD`) with cached daily FX rates and per-major tuition schedules (Medicine vs. Engineering vs. Business).
- **Optional LLM-Backed Multilingual RAG:** Layer an optional LLM provider on top of the existing citation-grounded retriever for open-ended advising across all 16 languages.
- **Full Scholarship Content Localization:** Pre-compile verified Vietnamese (and priority market) translations for all 116 international scholarship descriptions and tips at build time.

---

## AI Usage Disclosure

Per Cosmo Hacks 2026 rules, AI coding assistants were used to accelerate TypeScript architecture, multilingual dictionary authoring, automated test suites, UI/UX design refinement, and security auditing. Every tuition figure and scholarship entry links to its official university or government source, and all financial calculations, 16-language parity checks, security guards, and responsive user flows are verified by 105 automated tests and live browser QA.
