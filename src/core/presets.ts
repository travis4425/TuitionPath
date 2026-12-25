import type { StudentPreset } from "./types";
import { findInstitutionById, institutionToCollegeOption } from "./institutions";

function fromInst(
  id: string,
  overrideId: string,
  patch: Partial<ReturnType<typeof institutionToCollegeOption>> = {},
) {
  const inst = findInstitutionById(id);
  if (!inst) throw new Error(`Missing benchmark institution: ${id}`);
  return { ...institutionToCollegeOption(inst, overrideId), ...patch };
}

/**
 * Five curated real-world presets spanning 5 Vietnamese provinces/cities
 * (Hà Nội, TP.HCM, Đà Nẵng, Huế, Cần Thơ) and 7 international destinations
 * (US, SG, KR, JP, AU, CA, DE).
 */
export const STUDENT_PRESETS: StudentPreset[] = [
  {
    id: "vn-3-mien",
    label: "Vietnam 3 Regions (HN · DN · HCM)",
    region: "VN",
    tagline:
      "Head-to-head: HUST (Hanoi), DUT (Da Nang) and HCMUT (Ho Chi Minh City), each with its own regional living cost.",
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
      { id: "vn3-kkht", name: "Academic Merit Scholarship (KKHT Tier A)", category: "scholarship", annualValueUsd: 600, weeklyHours: 0, notes: "Evaluated each semester by GPA & conduct score." },
      { id: "vn3-corp", name: "Corporate STEM Scholarship (VNG/Samsung)", category: "grant", annualValueUsd: 900, weeklyHours: 0, notes: "Prioritizes students with Hackathon or research awards." },
      { id: "vn3-ta", name: "DSA Teaching Assistant / Lab Grader", category: "assistantship", annualValueUsd: 950, weeklyHours: 6, notes: "On-campus role with zero commute cost." },
      { id: "vn3-tutor", name: "Math & Programming Tutor", category: "work_study", annualValueUsd: 1_150, weeklyHours: 8, notes: "Flexible evening hours." },
      { id: "vn3-intern", name: "Part-time AI/Web Engineering Intern", category: "assistantship", annualValueUsd: 1_900, weeklyHours: 14, notes: "Strong income and resume impact." },
    ],
  },
  {
    id: "vn-tech-pathways",
    label: "Vietnam Private & International",
    region: "VN",
    tagline:
      "Published sticker tuition comparison (before scholarships): FPT University (9 semesters + OJT) vs Fulbright Vietnam vs RMIT Vietnam (24 courses / 3-yr).",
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
      creditsPerSemester: 16,
      summerCreditsPerYear: 0,
      failedOrRetakenCredits: 0,
    },
    options: [
      fromInst("fpt-university", "vn-fpt"),
      fromInst("fulbright-vietnam", "vn-fulbright"),
      fromInst("rmit-vietnam", "vn-rmit"),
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
      "Asian full-scholarship hunt: NUS Singapore (3-year MOE bond) vs KAIST Korea vs UTokyo Japan (MEXT).",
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
      fromInst("nus-singapore", "gl-nus"),
      fromInst("kaist-korea", "gl-kaist"),
      fromInst("utokyo-japan", "gl-utokyo"),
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
      "De Anza → UC Berkeley (2+2 TAG) vs Purdue (tuition freeze) vs USC (Presidential 50% waiver), from published .edu fee schedules.",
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
      fromInst("de-anza-uc-berkeley-2plus2", "us-2plus2"),
      fromInst("purdue-instate", "us-purdue"),
      fromInst("usc-private", "us-usc"),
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
      "Standard 3-year degrees at Melbourne (Australia) & TU Munich (Germany) vs high-paying Waterloo Co-op (Canada).",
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
      fromInst("unimelb-au", "intl-melb"),
      fromInst("tum-munich", "intl-tum"),
      fromInst("waterloo-coop", "intl-waterloo"),
    ],
    aidCatalog: [
      { id: "int-research", name: "Undergraduate Research Stipend", category: "grant", annualValueUsd: 2_800, weeklyHours: 0, notes: "Departmental project grant." },
      { id: "int-werk", name: "Werkstudent / Tech Intern Shift", category: "assistantship", annualValueUsd: 7_200, weeklyHours: 14, notes: "Strong European/Canadian part-time tech pay." },
      { id: "int-ta", name: "First-Year Lab Tutor", category: "work_study", annualValueUsd: 3_400, weeklyHours: 6, notes: "On-campus engineering lab." },
    ],
  },
];
