import type {
  CollegeOption,
  HuntingRoadmapStage,
  InstitutionScholarship,
  RegionCode,
  ScholarshipMatchResult,
  StudentHunterProfile,
} from "./types";

/**
 * Real university, government, and corporate scholarship programs mapped
 * directly to the 28-university catalog in `src/core/institutions.ts`.
 */
export const INSTITUTION_SCHOLARSHIPS: InstitutionScholarship[] = [
  // ==================== VIỆT NAM ====================
  {
    id: "vn-kkht-top",
    name: "Học bổng Khuyến khích học tập (KKHT Loại A/Xuất sắc)",
    provider: "University",
    institutionIds: [
      "hust-standard",
      "hust-elitech",
      "vnu-uet",
      "hcmut-standard",
      "hcmut-advanced",
      "ueh-hcmc",
      "dut-danang",
      "hue-university",
      "ctu-cantho",
    ],
    regions: ["VN"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.6,
    minGpa4: 3.5,
    requiresEssayOrInterview: false,
    requiresFinancialNeed: false,
    deadlineWindow: "Xét tự động cuối mỗi học kỳ",
    officialUrl: "https://hcmut.edu.vn",
    coverageSummary: "100% học phí học kỳ (loại Xuất sắc) hoặc 50–70% (loại Giỏi/Khá).",
    huntingTips: [
      "Giữ điểm GPA >= 3.6/4.0 và điểm rèn luyện >= 80–90 mỗi kỳ — đây là kênh hoàn học phí chắc chắn nhất tại trường công.",
      "Đừng dồn quá nhiều môn đại cương khó cùng 1 kỳ; xen kẽ môn dễ để bảo vệ mức xét học bổng liên tục.",
    ],
  },
  {
    id: "vn-corporate-stem",
    name: "Học bổng Doanh nghiệp STEM (VNG / Samsung / Bosch / Odon Vallet)",
    provider: "Corporate",
    institutionIds: [
      "hust-standard",
      "hust-elitech",
      "vnu-uet",
      "hcmut-standard",
      "hcmut-advanced",
      "dut-danang",
      "ctu-cantho",
      "hue-university",
    ],
    regions: ["VN"],
    tuitionPercentWaiver: 0,
    annualFixedUsd: 900,
    oneTimeUsd: 0,
    maxSemesters: 6,
    renewalGpa: 3.0,
    minGpa4: 3.2,
    requiresEssayOrInterview: true,
    requiresPortfolioOrOlympiad: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Tháng 8–10 hàng năm (qua Phòng CTSV)",
    officialUrl: "https://hust.edu.vn",
    coverageSummary: "~20–25 triệu VNĐ/năm (~$900 USD) + cơ hội thực tập / mentor kỹ sư.",
    huntingTips: [
      "Thắng giải Hackathon / ICPC / NCKH sinh viên sẽ giúp hồ sơ vượt xa sinh viên chỉ có GPA cao.",
      "Theo dõi fanpage Phòng Công tác Sinh viên và Đoàn trường đầu mỗi học kỳ vì nhiều suất hết hạn rất nhanh.",
    ],
  },
  {
    id: "fpt-nguyen-van-dao-100",
    name: "Học bổng Nguyễn Văn Đạo — 100% Toàn khóa (ĐH FPT)",
    provider: "University",
    institutionIds: ["fpt-university", "fpt-danang"],
    regions: ["VN"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.2,
    minGpa4: 3.6,
    minIelts: 6.5,
    requiresEssayOrInterview: true,
    requiresPortfolioOrOlympiad: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Kỳ thi học bổng FPT: Tháng 3–5 hàng năm",
    officialUrl: "https://fpt.edu.vn",
    coverageSummary: "Miễn 100% học phí chuyên ngành 9 học kỳ (tiết kiệm ~300–400 triệu VNĐ).",
    huntingTips: [
      "Ôn kỹ tư duy logic/toán (kiểu thi học bổng FPT) hoặc nộp giải HSG Quốc gia/Tỉnh để được xét thẳng.",
      "Đăng ký đợt thi sớm (tháng 3–4) khi chỉ tiêu học bổng 70%–100% còn rộng.",
    ],
  },
  {
    id: "fpt-nguyen-van-dao-50",
    name: "Học bổng Nguyễn Văn Đạo — 50% (ĐH FPT)",
    provider: "University",
    institutionIds: ["fpt-university", "fpt-danang"],
    regions: ["VN"],
    tuitionPercentWaiver: 50,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.2,
    requiresEssayOrInterview: false,
    requiresFinancialNeed: false,
    deadlineWindow: "Tháng 3–6 hàng năm",
    officialUrl: "https://fpt.edu.vn",
    coverageSummary: "Giảm 50% học phí chuyên ngành toàn khóa (cả TP.HCM, HN và Đà Nẵng).",
    huntingTips: [
      "Có thể dùng điểm SchoolRank top 10–20% để đăng ký thi giữ suất trước kỳ thi tốt nghiệp THPT.",
      "Cân nhắc cơ sở Đà Nẵng/Cần Thơ (đã giảm sẵn 30% học phí) kết hợp học bổng 50% để tối ưu chi phí.",
    ],
  },
  {
    id: "vinuni-president-100",
    name: "VinUni Merit Scholarship — 100% (Chủ tịch / Toàn phần)",
    provider: "University",
    institutionIds: ["vinuni-hanoi"],
    regions: ["VN"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.2,
    minGpa4: 3.7,
    minIelts: 7.0,
    requiresEssayOrInterview: true,
    requiresPortfolioOrOlympiad: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Early Admission: Tháng 11–12 | Regular: Tháng 1–3",
    officialUrl: "https://vinuni.edu.vn",
    coverageSummary: "100% học phí thực nộp (tương đương ~530 triệu VNĐ/năm sau hỗ trợ 35%).",
    huntingTips: [
      "Nộp đợt Early Admission để được ưu tiên phỏng vấn vòng đầu với quỹ học bổng lớn nhất.",
      "Thể hiện rõ bộ tiêu chí AACC của VinUni: Academic, Aspiration, Creativity, Commitment trong bài luận cá nhân.",
    ],
  },
  {
    id: "vinuni-merit-75",
    name: "VinUni Talent Merit — 75% Học phí",
    provider: "University",
    institutionIds: ["vinuni-hanoi"],
    regions: ["VN"],
    tuitionPercentWaiver: 75,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.4,
    minIelts: 6.5,
    requiresEssayOrInterview: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Early / Regular (Tháng 11–4)",
    officialUrl: "https://vinuni.edu.vn",
    coverageSummary: "Giảm 75% học phí thực nộp (đã tính trên nền hỗ trợ 35% từ Vingroup).",
    huntingTips: [
      "Có thể nộp kèm hồ sơ Hỗ trợ tài chính (Need-based) để nâng tổng mức miễn giảm lên 85–100% nếu gia đình cần.",
      "Chuẩn bị kỹ phần phỏng vấn phản biện bằng tiếng Anh về một vấn đề xã hội tại Việt Nam.",
    ],
  },
  {
    id: "rmit-vn-vc-50",
    name: "RMIT Vietnam Academic Achievement — 50%",
    provider: "University",
    institutionIds: ["rmit-vietnam"],
    regions: ["VN"],
    tuitionPercentWaiver: 50,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 6,
    renewalGpa: 3.0,
    minGpa4: 3.5,
    minIelts: 6.5,
    requiresEssayOrInterview: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Tháng 5–7 (kỳ tháng 10)",
    officialUrl: "https://www.rmit.edu.vn",
    coverageSummary: "Giảm 50% học phí cho toàn bộ 3 năm Cử nhân (~550 triệu VNĐ).",
    huntingTips: [
      "Chuẩn bị video giới thiệu 2 phút rõ ràng, có dẫn chứng tác động cộng đồng và thành tích học tập thật.",
      "Kiểm tra điều kiện IELTS sớm (6.5+ không kỹ năng dưới 6.0) để không tốn học phí tiếng Anh dự bị.",
    ],
  },
  {
    id: "fulbright-vn-need-80",
    name: "Fulbright Vietnam Need-Based Financial Aid — 80%",
    provider: "University",
    institutionIds: ["fulbright-vietnam"],
    regions: ["VN"],
    tuitionPercentWaiver: 80,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 2.5,
    minGpa4: 3.1,
    minIelts: 6.5,
    requiresEssayOrInterview: true,
    requiresFinancialNeed: true,
    deadlineWindow: "Priority Cycle: Tháng 11–12 | Spring: Tháng 3–4",
    officialUrl: "https://fulbright.edu.vn/vi/hoc-phi-va-ho-tro-tai-chinh/",
    coverageSummary: "Hỗ trợ tới 80–100% học phí (và cả phí KTX với hộ khó khăn) dựa trên năng lực chi trả gia đình.",
    huntingTips: [
      "Xét hoàn toàn dựa trên minh bạch tài chính gia đình (sao kê, thu nhập, người phụ thuộc) — không cắt vì điểm thấp như học bổng thành tích.",
      "Nộp Priority Cycle để hội đồng có đủ thời gian phỏng vấn và cấp ngân sách hỗ trợ cao nhất.",
    ],
  },
  {
    id: "ueh-admission-merit",
    name: "Học bổng Tuyển sinh Xuất sắc UEH",
    provider: "University",
    institutionIds: ["ueh-hcmc"],
    regions: ["VN"],
    tuitionPercentWaiver: 50,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 4,
    renewalGpa: 3.4,
    minGpa4: 3.5,
    requiresEssayOrInterview: false,
    requiresFinancialNeed: false,
    deadlineWindow: "Tự động theo điểm trúng tuyển (Tháng 8)",
    officialUrl: "https://www.ueh.edu.vn",
    coverageSummary: "Giảm 50%–100% học phí năm đầu/2 năm đầu cho top thí sinh điểm cao.",
    huntingTips: [
      "Sau khi hết học bổng tuyển sinh, tiếp tục giữ GPA để nối tiếp sang học bổng KKHT của UEH từng học kỳ.",
    ],
  },

  // ==================== UNITED STATES ====================
  {
    id: "usc-trustee-100",
    name: "USC Trustee Scholarship (100% Tuition)",
    provider: "University",
    institutionIds: ["usc-private"],
    regions: ["US"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.85,
    minIelts: 7.5,
    requiresEssayOrInterview: true,
    requiresPortfolioOrOlympiad: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Early Action / Merit Deadline: Dec 1",
    officialUrl: "https://admission.usc.edu/prospective-students/scholarships-and-financial-aid/",
    coverageSummary: "100% full tuition for 8 semesters (~$309,000+ total value over 4 years).",
    huntingTips: [
      "MUST apply by the December 1 Early Action deadline — Regular Decision applicants are NOT considered for Trustee/Presidential!",
      "Prepare for the February finalist faculty interview focusing on intellectual curiosity outside your textbook.",
    ],
  },
  {
    id: "usc-presidential-50",
    name: "USC Presidential Scholarship (50% Tuition)",
    provider: "University",
    institutionIds: ["usc-private"],
    regions: ["US"],
    tuitionPercentWaiver: 50,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.7,
    minIelts: 7.0,
    requiresEssayOrInterview: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Early Action / Merit Deadline: Dec 1",
    officialUrl: "https://admission.usc.edu/prospective-students/scholarships-and-financial-aid/",
    coverageSummary: "50% tuition waiver scaling with annual tuition inflation (8 semesters max).",
    huntingTips: [
      "Because it's a 50% waiver, it automatically protects against future USC tuition hikes (~3.8%/yr).",
      "Stack with a clear 12–18 unit schedule so you never trigger the $2,541/unit overload fee.",
    ],
  },
  {
    id: "purdue-presidential",
    name: "Purdue Presidential / Trustees Merit Scholarship",
    provider: "University",
    institutionIds: ["purdue-instate", "purdue-oos"],
    regions: ["US"],
    tuitionPercentWaiver: 0,
    annualFixedUsd: 10_000,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.75,
    requiresEssayOrInterview: false,
    requiresFinancialNeed: false,
    deadlineWindow: "Early Action: Nov 1 (automatic consideration)",
    officialUrl: "https://www.purdue.edu/dfa/types-of-aid/scholarships/",
    coverageSummary: "$10,000–$16,000/yr renewable merit aid paired with Purdue's frozen tuition.",
    huntingTips: [
      "Submit Early Action by November 1 — Purdue fills almost all merit scholarship budget in the EA round.",
      "Combine with Purdue's 0% frozen tuition so scholarship value never erodes from inflation.",
    ],
  },
  {
    id: "uc-blue-and-gold",
    name: "UC Blue & Gold Opportunity Plan / Cal Grant",
    provider: "Government",
    institutionIds: ["uc-berkeley-instate", "de-anza-uc-berkeley-2plus2", "de-anza-ca"],
    regions: ["US"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 2.0,
    minGpa4: 3.0,
    requiresEssayOrInterview: false,
    requiresFinancialNeed: true,
    deadlineWindow: "FAFSA / CADAA: Mar 2 priority deadline",
    officialUrl: "https://financialaid.berkeley.edu/types-of-aid-at-berkeley/grants/",
    coverageSummary: "Covers 100% of UC systemwide tuition & fees for eligible CA families (<$80k income).",
    huntingTips: [
      "File FAFSA or CA Dream Act before March 2 every single year — missing the deadline forfeits Cal Grant!",
      "Pair with De Anza 2+2 TAG transfer to slash living + fee exposure during your first 2 years.",
    ],
  },
  {
    id: "gatech-stamps-provost",
    name: "Georgia Tech Provost / Stamps President's Scholars",
    provider: "University",
    institutionIds: ["georgia-tech-instate"],
    regions: ["US"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 6_000,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.85,
    requiresEssayOrInterview: true,
    requiresPortfolioOrOlympiad: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Early Action: Oct 15 (GA) / Nov 1 (non-GA)",
    officialUrl: "https://stampsps.gatech.edu/",
    coverageSummary: "Full tuition waiver + enrichment/living stipend up to ~$6k/yr.",
    huntingTips: [
      "Demonstrate concrete engineering leadership (robotics, open-source, published projects) early.",
      "Take advantage of Georgia Tech's 12–21 cr flat-rate window to accelerate cleanly.",
    ],
  },
  {
    id: "northeastern-deans",
    name: "Northeastern Dean's / National Merit Scholarship",
    provider: "University",
    institutionIds: ["northeastern-coop"],
    regions: ["US"],
    tuitionPercentWaiver: 0,
    annualFixedUsd: 24_000,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.65,
    requiresEssayOrInterview: false,
    requiresFinancialNeed: false,
    deadlineWindow: "Early Action: Nov 1 | Regular: Jan 1",
    officialUrl: "https://studentfinance.northeastern.edu/billing-payments/scholarships/",
    coverageSummary: "Up to $24,000–$30,000/yr applied during on-campus study terms (never wasted on Co-op).",
    huntingTips: [
      "Stack paid Co-op cycles ($14k+ net/term, $0 tuition) on top of Dean's merit aid to drive graduation debt near zero.",
    ],
  },

  // ==================== GLOBAL (SG, KR, JP, AU, CA, DE) ====================
  {
    id: "nus-intl-ug-100",
    name: "NUS International / ASEAN Undergraduate Scholarship",
    provider: "University",
    institutionIds: ["nus-singapore"],
    regions: ["SG"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 8_200,
    oneTimeUsd: 1_350,
    maxSemesters: 8,
    renewalGpa: 3.5,
    minGpa4: 3.8,
    minIelts: 7.0,
    requiresEssayOrInterview: true,
    requiresPortfolioOrOlympiad: true,
    requiresFinancialNeed: false,
    bondNote: "Requires MOE Tuition Grant → 3-year work bond in a Singapore-registered company after graduation.",
    deadlineWindow: "Admission round: Nov–Feb (automatic consideration)",
    officialUrl: "https://www.nus.edu.sg/oam/scholarships",
    coverageSummary: "100% subsidized tuition + S$5,800 living + S$5,000 housing/yr (~$8,200) + S$1,750 laptop grant.",
    huntingTips: [
      "Strong Olympiad medals (IOI/IMO/IPhO) or National High School exam scores dramatically lift odds.",
      "Plan your career around Singapore's tech/finance market so the 3-year MOE bond becomes an advantage, not a trap.",
    ],
  },
  {
    id: "kaist-intl-full",
    name: "KAIST International Undergraduate Full Scholarship",
    provider: "University",
    institutionIds: ["kaist-korea"],
    regions: ["KR"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 3_100,
    oneTimeUsd: 0,
    maxSemesters: 8,
    renewalGpa: 2.7,
    minGpa4: 3.5,
    minIelts: 6.5,
    requiresEssayOrInterview: false,
    requiresFinancialNeed: false,
    deadlineWindow: "Early: Oct | Regular: Jan (check KAIST Scholarship box)",
    officialUrl: "https://admission.kaist.ac.kr/intl-undergraduate",
    coverageSummary: "100% tuition for 8 semesters + 350,000 KRW/mo stipend (~$3,100/yr) + health insurance.",
    huntingTips: [
      "No separate essay! Just check the 'KAIST Scholarship' box in the admissions portal.",
      "Keep GPA >= 2.7/4.3 (one of the friendliest renewal bars among top Asian STEM schools).",
    ],
  },
  {
    id: "mext-embassy-jp",
    name: "MEXT Japanese Government Scholarship (Embassy Track)",
    provider: "Government",
    institutionIds: ["utokyo-japan"],
    regions: ["JP"],
    tuitionPercentWaiver: 100,
    annualFixedUsd: 9_400,
    oneTimeUsd: 1_200,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.5,
    minIelts: 6.5,
    requiresEssayOrInterview: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Japanese Embassy in Vietnam: Apr–May yearly",
    officialUrl: "https://www.vn.emb-japan.go.jp/itprtop_vi/index.html",
    coverageSummary: "100% tuition + ~117,000 JPY/mo stipend (~$9,400/yr) + round-trip airfare.",
    huntingTips: [
      "Practice past MEXT written exams (Math B, Physics/Chem, English, Japanese) 6 months ahead!",
      "No post-graduation return bond — one of the highest-value fully funded STEM routes from Vietnam.",
    ],
  },
  {
    id: "unimelb-intl-50",
    name: "Melbourne International Undergraduate Scholarship (50%)",
    provider: "University",
    institutionIds: ["unimelb-au"],
    regions: ["AU"],
    tuitionPercentWaiver: 50,
    annualFixedUsd: 0,
    oneTimeUsd: 0,
    maxSemesters: 6,
    renewalGpa: 3.0,
    minGpa4: 3.7,
    minIelts: 6.5,
    requiresEssayOrInterview: false,
    requiresFinancialNeed: false,
    deadlineWindow: "Automatic on course application (Sem 1/Sem 2 intakes)",
    officialUrl: "https://scholarships.unimelb.edu.au/",
    coverageSummary: "50% tuition remission for the full 3-year degree (~AUD $75k+ saved).",
    huntingTips: [
      "No separate scholarship form — highest academic rank in each country pool wins automatically.",
      "Combine with Australia's 3-year degree timeline to enter the workforce 1 full year ahead of 4-year US tracks.",
    ],
  },
  {
    id: "waterloo-intl-stem",
    name: "Waterloo International Entrance & Faculty STEM Award",
    provider: "University",
    institutionIds: ["waterloo-coop"],
    regions: ["CA"],
    tuitionPercentWaiver: 0,
    annualFixedUsd: 5_000,
    oneTimeUsd: 10_000,
    maxSemesters: 8,
    renewalGpa: 3.0,
    minGpa4: 3.7,
    minIelts: 6.5,
    requiresEssayOrInterview: true,
    requiresPortfolioOrOlympiad: true,
    requiresFinancialNeed: false,
    deadlineWindow: "Feb 15 (Math/CS Euclid Contest strongly advised)",
    officialUrl: "https://uwaterloo.ca/future-students/financing/scholarships",
    coverageSummary: "$10,000 Year-1 entrance award + up to $5,000/yr faculty STEM funding (pairs with Co-op!).",
    huntingTips: [
      "Sit the Waterloo Euclid Math Contest / CCC Computing Contest — it directly boosts both admission and scholarship odds!",
      "Pair with Waterloo Co-op earnings ($11k+ net/term) to pay down Year 2–4 tuition directly.",
    ],
  },
  {
    id: "tum-intl-waiver",
    name: "TUM International Tuition Waiver & Bavarian Grant",
    provider: "Government",
    institutionIds: ["tum-munich"],
    regions: ["DE"],
    tuitionPercentWaiver: 50,
    annualFixedUsd: 2_600,
    oneTimeUsd: 0,
    maxSemesters: 6,
    renewalGpa: 3.0,
    minGpa4: 3.4,
    minIelts: 6.5,
    requiresEssayOrInterview: true,
    requiresFinancialNeed: true,
    deadlineWindow: "Every semester window (Apr–May / Oct–Nov)",
    officialUrl: "https://www.tum.de/en/studies/fees/tuition/scholarships-and-waivers",
    coverageSummary: "Partial/full non-EU fee waiver + €500–€1,800/semester grant for 3-yr BSc.",
    huntingTips: [
      "Apply for fee waivers immediately upon admission and renew semester-by-semester with solid grades.",
      "Part-time Werkstudent engineering jobs in Munich (~€16–€20/hr) cover most living expenses.",
    ],
  },
];

export const SCHOLARSHIP_HUNTING_PLAYBOOK: HuntingRoadmapStage[] = [
  {
    phase: "Phase 1 · Build the Base",
    timeframe: "12 months before deadline",
    goal: "Lock academic scores & language minimums above cutoffs",
    checklist: [
      "Target GPA >= 3.6/4.0 (~8.5–9.0/10 VN scale) to unlock top merit pools (VinUni, FPT 100%, USC, NUS, UniMelb).",
      "Clear IELTS >= 6.5–7.0 early so you never pay for remedial English terms (e.g., RMIT / FPT prep terms).",
      "List 5 target schools spanning 3 risk tiers: Full-ride stretch (KAIST/MEXT/USC Trustee), Merit target (FPT 50%/Purdue), Low-cost safety (HUST/HCMUT/DUT/CTU/De Anza 2+2).",
    ],
  },
  {
    phase: "Phase 2 · Differentiate Your Spike",
    timeframe: "9 months before deadline",
    goal: "Stand out from students who only submit high grades",
    checklist: [
      "Ship 1–2 verifiable projects (open-source GitHub repo, hackathon prize, deployed product) or enter Olympiad / Euclid / CCC / NCKH.",
      "Document concrete leadership impact with numbers (e.g. 'built tool used by 400 students' rather than 'club member').",
      "Line up 2 teachers/mentors who can write specific recommendation letters tied to your projects.",
    ],
  },
  {
    phase: "Phase 3 · Hit Early & Embassy Deadlines",
    timeframe: "4–6 months before admission",
    goal: "Avoid missing the real money windows",
    checklist: [
      "USC Trustee/Presidential: MUST submit by Dec 1 Early Action.",
      "Purdue / Northeastern / Georgia Tech merit: submit by Oct 15–Nov 1 EA.",
      "MEXT Embassy Vietnam: prepare written exam subjects (Math / Physics / Chem / English / Japanese) before Apr–May.",
      "VinUni & Fulbright VN: apply Priority / Early cycles when 75–100% aid budgets are fullest.",
    ],
  },
  {
    phase: "Phase 4 · Essays, Interviews & Bond Check",
    timeframe: "1–3 months before decision",
    goal: "Win finalist selection without hidden post-grad surprises",
    checklist: [
      "Check post-graduation service bonds BEFORE accepting (e.g., NUS MOE Tuition Grant = 3-year SG work obligation).",
      "Watch for Year-1-only front-loaded bait grants — compare total 4-year net cost and renewal GPA cutoffs, not Year 1 sticker discounts.",
      "Practice answering 'Why this problem, why you, why this school' in 90 seconds for video/interview rounds.",
    ],
  },
  {
    phase: "Phase 5 · Protect & Stack After Enrollment",
    timeframe: "Every semester on campus",
    goal: "Keep your scholarship alive and stack extra funding",
    checklist: [
      "Never let failed/retaken courses push you past Semester 8 (where most merit awards expire permanently).",
      "Track renewal GPA mid-semester — drop/withdraw early or use tutoring before slipping below 3.0–3.2.",
      "Stack internal awards each term: KKHT (VN public), corporate STEM awards (VNG/Samsung/Bosch), TA/research assistantships, and paid Co-ops.",
    ],
  },
];

export function getScholarshipsForInstitution(
  institutionId?: string,
  region?: RegionCode,
): InstitutionScholarship[] {
  if (institutionId) {
    const direct = INSTITUTION_SCHOLARSHIPS.filter((s) =>
      s.institutionIds.includes(institutionId),
    );
    if (direct.length > 0) return direct;
  }
  if (region) {
    return INSTITUTION_SCHOLARSHIPS.filter((s) => s.regions.includes(region));
  }
  return [];
}

export function evaluateScholarshipReadiness(
  scholarship: InstitutionScholarship,
  hunter: StudentHunterProfile,
): ScholarshipMatchResult {
  const gaps: string[] = [];
  const strengths: string[] = [];
  let score = 55;

  if (hunter.gpaScale4 >= scholarship.minGpa4) {
    score += 20;
    strengths.push(`GPA ${hunter.gpaScale4.toFixed(2)} meets ${scholarship.minGpa4.toFixed(2)}+ cutoff`);
  } else {
    const diff = scholarship.minGpa4 - hunter.gpaScale4;
    score -= diff >= 0.4 ? 28 : 14;
    gaps.push(`Need GPA ${scholarship.minGpa4.toFixed(2)}+ (currently ${hunter.gpaScale4.toFixed(2)})`);
  }

  if (scholarship.minIelts !== undefined) {
    if (hunter.ieltsScore >= scholarship.minIelts) {
      score += 12;
      strengths.push(`IELTS ${hunter.ieltsScore.toFixed(1)} clears ${scholarship.minIelts.toFixed(1)}+`);
    } else {
      score -= 18;
      gaps.push(`Need IELTS ${scholarship.minIelts.toFixed(1)}+ (currently ${hunter.ieltsScore.toFixed(1)})`);
    }
  }

  if (scholarship.requiresPortfolioOrOlympiad) {
    if (hunter.hasResearchOrOlympiad) {
      score += 10;
      strengths.push("Has Olympiad / research / shipped project spike");
    } else {
      score -= 14;
      gaps.push("Stronger with Olympiad, research, or major shipped project");
    }
  }

  if (scholarship.requiresEssayOrInterview) {
    if (hunter.hasCommunityLeadership) {
      score += 6;
      strengths.push("Leadership story ready for essays & interviews");
    } else {
      score -= 5;
      gaps.push("Prepare strong essay / leadership proof");
    }
  }

  if (scholarship.requiresFinancialNeed) {
    if (hunter.needsFinancialAid) {
      score += 10;
      strengths.push("Matches financial-need eligibility");
    } else {
      score -= 30;
      gaps.push("Requires documented family financial need");
    }
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier: ScholarshipMatchResult["tier"] =
    gaps.length === 0 || (clamped >= 72 && !gaps.some((g) => g.includes("financial need")))
      ? "strong_match"
      : clamped >= 45
        ? "stretch"
        : "gap";

  return { scholarship, tier, readinessScore: clamped, gaps, strengths };
}

export function applyScholarshipToOption(
  option: CollegeOption,
  scholarship: InstitutionScholarship,
): CollegeOption {
  return {
    ...option,
    activeScholarshipId: scholarship.id,
    activeScholarshipName: scholarship.name,
    tuitionPercentScholarship: scholarship.tuitionPercentWaiver,
    annualMeritScholarship: scholarship.annualFixedUsd,
    oneTimeEntryGrantUsd: scholarship.oneTimeUsd,
    maxScholarshipSemesters: scholarship.maxSemesters,
    scholarshipRenewalGpa: scholarship.renewalGpa ?? option.scholarshipRenewalGpa,
    bondWarning: scholarship.bondNote ?? option.bondWarning,
  };
}

export function clearScholarshipFromOption(option: CollegeOption): CollegeOption {
  const { activeScholarshipId: _id, activeScholarshipName: _name, ...rest } = option;
  return {
    ...rest,
    tuitionPercentScholarship: 0,
    annualMeritScholarship: 0,
    oneTimeEntryGrantUsd: 0,
  };
}
