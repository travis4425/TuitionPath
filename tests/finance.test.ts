import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  round2,
  applyKnapsackPackageToOptions,
  simulateCollegeOption,
  compareOptions,
  optimizeAidKnapsack,
  undoKnapsackPackageFromOptions,
} from "../src/core/finance";
import { STUDENT_PRESETS } from "../src/core/presets";
import type { AidItem, CollegeOption, StudentProfile } from "../src/core/types";

const BASE_PROFILE: StudentProfile = {
  name: "Test Student",
  division: "College/University",
  major: "Computer Science",
  expectedStartingSalary: 80_000,
  annualFamilyContribution: 4_000,
  workHoursPerWeek: 10,
  hourlyWage: 15,
  weeksPerYear: 30, // $4,500/yr work income
};

const BASE_OPTION: CollegeOption = {
  id: "public-base",
  name: "State University",
  type: "public_in_state",
  annualTuitionYears1To2: 10_000,
  annualTuitionYears3To4: 10_000,
  annualLivingCost: 8_000,
  annualMeritScholarship: 3_000,
  annualNeedGrant: 2_000,
  tuitionInflationPercent: 5,
  scholarshipRenewalGpa: 3.0,
};

describe("round2", () => {
  it("rounds floating-point currency artifacts cleanly to 2 decimals across magnitudes", () => {
    assert.equal(round2(0.1 + 0.2), 0.3);
    assert.equal(round2(1.005), 1.01);
    assert.equal(round2(35.855), 35.86);
    assert.equal(round2(11_800 * Math.pow(1.035, 2)), 12_640.46);
    assert.equal(round2(123.454), 123.45);
    assert.equal(round2(-0), 0);
  });
});

describe("simulateCollegeOption (honest Funding Gap, zero bank loans)", () => {
  it("compounds tuition annually, computes exact Funding Gap with $0 loan interest, and clean Cost/Salary Multiple", () => {
    const result = simulateCollegeOption(BASE_OPTION, BASE_PROFILE);

    assert.equal(result.optionId, "public-base");
    assert.equal(result.years.length, 4);

    // Year 1: tuition 10000, living 8000, gross 18000, aid 5000, outOfPocketNet 13000, work 4500, family 4000, gap 4500
    assert.deepEqual(result.years[0], {
      year: 1,
      tuition: 10_000,
      admissionFeeUsd: 0,
      mandatoryFeesUsd: 0,
      livingCost: 8_000,
      grossCost: 18_000,
      meritScholarship: 3_000,
      needGrant: 2_000,
      workIncome: 4_500,
      familyContribution: 4_000,
      outOfPocketNet: 13_000,
      annualFundingGapUsd: 4_500,
      cumulativeFundingGapUsd: 4_500,
      annualLoanNeeded: 4_500,
      cumulativeDebt: 4_500,
      meritActive: true,
    });

    assert.equal(result.years[1].tuition, 10_500);
    assert.equal(result.years[1].annualFundingGapUsd, 5_000);
    assert.equal(result.years[1].cumulativeFundingGapUsd, 9_500);
    assert.equal(result.years[2].tuition, 11_025);
    assert.equal(result.years[2].annualFundingGapUsd, 5_525);
    assert.equal(result.years[3].tuition, 11_576.25);
    assert.equal(result.years[3].annualFundingGapUsd, 6_076.25);

    assert.equal(result.totalGrossCost, 75_101.25);
    assert.equal(result.totalAid, 20_000);
    assert.equal(result.totalWorkIncome, 18_000);
    assert.equal(result.totalFamilyPaid, 16_000);
    assert.equal(result.totalFundingGapUsd, 21_101.25);
    assert.equal(result.totalDebtAtGraduation, 21_101.25);

    // Zero assumed bank loans, zero monthly payment, zero loan interest
    assert.equal(result.monthlyLoanPayment, 0);
    assert.equal(result.totalLoanInterest, 0);
    assert.equal(result.totalRepayment, 21_101.25);

    // Clean Cost-to-Gross-Salary Multiple: totalOutlay (16000 + 18000 + 21101.25 = 55101.25) / 80000 = 0.7x
    assert.equal(result.costToSalaryMultiple, 0.7);
    assert.equal(result.breakEvenRoiYears, 0.7);

    // Honest FUNDING_GAP_UNCOVERED alert (>30% of net cost -> critical)
    assert.ok(result.alerts.some((a) => a.code === "FUNDING_GAP_UNCOVERED"));
    assert.equal(result.riskLevel, "high");
  });

  it("returns low risk and zero alerts when degree is fully funded by aid, family, and work", () => {
    const fundedProfile: StudentProfile = {
      ...BASE_PROFILE,
      annualFamilyContribution: 12_000,
    };
    const result = simulateCollegeOption(BASE_OPTION, fundedProfile);
    assert.equal(result.totalFundingGapUsd, 0);
    assert.equal(result.alerts.length, 0);
    assert.equal(result.riskLevel, "low");
  });

  it("applies separate years 1-2 and 3-4 base tuition with compounding inflation", () => {
    const transfer: CollegeOption = {
      ...BASE_OPTION,
      id: "transfer",
      type: "transfer_2plus2",
      annualTuitionYears1To2: 4_000,
      annualTuitionYears3To4: 12_000,
      tuitionInflationPercent: 4,
    };

    const result = simulateCollegeOption(transfer, BASE_PROFILE);
    assert.equal(result.years[0].tuition, 4_000);
    assert.equal(result.years[1].tuition, 4_160);
    assert.equal(result.years[2].tuition, round2(12_000 * Math.pow(1.04, 2)));
    assert.equal(result.years[3].tuition, round2(12_000 * Math.pow(1.04, 3)));
  });

  it("triggers SCHOLARSHIP_LOSS, FUNDING_GAP_UNCOVERED, and VISA_POF_SHORTFALL under What-If stress (never bank loans)", () => {
    const privateMerit: CollegeOption = {
      id: "private-stress",
      name: "Private Merit College",
      type: "private_merit",
      region: "US",
      annualTuitionYears1To2: 38_000,
      annualTuitionYears3To4: 38_000,
      annualLivingCost: 14_000,
      annualMeritScholarship: 28_000,
      annualNeedGrant: 0,
      tuitionInflationPercent: 4,
      scholarshipRenewalGpa: 3.5,
    };
    const lowSalaryProfile: StudentProfile = {
      ...BASE_PROFILE,
      expectedStartingSalary: 55_000,
      annualFamilyContribution: 2_000,
      workHoursPerWeek: 10,
      hourlyWage: 15,
      weeksPerYear: 30,
    };

    const result = simulateCollegeOption(privateMerit, lowSalaryProfile, {
      loseMeritAfterYear1: true,
      workHoursPerWeekOverride: 5,
      tuitionInflationPercentOverride: 6,
    });

    assert.equal(result.years[0].meritActive, true);
    assert.equal(result.years[0].meritScholarship, 28_000);
    assert.equal(result.years[1].meritActive, false);
    assert.equal(result.years[1].meritScholarship, 0);

    // Year 1 work = 5 * 15 * 30 = $2,250; gross = 52,000; merit = 28,000; family = 2,000 -> gap = 19,750
    assert.equal(result.years[0].workIncome, 2_250);
    assert.equal(result.years[0].annualFundingGapUsd, 19_750);
    // Year 2 tuition = 38,000 * 1.06 = 40,280; gross = 54,280; merit = 0 -> gap = 50,030
    assert.equal(result.years[1].tuition, 40_280);
    assert.equal(result.years[1].annualFundingGapUsd, 50_030);

    assert.ok(result.alerts.some((a) => a.code === "SCHOLARSHIP_LOSS" && a.year === 2 && a.severity === "warning"));
    assert.ok(result.alerts.some((a) => a.code === "VISA_POF_SHORTFALL" && a.year === 1 && a.severity === "critical"));
    assert.ok(result.alerts.some((a) => a.code === "FUNDING_GAP_UNCOVERED" && a.severity === "critical"));
    assert.equal(result.monthlyLoanPayment, 0);
    assert.equal(result.totalLoanInterest, 0);
    assert.equal(result.riskLevel, "high");
  });

  it("does not emit SCHOLARSHIP_LOSS when annualMeritScholarship is 0 and rounds Year 3 tuition half-up", () => {
    const noMerit: CollegeOption = {
      ...BASE_OPTION,
      annualTuitionYears1To2: 11_800,
      annualTuitionYears3To4: 11_800,
      annualMeritScholarship: 0,
      tuitionInflationPercent: 3.5,
    };
    const result = simulateCollegeOption(noMerit, BASE_PROFILE, { loseMeritAfterYear1: true });
    assert.ok(!result.alerts.some((a) => a.code === "SCHOLARSHIP_LOSS"));
    assert.equal(result.years[2].tuition, 12_640.46);
  });

  it("clamps extreme negative tuition inflation at 0 tuition growth base", () => {
    const extremeDeflation = simulateCollegeOption(BASE_OPTION, BASE_PROFILE, {
      tuitionInflationPercentOverride: -150,
    });
    assert.equal(extremeDeflation.years[0].tuition, 10_000);
    assert.equal(extremeDeflation.years[1].tuition, 0);
    assert.equal(extremeDeflation.years[2].tuition, 0);
    assert.equal(extremeDeflation.years[3].tuition, 0);
  });

  it("marks moderate risk when only warning alerts fire (gap <= 30% of net cost)", () => {
    const modOption: CollegeOption = {
      ...BASE_OPTION,
      annualTuitionYears1To2: 6_000,
      annualTuitionYears3To4: 6_000,
      annualLivingCost: 4_000,
      annualMeritScholarship: 0,
      annualNeedGrant: 0,
      tuitionInflationPercent: 0,
    };
    // gross 10,000 - work 4,500 - family 4,000 = 1,500/yr gap (15% of net cost -> warning)
    const result = simulateCollegeOption(modOption, BASE_PROFILE);
    assert.equal(result.riskLevel, "moderate");
    assert.ok(result.alerts.every((a) => a.severity === "warning"));
  });
});

describe("compareOptions", () => {
  it("throws when options array is empty", () => {
    assert.throws(() => compareOptions([], BASE_PROFILE));
  });

  it("identifies lowest funding gap option, lowest cost/salary multiple option, and max gap savings", () => {
    const cheap: CollegeOption = {
      ...BASE_OPTION,
      id: "cheap",
      name: "Community + Transfer",
      type: "transfer_2plus2",
      annualTuitionYears1To2: 3_500,
      annualTuitionYears3To4: 9_000,
      annualLivingCost: 7_000,
      annualMeritScholarship: 1_500,
      annualNeedGrant: 2_000,
    };
    const pricey: CollegeOption = {
      ...BASE_OPTION,
      id: "pricey",
      name: "Private University",
      type: "private_merit",
      annualTuitionYears1To2: 30_000,
      annualTuitionYears3To4: 30_000,
      annualLivingCost: 12_000,
      annualMeritScholarship: 10_000,
      annualNeedGrant: 2_000,
    };

    const summary = compareOptions([pricey, cheap, BASE_OPTION], BASE_PROFILE);
    assert.equal(summary.results.length, 3);
    assert.equal(summary.lowestDebtOptionId, "cheap");
    assert.equal(summary.fastestRoiOptionId, "cheap");

    const maxGap = Math.max(...summary.results.map((r) => r.totalFundingGapUsd));
    const minGap = Math.min(...summary.results.map((r) => r.totalFundingGapUsd));
    assert.equal(summary.maxDebtSavingsUsd, round2(maxGap - minGap));
    assert.ok(summary.maxDebtSavingsUsd > 50_000);
    assert.equal(summary.appliedWhatIf.loseMeritAfterYear1, false);
  });
});

describe("optimizeAidKnapsack", () => {
  const CATALOG: AidItem[] = [
    { id: "grant-0", name: "State Need Grant", category: "grant", annualValueUsd: 2_500, weeklyHours: 0 },
    { id: "schol-0", name: "CS Merit Award", category: "scholarship", annualValueUsd: 1_500, weeklyHours: 0 },
    { id: "ta-10", name: "Undergraduate TA", category: "assistantship", annualValueUsd: 4_800, weeklyHours: 10 },
    { id: "lab-8", name: "Research Assistant", category: "assistantship", annualValueUsd: 4_200, weeklyHours: 8 },
    { id: "ws-6", name: "Library Desk", category: "work_study", annualValueUsd: 3_000, weeklyHours: 6 },
    { id: "ws-12", name: "IT Helpdesk", category: "work_study", annualValueUsd: 5_000, weeklyHours: 12 },
    { id: "invalid-0", name: "Zero Value", category: "grant", annualValueUsd: 0, weeklyHours: 0 },
    { id: "invalid-neg", name: "Negative Hours", category: "work_study", annualValueUsd: 1_000, weeklyHours: -2 },
  ];

  it("maximizes annual funding within weekly hour cap and always includes 0-hour awards", () => {
    const result = optimizeAidKnapsack(CATALOG, 14, 15_000);
    const ids = new Set(result.selectedItems.map((i) => i.id));

    assert.ok(ids.has("grant-0"));
    assert.ok(ids.has("schol-0"));
    assert.ok(ids.has("lab-8"));
    assert.ok(ids.has("ws-6"));
    assert.ok(!ids.has("invalid-0"));
    assert.ok(!ids.has("invalid-neg"));
    assert.equal(result.totalAnnualValueUsd, 11_200);
    assert.equal(result.totalWeeklyHours, 14);
    assert.equal(result.maxWeeklyHours, 14);
    assert.equal(result.targetGapUsd, 15_000);
    assert.equal(result.remainingGapUsd, 3_800);
    assert.equal(result.gapCoveredPercent, round2((11_200 / 15_000) * 100));
  });

  it("respects maxWeeklyHours = 0 by choosing only 0-hour scholarships and grants", () => {
    const result = optimizeAidKnapsack(CATALOG, 0, 10_000);
    assert.deepEqual(
      result.selectedItems.map((i) => i.id).sort(),
      ["grant-0", "schol-0"],
    );
    assert.equal(result.totalAnnualValueUsd, 4_000);
    assert.equal(result.totalWeeklyHours, 0);
    assert.equal(result.remainingGapUsd, 6_000);
    assert.equal(result.gapCoveredPercent, 40);
  });

  it("caps gapCoveredPercent at 100 and returns 100 when targetGapUsd <= 0", () => {
    const overCovered = optimizeAidKnapsack(CATALOG, 20, 5_000);
    assert.equal(overCovered.remainingGapUsd, 0);
    assert.equal(overCovered.gapCoveredPercent, 100);

    const zeroGap = optimizeAidKnapsack(CATALOG, 0, 0);
    assert.equal(zeroGap.remainingGapUsd, 0);
    assert.equal(zeroGap.gapCoveredPercent, 100);
  });

  it("handles fractional weekly hours conservatively by rounding item hours up for capacity", () => {
    const fractional: AidItem[] = [
      { id: "a", name: "Role A", category: "work_study", annualValueUsd: 2_000, weeklyHours: 5.5 },
      { id: "b", name: "Role B", category: "work_study", annualValueUsd: 2_000, weeklyHours: 5.5 },
    ];
    const result = optimizeAidKnapsack(fractional, 11.2, 5_000);
    assert.equal(result.selectedItems.length, 1);
    assert.equal(result.totalWeeklyHours, 5.5);
  });

  it("ignores non-finite item fields and caps DP capacity safely at 48 hours/week", () => {
    const mixed: AidItem[] = [
      { id: "nan-val", name: "NaN Value", category: "grant", annualValueUsd: Number.NaN, weeklyHours: 0 },
      { id: "inf-hrs", name: "Inf Hours", category: "work_study", annualValueUsd: 3_000, weeklyHours: Number.POSITIVE_INFINITY },
      { id: "valid", name: "Valid Role", category: "work_study", annualValueUsd: 4_000, weeklyHours: 10 },
    ];
    const result = optimizeAidKnapsack(mixed, 10_000, 10_000);
    assert.deepEqual(
      result.selectedItems.map((i) => i.id),
      ["valid"],
    );
    assert.equal(result.totalAnnualValueUsd, 4_000);
  });
});

describe("STUDENT_PRESETS", () => {
  it("provides 5 cited presets with zero fabricated bank loans and verified aidCatalog items", () => {
    assert.equal(STUDENT_PRESETS.length, 5);
    const ids = new Set(STUDENT_PRESETS.map((p) => p.id));
    assert.ok(ids.has("vn-3-mien"));
    assert.ok(ids.has("vn-tech-pathways"));
    assert.ok(ids.has("global-full-ride"));
    assert.ok(ids.has("us-cs-pathways"));
    assert.ok(ids.has("accelerated-vs-retake"));

    for (const preset of STUDENT_PRESETS) {
      assert.equal(preset.profile.division, "College/University");
      assert.equal(preset.profile.defaultLoanAprPercent, undefined);
      assert.equal(preset.profile.loanTermYears, undefined);
      assert.equal(preset.options.length, 3);
      assert.ok(preset.aidCatalog.length >= 2);
      for (const item of preset.aidCatalog) {
        assert.match(item.officialUrl ?? "", /^https:\/\//);
      }
      for (const opt of preset.options) {
        assert.match(opt.officialSourceUrl ?? "", /^https:\/\//);
      }
      const summary = compareOptions(preset.options, preset.profile);
      assert.equal(summary.results.length, 3);
      assert.ok(summary.results.every((r) => r.monthlyLoanPayment === 0 && r.totalLoanInterest === 0));
      assert.ok(summary.playbook.length >= 2);
    }
  });
});

describe("3-year per_credit billing & includeLivingCosts toggle", () => {
  it("charges exact published annual tuition for 3-year per_credit degrees (90 cr @ 15 cr/sem, 96 cr @ 16 cr/sem)", () => {
    const threeYr90: CollegeOption = {
      ...BASE_OPTION,
      id: "eu-3yr-90",
      billingModel: "per_credit",
      totalDegreeCredits: 90,
      annualTuitionYears1To2: 12_000,
      annualTuitionYears3To4: 12_000,
      tuitionInflationPercent: 0,
      annualMeritScholarship: 0,
      annualNeedGrant: 0,
    };
    const res90 = simulateCollegeOption(threeYr90, { ...BASE_PROFILE, creditsPerSemester: 15 });
    assert.equal(res90.years.length, 3);
    assert.equal(res90.years[0].tuition, 12_000);
    assert.equal(res90.years[1].tuition, 12_000);
    assert.equal(res90.years[2].tuition, 12_000);

    const threeYr96: CollegeOption = {
      ...threeYr90,
      id: "eu-3yr-96",
      totalDegreeCredits: 96,
    };
    const res96 = simulateCollegeOption(threeYr96, { ...BASE_PROFILE, creditsPerSemester: 16 });
    assert.equal(res96.years.length, 3);
    assert.equal(res96.years[0].tuition, 12_000);
    assert.equal(res96.years[1].tuition, 12_000);
    assert.equal(res96.years[2].tuition, 12_000);
  });

  it("excludes living costs across study, summer, and co-op semesters when includeLivingCosts is false", () => {
    const withLiving = simulateCollegeOption(
      { ...BASE_OPTION, coopSemestersCount: 1, coopNetEarningsPerTermUsd: 5_000 },
      BASE_PROFILE,
      { summerCreditsPerYearOverride: 3, includeLivingCosts: true },
    );
    const tuitionOnly = simulateCollegeOption(
      { ...BASE_OPTION, coopSemestersCount: 1, coopNetEarningsPerTermUsd: 5_000 },
      BASE_PROFILE,
      { summerCreditsPerYearOverride: 3, includeLivingCosts: false },
    );

    assert.ok(withLiving.semesters.some((s) => s.livingCost > 0));
    assert.ok(tuitionOnly.semesters.every((s) => s.livingCost === 0));
    assert.ok(tuitionOnly.years.every((y) => y.livingCost === 0));
    assert.ok(tuitionOnly.totalGrossCost < withLiving.totalGrossCost);
    assert.ok(tuitionOnly.totalFundingGapUsd <= withLiving.totalFundingGapUsd);
  });
});

describe("applyKnapsackPackageToOptions & undoKnapsackPackageFromOptions", () => {
  it("applies ONLY 0-hr verified grants to annualNeedGrant, syncs work hours cleanly, and restores on undo", () => {
    const preset = STUDENT_PRESETS[3]; // us-cs-pathways
    const optA = structuredClone(preset.options[0]);
    const optB = structuredClone(preset.options[1]);
    const initialA = optA.annualNeedGrant;
    const initialB = optB.annualNeedGrant;

    const mixedCatalog: AidItem[] = [
      { id: "schol-real", name: "Verified Grant", category: "grant", annualValueUsd: 4_000, weeklyHours: 0 },
      { id: "work-legal", name: "Legal On-Campus 10h", category: "work_study", annualValueUsd: 2_175, weeklyHours: 10 },
    ];
    const optRes = optimizeAidKnapsack(mixedCatalog, 10, 12_000);
    assert.equal(optRes.totalAnnualValueUsd, 6_175);

    // First apply onto optA -> annualNeedGrant adds ONLY $4,000 (not $6,175!), syncedWorkHours = 10
    const first = applyKnapsackPackageToOptions([optA, optB], optA.id, optRes, null);
    assert.ok(first);
    assert.equal(first.options[0].annualNeedGrant, round2(initialA + 4_000));
    assert.equal(first.options[1].annualNeedGrant, initialB);
    assert.equal(first.syncedWorkHours, 10);
    assert.equal(first.applied.prevAnnualNeedGrant, initialA);

    // Re-applying onto optA must NOT compound/double-count
    const reapply = applyKnapsackPackageToOptions(first.options, optA.id, optRes, first.applied);
    assert.ok(reapply);
    assert.equal(reapply.options[0].annualNeedGrant, first.options[0].annualNeedGrant);

    // Switching target to optB restores optA and applies onto optB
    const switched = applyKnapsackPackageToOptions(reapply.options, optB.id, optRes, reapply.applied);
    assert.ok(switched);
    assert.equal(switched.options[0].annualNeedGrant, initialA);
    assert.equal(switched.options[1].annualNeedGrant, round2(initialB + 4_000));

    // Undo restores optB cleanly
    const undone = undoKnapsackPackageFromOptions(switched.options, switched.applied);
    assert.equal(undone[0].annualNeedGrant, initialA);
    assert.equal(undone[1].annualNeedGrant, initialB);

    // Zero-value optimization returns null
    const zeroOpt = optimizeAidKnapsack([], 0, 10_000);
    assert.equal(applyKnapsackPackageToOptions([optA], optA.id, zeroOpt, null), null);
  });
});
