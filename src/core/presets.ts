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
 * Four real-world College/University presets backed exclusively by published
 * institutional tuition & COA schedules (2025–2026 / 2026–2027).
 */
export const STUDENT_PRESETS: StudentPreset[] = [
  {
    id: "us-cs-pathways",
    label: "US CS Pathways",
    region: "US",
    tagline:
      "De Anza → UC Berkeley (2+2) vs Purdue (Frozen) vs USC (50% Merit Waiver) using published .edu rates.",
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
      fromInst("usc-private", "us-usc", {
        tuitionPercentScholarship: 50,
        annualNeedGrant: 4_000,
        oneTimeEntryGrantUsd: 5_000,
        scholarshipRenewalGpa: 3.2,
      }),
    ],
    aidCatalog: [
      {
        id: "us-pell-state",
        name: "Cal / State Supplemental Grant",
        category: "grant",
        annualValueUsd: 3_400,
        weeklyHours: 0,
        notes: "Need-based renewable grant; zero work hours required.",
      },
      {
        id: "us-acm-fellow",
        name: "Undergraduate Computing Scholarship",
        category: "scholarship",
        annualValueUsd: 2_000,
        weeklyHours: 0,
        notes: "Departmental merit award; annual application.",
      },
      {
        id: "us-cs-ta",
        name: "Intro CS Teaching Assistant",
        category: "assistantship",
        annualValueUsd: 5_600,
        weeklyHours: 10,
        notes: "Office hours, grading labs, strong resume signal.",
      },
      {
        id: "us-res-lab",
        name: "Systems Research Lab Assistant",
        category: "assistantship",
        annualValueUsd: 4_800,
        weeklyHours: 8,
        notes: "Faculty-funded project stipend during academic year.",
      },
      {
        id: "us-library",
        name: "Engineering Library Desk",
        category: "work_study",
        annualValueUsd: 3_200,
        weeklyHours: 6,
        notes: "Low-stress campus shift compatible with exam weeks.",
      },
      {
        id: "us-it-desk",
        name: "Campus IT Support Technician",
        category: "work_study",
        annualValueUsd: 5_200,
        weeklyHours: 12,
        notes: "Steady hourly pay; competes with coursework time.",
      },
    ],
  },
  {
    id: "vn-tech-pathways",
    label: "Vietnam CS/IT (VND → USD)",
    region: "VN",
    tagline:
      "ĐH Bách Khoa TP.HCM vs ĐH FPT (Học bổng 50% + OJT) vs RMIT Việt Nam từ biểu phí công bố 2025–2026.",
    profile: {
      name: "Minh Nguyen",
      division: "College/University",
      major: "Software Engineering",
      region: "VN",
      expectedStartingSalary: 14_400, // ~$1,200/mo (~30M VND/tháng) starting senior/intl-ready dev
      annualFamilyContribution: 2_000,
      workHoursPerWeek: 10,
      hourlyWage: 3.5, // ~88k VND/hr part-time dev/tutor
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
      fromInst("hcmut-standard", "vn-hcmut", {
        annualMeritScholarship: 250,
        scholarshipRenewalGpa: 3.2,
      }),
      fromInst("fpt-university", "vn-fpt", {
        tuitionPercentScholarship: 50,
        coopSemestersCount: 1,
        coopNetEarningsPerTermUsd: 900,
        scholarshipRenewalGpa: 3.2,
      }),
      fromInst("rmit-vietnam", "vn-rmit", {
        tuitionPercentScholarship: 25,
        oneTimeEntryGrantUsd: 1_500,
        scholarshipRenewalGpa: 3.0,
      }),
    ],
    aidCatalog: [
      {
        id: "vn-kky",
        name: "Học bổng Khuyến khích học tập",
        category: "scholarship",
        annualValueUsd: 550,
        weeklyHours: 0,
        notes: "Awarded per semester for top GPA students.",
      },
      {
        id: "vn-doanh-nghiep",
        name: "Corporate Tech Talent Grant",
        category: "grant",
        annualValueUsd: 800,
        weeklyHours: 0,
        notes: "VNG/FPT/Momo sponsor scholarships for CS majors.",
      },
      {
        id: "vn-tutor",
        name: "Coding / Math Tutor",
        category: "work_study",
        annualValueUsd: 1_100,
        weeklyHours: 8,
        notes: "Flexible evenings helping first-year or high-school students.",
      },
      {
        id: "vn-lab-intern",
        name: "Part-time Lab / AI Intern",
        category: "assistantship",
        annualValueUsd: 1_900,
        weeklyHours: 14,
        notes: "Higher hourly rate and portfolio project experience.",
      },
      {
        id: "vn-grader",
        name: "DSA Course Grader / TA",
        category: "assistantship",
        annualValueUsd: 950,
        weeklyHours: 6,
        notes: "Low commute overhead right on campus.",
      },
    ],
  },
  {
    id: "accelerated-genius",
    label: "Fast-Track & Co-op (3.0 Yrs)",
    region: "US",
    tagline:
      "Test học vượt: 18 AP credits + 18 cr/sem cuts graduation to 3.0 years vs Northeastern paid Co-op cycles.",
    profile: {
      name: "Alex Rivera",
      division: "College/University",
      major: "Computer Engineering",
      region: "US",
      expectedStartingSalary: 92_000,
      annualFamilyContribution: 8_000,
      workHoursPerWeek: 8,
      hourlyWage: 18,
      weeksPerYear: 30,
      defaultLoanAprPercent: 6.53,
      loanTermYears: 10,
      totalDegreeCredits: 120,
      apOrTransferCredits: 18,
      creditsPerSemester: 18,
      summerCreditsPerYear: 0,
      failedOrRetakenCredits: 0,
    },
    options: [
      fromInst("georgia-tech-instate", "acc-gatech", {
        annualMeritScholarship: 4_000,
        scholarshipRenewalGpa: 3.0,
      }),
      fromInst("purdue-oos", "acc-purdue-oos", {
        annualMeritScholarship: 6_000,
        scholarshipRenewalGpa: 3.2,
      }),
      fromInst("northeastern-coop", "acc-northeastern", {
        annualMeritScholarship: 18_000,
        coopSemestersCount: 2,
        coopNetEarningsPerTermUsd: 15_000,
        scholarshipRenewalGpa: 3.0,
      }),
    ],
    aidCatalog: [
      {
        id: "acc-honors",
        name: "Honors Fast-Track Stipend",
        category: "scholarship",
        annualValueUsd: 2_500,
        weeklyHours: 0,
        notes: "Supports accelerated engineering cohorts.",
      },
      {
        id: "acc-research",
        name: "Embedded Systems Research Fellow",
        category: "assistantship",
        annualValueUsd: 4_500,
        weeklyHours: 8,
        notes: "Academic-year lab stipend.",
      },
      {
        id: "acc-peer-mentor",
        name: "Calculus & Circuits Peer Mentor",
        category: "work_study",
        annualValueUsd: 2_800,
        weeklyHours: 6,
        notes: "Light schedule for students taking 18 credits.",
      },
      {
        id: "acc-makerspace",
        name: "Makerspace Lead Operator",
        category: "work_study",
        annualValueUsd: 5_100,
        weeklyHours: 12,
        notes: "Great pay; watch overload hours during 18-cr terms.",
      },
    ],
  },
  {
    id: "retake-cliff-rescue",
    label: "Retake & Merit-Cliff Stress",
    region: "US",
    tagline:
      "Test học lại môn: 12 failed credits spill into Semester 9 where 8-semester merit aid expires.",
    profile: {
      name: "Jordan Patel",
      division: "College/University",
      major: "Biomedical Engineering",
      region: "US",
      expectedStartingSalary: 74_000,
      annualFamilyContribution: 5_500,
      workHoursPerWeek: 10,
      hourlyWage: 16,
      weeksPerYear: 30,
      defaultLoanAprPercent: 6.53,
      loanTermYears: 10,
      totalDegreeCredits: 120,
      apOrTransferCredits: 0,
      creditsPerSemester: 15,
      summerCreditsPerYear: 0,
      failedOrRetakenCredits: 12,
    },
    options: [
      fromInst("uc-berkeley-instate", "cliff-berkeley", {
        annualNeedGrant: 3_500,
      }),
      fromInst("purdue-instate", "cliff-purdue", {
        annualMeritScholarship: 3_000,
        maxScholarshipSemesters: 8,
        scholarshipRenewalGpa: 3.0,
      }),
      fromInst("usc-private", "cliff-usc", {
        tuitionPercentScholarship: 50,
        maxScholarshipSemesters: 8,
        oneTimeEntryGrantUsd: 6_000,
        scholarshipRenewalGpa: 3.2,
      }),
    ],
    aidCatalog: [
      {
        id: "cliff-retention",
        name: "Academic Recovery Micro-Grant",
        category: "grant",
        annualValueUsd: 2_200,
        weeklyHours: 0,
        notes: "Emergency support for continuing STEM students.",
      },
      {
        id: "cliff-summer-cc",
        name: "Community College Summer Transfer Savings",
        category: "grant",
        annualValueUsd: 3_800,
        weeklyHours: 0,
        notes: "Value of retaking 2 intro math/science classes at a local CC.",
      },
      {
        id: "cliff-tutor-shift",
        name: "Drop-In Tutoring Center Shift",
        category: "work_study",
        annualValueUsd: 3_100,
        weeklyHours: 6,
        notes: "Low hours so GPA recovery stays on track.",
      },
      {
        id: "cliff-lab-tech",
        name: "BioE Wet-Lab Technician",
        category: "assistantship",
        annualValueUsd: 4_600,
        weeklyHours: 10,
        notes: "Hands-on lab work; balance carefully with retakes.",
      },
    ],
  },
];
