import {
  DATASET_VERSION,
  REGION_LABELS,
  type AidItem,
  type AppliedKnapsackState,
  type CollegeOption,
  type InstitutionBenchmark,
  type InstitutionScholarship,
  type StudentHunterProfile,
  type StudentProfile,
  type WhatIfParams,
} from "../core/types";
import { applyScholarshipToOptionWithBase } from "../core/scholarship-utils";

export const WORKSPACE_STORAGE_KEY = "uniatlas_workspace_v1";
const MAX_SHARED_SCHOOLS = 5;
const MAX_AID_ITEMS = 50;
const MAX_MONEY_USD = 10_000_000;
const MAX_WEEKLY_HOURS = 40;
const MAX_HOURLY_WAGE = 500;
const MAX_NAME_LENGTH = 120;
const MAX_ID_LENGTH = 64;
const SAFE_SCHOOL_ID_REGEX = /^[a-z0-9-]+$/i;

const VALID_COLLEGE_TYPES: ReadonlySet<string> = new Set([
  "transfer_2plus2",
  "public_in_state",
  "private_merit",
  "custom",
]);

const VALID_BILLING_MODELS: ReadonlySet<string> = new Set([
  "fixed_annual",
  "fixed_semester",
  "per_credit",
  "per_course",
  "per_semester_block",
  "flat_rate_band",
]);

const VALID_VERIFICATION_STATUSES: ReadonlySet<string> = new Set([
  "verified",
  "verified_range",
  "estimated",
  "unverified",
  "needs_review",
  "outdated",
]);

const VALID_REGIONS: ReadonlySet<string> = new Set(Object.keys(REGION_LABELS));

export type AppPage = "tuition" | "scholarships" | "simulator";

export interface ParsedHashState {
  page: AppPage;
  schoolIds: string[];
}

export interface WorkspaceSnapshot {
  v: 1;
  datasetVersion?: string;
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  options: CollegeOption[];
  whatIf: WhatIfParams;
  aidCatalog?: AidItem[];
  activePresetId?: string | null;
  appliedKnapsack?: AppliedKnapsackState | null;
}

export interface WorkspaceDefaults {
  profile: StudentProfile;
  hunter: StudentHunterProfile;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteInRange(
  value: unknown,
  min: number,
  max: number,
  opts?: { exclusiveMin?: boolean; integer?: boolean },
): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (opts?.integer && !Number.isInteger(value)) return false;
  if (opts?.exclusiveMin ? value <= min : value < min) return false;
  if (value > max) return false;
  return true;
}

function isNonEmptyString(value: unknown, maxLen: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLen;
}

function isValidPage(value: string): value is AppPage {
  return value === "tuition" || value === "scholarships" || value === "simulator";
}

export function parseHashState(hash: string): ParsedHashState {
  const cleaned = (hash ?? "").replace(/^#\/?/, "").trim();
  if (!cleaned) {
    return { page: "tuition", schoolIds: [] };
  }
  const qIdx = cleaned.indexOf("?");
  const rawPage = (qIdx >= 0 ? cleaned.slice(0, qIdx) : cleaned).replace(/\/+$/, "");
  const page: AppPage = isValidPage(rawPage) ? rawPage : "tuition";

  const schoolIds: string[] = [];
  if (qIdx >= 0) {
    const queryStr = cleaned.slice(qIdx + 1);
    const params = new URLSearchParams(queryStr);
    const rawSchools = params.get("schools");
    if (rawSchools) {
      const seen = new Set<string>();
      for (const part of rawSchools.split(",")) {
        const trimmed = part.trim();
        if (!trimmed || !SAFE_SCHOOL_ID_REGEX.test(trimmed)) continue;
        if (seen.has(trimmed)) continue;
        seen.add(trimmed);
        schoolIds.push(trimmed);
        if (schoolIds.length >= MAX_SHARED_SCHOOLS) break;
      }
    }
  }

  return { page, schoolIds };
}

export function buildShareUrl(
  baseUrl: string,
  page: AppPage,
  options: readonly Pick<CollegeOption, "id" | "institutionId">[],
): string {
  const cleanBase = baseUrl.split("#")[0];
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const opt of options) {
    const rawId = (opt.institutionId ?? opt.id).trim();
    if (!rawId || !SAFE_SCHOOL_ID_REGEX.test(rawId) || seen.has(rawId)) continue;
    seen.add(rawId);
    ids.push(rawId);
    if (ids.length >= MAX_SHARED_SCHOOLS) break;
  }
  if (ids.length === 0) {
    return `${cleanBase}#${page}`;
  }
  return `${cleanBase}#${page}?schools=${ids.join(",")}`;
}

function parseProfile(raw: unknown, fallback: StudentProfile): StudentProfile | null {
  if (!isRecord(raw)) return null;

  const name = isNonEmptyString(raw.name, MAX_NAME_LENGTH) ? raw.name.trim() : fallback.name;
  const major = isNonEmptyString(raw.major, MAX_NAME_LENGTH) ? raw.major.trim() : fallback.major;

  if (
    !isFiniteInRange(raw.expectedStartingSalary, 0, MAX_MONEY_USD, { exclusiveMin: true }) ||
    !isFiniteInRange(raw.annualFamilyContribution, 0, MAX_MONEY_USD) ||
    !isFiniteInRange(raw.workHoursPerWeek, 0, MAX_WEEKLY_HOURS) ||
    !isFiniteInRange(raw.hourlyWage, 0, MAX_HOURLY_WAGE) ||
    !isFiniteInRange(raw.weeksPerYear, 0, 52)
  ) {
    return null;
  }

  if (
    raw.defaultLoanAprPercent !== undefined &&
    !isFiniteInRange(raw.defaultLoanAprPercent, 0, 40)
  ) {
    return null;
  }
  if (
    raw.loanTermYears !== undefined &&
    !isFiniteInRange(raw.loanTermYears, 1, 30, { integer: true })
  ) {
    return null;
  }

  const extra: Partial<StudentProfile> = {};

  if (raw.region !== undefined) {
    if (typeof raw.region !== "string" || !VALID_REGIONS.has(raw.region)) return null;
    extra.region = raw.region as StudentProfile["region"];
  } else if (fallback.region !== undefined) {
    extra.region = fallback.region;
  }

  if (raw.totalDegreeCredits !== undefined) {
    if (!isFiniteInRange(raw.totalDegreeCredits, 30, 240, { integer: true })) return null;
    extra.totalDegreeCredits = raw.totalDegreeCredits;
  } else if (fallback.totalDegreeCredits !== undefined) {
    extra.totalDegreeCredits = fallback.totalDegreeCredits;
  }

  if (raw.apOrTransferCredits !== undefined) {
    if (!isFiniteInRange(raw.apOrTransferCredits, 0, 60, { integer: true })) return null;
    extra.apOrTransferCredits = raw.apOrTransferCredits;
  } else if (fallback.apOrTransferCredits !== undefined) {
    extra.apOrTransferCredits = fallback.apOrTransferCredits;
  }

  if (raw.creditsPerSemester !== undefined) {
    if (!isFiniteInRange(raw.creditsPerSemester, 6, 24, { integer: true })) return null;
    extra.creditsPerSemester = raw.creditsPerSemester;
  } else if (fallback.creditsPerSemester !== undefined) {
    extra.creditsPerSemester = fallback.creditsPerSemester;
  }

  if (raw.summerCreditsPerYear !== undefined) {
    if (!isFiniteInRange(raw.summerCreditsPerYear, 0, 12, { integer: true })) return null;
    extra.summerCreditsPerYear = raw.summerCreditsPerYear;
  } else if (fallback.summerCreditsPerYear !== undefined) {
    extra.summerCreditsPerYear = fallback.summerCreditsPerYear;
  }

  if (raw.failedOrRetakenCredits !== undefined) {
    if (!isFiniteInRange(raw.failedOrRetakenCredits, 0, 36, { integer: true })) return null;
    extra.failedOrRetakenCredits = raw.failedOrRetakenCredits;
  } else if (fallback.failedOrRetakenCredits !== undefined) {
    extra.failedOrRetakenCredits = fallback.failedOrRetakenCredits;
  }

  return {
    name,
    division: "College/University",
    major,
    expectedStartingSalary: raw.expectedStartingSalary,
    annualFamilyContribution: raw.annualFamilyContribution,
    workHoursPerWeek: raw.workHoursPerWeek,
    hourlyWage: raw.hourlyWage,
    weeksPerYear: raw.weeksPerYear,
    ...extra,
  };
}

function parseCollegeOption(item: unknown): CollegeOption | null {
  if (!isRecord(item)) return null;
  if (
    !isNonEmptyString(item.id, MAX_ID_LENGTH) ||
    !isNonEmptyString(item.name, MAX_NAME_LENGTH) ||
    typeof item.type !== "string" ||
    !VALID_COLLEGE_TYPES.has(item.type) ||
    !isFiniteInRange(item.annualTuitionYears1To2, 0, MAX_MONEY_USD) ||
    !isFiniteInRange(item.annualTuitionYears3To4, 0, MAX_MONEY_USD) ||
    !isFiniteInRange(item.annualLivingCost, 0, MAX_MONEY_USD) ||
    !isFiniteInRange(item.annualMeritScholarship, 0, MAX_MONEY_USD) ||
    !isFiniteInRange(item.annualNeedGrant, 0, MAX_MONEY_USD) ||
    !isFiniteInRange(item.tuitionInflationPercent, -20, 50)
  ) {
    return null;
  }

  const out: CollegeOption = {
    id: item.id.trim(),
    name: item.name.trim(),
    type: item.type as CollegeOption["type"],
    annualTuitionYears1To2: item.annualTuitionYears1To2,
    annualTuitionYears3To4: item.annualTuitionYears3To4,
    annualLivingCost: item.annualLivingCost,
    annualMeritScholarship: item.annualMeritScholarship,
    annualNeedGrant: item.annualNeedGrant,
    tuitionInflationPercent: item.tuitionInflationPercent,
  };

  if (item.institutionId !== undefined) {
    if (!isNonEmptyString(item.institutionId, MAX_ID_LENGTH)) return null;
    out.institutionId = item.institutionId.trim();
  }
  if (item.region !== undefined) {
    if (typeof item.region !== "string" || !VALID_REGIONS.has(item.region)) return null;
    out.region = item.region as CollegeOption["region"];
  }
  if (item.cityOrProvince !== undefined) {
    if (!isNonEmptyString(item.cityOrProvince, 80)) return null;
    out.cityOrProvince = item.cityOrProvince.trim();
  }
  if (item.activeScholarshipId !== undefined) {
    if (!isNonEmptyString(item.activeScholarshipId, MAX_ID_LENGTH)) return null;
    out.activeScholarshipId = item.activeScholarshipId.trim();
  }
  if (item.activeScholarshipName !== undefined) {
    if (!isNonEmptyString(item.activeScholarshipName, 180)) return null;
    out.activeScholarshipName = item.activeScholarshipName.trim();
  }
  if (item.bondWarning !== undefined) {
    if (!isNonEmptyString(item.bondWarning, 300)) return null;
    out.bondWarning = item.bondWarning.trim();
  }
  if (item.totalDegreeCredits !== undefined) {
    if (!isFiniteInRange(item.totalDegreeCredits, 30, 240, { integer: true })) return null;
    out.totalDegreeCredits = item.totalDegreeCredits;
  }
  if (item.officialSourceUrl !== undefined) {
    if (!isNonEmptyString(item.officialSourceUrl, 500)) return null;
    try {
      const parsedUrl = new URL(item.officialSourceUrl.trim());
      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") return null;
    } catch {
      return null;
    }
    out.officialSourceUrl = item.officialSourceUrl.trim();
  }
  if (item.sourceLabel !== undefined) {
    if (!isNonEmptyString(item.sourceLabel, 160)) return null;
    out.sourceLabel = item.sourceLabel.trim();
  }
  if (item.academicYear !== undefined) {
    if (!isNonEmptyString(item.academicYear, 40)) return null;
    out.academicYear = item.academicYear.trim();
  }
  if (item.localCurrencyNote !== undefined) {
    if (!isNonEmptyString(item.localCurrencyNote, 160)) return null;
    out.localCurrencyNote = item.localCurrencyNote.trim();
  }
  if (item.billingBadge !== undefined) {
    if (!isNonEmptyString(item.billingBadge, 80)) return null;
    out.billingBadge = item.billingBadge.trim();
  }
  if (item.billingModel !== undefined) {
    if (typeof item.billingModel !== "string" || !VALID_BILLING_MODELS.has(item.billingModel)) {
      return null;
    }
    out.billingModel = item.billingModel as CollegeOption["billingModel"];
  }
  if (item.allowUnderloadProration !== undefined) {
    if (typeof item.allowUnderloadProration !== "boolean") return null;
    out.allowUnderloadProration = item.allowUnderloadProration;
  }
  if (item.oneTimeAdmissionFeeUsd !== undefined) {
    if (!isFiniteInRange(item.oneTimeAdmissionFeeUsd, 0, MAX_MONEY_USD)) return null;
    out.oneTimeAdmissionFeeUsd = item.oneTimeAdmissionFeeUsd;
  }
  if (item.mandatoryAnnualFeesUsd !== undefined) {
    if (!isFiniteInRange(item.mandatoryAnnualFeesUsd, 0, MAX_MONEY_USD)) return null;
    out.mandatoryAnnualFeesUsd = item.mandatoryAnnualFeesUsd;
  }
  if (item.verificationStatus !== undefined) {
    if (typeof item.verificationStatus !== "string" || !VALID_VERIFICATION_STATUSES.has(item.verificationStatus)) {
      return null;
    }
    out.verificationStatus = item.verificationStatus as CollegeOption["verificationStatus"];
  }
  if (item.creditsPerCourse !== undefined) {
    if (!isFiniteInRange(item.creditsPerCourse, 1, 16, { integer: true })) return null;
    out.creditsPerCourse = item.creditsPerCourse;
  }
  if (item.costPerCourseUsd !== undefined) {
    if (!isFiniteInRange(item.costPerCourseUsd, 0, MAX_MONEY_USD)) return null;
    out.costPerCourseUsd = item.costPerCourseUsd;
  }
  if (item.tuitionStepSchedule !== undefined) {
    if (!Array.isArray(item.tuitionStepSchedule) || item.tuitionStepSchedule.length > 8) {
      return null;
    }
    const steps: number[] = [];
    for (const s of item.tuitionStepSchedule) {
      if (!isFiniteInRange(s, 0, MAX_MONEY_USD)) return null;
      steps.push(s);
    }
    out.tuitionStepSchedule = steps;
  }
  if (item.escalationNote !== undefined) {
    if (!isNonEmptyString(item.escalationNote, 240)) return null;
    out.escalationNote = item.escalationNote.trim();
  }
  if (item.scholarshipRenewalGpa !== undefined) {
    if (!isFiniteInRange(item.scholarshipRenewalGpa, 0, 5)) return null;
    out.scholarshipRenewalGpa = item.scholarshipRenewalGpa;
  }
  if (item.flatRateMinCredits !== undefined) {
    if (!isFiniteInRange(item.flatRateMinCredits, 1, 24, { integer: true })) return null;
    out.flatRateMinCredits = item.flatRateMinCredits;
  }
  if (item.flatRateMaxCredits !== undefined) {
    if (!isFiniteInRange(item.flatRateMaxCredits, 1, 30, { integer: true })) return null;
    out.flatRateMaxCredits = item.flatRateMaxCredits;
  }
  if (
    out.flatRateMinCredits !== undefined &&
    out.flatRateMaxCredits !== undefined &&
    out.flatRateMinCredits > out.flatRateMaxCredits
  ) {
    return null;
  }
  if (item.perCreditOverloadUsd !== undefined) {
    if (!isFiniteInRange(item.perCreditOverloadUsd, 0, 100_000)) return null;
    out.perCreditOverloadUsd = item.perCreditOverloadUsd;
  }
  if (item.tuitionPercentScholarship !== undefined) {
    if (!isFiniteInRange(item.tuitionPercentScholarship, 0, 100)) return null;
    out.tuitionPercentScholarship = item.tuitionPercentScholarship;
  }
  if (item.oneTimeEntryGrantUsd !== undefined) {
    if (!isFiniteInRange(item.oneTimeEntryGrantUsd, 0, MAX_MONEY_USD)) return null;
    out.oneTimeEntryGrantUsd = item.oneTimeEntryGrantUsd;
  }
  if (item.maxScholarshipSemesters !== undefined) {
    if (!isFiniteInRange(item.maxScholarshipSemesters, 1, 16, { integer: true })) return null;
    out.maxScholarshipSemesters = item.maxScholarshipSemesters;
  }
  if (item.coopSemestersCount !== undefined) {
    if (!isFiniteInRange(item.coopSemestersCount, 0, 3, { integer: true })) return null;
    out.coopSemestersCount = item.coopSemestersCount;
  }
  if (item.coopNetEarningsPerTermUsd !== undefined) {
    if (!isFiniteInRange(item.coopNetEarningsPerTermUsd, 0, MAX_MONEY_USD)) return null;
    out.coopNetEarningsPerTermUsd = item.coopNetEarningsPerTermUsd;
  }

  return out;
}

function parseWhatIf(raw: unknown): WhatIfParams | null {
  if (raw === undefined) return { loseMeritAfterYear1: false };
  if (!isRecord(raw)) return null;

  const out: WhatIfParams = {};

  if (raw.loseMeritAfterYear1 !== undefined) {
    if (typeof raw.loseMeritAfterYear1 !== "boolean") return null;
    out.loseMeritAfterYear1 = raw.loseMeritAfterYear1;
  }
  if (raw.includeLivingCosts !== undefined) {
    if (typeof raw.includeLivingCosts !== "boolean") return null;
    out.includeLivingCosts = raw.includeLivingCosts;
  }
  if (raw.loanAprPercentOverride !== undefined) {
    if (!isFiniteInRange(raw.loanAprPercentOverride, 0, 40)) return null;
  }
  if (raw.workHoursPerWeekOverride !== undefined) {
    if (!isFiniteInRange(raw.workHoursPerWeekOverride, 0, MAX_WEEKLY_HOURS)) return null;
    out.workHoursPerWeekOverride = raw.workHoursPerWeekOverride;
  }
  if (raw.tuitionInflationPercentOverride !== undefined) {
    if (!isFiniteInRange(raw.tuitionInflationPercentOverride, -20, 50)) return null;
    out.tuitionInflationPercentOverride = raw.tuitionInflationPercentOverride;
  }
  if (raw.creditsPerSemesterOverride !== undefined) {
    if (!isFiniteInRange(raw.creditsPerSemesterOverride, 6, 24, { integer: true })) return null;
    out.creditsPerSemesterOverride = raw.creditsPerSemesterOverride;
  }
  if (raw.apOrTransferCreditsOverride !== undefined) {
    if (!isFiniteInRange(raw.apOrTransferCreditsOverride, 0, 60, { integer: true })) return null;
    out.apOrTransferCreditsOverride = raw.apOrTransferCreditsOverride;
  }
  if (raw.summerCreditsPerYearOverride !== undefined) {
    if (!isFiniteInRange(raw.summerCreditsPerYearOverride, 0, 12, { integer: true })) return null;
    out.summerCreditsPerYearOverride = raw.summerCreditsPerYearOverride;
  }
  if (raw.failedOrRetakenCreditsOverride !== undefined) {
    if (!isFiniteInRange(raw.failedOrRetakenCreditsOverride, 0, 36, { integer: true })) return null;
    out.failedOrRetakenCreditsOverride = raw.failedOrRetakenCreditsOverride;
  }

  return out;
}

function isValidAidItem(item: unknown): item is AidItem {
  if (!isRecord(item)) return false;
  return (
    isNonEmptyString(item.id, MAX_ID_LENGTH) &&
    isNonEmptyString(item.name, MAX_NAME_LENGTH) &&
    (item.category === "scholarship" ||
      item.category === "grant" ||
      item.category === "work_study" ||
      item.category === "assistantship") &&
    isFiniteInRange(item.annualValueUsd, 0, MAX_MONEY_USD) &&
    isFiniteInRange(item.weeklyHours, 0, MAX_WEEKLY_HOURS) &&
    (item.notes === undefined || (typeof item.notes === "string" && item.notes.length <= 300))
  );
}

function parseAppliedKnapsack(
  raw: unknown,
  validOptionIds: ReadonlySet<string>,
): AppliedKnapsackState | null {
  if (!isRecord(raw)) return null;
  if (
    !isNonEmptyString(raw.targetOptionId, MAX_ID_LENGTH) ||
    !isNonEmptyString(raw.targetOptionName, MAX_NAME_LENGTH) ||
    !isFiniteInRange(raw.prevAnnualNeedGrant, 0, MAX_MONEY_USD) ||
    !isFiniteInRange(raw.addedAnnualUsd, 0, MAX_MONEY_USD, { exclusiveMin: true }) ||
    !isFiniteInRange(raw.totalWeeklyHours, 0, MAX_WEEKLY_HOURS) ||
    !isFiniteInRange(raw.itemCount, 1, MAX_AID_ITEMS, { integer: true })
  ) {
    return null;
  }
  const targetOptionId = raw.targetOptionId.trim();
  if (!validOptionIds.has(targetOptionId)) {
    return null;
  }
  const out: AppliedKnapsackState = {
    targetOptionId,
    targetOptionName: raw.targetOptionName.trim(),
    prevAnnualNeedGrant: raw.prevAnnualNeedGrant,
    addedAnnualUsd: raw.addedAnnualUsd,
    totalWeeklyHours: raw.totalWeeklyHours,
    itemCount: raw.itemCount,
  };
  if (raw.syncedWorkHours !== undefined && isFiniteInRange(raw.syncedWorkHours, 0, MAX_WEEKLY_HOURS)) {
    out.syncedWorkHours = raw.syncedWorkHours;
  }
  if (
    raw.prevWorkHoursOverride !== undefined &&
    isFiniteInRange(raw.prevWorkHoursOverride, 0, MAX_WEEKLY_HOURS)
  ) {
    out.prevWorkHoursOverride = raw.prevWorkHoursOverride;
  }
  return out;
}

export function serializeWorkspace(snap: Omit<WorkspaceSnapshot, "v">): string {
  const payload: WorkspaceSnapshot = {
    v: 1,
    datasetVersion: DATASET_VERSION,
    profile: snap.profile,
    hunter: snap.hunter,
    options: snap.options.slice(0, MAX_SHARED_SCHOOLS),
    whatIf: snap.whatIf,
    ...(snap.aidCatalog ? { aidCatalog: snap.aidCatalog.slice(0, MAX_AID_ITEMS) } : {}),
    ...(snap.activePresetId !== undefined ? { activePresetId: snap.activePresetId } : {}),
    ...(snap.appliedKnapsack !== undefined ? { appliedKnapsack: snap.appliedKnapsack } : {}),
  };
  return JSON.stringify(payload);
}

/**
 * BUG-011 fix: automatically refreshes any cached CollegeOption (from localStorage
 * or Supabase saved plans) against the latest authoritative catalog so users NEVER
 * see stale tuition, old billing rules, or outdated institution names after updates.
 */
export function rehydrateOptionsFromCatalog(
  savedOptions: readonly CollegeOption[],
  institutions: readonly InstitutionBenchmark[],
  scholarships: readonly InstitutionScholarship[],
): { options: CollegeOption[]; refreshedCount: number } {
  if (institutions.length === 0) {
    return { options: [...savedOptions], refreshedCount: 0 };
  }
  const instById = new Map(institutions.map((i) => [i.id, i]));
  const scholById = new Map(scholarships.map((s) => [s.id, s]));
  let refreshedCount = 0;

  const refreshed = savedOptions.map((saved) => {
    const lookupId = saved.institutionId ?? saved.id;
    const inst = instById.get(lookupId);
    if (!inst) return saved;

    const changed =
      saved.name !== inst.name ||
      saved.annualTuitionYears1To2 !== inst.annualTuitionYears1To2 ||
      saved.annualTuitionYears3To4 !== inst.annualTuitionYears3To4 ||
      saved.billingModel !== inst.billingModel ||
      saved.oneTimeAdmissionFeeUsd !== inst.oneTimeAdmissionFeeUsd ||
      saved.mandatoryAnnualFeesUsd !== inst.mandatoryAnnualFeesUsd ||
      saved.verificationStatus !== (inst.verificationStatus ?? "estimated") ||
      saved.officialSourceUrl !== inst.officialSourceUrl;

    if (changed) refreshedCount += 1;

    let base: CollegeOption = {
      id: saved.id,
      name: inst.name,
      type: inst.type,
      institutionId: inst.id,
      region: inst.region,
      cityOrProvince: inst.cityOrProvince,
      officialSourceUrl: inst.officialSourceUrl,
      sourceLabel: inst.sourceLabel,
      academicYear: inst.academicYear,
      localCurrencyNote: inst.localCurrencyNote,
      billingBadge: inst.billingBadge,
      billingModel: inst.billingModel,
      allowUnderloadProration: inst.allowUnderloadProration,
      oneTimeAdmissionFeeUsd: inst.oneTimeAdmissionFeeUsd,
      mandatoryAnnualFeesUsd: inst.mandatoryAnnualFeesUsd,
      nativeTuitionAmount: inst.nativeTuitionAmount,
      nativeTuitionRange: inst.nativeTuitionRange ? { ...inst.nativeTuitionRange } : undefined,
      nativeTuitionCurrency: inst.nativeTuitionCurrency,
      nativeBillingPeriod: inst.nativeBillingPeriod,
      entryCohort: inst.entryCohort,
      degreeLevel: inst.degreeLevel,
      studentCategory: inst.studentCategory,
      verificationStatus: inst.verificationStatus ?? "estimated",
      verifiedAt: inst.verifiedAt,
      evidenceExcerpt: inst.evidenceExcerpt,
      creditsPerCourse: inst.creditsPerCourse,
      costPerCourseUsd: inst.costPerCourseUsd,
      tuitionStepSchedule: inst.tuitionStepSchedule ? [...inst.tuitionStepSchedule] : undefined,
      escalationNote: inst.escalationNote,
      bondWarning: inst.bondWarning,
      totalDegreeCredits: inst.totalDegreeCredits,
      annualTuitionYears1To2: inst.annualTuitionYears1To2,
      annualTuitionYears3To4: inst.annualTuitionYears3To4,
      annualLivingCost: inst.annualLivingCost,
      annualMeritScholarship: 0,
      annualNeedGrant: saved.annualNeedGrant,
      tuitionInflationPercent: inst.tuitionInflationPercent,
      scholarshipRenewalGpa: inst.scholarshipRenewalGpa,
      flatRateMinCredits: inst.flatRateMinCredits,
      flatRateMaxCredits: inst.flatRateMaxCredits,
      perCreditOverloadUsd: inst.perCreditOverloadUsd,
      tuitionPercentScholarship: 0,
      oneTimeEntryGrantUsd: 0,
      maxScholarshipSemesters: inst.maxScholarshipSemesters,
      coopSemestersCount: inst.defaultCoopSemesters,
      coopNetEarningsPerTermUsd: inst.coopNetEarningsPerTermUsd,
    };

    if (saved.activeScholarshipId) {
      const freshSchol = scholById.get(saved.activeScholarshipId);
      if (freshSchol) {
        base = applyScholarshipToOptionWithBase(base, freshSchol, inst);
      }
    }
    return base;
  });

  return { options: refreshed, refreshedCount };
}

export function parseWorkspaceSnapshot(
  raw: string | null | undefined,
  defaults: WorkspaceDefaults,
): WorkspaceSnapshot | null {
  if (!raw || typeof raw !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.v !== 1) return null;
  if (!isRecord(parsed.profile) || !isRecord(parsed.hunter) || !Array.isArray(parsed.options)) {
    return null;
  }
  if (parsed.options.length > MAX_SHARED_SCHOOLS) return null;

  const sanitizedOptions: CollegeOption[] = [];
  const seenOptionIds = new Set<string>();
  for (const rawOpt of parsed.options) {
    const opt = parseCollegeOption(rawOpt);
    if (!opt) return null;
    if (seenOptionIds.has(opt.id)) return null;
    seenOptionIds.add(opt.id);
    sanitizedOptions.push(opt);
  }

  const profile = parseProfile(parsed.profile, defaults.profile);
  if (!profile) return null;

  const h = parsed.hunter;
  if (
    !isFiniteInRange(h.gpaScale4, 0, 4.0) ||
    !isFiniteInRange(h.ieltsScore, 0, 9.0) ||
    typeof h.hasResearchOrOlympiad !== "boolean" ||
    typeof h.hasCommunityLeadership !== "boolean" ||
    typeof h.needsFinancialAid !== "boolean"
  ) {
    return null;
  }

  const hunter: StudentHunterProfile = {
    gpaScale4: h.gpaScale4,
    ieltsScore: h.ieltsScore,
    degreeLevel: h.degreeLevel === "master" ? "master" : "bachelor",
    studentStage: h.studentStage === "current" ? "current" : "incoming",
    hasAdmissionOffer: typeof h.hasAdmissionOffer === "boolean" ? h.hasAdmissionOffer : false,
    hasResearchOrOlympiad: h.hasResearchOrOlympiad,
    hasCommunityLeadership: h.hasCommunityLeadership,
    needsFinancialAid: h.needsFinancialAid,
    ...(isFiniteInRange(h.satScore, 400, 1600, { integer: true }) ? { satScore: h.satScore } : {}),
  };

  const whatIf = parseWhatIf(parsed.whatIf);
  if (!whatIf) return null;

  let aidCatalog: AidItem[] | undefined;
  if (parsed.aidCatalog !== undefined) {
    if (
      !Array.isArray(parsed.aidCatalog) ||
      parsed.aidCatalog.length > MAX_AID_ITEMS ||
      !parsed.aidCatalog.every(isValidAidItem)
    ) {
      return null;
    }
    aidCatalog = parsed.aidCatalog;
  }

  const activePresetId =
    typeof parsed.activePresetId === "string" || parsed.activePresetId === null
      ? parsed.activePresetId
      : undefined;

  const appliedKnapsack = parseAppliedKnapsack(parsed.appliedKnapsack, seenOptionIds);

  const datasetVersion =
    typeof parsed.datasetVersion === "string" ? parsed.datasetVersion : undefined;

  return {
    v: 1,
    ...(datasetVersion !== undefined ? { datasetVersion } : {}),
    profile,
    hunter,
    options: sanitizedOptions,
    whatIf,
    ...(aidCatalog !== undefined ? { aidCatalog } : {}),
    ...(activePresetId !== undefined ? { activePresetId } : {}),
    appliedKnapsack,
  };
}

export function loadWorkspaceFromStorage(defaults: WorkspaceDefaults): WorkspaceSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return parseWorkspaceSnapshot(raw, defaults);
  } catch {
    return null;
  }
}

export function saveWorkspaceToStorage(snap: Omit<WorkspaceSnapshot, "v">): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, serializeWorkspace(snap));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}
