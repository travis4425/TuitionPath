import type { StudentPreset } from "./types";
import { findInstitutionById, institutionToCollegeOption } from "./institutions";
import { applyScholarshipToOption, INSTITUTION_SCHOLARSHIPS } from "./scholarships";

function fromInst(
  id: string,
  overrideId: string,
  patch: Partial<ReturnType<typeof institutionToCollegeOption>> = {},
) {
  const inst = findInstitutionById(id);
  if (!inst) throw new Error(`Missing benchmark institution: ${id}`);
  return { ...institutionToCollegeOption(inst, overrideId), ...patch };
}

function withScholarship(
  opt: ReturnType<typeof institutionToCollegeOption>,
  scholarshipId: string,
) {
  const s = INSTITUTION_SCHOLARSHIPS.find((x) => x.id === scholarshipId);
  return s ? applyScholarshipToOption(opt, s) : opt;
}

/**
 * Five curated real-world presets spanning 5 Vietnamese provinces/cities
 * (Hà Nội, TP.HCM, Đà Nẵng, Huế, Cần Thơ) and 7 international destinations
 * (US, SG, KR, JP, AU, CA, DE).
 */
export const STUDENT_PRESETS: StudentPreset[] = [
  {
    id: "vn-3-mien",
    label: "Việt Nam 3 Miền (HN · ĐN · HCM)",
    region: "VN",
    tagline:
      "So sánh trực tiếp ĐH Bách khoa Hà Nội (HUST), ĐH Bách khoa Đà Nẵng (DUT) và ĐH Bách khoa TP.HCM (HCMUT) kèm chi phí sinh hoạt từng vùng.",
    profile: {
      name: "Minh Nguyen",
      division: "College/University",
      major: "Computer Science",
      region: "VN",
      expectedStartingSalary: 14_400, // ~30M VND/tháng
      annualFamilyContribution: 2_000,
      workHoursPerWeek: 10,
      hourlyWage: 3.5,
      weeksPerYear: 36,
      defaultLoanAprPercent: 7.5,
      loanTermYears: 7,
      totalDegreeCredits: 128,
      apOrTransferCredits: 0,
      creditsPerSemester: 16,
      summerCreditsPerYear: 0,
      failedOrRetakenCredits: 0,
    },
    options: [
      fromInst("hust-standard", "vn-hust", {
        annualMeritScholarship: 0,
        scholarshipRenewalGpa: 3.2,
      }),
      fromInst("dut-danang", "vn-dut", {
        annualMeritScholarship: 0,
        scholarshipRenewalGpa: 3.2,
      }),
      fromInst("hcmut-standard", "vn-hcmut", {
        annualMeritScholarship: 0,
        scholarshipRenewalGpa: 3.2,
      }),
    ],
    aidCatalog: [
      { id: "vn3-kkht", name: "Học bổng KKHT (Loại A/Giỏi)", category: "scholarship", annualValueUsd: 600, weeklyHours: 0, notes: "Xét theo GPA & rèn luyện mỗi học kỳ." },
      { id: "vn3-corp", name: "Học bổng Doanh nghiệp STEM (VNG/Samsung)", category: "grant", annualValueUsd: 900, weeklyHours: 0, notes: "Ưu tiên sinh viên có giải Hackathon/NCKH." },
      { id: "vn3-ta", name: "Trợ giảng / Chấm bài DSA", category: "assistantship", annualValueUsd: 950, weeklyHours: 6, notes: "Làm ngay tại trường, không tốn phí đi lại." },
      { id: "vn3-tutor", name: "Gia sư Toán / Lập trình", category: "work_study", annualValueUsd: 1_150, weeklyHours: 8, notes: "Linh hoạt buổi tối." },
      { id: "vn3-intern", name: "Thực tập sinh Part-time AI/Web", category: "assistantship", annualValueUsd: 1_900, weeklyHours: 14, notes: "Thu nhập tốt và kinh nghiệm CV mạnh." },
    ],
  },
  {
    id: "vn-tech-pathways",
    label: "Vietnam Tư thục & Quốc tế",
    region: "VN",
    tagline:
      "ĐH FPT (OJT + Học bổng 50%) vs Fulbright VN (Need-Based 80%) vs RMIT Việt Nam (3 năm) từ biểu phí 2025–2026.",
    profile: {
      name: "Trang Le",
      division: "College/University",
      major: "Software Engineering",
      region: "VN",
      expectedStartingSalary: 18_000,
      annualFamilyContribution: 3_500,
      workHoursPerWeek: 8,
      hourlyWage: 4.0,
      weeksPerYear: 36,
      defaultLoanAprPercent: 7.5,
      loanTermYears: 7,
      totalDegreeCredits: 120,
      apOrTransferCredits: 0,
      creditsPerSemester: 15,
      summerCreditsPerYear: 0,
      failedOrRetakenCredits: 0,
    },
    options: [
      withScholarship(fromInst("fpt-university", "vn-fpt"), "fpt-nguyen-van-dao-50"),
      withScholarship(fromInst("fulbright-vietnam", "vn-fulbright"), "fulbright-vn-need-80"),
      withScholarship(fromInst("rmit-vietnam", "vn-rmit"), "rmit-vn-vc-50"),
    ],
    aidCatalog: [
      { id: "vnp-merit", name: "Student Ambassador / Club Lead Stipend", category: "scholarship", annualValueUsd: 700, weeklyHours: 0, notes: "Leadership recognition across private campuses." },
      { id: "vnp-grant", name: "Tech Competition Prize Pool", category: "grant", annualValueUsd: 1_000, weeklyHours: 0, notes: "Hackathons & startup challenges." },
      { id: "vnp-intern", name: "Remote Junior Dev Freelance", category: "assistantship", annualValueUsd: 2_600, weeklyHours: 12, notes: "Strong portfolio leverage." },
      { id: "vnp-ta", name: "Peer Coding Mentor", category: "work_study", annualValueUsd: 1_200, weeklyHours: 6, notes: "Low stress during finals." },
    ],
  },
  {
    id: "global-full-ride",
    label: "Global Full-Ride Hunt (SG · KR · JP)",
    region: "SG",
    tagline:
      "Săn học bổng toàn phần châu Á: NUS Singapore (MOE bond 3 năm) vs KAIST Hàn Quốc vs UTokyo Nhật Bản (MEXT).",
    profile: {
      name: "Khoa Tran",
      division: "College/University",
      major: "Computer Science & AI",
      region: "SG",
      expectedStartingSalary: 48_000,
      annualFamilyContribution: 3_000,
      workHoursPerWeek: 8,
      hourlyWage: 12,
      weeksPerYear: 30,
      defaultLoanAprPercent: 5.5,
      loanTermYears: 8,
      totalDegreeCredits: 120,
      apOrTransferCredits: 0,
      creditsPerSemester: 15,
      summerCreditsPerYear: 0,
      failedOrRetakenCredits: 0,
    },
    options: [
      withScholarship(fromInst("nus-singapore", "gl-nus"), "nus-intl-ug-100"),
      withScholarship(fromInst("kaist-korea", "gl-kaist"), "kaist-intl-full"),
      withScholarship(fromInst("utokyo-japan", "gl-utokyo"), "mext-embassy-jp"),
    ],
    aidCatalog: [
      { id: "gl-summer", name: "Summer Research Lab Fellowship", category: "grant", annualValueUsd: 2_400, weeklyHours: 0, notes: "URP / UROP paid undergraduate research." },
      { id: "gl-ta", name: "Undergraduate Lab TA", category: "assistantship", annualValueUsd: 3_600, weeklyHours: 8, notes: "Permitted under student visa caps." },
      { id: "gl-tutor", name: "International Math/English Tutor", category: "work_study", annualValueUsd: 2_800, weeklyHours: 6, notes: "Flexible campus hours." },
    ],
  },
  {
    id: "us-cs-pathways",
    label: "US CS Pathways (.edu)",
    region: "US",
    tagline:
      "De Anza → UC Berkeley (2+2 TAG) vs Purdue (Frozen) vs USC (Presidential 50% Waiver) từ biểu phí .edu công bố.",
    profile: {
      name: "Maya Lin",
      division: "College/University",
      major: "Computer Science",
      region: "US",
      expectedStartingSalary: 88_000,
      annualFamilyContribution: 6_000,
      workHoursPerWeek: 10,
      hourlyWage: 17,
      weeksPerYear: 30,
      defaultLoanAprPercent: 6.53,
      loanTermYears: 10,
      totalDegreeCredits: 120,
      apOrTransferCredits: 0,
      creditsPerSemester: 15,
      summerCreditsPerYear: 0,
      failedOrRetakenCredits: 0,
    },
    options: [
      fromInst("de-anza-uc-berkeley-2plus2", "us-2plus2", {
        annualNeedGrant: 4_500,
      }),
      fromInst("purdue-instate", "us-purdue", {
        annualMeritScholarship: 3_000,
        annualNeedGrant: 2_000,
        scholarshipRenewalGpa: 3.0,
      }),
      withScholarship(
        fromInst("usc-private", "us-usc", { annualNeedGrant: 4_000 }),
        "usc-presidential-50",
      ),
    ],
    aidCatalog: [
      { id: "us-pell-state", name: "Cal / State Supplemental Grant", category: "grant", annualValueUsd: 3_400, weeklyHours: 0, notes: "Need-based renewable grant." },
      { id: "us-acm-fellow", name: "Undergraduate Computing Scholarship", category: "scholarship", annualValueUsd: 2_000, weeklyHours: 0, notes: "Departmental merit award." },
      { id: "us-cs-ta", name: "Intro CS Teaching Assistant", category: "assistantship", annualValueUsd: 5_600, weeklyHours: 10, notes: "Office hours, grading labs." },
      { id: "us-res-lab", name: "Systems Research Lab Assistant", category: "assistantship", annualValueUsd: 4_800, weeklyHours: 8, notes: "Faculty-funded project stipend." },
      { id: "us-library", name: "Engineering Library Desk", category: "work_study", annualValueUsd: 3_200, weeklyHours: 6, notes: "Low-stress campus shift." },
    ],
  },
  {
    id: "accelerated-vs-retake",
    label: "3-Yr Global vs Co-op (AU · DE · CA)",
    region: "AU",
    tagline:
      "So sánh bằng 3 năm chuẩn tại Melbourne (Úc) & TU Munich (Đức) với Waterloo Co-op (Canada) trả lương cao.",
    profile: {
      name: "Alex Rivera",
      division: "College/University",
      major: "Computer Engineering",
      region: "AU",
      expectedStartingSalary: 72_000,
      annualFamilyContribution: 8_000,
      workHoursPerWeek: 8,
      hourlyWage: 17,
      weeksPerYear: 30,
      defaultLoanAprPercent: 6.0,
      loanTermYears: 10,
      totalDegreeCredits: 120,
      apOrTransferCredits: 0,
      creditsPerSemester: 15,
      summerCreditsPerYear: 0,
      failedOrRetakenCredits: 0,
    },
    options: [
      withScholarship(fromInst("unimelb-au", "intl-melb"), "unimelb-intl-50"),
      withScholarship(fromInst("tum-munich", "intl-tum"), "tum-intl-waiver"),
      withScholarship(fromInst("waterloo-coop", "intl-waterloo"), "waterloo-intl-stem"),
    ],
    aidCatalog: [
      { id: "int-research", name: "Undergraduate Research Stipend", category: "grant", annualValueUsd: 2_800, weeklyHours: 0, notes: "Departmental project grant." },
      { id: "int-werk", name: "Werkstudent / Tech Intern Shift", category: "assistantship", annualValueUsd: 7_200, weeklyHours: 14, notes: "Strong European/Canadian part-time tech pay." },
      { id: "int-ta", name: "First-Year Lab Tutor", category: "work_study", annualValueUsd: 3_400, weeklyHours: 6, notes: "On-campus engineering lab." },
    ],
  },
];
