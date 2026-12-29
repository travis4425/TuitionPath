import {
  REGION_LABELS,
  type AidItem,
  type CollegeOption,
  type StudentProfile,
  type WhatIfParams,
} from "../core/types.js";

export const PLAN_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const COLLEGE_TYPES: ReadonlySet<CollegeOption["type"]> = new Set([
  "transfer_2plus2",
  "public_in_state",
  "private_merit",
  "custom",
]);

const AID_CATEGORIES: ReadonlySet<AidItem["category"]> = new Set([
  "scholarship",
  "grant",
  "work_study",
  "assistantship",
]);

const BILLING_MODELS: ReadonlySet<string> = new Set([
  "fixed_annual",
  "fixed_semester",
  "per_credit",
  "per_course",
  "per_semester_block",
  "flat_rate_band",
]);

const VERIFICATION_STATUSES: ReadonlySet<string> = new Set([
  "verified",
  "verified_range",
  "estimated",
  "unverified",
  "needs_review",
  "outdated",
]);

const REGION_CODES: ReadonlySet<string> = new Set(Object.keys(REGION_LABELS));

const MAX_OPTIONS = 10;
const MAX_AID_ITEMS = 50;
const MAX_TITLE_LENGTH = 120;
const MAX_NAME_LENGTH = 120;
const MAX_ID_LENGTH = 64;
const MAX_NOTES_LENGTH = 300;
const MAX_MONEY_USD = 10_000_000;
const MAX_HOURLY_WAGE = 500;
const MAX_WEEKLY_HOURS = 40;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateNonEmptyString(
  raw: unknown,
  field: string,
  maxLength: number,
): ValidationResult<string> {
  if (typeof raw !== "string") {
    return { ok: false, error: `${field} must be a string` };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: `${field} must not be empty` };
  }
  if (trimmed.length > maxLength) {
    return { ok: false, error: `${field} must be at most ${maxLength} characters` };
  }
  return { ok: true, value: trimmed };
}

function validateFiniteNumber(
  raw: unknown,
  field: string,
  bounds: { min: number; max?: number; exclusiveMin?: boolean; integer?: boolean },
): ValidationResult<number> {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return { ok: false, error: `${field} must be a finite number` };
  }
  if (bounds.integer && !Number.isInteger(raw)) {
    return { ok: false, error: `${field} must be an integer` };
  }
  if (bounds.exclusiveMin ? raw <= bounds.min : raw < bounds.min) {
    const comparator = bounds.exclusiveMin ? "greater than" : "at least";
    return { ok: false, error: `${field} must be ${comparator} ${bounds.min}` };
  }
  if (bounds.max !== undefined && raw > bounds.max) {
    return { ok: false, error: `${field} must be at most ${bounds.max}` };
  }
  return { ok: true, value: raw };
}

export function validatePlanId(raw: unknown): ValidationResult<string> {
  if (typeof raw !== "string" || !PLAN_ID_REGEX.test(raw)) {
    return { ok: false, error: "Invalid plan ID" };
  }
  return { ok: true, value: raw };
}

function validateProfile(raw: unknown): ValidationResult<StudentProfile> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "profile must be an object" };
  }

  const name = validateNonEmptyString(raw.name, "profile.name", MAX_NAME_LENGTH);
  if (!name.ok) return name;

  if (raw.division !== "College/University") {
    return { ok: false, error: 'profile.division must be "College/University"' };
  }

  const major = validateNonEmptyString(raw.major, "profile.major", MAX_NAME_LENGTH);
  if (!major.ok) return major;

  const expectedStartingSalary = validateFiniteNumber(
    raw.expectedStartingSalary,
    "profile.expectedStartingSalary",
    { min: 0, exclusiveMin: true, max: MAX_MONEY_USD },
  );
  if (!expectedStartingSalary.ok) return expectedStartingSalary;

  const annualFamilyContribution = validateFiniteNumber(
    raw.annualFamilyContribution,
    "profile.annualFamilyContribution",
    { min: 0, max: MAX_MONEY_USD },
  );
  if (!annualFamilyContribution.ok) return annualFamilyContribution;

  const workHoursPerWeek = validateFiniteNumber(
    raw.workHoursPerWeek,
    "profile.workHoursPerWeek",
    { min: 0, max: MAX_WEEKLY_HOURS },
  );
  if (!workHoursPerWeek.ok) return workHoursPerWeek;

  const hourlyWage = validateFiniteNumber(raw.hourlyWage, "profile.hourlyWage", {
    min: 0,
    max: MAX_HOURLY_WAGE,
  });
  if (!hourlyWage.ok) return hourlyWage;

  const weeksPerYear = validateFiniteNumber(raw.weeksPerYear, "profile.weeksPerYear", {
    min: 0,
    max: 52,
  });
  if (!weeksPerYear.ok) return weeksPerYear;

  const extra: Partial<StudentProfile> = {};
  if (raw.defaultLoanAprPercent !== undefined) {
    const legacyApr = validateFiniteNumber(
      raw.defaultLoanAprPercent,
      "profile.defaultLoanAprPercent",
      { min: 0, max: 40 },
    );
    if (!legacyApr.ok) return legacyApr;
  }
  if (raw.loanTermYears !== undefined) {
    const legacyTerm = validateFiniteNumber(raw.loanTermYears, "profile.loanTermYears", {
      min: 1,
      max: 30,
      integer: true,
    });
    if (!legacyTerm.ok) return legacyTerm;
  }
  if (raw.region !== undefined) {
    if (typeof raw.region !== "string" || !REGION_CODES.has(raw.region)) {
      return { ok: false, error: "profile.region is invalid" };
    }
    extra.region = raw.region as StudentProfile["region"];
  }
  if (raw.totalDegreeCredits !== undefined) {
    const cr = validateFiniteNumber(raw.totalDegreeCredits, "profile.totalDegreeCredits", {
      min: 30,
      max: 240,
      integer: true,
    });
    if (!cr.ok) return cr;
    extra.totalDegreeCredits = cr.value;
  }
  if (raw.apOrTransferCredits !== undefined) {
    const ap = validateFiniteNumber(raw.apOrTransferCredits, "profile.apOrTransferCredits", {
      min: 0,
      max: 60,
      integer: true,
    });
    if (!ap.ok) return ap;
    extra.apOrTransferCredits = ap.value;
  }
  if (raw.creditsPerSemester !== undefined) {
    const cps = validateFiniteNumber(raw.creditsPerSemester, "profile.creditsPerSemester", {
      min: 6,
      max: 24,
      integer: true,
    });
    if (!cps.ok) return cps;
    extra.creditsPerSemester = cps.value;
  }
  if (raw.summerCreditsPerYear !== undefined) {
    const sc = validateFiniteNumber(raw.summerCreditsPerYear, "profile.summerCreditsPerYear", {
      min: 0,
      max: 12,
      integer: true,
    });
    if (!sc.ok) return sc;
    extra.summerCreditsPerYear = sc.value;
  }
  if (raw.failedOrRetakenCredits !== undefined) {
    const fc = validateFiniteNumber(raw.failedOrRetakenCredits, "profile.failedOrRetakenCredits", {
      min: 0,
      max: 36,
      integer: true,
    });
    if (!fc.ok) return fc;
    extra.failedOrRetakenCredits = fc.value;
  }

  return {
    ok: true,
    value: {
      name: name.value,
      division: "College/University",
      major: major.value,
      expectedStartingSalary: expectedStartingSalary.value,
      annualFamilyContribution: annualFamilyContribution.value,
      workHoursPerWeek: workHoursPerWeek.value,
      hourlyWage: hourlyWage.value,
      weeksPerYear: weeksPerYear.value,
      ...extra,
    },
  };
}

function validateCollegeOption(raw: unknown, index: number): ValidationResult<CollegeOption> {
  const prefix = `options[${index}]`;
  if (!isPlainObject(raw)) {
    return { ok: false, error: `${prefix} must be an object` };
  }

  const id = validateNonEmptyString(raw.id, `${prefix}.id`, MAX_ID_LENGTH);
  if (!id.ok) return id;

  const name = validateNonEmptyString(raw.name, `${prefix}.name`, MAX_NAME_LENGTH);
  if (!name.ok) return name;

  if (typeof raw.type !== "string" || !COLLEGE_TYPES.has(raw.type as CollegeOption["type"])) {
    return { ok: false, error: `${prefix}.type is invalid` };
  }

  const annualTuitionYears1To2 = validateFiniteNumber(
    raw.annualTuitionYears1To2,
    `${prefix}.annualTuitionYears1To2`,
    { min: 0, max: MAX_MONEY_USD },
  );
  if (!annualTuitionYears1To2.ok) return annualTuitionYears1To2;

  const annualTuitionYears3To4 = validateFiniteNumber(
    raw.annualTuitionYears3To4,
    `${prefix}.annualTuitionYears3To4`,
    { min: 0, max: MAX_MONEY_USD },
  );
  if (!annualTuitionYears3To4.ok) return annualTuitionYears3To4;

  const annualLivingCost = validateFiniteNumber(
    raw.annualLivingCost,
    `${prefix}.annualLivingCost`,
    { min: 0, max: MAX_MONEY_USD },
  );
  if (!annualLivingCost.ok) return annualLivingCost;

  const annualMeritScholarship = validateFiniteNumber(
    raw.annualMeritScholarship,
    `${prefix}.annualMeritScholarship`,
    { min: 0, max: MAX_MONEY_USD },
  );
  if (!annualMeritScholarship.ok) return annualMeritScholarship;

  const annualNeedGrant = validateFiniteNumber(
    raw.annualNeedGrant,
    `${prefix}.annualNeedGrant`,
    { min: 0, max: MAX_MONEY_USD },
  );
  if (!annualNeedGrant.ok) return annualNeedGrant;

  const tuitionInflationPercent = validateFiniteNumber(
    raw.tuitionInflationPercent,
    `${prefix}.tuitionInflationPercent`,
    { min: -20, max: 50 },
  );
  if (!tuitionInflationPercent.ok) return tuitionInflationPercent;

  let scholarshipRenewalGpa: number | undefined;
  if (raw.scholarshipRenewalGpa !== undefined) {
    const gpa = validateFiniteNumber(
      raw.scholarshipRenewalGpa,
      `${prefix}.scholarshipRenewalGpa`,
      { min: 0, max: 5 },
    );
    if (!gpa.ok) return gpa;
    scholarshipRenewalGpa = gpa.value;
  }

  const extra: Partial<CollegeOption> = {};
  if (raw.institutionId !== undefined) {
    const instId = validateNonEmptyString(raw.institutionId, `${prefix}.institutionId`, MAX_ID_LENGTH);
    if (!instId.ok) return instId;
    extra.institutionId = instId.value;
  }
  if (raw.region !== undefined) {
    if (typeof raw.region !== "string" || !REGION_CODES.has(raw.region)) {
      return { ok: false, error: `${prefix}.region is invalid` };
    }
    extra.region = raw.region as CollegeOption["region"];
  }
  if (raw.cityOrProvince !== undefined) {
    const city = validateNonEmptyString(raw.cityOrProvince, `${prefix}.cityOrProvince`, 80);
    if (!city.ok) return city;
    extra.cityOrProvince = city.value;
  }
  if (raw.activeScholarshipId !== undefined) {
    const sid = validateNonEmptyString(raw.activeScholarshipId, `${prefix}.activeScholarshipId`, MAX_ID_LENGTH);
    if (!sid.ok) return sid;
    extra.activeScholarshipId = sid.value;
  }
  if (raw.activeScholarshipName !== undefined) {
    const sname = validateNonEmptyString(raw.activeScholarshipName, `${prefix}.activeScholarshipName`, 180);
    if (!sname.ok) return sname;
    extra.activeScholarshipName = sname.value;
  }
  if (raw.bondWarning !== undefined) {
    const bond = validateNonEmptyString(raw.bondWarning, `${prefix}.bondWarning`, 300);
    if (!bond.ok) return bond;
    extra.bondWarning = bond.value;
  }
  if (raw.totalDegreeCredits !== undefined) {
    const tdc = validateFiniteNumber(raw.totalDegreeCredits, `${prefix}.totalDegreeCredits`, {
      min: 30,
      max: 240,
      integer: true,
    });
    if (!tdc.ok) return tdc;
    extra.totalDegreeCredits = tdc.value;
  }
  if (raw.officialSourceUrl !== undefined) {
    const urlStr = validateNonEmptyString(raw.officialSourceUrl, `${prefix}.officialSourceUrl`, 500);
    if (!urlStr.ok) return urlStr;
    try {
      const parsedUrl = new URL(urlStr.value);
      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        return { ok: false, error: `${prefix}.officialSourceUrl must use https or http` };
      }
    } catch {
      return { ok: false, error: `${prefix}.officialSourceUrl must be a valid URL` };
    }
    extra.officialSourceUrl = urlStr.value;
  }
  if (raw.sourceLabel !== undefined) {
    const lbl = validateNonEmptyString(raw.sourceLabel, `${prefix}.sourceLabel`, 160);
    if (!lbl.ok) return lbl;
    extra.sourceLabel = lbl.value;
  }
  if (raw.academicYear !== undefined) {
    const ay = validateNonEmptyString(raw.academicYear, `${prefix}.academicYear`, 40);
    if (!ay.ok) return ay;
    extra.academicYear = ay.value;
  }
  if (raw.localCurrencyNote !== undefined) {
    const note = validateNonEmptyString(raw.localCurrencyNote, `${prefix}.localCurrencyNote`, 160);
    if (!note.ok) return note;
    extra.localCurrencyNote = note.value;
  }
  if (raw.billingBadge !== undefined) {
    const badge = validateNonEmptyString(raw.billingBadge, `${prefix}.billingBadge`, 80);
    if (!badge.ok) return badge;
    extra.billingBadge = badge.value;
  }
  if (raw.billingModel !== undefined) {
    if (typeof raw.billingModel !== "string" || !BILLING_MODELS.has(raw.billingModel)) {
      return { ok: false, error: `${prefix}.billingModel is invalid` };
    }
    extra.billingModel = raw.billingModel as CollegeOption["billingModel"];
  }
  if (raw.allowUnderloadProration !== undefined) {
    if (typeof raw.allowUnderloadProration !== "boolean") {
      return { ok: false, error: `${prefix}.allowUnderloadProration must be a boolean` };
    }
    extra.allowUnderloadProration = raw.allowUnderloadProration;
  }
  if (raw.oneTimeAdmissionFeeUsd !== undefined) {
    const adm = validateFiniteNumber(raw.oneTimeAdmissionFeeUsd, `${prefix}.oneTimeAdmissionFeeUsd`, {
      min: 0,
      max: MAX_MONEY_USD,
    });
    if (!adm.ok) return adm;
    extra.oneTimeAdmissionFeeUsd = adm.value;
  }
  if (raw.mandatoryAnnualFeesUsd !== undefined) {
    const mf = validateFiniteNumber(raw.mandatoryAnnualFeesUsd, `${prefix}.mandatoryAnnualFeesUsd`, {
      min: 0,
      max: MAX_MONEY_USD,
    });
    if (!mf.ok) return mf;
    extra.mandatoryAnnualFeesUsd = mf.value;
  }
  if (raw.verificationStatus !== undefined) {
    if (typeof raw.verificationStatus !== "string" || !VERIFICATION_STATUSES.has(raw.verificationStatus)) {
      return { ok: false, error: `${prefix}.verificationStatus is invalid` };
    }
    extra.verificationStatus = raw.verificationStatus as CollegeOption["verificationStatus"];
  }
  if (raw.creditsPerCourse !== undefined) {
    const cpc = validateFiniteNumber(raw.creditsPerCourse, `${prefix}.creditsPerCourse`, {
      min: 1,
      max: 16,
      integer: true,
    });
    if (!cpc.ok) return cpc;
    extra.creditsPerCourse = cpc.value;
  }
  if (raw.costPerCourseUsd !== undefined) {
    const cp = validateFiniteNumber(raw.costPerCourseUsd, `${prefix}.costPerCourseUsd`, {
      min: 0,
      max: MAX_MONEY_USD,
    });
    if (!cp.ok) return cp;
    extra.costPerCourseUsd = cp.value;
  }
  if (raw.tuitionStepSchedule !== undefined) {
    if (!Array.isArray(raw.tuitionStepSchedule) || raw.tuitionStepSchedule.length > 8) {
      return { ok: false, error: `${prefix}.tuitionStepSchedule must be an array of up to 8 numbers` };
    }
    const steps: number[] = [];
    for (let i = 0; i < raw.tuitionStepSchedule.length; i++) {
      const sv = validateFiniteNumber(
        raw.tuitionStepSchedule[i],
        `${prefix}.tuitionStepSchedule[${i}]`,
        { min: 0, max: MAX_MONEY_USD },
      );
      if (!sv.ok) return sv;
      steps.push(sv.value);
    }
    extra.tuitionStepSchedule = steps;
  }
  if (raw.escalationNote !== undefined) {
    const en = validateNonEmptyString(raw.escalationNote, `${prefix}.escalationNote`, 240);
    if (!en.ok) return en;
    extra.escalationNote = en.value;
  }
  if (raw.flatRateMinCredits !== undefined) {
    const v = validateFiniteNumber(raw.flatRateMinCredits, `${prefix}.flatRateMinCredits`, { min: 1, max: 24, integer: true });
    if (!v.ok) return v;
    extra.flatRateMinCredits = v.value;
  }
  if (raw.flatRateMaxCredits !== undefined) {
    const v = validateFiniteNumber(raw.flatRateMaxCredits, `${prefix}.flatRateMaxCredits`, { min: 1, max: 30, integer: true });
    if (!v.ok) return v;
    extra.flatRateMaxCredits = v.value;
  }
  if (
    extra.flatRateMinCredits !== undefined &&
    extra.flatRateMaxCredits !== undefined &&
    extra.flatRateMinCredits > extra.flatRateMaxCredits
  ) {
    return {
      ok: false,
      error: `${prefix}.flatRateMinCredits cannot exceed ${prefix}.flatRateMaxCredits`,
    };
  }
  if (raw.perCreditOverloadUsd !== undefined) {
    const v = validateFiniteNumber(raw.perCreditOverloadUsd, `${prefix}.perCreditOverloadUsd`, { min: 0, max: 100_000 });
    if (!v.ok) return v;
    extra.perCreditOverloadUsd = v.value;
  }
  if (raw.tuitionPercentScholarship !== undefined) {
    const v = validateFiniteNumber(raw.tuitionPercentScholarship, `${prefix}.tuitionPercentScholarship`, { min: 0, max: 100 });
    if (!v.ok) return v;
    extra.tuitionPercentScholarship = v.value;
  }
  if (raw.oneTimeEntryGrantUsd !== undefined) {
    const v = validateFiniteNumber(raw.oneTimeEntryGrantUsd, `${prefix}.oneTimeEntryGrantUsd`, { min: 0, max: MAX_MONEY_USD });
    if (!v.ok) return v;
    extra.oneTimeEntryGrantUsd = v.value;
  }
  if (raw.maxScholarshipSemesters !== undefined) {
    const v = validateFiniteNumber(raw.maxScholarshipSemesters, `${prefix}.maxScholarshipSemesters`, { min: 1, max: 16, integer: true });
    if (!v.ok) return v;
    extra.maxScholarshipSemesters = v.value;
  }
  if (raw.coopSemestersCount !== undefined) {
    const v = validateFiniteNumber(raw.coopSemestersCount, `${prefix}.coopSemestersCount`, { min: 0, max: 3, integer: true });
    if (!v.ok) return v;
    extra.coopSemestersCount = v.value;
  }
  if (raw.coopNetEarningsPerTermUsd !== undefined) {
    const v = validateFiniteNumber(raw.coopNetEarningsPerTermUsd, `${prefix}.coopNetEarningsPerTermUsd`, { min: 0, max: MAX_MONEY_USD });
    if (!v.ok) return v;
    extra.coopNetEarningsPerTermUsd = v.value;
  }

  return {
    ok: true,
    value: {
      id: id.value,
      name: name.value,
      type: raw.type as CollegeOption["type"],
      annualTuitionYears1To2: annualTuitionYears1To2.value,
      annualTuitionYears3To4: annualTuitionYears3To4.value,
      annualLivingCost: annualLivingCost.value,
      annualMeritScholarship: annualMeritScholarship.value,
      annualNeedGrant: annualNeedGrant.value,
      tuitionInflationPercent: tuitionInflationPercent.value,
      ...(scholarshipRenewalGpa !== undefined ? { scholarshipRenewalGpa } : {}),
      ...extra,
    },
  };
}

function validateWhatIf(raw: unknown): ValidationResult<WhatIfParams> {
  if (raw === undefined) {
    return { ok: true, value: {} };
  }
  if (!isPlainObject(raw)) {
    return { ok: false, error: "whatIf must be an object" };
  }

  const value: WhatIfParams = {};

  if (raw.loseMeritAfterYear1 !== undefined) {
    if (typeof raw.loseMeritAfterYear1 !== "boolean") {
      return { ok: false, error: "whatIf.loseMeritAfterYear1 must be a boolean" };
    }
    value.loseMeritAfterYear1 = raw.loseMeritAfterYear1;
  }

  if (raw.includeLivingCosts !== undefined) {
    if (typeof raw.includeLivingCosts !== "boolean") {
      return { ok: false, error: "whatIf.includeLivingCosts must be a boolean" };
    }
    value.includeLivingCosts = raw.includeLivingCosts;
  }

  if (raw.loanAprPercentOverride !== undefined) {
    const apr = validateFiniteNumber(raw.loanAprPercentOverride, "whatIf.loanAprPercentOverride", {
      min: 0,
      max: 40,
    });
    if (!apr.ok) return apr;
  }

  if (raw.workHoursPerWeekOverride !== undefined) {
    const hours = validateFiniteNumber(
      raw.workHoursPerWeekOverride,
      "whatIf.workHoursPerWeekOverride",
      { min: 0, max: 40 },
    );
    if (!hours.ok) return hours;
    value.workHoursPerWeekOverride = hours.value;
  }

  if (raw.tuitionInflationPercentOverride !== undefined) {
    const inflation = validateFiniteNumber(
      raw.tuitionInflationPercentOverride,
      "whatIf.tuitionInflationPercentOverride",
      { min: -20, max: 50 },
    );
    if (!inflation.ok) return inflation;
    value.tuitionInflationPercentOverride = inflation.value;
  }

  if (raw.creditsPerSemesterOverride !== undefined) {
    const cps = validateFiniteNumber(
      raw.creditsPerSemesterOverride,
      "whatIf.creditsPerSemesterOverride",
      { min: 6, max: 24, integer: true },
    );
    if (!cps.ok) return cps;
    value.creditsPerSemesterOverride = cps.value;
  }

  if (raw.apOrTransferCreditsOverride !== undefined) {
    const ap = validateFiniteNumber(
      raw.apOrTransferCreditsOverride,
      "whatIf.apOrTransferCreditsOverride",
      { min: 0, max: 60, integer: true },
    );
    if (!ap.ok) return ap;
    value.apOrTransferCreditsOverride = ap.value;
  }

  if (raw.summerCreditsPerYearOverride !== undefined) {
    const sc = validateFiniteNumber(
      raw.summerCreditsPerYearOverride,
      "whatIf.summerCreditsPerYearOverride",
      { min: 0, max: 12, integer: true },
    );
    if (!sc.ok) return sc;
    value.summerCreditsPerYearOverride = sc.value;
  }

  if (raw.failedOrRetakenCreditsOverride !== undefined) {
    const fc = validateFiniteNumber(
      raw.failedOrRetakenCreditsOverride,
      "whatIf.failedOrRetakenCreditsOverride",
      { min: 0, max: 36, integer: true },
    );
    if (!fc.ok) return fc;
    value.failedOrRetakenCreditsOverride = fc.value;
  }

  return { ok: true, value };
}

function validateAidItem(raw: unknown, index: number): ValidationResult<AidItem> {
  const prefix = `items[${index}]`;
  if (!isPlainObject(raw)) {
    return { ok: false, error: `${prefix} must be an object` };
  }

  const id = validateNonEmptyString(raw.id, `${prefix}.id`, MAX_ID_LENGTH);
  if (!id.ok) return id;

  const name = validateNonEmptyString(raw.name, `${prefix}.name`, MAX_NAME_LENGTH);
  if (!name.ok) return name;

  if (typeof raw.category !== "string" || !AID_CATEGORIES.has(raw.category as AidItem["category"])) {
    return { ok: false, error: `${prefix}.category is invalid` };
  }

  const annualValueUsd = validateFiniteNumber(raw.annualValueUsd, `${prefix}.annualValueUsd`, {
    min: 0,
    max: MAX_MONEY_USD,
  });
  if (!annualValueUsd.ok) return annualValueUsd;

  const weeklyHours = validateFiniteNumber(raw.weeklyHours, `${prefix}.weeklyHours`, {
    min: 0,
    max: MAX_WEEKLY_HOURS,
  });
  if (!weeklyHours.ok) return weeklyHours;

  let notes: string | undefined;
  if (raw.notes !== undefined) {
    if (typeof raw.notes !== "string") {
      return { ok: false, error: `${prefix}.notes must be a string` };
    }
    const trimmedNotes = raw.notes.trim();
    if (trimmedNotes.length > MAX_NOTES_LENGTH) {
      return { ok: false, error: `${prefix}.notes must be at most ${MAX_NOTES_LENGTH} characters` };
    }
    notes = trimmedNotes;
  }

  let exclusiveGroup: string | undefined;
  if (raw.exclusiveGroup !== undefined) {
    const eg = validateNonEmptyString(raw.exclusiveGroup, `${prefix}.exclusiveGroup`, 64);
    if (!eg.ok) return eg;
    exclusiveGroup = eg.value;
  }

  let tuitionWaiverPercent: number | undefined;
  if (raw.tuitionWaiverPercent !== undefined) {
    const tw = validateFiniteNumber(raw.tuitionWaiverPercent, `${prefix}.tuitionWaiverPercent`, {
      min: 0,
      max: 100,
    });
    if (!tw.ok) return tw;
    tuitionWaiverPercent = tw.value;
  }

  let certainty: AidItem["certainty"];
  if (raw.certainty !== undefined) {
    if (
      raw.certainty !== "guaranteed" &&
      raw.certainty !== "conditional" &&
      raw.certainty !== "hypothetical"
    ) {
      return { ok: false, error: `${prefix}.certainty is invalid` };
    }
    certainty = raw.certainty;
  }

  return {
    ok: true,
    value: {
      id: id.value,
      name: name.value,
      category: raw.category as AidItem["category"],
      annualValueUsd: annualValueUsd.value,
      weeklyHours: weeklyHours.value,
      ...(notes !== undefined ? { notes } : {}),
      ...(exclusiveGroup !== undefined ? { exclusiveGroup } : {}),
      ...(tuitionWaiverPercent !== undefined ? { tuitionWaiverPercent } : {}),
      ...(certainty !== undefined ? { certainty } : {}),
    },
  };
}

export function validateSimulateRequest(
  body: unknown,
): ValidationResult<{ profile: StudentProfile; options: CollegeOption[]; whatIf: WhatIfParams }> {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  const profile = validateProfile(body.profile);
  if (!profile.ok) return profile;

  if (!Array.isArray(body.options) || body.options.length === 0) {
    return { ok: false, error: "options must be a non-empty array" };
  }
  if (body.options.length > MAX_OPTIONS) {
    return { ok: false, error: `options must contain at most ${MAX_OPTIONS} items` };
  }

  const options: CollegeOption[] = [];
  const seenOptionIds = new Set<string>();
  for (let i = 0; i < body.options.length; i += 1) {
    const option = validateCollegeOption(body.options[i], i);
    if (!option.ok) return option;
    if (seenOptionIds.has(option.value.id)) {
      return { ok: false, error: `Duplicate option id "${option.value.id}" is not allowed` };
    }
    seenOptionIds.add(option.value.id);
    options.push(option.value);
  }

  const whatIf = validateWhatIf(body.whatIf);
  if (!whatIf.ok) return whatIf;

  return {
    ok: true,
    value: {
      profile: profile.value,
      options,
      whatIf: whatIf.value,
    },
  };
}

export function validateOptimizeRequest(
  body: unknown,
): ValidationResult<{ items: AidItem[]; maxWeeklyHours: number; targetGapUsd: number }> {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { ok: false, error: "items must be a non-empty array" };
  }
  if (body.items.length > MAX_AID_ITEMS) {
    return { ok: false, error: `items must contain at most ${MAX_AID_ITEMS} items` };
  }

  const items: AidItem[] = [];
  for (let i = 0; i < body.items.length; i += 1) {
    const item = validateAidItem(body.items[i], i);
    if (!item.ok) return item;
    items.push(item.value);
  }

  const maxWeeklyHours = validateFiniteNumber(body.maxWeeklyHours, "maxWeeklyHours", {
    min: 0,
    max: MAX_WEEKLY_HOURS,
  });
  if (!maxWeeklyHours.ok) return maxWeeklyHours;

  const targetGapUsd = validateFiniteNumber(body.targetGapUsd, "targetGapUsd", {
    min: 0,
    max: MAX_MONEY_USD,
  });
  if (!targetGapUsd.ok) return targetGapUsd;

  return {
    ok: true,
    value: {
      items,
      maxWeeklyHours: maxWeeklyHours.value,
      targetGapUsd: targetGapUsd.value,
    },
  };
}

export function validateCreatePlanRequest(
  body: unknown,
): ValidationResult<{
  title: string;
  profile: StudentProfile;
  options: CollegeOption[];
  whatIf: WhatIfParams;
}> {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  const title = validateNonEmptyString(body.title, "title", MAX_TITLE_LENGTH);
  if (!title.ok) return title;

  const simulation = validateSimulateRequest(body);
  if (!simulation.ok) return simulation;

  return {
    ok: true,
    value: {
      title: title.value,
      ...simulation.value,
    },
  };
}
