# TuitionPath — Global Degree Blueprint, Real Tuition & Scholarship Hunter

[![Cosmo Hacks 2026](https://img.shields.io/badge/Cosmo%20Hacks%202026-College%2FUniversity-0a1120)](https://cosmohacks.devpost.com/)
[![GradBuddy Track](https://img.shields.io/badge/Track-GradBuddy%20Best%20Overall%20(%24200)-047857)](https://cosmohacks.devpost.com/#prizes)
[![Zero API Keys](https://img.shields.io/badge/Runtime%20Cost-%240%20%7C%20No%20API%20Keys-b45309)](#quickstart)
[![Tests](https://img.shields.io/badge/Tests-56%20passing-059669)](#verification--security)

> **Cosmo Hacks 2026 Submission · Division: `College/University`**
> Targeting both **College+ Main Division** ($400 / $200 / $100) and **GradBuddy — Best Overall Project** ($200 cash).

**TuitionPath** is a full-stack TypeScript degree finance planner, **semester-by-semester blueprint**, and **Scholarship Hunting Hub** covering **28 verified universities across 5 Vietnamese cities/provinces (`Hà Nội`, `TP.HCM`, `Đà Nẵng`, `Huế`, `Cần Thơ`) and 7 international destinations (`US`, `Canada`, `Australia`, `Singapore`, `Germany`, `Japan`, `South Korea`)**, mapped to **21 real university/government/corporate scholarships** with readiness scoring and tactical hunting guides.

---

## Core Capabilities (v3)

1. **28 Verified Universities — Multi-Province Vietnam & 7 Global Countries (`src/core/institutions.ts`)**
   - **Việt Nam (14 entries, 5 cities/provinces, USD eq. @ `25,400 VND`):**
     - *Hà Nội:* ĐH Bách khoa Hà Nội (HUST Chuẩn & ELITECH/AI), ĐH Công nghệ — ĐHQG Hà Nội (VNU-UET), Đại học VinUni (sau hỗ trợ 35%).
     - *TP.HCM:* ĐH Bách Khoa TP.HCM (Tiêu chuẩn & Tiên tiến/English), ĐH Kinh tế TP.HCM (UEH), Đại học FPT (TP.HCM/HN + OJT), RMIT University Vietnam (3-Yr), Fulbright University Vietnam.
     - *Đà Nẵng:* ĐH Bách khoa — ĐH Đà Nẵng (DUT), Đại học FPT Đà Nẵng (ưu đãi vùng -30%).
     - *Huế & Cần Thơ:* Đại học Huế, Đại học Cần Thơ (CTU).
   - **International (14 entries, 7 countries):** De Anza CC, De Anza→UC Berkeley (2+2 TAG), UC Berkeley, Purdue (IN & OOS frozen), Georgia Tech, USC (2026–2027), Northeastern (Co-op `$0`), University of Waterloo (Co-op, CA), University of Melbourne (3-Yr, AU), NUS Singapore (MOE bond warning, SG), TU Munich (3-Yr non-EU BSc, DE), University of Tokyo (JP), KAIST (KR).
   - **Live `USD $` ⇄ `VND ₫` toggle** across all KPIs, cards, scholarships, knapsack optimizer, and saved plans.
2. **Scholarship Intelligence & Hunting Hub (`src/core/scholarships.ts` + `ScholarshipHubPanel.tsx`)**
   - **Your 3 Schools tab:** Real scholarships mapped to each compared school with **1-click Apply/Remove**, GPA/IELTS readiness matching (`Strong match` / `Stretch` / `Needs prep` + exact gaps), **bond warnings** (e.g., NUS 3-year work obligation), expandable **"Cách săn" tactics**, and official links.
   - **Global Finder tab:** Filter all **21 scholarships** by country, `100% Tuition only`, or `Strong matches only`, with **1-click `Swap & apply`** to test full-ride targets like **KAIST**, **MEXT (UTokyo)**, **NUS**, **VinUni 100%**, **FPT Nguyễn Văn Đạo 100%**, or **USC Trustee 100%**.
   - **5-Stage Hunting Guide tab:** Complete 12-month timeline from GPA/IELTS preparation → project spike → Early/Embassy deadlines → interview & bond audit → freshman renewal protection.
3. **Interactive Profile, Budget & `VN 10-pt → 4.0 GPA` Converter (`ProfileEditorBar.tsx`)**
   - Edit family contribution, starting salary, hourly wage, GPA (4.0 or 10-point VN scale), IELTS, Olympiad/Research spike, leadership, and financial need — updating BOTH debt math and scholarship match scores live.
4. **Semester-by-Semester Degree Blueprint Engine (`src/core/finance.ts`)**
   - Models **early graduation ("học vượt")** via AP/transfer credits & flat-rate overloads, **3-year vs 4-year degrees** side by side (e.g. Melbourne/TUM/RMIT `90` cr vs US/VN `120–132` cr), **failed/retaken courses ("học lại môn")** spilling past Semester 8 where merit aid expires, **% tuition waivers** scaling with inflation, **Year-1 front-loaded bait grants**, and **paid Co-op/OJT `$0`-tuition semesters**.
5. **Decision Playbook + 0/1 Knapsack Aid & Work Optimizer**
   - Quantifies 3–4 dollar-backed next steps (`generateActionPlaybook`) and maximizes annual grant/scholarship/work-study funding within a study-safe weekly hour cap (`optimizeAidKnapsack`).

---

## Screenshots

### Editorial Hero, Currency Toggle, Presets & Degree Blueprint Timeline
![TuitionPath v3 Dashboard Overview](docs/screenshots/dashboard-overview.png)

### Scholarship Intelligence & Hunting Hub
![TuitionPath v3 Scholarship Hunting Hub](docs/screenshots/what-if-optimizer.png)

---

## Architecture & API

| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health & `College/University` division metadata |
| `GET` | `/api/institutions` | 28 verified universities across 5 VN cities & 7 countries |
| `GET` | `/api/scholarships` | 21 verified scholarships + 5-stage hunting playbook |
| `GET` | `/api/presets` | 5 curated presets (`vn-3-mien`, `vn-tech-pathways`, `global-full-ride`, `us-cs-pathways`, `accelerated-vs-retake`) |
| `POST` | `/api/simulate` | Semester-by-semester simulation, Playbook, Markdown & CSV exports |
| `POST` | `/api/optimize` | Exact 0/1 knapsack DP aid & work-hour optimizer |
| `GET` / `POST` / `DELETE` | `/api/plans` | Atomic JSON snapshots with corrupt-file backup & path-traversal blocking |

---

## Quickstart ($0 Local Setup · Zero API Keys)

```bash
npm install
npm run dev
```

- **Frontend (Vite):** `http://127.0.0.1:5173` (proxies `/api` to `http://127.0.0.1:4177`)
- **Single-port production serve:** `npm run build` then `npx tsx src/server/index.ts` → `http://127.0.0.1:4177`

---

## Verification & Security

```bash
npm run typecheck   # tsc --noEmit (strict mode) -> exit 0
npm test            # 56/56 pass (11 suites: finance, v2 trajectory, v3 scholarships, export, API)
npm run build       # Vite production bundle -> exit 0
```

Zero hardcoded secrets; `x-powered-by` disabled; security headers (`nosniff` / `DENY` / `no-referrer`); `64kb` body cap; allowlist validation incl. `https:`/`http:` URL checks; `PLAN_ID_REGEX` traversal blocking; atomic writes with corrupt-file quarantine; formula-proof CSV & backslash-safe Markdown exports.

---

## AI Usage Disclosure

Per Cosmo Hacks 2026 rules, AI coding assistants were used to accelerate TypeScript scaffolding, deterministic test authoring, editorial UI design, and security auditing. Tuition and scholarship figures are grounded in published 2025–2026 / 2026–2027 `.edu`, `.edu.vn`, and government sources linked directly in the app, and all financial formulas, API guards, and user flows are verified by 56 automated tests and live browser E2E checks.
