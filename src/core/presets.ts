import { buildVerifiedAidCatalog } from "./finance.js";
import { findInstitutionById, institutionToCollegeOption } from "./institutions.js";
import { INSTITUTION_SCHOLARSHIPS } from "./scholarships.js";
import type { CollegeOption, StudentPreset, StudentProfile } from "./types.js";

function fromInst(
  id: string,
  overrideId: string,
  patch: Partial<ReturnType<typeof institutionToCollegeOption>> = {},
) {
  const inst = findInstitutionById(id);
  if (!inst) throw new Error(`Missing benchmark institution: ${id}`);
  return { ...institutionToCollegeOption(inst, overrideId), ...patch };
}

function makePreset(
  preset: Omit<StudentPreset, "aidCatalog"> & {
    profile: StudentProfile;
    options: CollegeOption[];
  },
): StudentPreset {
  return {
    ...preset,
    // 100% real verified scholarships + legal country-specific work scenarios (zero fabricated jobs)
    aidCatalog: buildVerifiedAidCatalog(
      preset.options[0],
      INSTITUTION_SCHOLARSHIPS,
      preset.profile,
    ),
  };
}

/**
 * Five curated real-world presets spanning 5 Vietnamese provinces/cities
 * (Hà Nội, TP.HCM, Đà Nẵng, Huế, Cần Thơ) and 7 international destinations
 * (US, SG, KR, JP, AU, CA, DE).
 * All hourly wages use verified 2026 statutory minimum-wage baselines;
 * zero fabricated bank loans or fake aidCatalog jobs.
 */
export const STUDENT_PRESETS: StudentPreset[] = [
  makePreset({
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
      expectedStartingSalary: 12_000,
      annualFamilyContribution: 2_000,
      workHoursPerWeek: 10,
      hourlyWage: 1.0, // VN Region I statutory min wage: 25,500 VND/hr (Decree 293/2025/ND-CP)
      weeksPerYear: 36,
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
  }),
  makePreset({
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
      expectedStartingSalary: 14_400,
      annualFamilyContribution: 3_500,
      workHoursPerWeek: 8,
      hourlyWage: 1.0, // VN Region I statutory min wage: 25,500 VND/hr (Decree 293/2025/ND-CP)
      weeksPerYear: 36,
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
  }),
  makePreset({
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
      workHoursPerWeek: 10,
      hourlyWage: 7.48, // KR 2026 statutory min wage ₩10,320/hr baseline (user editable; SG has no statutory min)
      weeksPerYear: 30,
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
  }),
  makePreset({
    id: "us-cs-pathways",
    label: "US CS Pathways (.edu)",
    region: "US",
    tagline:
      "De Anza -> UC Berkeley (2+2 CA Resident Regular Transfer — No TAG) vs Purdue (tuition freeze) vs USC (Presidential 50% waiver), from published .edu fee schedules.",
    profile: {
      name: "Maya Lin",
      division: "College/University",
      major: "Computer Science",
      region: "US",
      expectedStartingSalary: 88_000,
      annualFamilyContribution: 6_000,
      workHoursPerWeek: 10,
      hourlyWage: 7.25, // US Federal FLSA statutory min wage ($7.25/hr; CA $16.90/hr via 1-click apply)
      weeksPerYear: 30,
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
  }),
  makePreset({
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
      workHoursPerWeek: 10,
      hourlyWage: 15.01, // Germany 2026 statutory €13.90/hr (~$15.01) baseline (AU AUD 26.44 / CA CAD 17.95 via 1-click)
      weeksPerYear: 30,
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
  }),
];
