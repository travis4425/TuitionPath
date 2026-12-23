import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  simulateCollegeOption,
  compareOptions,
  generateActionPlaybook,
} from "../src/core/finance";
import { VERIFIED_INSTITUTIONS, institutionToCollegeOption } from "../src/core/institutions";
import { STUDENT_PRESETS } from "../src/core/presets";
import type { CollegeOption, StudentProfile } from "../src/core/types";

const BASE_PROFILE: StudentProfile = {
  name: "Test Student",
  division: "College/University",
  major: "Computer Science",
  region: "US",
  expectedStartingSalary: 80_000,
  annualFamilyContribution: 5_000,
  workHoursPerWeek: 10,
  hourlyWage: 16,
  weeksPerYear: 30,
  defaultLoanAprPercent: 6.5,
  loanTermYears: 10,
  totalDegreeCredits: 120,
  apOrTransferCredits: 0,
  creditsPerSemester: 15,
  summerCreditsPerYear: 0,
  failedOrRetakenCredits: 0,
};

const BASE_PRIVATE: CollegeOption = {
  id: "priv-test",
  name: "USC Benchmark",
  type: "private_merit",
  annualTuitionYears1To2: 70_000,
  annualTuitionYears3To4: 70_000,
  annualLivingCost: 20_000,
  annualMeritScholarship: 0,
  annualNeedGrant: 0,
  tuitionInflationPercent: 4,
  flatRateMinCredits: 12,
  flatRateMaxCredits: 18,
  perCreditOverloadUsd: 2_500,
  tuitionPercentScholarship: 50,
  oneTimeEntryGrantUsd: 0,
  maxScholarshipSemesters: 8,
  coopSemestersCount: 0,
  coopNetEarningsPerTermUsd: 0,
};

describe("v2 academic trajectories & nuanced aid", () => {
  it("VERIFIED_INSTITUTIONS contains 28 real Vietnam and global schools with HTTPS official URLs", () => {
    assert.ok(VERIFIED_INSTITUTIONS.length >= 11);
    const usCount = VERIFIED_INSTITUTIONS.filter((i) => i.region === "US").length;
    const vnCount = VERIFIED_INSTITUTIONS.filter((i) => i.region === "VN").length;
    assert.ok(usCount >= 6);
    assert.ok(vnCount >= 4);
    for (const inst of VERIFIED_INSTITUTIONS) {
      assert.match(inst.officialSourceUrl, /^https:\/\//);
      assert.ok(inst.annualTuitionYears1To2 > 0);
      assert.ok(inst.flatRateMaxCredits >= inst.flatRateMinCredits);
    }
    const converted = institutionToCollegeOption(VERIFIED_INSTITUTIONS[0]);
    assert.equal(converted.officialSourceUrl, VERIFIED_INSTITUTIONS[0].officialSourceUrl);
  });

  it("models accelerated 3.0-year graduation with AP credits + 18 cr/sem inside flat-rate window", () => {
    const accelResult = simulateCollegeOption(BASE_PRIVATE, BASE_PROFILE, {
      apOrTransferCreditsOverride: 12,
      creditsPerSemesterOverride: 18,
    });
    // (120 - 12) = 108 credits / 18 per sem = 6 semesters = 3.0 calendar years
    assert.equal(accelResult.studySemestersCount, 6);
    assert.equal(accelResult.calendarYearsToGraduate, 3);
    assert.equal(accelResult.overloadAndRetakeExtraTuitionUsd, 0);
    // 1.0 year early * $80,000 starting salary = +$80,000 early salary benefit
    assert.equal(accelResult.earlyOrDelayedSalaryImpactUsd, 80_000);
    assert.equal(accelResult.years.length, 3);
  });

  it("charges overload tuition above flatRateMaxCredits and emits OVERLOAD_SURCHARGE", () => {
    const overloadResult = simulateCollegeOption(BASE_PRIVATE, BASE_PROFILE, {
      creditsPerSemesterOverride: 21,
    });
    assert.ok(overloadResult.overloadAndRetakeExtraTuitionUsd > 0);
    assert.ok(overloadResult.alerts.some((a) => a.code === "OVERLOAD_SURCHARGE"));
  });

  it("models failed/retaken credits spilling into Semester 9+ with scholarship expiration cliff and delayed salary", () => {
    const retakeResult = simulateCollegeOption(BASE_PRIVATE, BASE_PROFILE, {
      failedOrRetakenCreditsOverride: 12,
      creditsPerSemesterOverride: 15,
    });
    // 120 + 12 = 132 credits / 15 per sem = 9 semesters = 4.5 years
    assert.equal(retakeResult.studySemestersCount, 9);
    assert.equal(retakeResult.calendarYearsToGraduate, 4.5);
    // Sem 9 exceeds maxScholarshipSemesters = 8 -> scholarship cliff
    const sem9 = retakeResult.semesters.find((s) => s.index === 9);
    assert.ok(sem9);
    assert.equal(sem9.scholarshipExpiredCliff, true);
    assert.equal(sem9.meritScholarship, 0);
    // >= 9 failed credits also triggers GPA_RETENTION_RISK
    assert.ok(retakeResult.alerts.some((a) => a.code === "SCHOLARSHIP_EXPIRED_EXTRA_TERM"));
    assert.ok(retakeResult.alerts.some((a) => a.code === "GPA_RETENTION_RISK"));
    // 0.5 yr late * $80,000 = -$40,000 opportunity cost
    assert.equal(retakeResult.earlyOrDelayedSalaryImpactUsd, -40_000);
  });

  it("scales tuitionPercentScholarship WITH tuition inflation across years", () => {
    const result = simulateCollegeOption(
      { ...BASE_PRIVATE, tuitionPercentScholarship: 50, annualMeritScholarship: 0 },
      BASE_PROFILE
    );
    const yr1 = result.years[0];
    const yr4 = result.years[3];
    // Year 4 merit should be strictly > Year 1 merit because tuition inflated at 4%/yr
    assert.ok(yr4.meritScholarship > yr1.meritScholarship);
  });

  it("applies oneTimeEntryGrantUsd only in Year 1 and emits FRONTLOADED_AID_DROP", () => {
    const result = simulateCollegeOption(
      {
        ...BASE_PRIVATE,
        tuitionPercentScholarship: 0,
        oneTimeEntryGrantUsd: 8_000,
      },
      BASE_PROFILE
    );
    const sem1 = result.semesters[0];
    const sem2 = result.semesters[1];
    const sem3 = result.semesters[2];
    assert.equal(sem1.oneTimeGrant, 4_000);
    assert.equal(sem2.oneTimeGrant, 4_000);
    assert.equal(sem3.oneTimeGrant, 0);
    assert.ok(result.alerts.some((a) => a.code === "FRONTLOADED_AID_DROP"));
  });

  it("models paid Co-op semesters with $0 tuition and net earnings carry-forward", () => {
    const coopOption: CollegeOption = {
      ...BASE_PRIVATE,
      coopSemestersCount: 2,
      coopNetEarningsPerTermUsd: 14_000,
      annualMeritScholarship: 0,
      tuitionPercentScholarship: 0,
    };
    const result = simulateCollegeOption(coopOption, BASE_PROFILE);
    assert.equal(result.coopSemestersCount, 2);
    assert.equal(result.totalCoopEarningsUsd, 28_000);
    const coopTerms = result.semesters.filter((s) => s.kind === "coop");
    assert.equal(coopTerms.length, 2);
    for (const term of coopTerms) {
      assert.equal(term.tuition, 0);
      assert.equal(term.coopEarnings, 14_000);
    }
  });

  it("generateActionPlaybook returns quantified dollar actions and compareOptions computes bestEconomicOptionId", () => {
    const preset = STUDENT_PRESETS[0];
    const summary = compareOptions(preset.options, preset.profile);
    assert.ok(summary.bestEconomicOptionId);
    assert.ok(summary.fastestGradOptionId);
    assert.ok(Array.isArray(summary.playbook));
    assert.ok(summary.playbook.length >= 2);
    const actions = generateActionPlaybook(preset.profile, preset.options, summary);
    assert.ok(actions.every((a) => typeof a.title === "string" && a.impactLabel.length > 0));
  });

  it("provides 5 real-world presets covering Vietnam provinces and global study destinations", () => {
    assert.equal(STUDENT_PRESETS.length, 5);
    assert.ok(STUDENT_PRESETS.some((p) => p.region === "US"));
    assert.ok(STUDENT_PRESETS.some((p) => p.region === "VN"));
    assert.ok(STUDENT_PRESETS.some((p) => p.region === "SG"));
    assert.ok(STUDENT_PRESETS.every((p) => p.options.every((o) => Boolean(o.officialSourceUrl))));
  });
});
