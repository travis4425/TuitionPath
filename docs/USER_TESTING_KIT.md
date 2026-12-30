# UniAtlas — 5-Minute Real Student User-Testing Kit (Cosmo Hacks 2026)

> **Why this matters for 94–96/100:** Our mock judge explicitly noted that **Impact & Theme Fit** (currently 18.5/20) needs **real evidence from 5–10 real students** — not just technical polish.  
> **Strict Honesty Rule:** Collect genuine feedback from real peers (classmates, freshman/high-school study-abroad groups, club members). **NEVER fabricate or inflate a single response.**

---

## 1. Ready-to-Send Invitation Message (Zalo / Messenger / Discord)

```text
Mình vừa làm xong web UniAtlas (dự án thi hackathon Cosmo Hacks 2026) giúp học sinh/sinh viên so sánh học phí thật, học bổng và luật làm thêm/visa của 112 chương trình đại học tại 35 quốc gia (có cả Bách Khoa, FPT, RMIT, Đức, Nhật, Hàn, Mỹ...).

Bạn giúp mình test nhanh 5 phút trên link live này rồi điền 7 câu feedback ngắn được không? Không cần đăng nhập, mình dùng góp ý thật để hoàn thiện bài thi!
🔗 Link web: https://uniatlas-eight.vercel.app
📝 Form 7 câu (2 phút): [Dán link Google Form / Tally của bạn vào đây]
Cảm ơn bạn nhiều lắm! 🙏
```

---

## 2. The 3 Hands-On Tasks (~3 minutes on `https://uniatlas-eight.vercel.app`)
Ask each tester to open the live link (on laptop or phone) and try these 3 quick tasks:

1. **Task 1 — 30-Second Comparison (`#tuition`):**
   - Pick **3 programs** you are curious about (for example: **HUST Data Science & AI (IT-E10)**, **TU Munich**, and **KAIST** — or any 3 schools you want).
   - Look at the **Comparison Matrix** (`Overview` & `Tuition & Fees`): check **Published vs. Simulated Y1 Tuition** and **Standard vs. Projected Duration**.
2. **Task 2 — Real Scholarship Gating (`#scholarships`):**
   - Enter your approximate **GPA** and **IELTS** in the profile bar.
   - Check which scholarships are **Eligible / Manual Review** vs. **Ineligible** (and look at the **Counterfactual Unlock Bar** showing what raising GPA/IELTS unlocks).
3. **Task 3 — Legal Work & Funding Reality (`#simulator`):**
   - Open **Stress-Test & Work**, check the **Funding Breakdown** (Applied vs. Surplus / Gap) and the **Visa & Work Rights** tab for your chosen countries (e.g., legal weekly work cap, 6-month waiting period in Korea/Switzerland, or Year-1 Visa Proof-of-Funds).

---

## 3. Ready-to-Copy Google Form / Tally Questions (7 Questions · ~2 minutes)

| # | Question (Vietnamese) | Question (English) | Type |
| :---: | :--- | :--- | :--- |
| **Q1** | Bạn đang là học sinh THPT / sinh viên năm mấy / ngành gì? | What is your current student level & major? | Short text |
| **Q2** | Bạn dùng thiết bị nào để test? | Which device did you test on? | Multiple choice: `Laptop/Desktop` · `Mobile (iOS/Android)` · `Tablet` |
| **Q3** | **Trước khi dùng UniAtlas**, bạn tự tin mức nào khi ước tính tổng chi phí & điều kiện học bổng/làm thêm? | **Before using UniAtlas**, how confident were you estimating real total cost, scholarships & work rules? | Linear scale `1` (Rất mơ hồ) → `5` (Rất rõ ràng) |
| **Q4** | **Sau 5 phút dùng UniAtlas**, mức độ rõ ràng của bạn tăng lên bao nhiêu? | **After 5 minutes with UniAtlas**, how confident do you feel now? | Linear scale `1` → `5` |
| **Q5** | Bạn mất khoảng bao lâu để chọn 3 trường và xem được bảng so sánh? | Roughly how long did it take to pick 3 programs and view the comparison table? | Multiple choice: `< 30 giây` · `30–60 giây` · `1–2 phút` · `> 2 phút` |
| **Q6** | Có **con số hoặc quy định thực tế nào** khiến bạn bất ngờ hoặc trước giờ chưa biết không? *(Chọn nhiều)* | Which **real-world rule or cost** surprised you or caught something you didn't know before? *(Multi-select)* | Checkboxes:<br>- Tách học phí theo ngành (vd: HUST IT-E10 64–67tr vs ELITECH 35–45tr)<br>- Tốc độ tín chỉ kéo dài sang 4.5 năm / Năm 5<br>- Học bổng chỉ dành cho Thạc sĩ / yêu cầu thi SAT-GRE / cam kết làm việc<br>- Luật cấm làm thêm 6 tháng đầu (Hàn/Thụy Sĩ) hoặc chứng minh tài chính Visa Năm 1<br>- Chưa có gì bất ngờ |
| **Q7** | Điểm dễ sử dụng tổng thể (1–5) + **1 điểm bạn thích nhất** và **1 điểm còn khó hiểu/muốn sửa**? *(Tích đồng ý trích dẫn ẩn danh cho báo cáo Cosmo Hacks)* | Overall ease-of-use (1–5) + **1 thing you liked most** and **1 thing confusing/to improve**? *(Optional anonymous quote consent)* | Scale `1–5` + Paragraph + Checkbox consent |

---

## 4. Real Pilot Results Rollup Table *(Fill ONLY after collecting real responses!)*

Once you collect **5–10 real responses**, summarize the exact numbers here and paste them into `docs/DEVPOST_SUBMISSION.md` and `README.md`:

| Metric | Result (Real Data Only) |
| :--- | :--- |
| Total student testers (`N`) | `_ / 10` (`_ desktop`, `_ mobile`) |
| Under 60 seconds to compare 3 programs | `_ / N` (`_%`) |
| Mean confidence **Before → After** (1–5) | `_._ → _._` (`+_._`) |
| Mean ease-of-use score (1–5) | `_._ / 5.0` |
| Students who caught a hidden cost/visa/scholarship rule | `_ / N` (`_%`) |
| Top 1–2 improvements fixed from student feedback | `[List any small UX fix you shipped after testing]` |

### Raw Tester Log (Anonymous)
| # | Level / Major | Device | Time to Compare | Conf. Before→After | Ease (1–5) | Key Quote / Bug Found |
| :-: | :--- | :--- | :---: | :---: | :---: | :--- |
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
