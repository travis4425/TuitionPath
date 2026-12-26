import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildMatrixAnalytics } from "../src/core/comparison-matrix";
import { compareOptions } from "../src/core/finance";
import { VERIFIED_INSTITUTIONS } from "../src/core/institutions";
import { INSTITUTION_SCHOLARSHIPS } from "../src/core/scholarships";
import type { CollegeOption, InstitutionBenchmark, StudentHunterProfile, StudentProfile } from "../src/core/types";

function toOption(inst: InstitutionBenchmark): CollegeOption {
  return {
    id: inst.id,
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
    annualNeedGrant: 0,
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
}

const PROFILE: StudentProfile = {
  name: "Test Student",
  division: "College/University",
  major: "Computer Science",
  region: "VN",
  expectedStartingSalary: 45_000,
  annualFamilyContribution: 12_000,
  workHoursPerWeek: 12,
  hourlyWage: 12,
  weeksPerYear: 36,
  totalDegreeCredits: 120,
  apOrTransferCredits: 0,
  creditsPerSemester: 15,
  summerCreditsPerYear: 0,
  failedOrRetakenCredits: 0,
};

const STRONG_HUNTER: StudentHunterProfile = {
  gpaScale4: 3.9,
  ieltsScore: 7.5,
  studentStage: "incoming",
  hasResearchOrOlympiad: true,
  hasCommunityLeadership: true,
  needsFinancialAid: true,
};

describe("Wave 2 ComparisonMatrix analytics engine", () => {
  it("computes best eligible scholarships, potential net tuition, baseline deltas, verdicts & .gov policies across 4 countries", () => {
    const ids = ["tum-munich", "aalto-fi", "nus-singapore", "waterloo-coop"];
    const selectedInsts = ids.map((id) => {
      const found = VERIFIED_INSTITUTIONS.find((i) => i.id === id);
      assert.ok(found, `Missing verified institution ${id}`);
      return found;
    });
    const options = selectedInsts.map(toOption);
    const summary = compareOptions(options, PROFILE, { loseMeritAfterYear1: false });

    const analytics = buildMatrixAnalytics(
      options,
      summary.results,
      VERIFIED_INSTITUTIONS,
      INSTITUTION_SCHOLARSHIPS,
      STRONG_HUNTER,
      null,
    );

    assert.equal(analytics.columns.length, 4);
    assert.equal(analytics.isBaselinePinned, false);
    assert.ok(analytics.verdict.lowestTuition);
    assert.equal(analytics.baselineOptionId, analytics.verdict.lowestTuition.option.id);

    // Every column must have verified .gov URLs for all 4 policy categories
    for (const col of analytics.columns) {
      assert.match(col.policy.studentWorkLaw.immigrationUrl, /^https:\/\//);
      assert.match(col.policy.statutoryMinWage.wageLawUrl, /^https:\/\//);
      assert.match(col.policy.proofOfFunds.pofUrl, /^https:\/\//);
      assert.match(col.policy.postStudyWork.postStudyUrl, /^https:\/\//);
      assert.ok(col.potentialNetTuitionUsd <= col.totalPublishedTuitionUsd);
      assert.ok(col.publishedBarPercent >= 4 && col.publishedBarPercent <= 100);
    }

    // Best-in-row highlights must identify cheapest tuition & longest stay-back
    assert.ok(analytics.bestInRow.totalTuition && analytics.bestInRow.totalTuition.size >= 1);
    assert.ok(analytics.bestInRow.postStudy && analytics.bestInRow.postStudy.size >= 1);
    // Canada PGWP (36 months) should win or tie longest post-study stay-back
    assert.ok(analytics.verdict.longestPostStudy);
    assert.equal(analytics.verdict.longestPostStudy.region, "CA");

    // Waterloo should surface its verified Co-op terms
    const uw = analytics.columns.find((c) => c.option.id === "waterloo-coop");
    assert.ok(uw && uw.result.coopSemestersCount > 0);
  });

  it("supports pinning a custom baseline school and computing positive/negative deltas", () => {
    const ids = ["hust-standard", "fpt-university", "nus-singapore"];
    const options = ids.map((id) => toOption(VERIFIED_INSTITUTIONS.find((i) => i.id === id)!));
    const summary = compareOptions(options, PROFILE, { loseMeritAfterYear1: false });

    const pinned = buildMatrixAnalytics(
      options,
      summary.results,
      VERIFIED_INSTITUTIONS,
      INSTITUTION_SCHOLARSHIPS,
      STRONG_HUNTER,
      "fpt-university",
    );

    assert.equal(pinned.baselineOptionId, "fpt-university");
    assert.equal(pinned.isBaselinePinned, true);
    const fpt = pinned.columns.find((c) => c.option.id === "fpt-university")!;
    const hust = pinned.columns.find((c) => c.option.id === "hust-standard")!;
    const nus = pinned.columns.find((c) => c.option.id === "nus-singapore")!;
    assert.equal(fpt.deltaFromBaselineUsd, 0);
    assert.ok(hust.deltaFromBaselineUsd < 0, "HUST should be cheaper than pinned FPT baseline");
    assert.ok(nus.deltaFromBaselineUsd > 0, "NUS should be more expensive than pinned FPT baseline");
  });

  it("detects identical rows for 'Differences only' mode when comparing two schools in the same country", () => {
    const ids = ["hust-standard", "hcmut-standard"];
    const options = ids.map((id) => toOption(VERIFIED_INSTITUTIONS.find((i) => i.id === id)!));
    const summary = compareOptions(options, PROFILE, { loseMeritAfterYear1: false });

    const analytics = buildMatrixAnalytics(
      options,
      summary.results,
      VERIFIED_INSTITUTIONS,
      INSTITUTION_SCHOLARSHIPS,
      STRONG_HUNTER,
    );

    // Same country (VN) -> work cap, visa PoF, post-study work visa must be flagged identical (false)
    assert.equal(analytics.rowHasDifference.workCap, false);
    assert.equal(analytics.rowHasDifference.visaPof, false);
    assert.equal(analytics.rowHasDifference.postStudy, false);
    // Same type (public_in_state)
    assert.equal(analytics.rowHasDifference.type, false);
  });
});
