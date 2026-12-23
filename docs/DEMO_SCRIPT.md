# TuitionPath — 2:30 Demo Video Script

**Event:** Cosmo Hacks 2026  
**Division:** **College/University** *(mandatory spoken statement in the first 15 seconds)*  
**Target Tracks:** College+ Main Division ($400 / $200 / $100) + GradBuddy Best Overall Project ($200 cash)  
**Target Runtime:** ~2 minutes 30 seconds  

> [!IMPORTANT]
> **Mandatory Rule:** Say *"We are competing in the College/University division."* out loud in the opening 0:00–0:15 segment. Omitting the division statement makes a Cosmo Hacks 2026 entry ineligible for prizes!

---

## Timed Shot-by-Shot Script

### 0:00 – 0:15 · Mandatory Opening & Hook
- **On Screen:** Full-screen TuitionPath dashboard (`http://localhost:5173`) showing the header badge `Cosmo Hacks 2026 · College/University` and the executive KPI banner.
- **Narration:**
  > "Hi judges! **We are competing in the College/University division.** This is **TuitionPath** — a deterministic 4-year college finance simulator and aid optimizer built for students, families, and the GradBuddy Best Overall track."

### 0:15 – 0:35 · The Problem
- **On Screen:** Pan briefly across the three side-by-side college pathway cards (*Community College + State (2+2)*, *Flagship Public (In-State)*, *Private Tech (Merit Offer)*).
- **Narration:**
  > "When comparing a 2+2 transfer, an in-state public university, and a private merit offer, students usually only see Year 1 sticker price. They miss how tuition inflation compounds, how a missed GPA cutoff can erase merit aid in Year 2, and how limited weekly work hours should actually be allocated across grants, scholarships, and work-study."

### 0:35 – 1:05 · One-Click Preset Demo
- **On Screen:** Click through the **One-Click Student Presets** bar: briefly preview *First-Gen Nursing Student* and *STEM Researcher*, then settle back on *CS Transfer (2+2 vs State vs Private Merit)*. Point at the **Lowest Debt Path**, **Fastest ROI Path**, and **Max Debt Savings** KPI tiles, plus the pure SVG **Cumulative Debt Across Years 1–4** chart and stacked **4-Year Total Cost Breakdown**.
- **Narration:**
  > "With zero setup and zero API keys, judges can test three realistic student presets in one click — CS Transfer, First-Gen Nursing, and STEM Researcher. Immediately, TuitionPath calculates gross 4-year cost, total aid, graduation debt, monthly 10-year loan payment, total interest, and break-even ROI years side by side, visualized in lightweight pure SVG charts."

### 1:05 – 1:35 · What-If Stress Test ("Lose Merit After Year 1")
- **On Screen:** Switch to **STEM Researcher**, then scroll to **What-If Stress Tester**. Toggle **"Lose Merit Scholarship After Year 1"** ON. Pause 2 seconds so judges see the crimson **Stress Test Active** badge, the Private Honors bar jump from ~$85k to ~$187k in Year 4 (and its **Loan Debt** segment expand in the red stacked 4-Year Total Cost Breakdown), and the new **Scholarship Loss · Year 2** alert appear alongside **Annual Loan Spike** and **High Debt-to-Income**. Optionally nudge **Loan APR (%)** or **Tuition Inflation (%)** once, then point to **Reset to Baseline Assumptions**.
- **Narration:**
  > "Now watch what happens when we stress-test scholarship renewal risk. Toggling 'Lose Merit Scholarship After Year 1' simulates missing a GPA cutoff. Instantly, Private Honors Institute's graduation debt jumps by over $102,000 across Years 2 through 4 — expanding the red Loan Debt share in our cost breakdown and adding a live Scholarship Loss alert alongside Annual Loan Spike and High Debt-to-Income warnings before a student ever signs a loan."

### 1:35 – 2:00 · 0/1 Knapsack Aid & Work Optimizer
- **On Screen:** Scroll to **Aid & Work Knapsack Optimizer**. Change the **Target Gap** dropdown to *Private Tech (Merit Offer)*, then drag **Max Weekly Work Hours** from `0` hrs (aid only) up to `16` hrs/wk and point to the **Gap Covered** progress bar, **Hours Used / Cap**, and emerald **Selected** badges on high-value roles like *Intro CS Undergraduate TA* and zero-hour grants.
- **Narration:**
  > "To close that funding gap without burning out, our GradBuddy-aligned Aid & Work Knapsack Optimizer uses exact 0/1 dynamic programming. Slide your weekly hour cap — at 0 hours it picks only zero-hour grants and scholarships; at 16 hours it mathematically selects the highest-value mix of assistantships and work-study without ever exceeding your study-safe cap, conservatively rounding fractional hours up."

### 2:00 – 2:20 · Save Plan, Safe Exports & Engineering Rigor
- **On Screen:** Click **Save Plan**, confirm the title, watch the saved row appear in **Saved Plans**. Click **Export Markdown** and **Export CSV**. Briefly flash a terminal running `npm test` (showing `40 pass / 0 fail`) or the README architecture diagram.
- **Narration:**
  > "Students can snapshot comparisons to disk through our Express 5 REST API with atomic JSON writes and corruption recovery, and export shareable Markdown or RFC-4180 CSV reports. Under the hood, all 40 unit, export-security, and API tests pass — including formula-injection neutralization for CSV, backslash-before-pipe escaping for Markdown, strict bounds validation, path-traversal blocking, and security headers."

### 2:20 – 2:30 · Impact & Close
- **On Screen:** Return cleanly to the TuitionPath dashboard top view.
- **Narration:**
  > "TuitionPath runs 100% locally at zero runtime cost, giving students transparent, auditable numbers before committing to four years of debt. Thank you for watching — we'd love your feedback!"

---

## Pre-Submission Checklist (Cosmo Hacks 2026)

- [ ] **Spoken division check:** Confirm the recorded video explicitly says *"We are competing in the College/University division."* in the first 15 seconds.
- [ ] **Public GitHub repository:** Push full commit history (including clean incremental TDD and hardening commits) and verify `README.md` renders cleanly with screenshots from `docs/screenshots/dashboard-overview.png` and `docs/screenshots/what-if-optimizer.png`.
- [ ] **Discord + Devpost profile:** Join the Cosmo Hacks 2026 Discord server and confirm both **division (`College/University`)** and **country** are filled out on Devpost.
- [ ] **Bonus points (+21/100 max):** Watch and submit takeaways for all **7 YouTube workshops** (`@cosmohacks2026`) before **Jan 18, 2027, 4:00 PM CST**.
- [ ] **AI usage disclosure:** Copy the honest AI usage explanation from `README.md` onto the Devpost submission form, listing tools used and how all code was verified via TypeScript, automated tests, and security audit.
- [ ] **Final dry run:** Confirm `npm install`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run dev` work cleanly from a fresh clone with zero API keys.
