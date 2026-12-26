import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_COUNTRY_POLICIES,
  COUNTRY_POLICIES,
  getCountryPolicy,
  getEffectiveTermHourCap,
  getEffectiveWaitingSemesters,
  resolveStatutoryMinWage,
} from "../src/core/country-policies";
import {
  applyKnapsackPackageToOptions,
  buildVerifiedAidCatalog,
  evaluateVisaProofOfFunds,
  optimizeAidKnapsack,
  simulateCollegeOption,
} from "../src/core/finance";
import { INSTITUTION_SCHOLARSHIPS } from "../src/core/scholarships";
import { REGION_LABELS, type CollegeOption, type RegionCode, type StudentProfile } from "../src/core/types";

const BASE_PROFILE: StudentProfile = {
  name: "Policy Tester",
  division: "College/University",
  major: "Computer Science",
  region: "VN",
  expectedStartingSalary: 14_400,
  annualFamilyContribution: 5_000,
  workHoursPerWeek: 28,
  hourlyWage: 15,
  weeksPerYear: 30,
};

function makeOption(region: RegionCode, patch: Partial<CollegeOption> = {}): CollegeOption {
  return {
    id: `opt-${region.toLowerCase()}`,
    name: `${region} University`,
    type: "public_in_state",
    region,
    annualTuitionYears1To2: 12_000,
    annualTuitionYears3To4: 12_000,
    annualLivingCost: 10_000,
    annualMeritScholarship: 0,
    annualNeedGrant: 0,
    tuitionInflationPercent: 0,
    ...patch,
  };
}

describe("35-country .gov policy database (country-policies.ts)", () => {
  it("covers ALL 35 RegionCodes with verified 2025-2026 .gov HTTPS URLs and complete 4-part policies", () => {
    const allRegionCodes = Object.keys(REGION_LABELS) as RegionCode[];
    assert.equal(allRegionCodes.length, 35);
    assert.equal(ALL_COUNTRY_POLICIES.length, 35);

    for (const region of allRegionCodes) {
      const policy = COUNTRY_POLICIES[region];
      assert.ok(policy, `Missing CountryPolicy for ${region}`);
      assert.equal(policy.region, region);
      assert.equal(policy.verificationStatus, "verified");
      assert.ok(policy.countryName.trim().length > 0);

      // (a) Student Work Law
      assert.ok(policy.studentWorkLaw.visaName.trim().length > 0);
      assert.ok(policy.studentWorkLaw.allowedScopeSummary.trim().length > 0);
      assert.ok(policy.studentWorkLaw.termCapDetail.trim().length > 0);
      assert.match(policy.studentWorkLaw.immigrationUrl, /^https:\/\//, `${region} immigrationUrl must be HTTPS`);

      // (b) Statutory Minimum Wage
      assert.ok(policy.statutoryMinWage.wageCurrency.trim().length > 0);
      assert.ok(policy.statutoryMinWage.wageSubRegionalNote.trim().length > 0);
      assert.match(policy.statutoryMinWage.wageLawUrl, /^https:\/\//, `${region} wageLawUrl must be HTTPS`);
      if (policy.statutoryMinWage.hasStatutoryMinWage) {
        assert.ok(
          (policy.statutoryMinWage.statutoryHourlyMinLocal ?? 0) > 0,
          `${region} statutoryHourlyMinLocal must be > 0`,
        );
        assert.ok(
          (policy.statutoryMinWage.statutoryHourlyMinUsd ?? 0) > 0,
          `${region} statutoryHourlyMinUsd must be > 0`,
        );
      } else {
        assert.equal(policy.statutoryMinWage.statutoryHourlyMinLocal, null);
        assert.equal(policy.statutoryMinWage.statutoryHourlyMinUsd, null);
      }

      // (c) Official Visa Proof-of-Funds
      assert.ok(policy.proofOfFunds.holdingRule.trim().length > 0);
      assert.ok(policy.proofOfFunds.pofSourceLabel.trim().length > 0);
      assert.match(policy.proofOfFunds.pofUrl, /^https:\/\//, `${region} pofUrl must be HTTPS`);

      // (d) Post-Study Work Visa
      assert.ok(policy.postStudyWork.postStudyVisaName.trim().length > 0);
      assert.ok(policy.postStudyWork.postStudyDuration.trim().length > 0);
      assert.ok(policy.postStudyWork.postStudySummary.trim().length > 0);
      assert.match(policy.postStudyWork.postStudyUrl, /^https:\/\//, `${region} postStudyUrl must be HTTPS`);
    }
  });

  it("enforces exact legal work-hour caps and sub-regional statutory minimum wages", () => {
    assert.equal(getEffectiveTermHourCap("SG"), 16);
    assert.equal(getEffectiveTermHourCap("NL"), 16);
    assert.equal(getEffectiveTermHourCap("CH"), 15);
    assert.equal(getEffectiveTermHourCap("SE"), 15);
    assert.equal(getEffectiveTermHourCap("US"), 20);
    assert.equal(getEffectiveTermHourCap("UK"), 20);
    assert.equal(getEffectiveTermHourCap("DE"), 20);
    assert.equal(getEffectiveTermHourCap("CA"), 24);
    assert.equal(getEffectiveTermHourCap("AU"), 24);
    assert.equal(getEffectiveTermHourCap("NZ"), 25);
    assert.equal(getEffectiveTermHourCap("JP"), 28);
    assert.equal(getEffectiveTermHourCap("FI"), 30);
    assert.equal(getEffectiveTermHourCap("CN"), 8);
    assert.equal(getEffectiveTermHourCap("SA"), 0);
    assert.equal(getEffectiveTermHourCap("IN"), 0);

    // Sub-regional wage resolution: California $16.90 vs Indiana $7.25; Tokyo ¥1,280; VN Region II 22,700
    assert.equal(resolveStatutoryMinWage("US", "Berkeley, California").hourlyUsd, 16.9);
    assert.equal(resolveStatutoryMinWage("US", "West Lafayette, Indiana").hourlyUsd, 7.25);
    assert.equal(resolveStatutoryMinWage("JP", "Tokyo").hourlyLocal, 1_280);
    assert.equal(resolveStatutoryMinWage("VN", "Cần Thơ").hourlyLocal, 22_700);
    assert.equal(resolveStatutoryMinWage("SG", "Singapore").hasStatutoryMinWage, false);
    assert.equal(resolveStatutoryMinWage("FI", "Helsinki").hasStatutoryMinWage, false);
  });

  it("clamps requested work hours to host-country legal cap and enforces KR/CH 6m, TR 12m waiting periods & SA/IN 0h bans", () => {
    // SG: 28h requested -> clamped to 16h
    const sgRes = simulateCollegeOption(makeOption("SG"), BASE_PROFILE);
    assert.equal(sgRes.effectiveWorkHoursPerWeek, 16);
    assert.equal(sgRes.workHoursClampedFrom, 28);
    assert.ok(sgRes.alerts.some((a) => a.code === "WORK_HOURS_CLAMPED_TO_LEGAL_CAP"));

    // KR: 6-month wait -> Sem 1 = $0 work income, Sem 2+ earns legally (clamped to 20h)
    assert.equal(getEffectiveWaitingSemesters("KR"), 1);
    const krRes = simulateCollegeOption(makeOption("KR"), BASE_PROFILE);
    assert.equal(krRes.effectiveWorkHoursPerWeek, 20);
    assert.equal(krRes.semesters[0].workIncome, 0);
    assert.equal(krRes.semesters[0].workWaitingZeroIncome, true);
    assert.ok(krRes.semesters[1].workIncome > 0);
    assert.ok(krRes.alerts.some((a) => a.code === "WORK_WAITING_PERIOD_ZERO_INCOME"));

    // CH: 6-month wait + 15h cap -> Sem 1 = $0
    assert.equal(getEffectiveWaitingSemesters("CH"), 1);
    const chRes = simulateCollegeOption(makeOption("CH"), BASE_PROFILE);
    assert.equal(chRes.effectiveWorkHoursPerWeek, 15);
    assert.equal(chRes.semesters[0].workIncome, 0);
    assert.ok(chRes.semesters[1].workIncome > 0);

    // TR: 12-month UG wait -> Sem 1 & Sem 2 (Year 1) = $0, Year 2+ unlocks
    assert.equal(getEffectiveWaitingSemesters("TR"), 2);
    const trRes = simulateCollegeOption(makeOption("TR"), BASE_PROFILE);
    assert.equal(trRes.semesters[0].workIncome, 0);
    assert.equal(trRes.semesters[1].workIncome, 0);
    assert.ok(trRes.semesters[2].workIncome > 0);

    // SA & IN: strictly 0h off-campus prohibited -> $0 work income across all terms
    for (const banned of ["SA", "IN"] as const) {
      const res = simulateCollegeOption(makeOption(banned), BASE_PROFILE);
      assert.equal(res.effectiveWorkHoursPerWeek, 0);
      assert.equal(res.totalWorkIncome, 0);
      assert.ok(res.alerts.some((a) => a.code === "WORK_HOURS_CLAMPED_TO_LEGAL_CAP" && a.severity === "critical"));
    }

    // US F-1: Year 1 semesters flagged workOnCampusOnly = true
    const usRes = simulateCollegeOption(makeOption("US"), { ...BASE_PROFILE, workHoursPerWeek: 15 });
    assert.equal(usRes.semesters[0].workOnCampusOnly, true);
    assert.equal(usRes.semesters[1].workOnCampusOnly, true);
    assert.equal(usRes.semesters[2].workOnCampusOnly, undefined);
    assert.ok(usRes.alerts.some((a) => a.code === "WORK_PERMIT_PREREQUISITE"));
  });

  it("evaluates Visa Proof-of-Funds strictly excluding projected part-time wages and guarantees zero bank loans", () => {
    const deOption = makeOption("DE", {
      annualTuitionYears1To2: 0,
      annualTuitionYears3To4: 0,
      annualLivingCost: 12_856,
    });
    // Family upfront is $6,000, huge projected part-time wage ($100/hr * 20h * 30w = $60,000/yr)
    // Visa PoF MUST STILL show shortfall against DE Sperrkonto ($12,856) because future part-time wages don't count!
    const deProfile: StudentProfile = {
      ...BASE_PROFILE,
      annualFamilyContribution: 6_000,
      workHoursPerWeek: 20,
      hourlyWage: 100,
    };
    const deRes = simulateCollegeOption(deOption, deProfile);
    assert.equal(deRes.visaPof.status, "shortfall");
    assert.equal(deRes.visaPof.officialLivingPofUsd, getCountryPolicy("DE").proofOfFunds.livingAmountUsdApprox);
    assert.equal(deRes.visaPof.upfrontLiquidFundsUsd, 6_000);
    assert.equal(deRes.visaPof.shortfallUsd, 12_856 - 6_000);
    assert.ok(deRes.alerts.some((a) => a.code === "VISA_POF_SHORTFALL" && a.severity === "critical"));

    // UK London vs Outside London PoF differentiation
    const ukLondon = evaluateVisaProofOfFunds(
      { region: "UK", cityOrProvince: "London", name: "Imperial College London", annualLivingCost: 18_000 },
      { annualFamilyContribution: 15_000 },
      { tuition: 40_000, livingCost: 18_000, grossCost: 58_000, meritScholarship: 40_000, needGrant: 0, workIncome: 10_000, familyContribution: 15_000 },
    );
    const ukOxford = evaluateVisaProofOfFunds(
      { region: "UK", cityOrProvince: "Oxford", name: "University of Oxford", annualLivingCost: 15_000 },
      { annualFamilyContribution: 15_000 },
      { tuition: 40_000, livingCost: 15_000, grossCost: 55_000, meritScholarship: 40_000, needGrant: 0, workIncome: 10_000, familyContribution: 15_000 },
    );
    assert.equal(ukLondon.officialLivingPofLocal, 14_130);
    assert.equal(ukLondon.status, "shortfall");
    assert.equal(ukOxford.officialLivingPofLocal, 10_827);
    assert.equal(ukOxford.status, "meets_requirement");

    // Zero assumed bank loans, zero loan interest, zero monthly payments, zero $12k surplus distortion
    const vnRes = simulateCollegeOption(
      makeOption("VN", { annualTuitionYears1To2: 2_000, annualTuitionYears3To4: 2_000, annualLivingCost: 1_600 }),
      { ...BASE_PROFILE, expectedStartingSalary: 14_400, annualFamilyContribution: 1_000, workHoursPerWeek: 0 },
    );
    assert.equal(vnRes.monthlyLoanPayment, 0);
    assert.equal(vnRes.totalLoanInterest, 0);
    assert.equal(vnRes.totalRepayment, vnRes.totalFundingGapUsd);
    assert.equal(vnRes.visaPof.status, "domestic_no_visa");
    // Outlay = 4 * (2000 + 1600) = $14,400; Salary = $14,400 -> exact 1.0x multiple (not distorted by $12,000 floor)
    assert.equal(vnRes.costToSalaryMultiple, 1.0);
  });

  it("builds verified aid catalogs without fake jobs and eliminates Knapsack work double-counting", () => {
    const sgOpt = makeOption("SG", { institutionId: "nus-singapore", name: "NUS Singapore" });
    const catalog = buildVerifiedAidCatalog(sgOpt, INSTITUTION_SCHOLARSHIPS, BASE_PROFILE);
    assert.ok(catalog.length > 0);
    for (const item of catalog) {
      assert.ok(
        item.sourceKind === "verified_scholarship" || item.sourceKind === "legal_work_scenario",
      );
      assert.match(item.officialUrl ?? "", /^https:\/\//);
    }

    // SA off-campus work is prohibited -> ZERO legal_work_scenario items
    const saCatalog = buildVerifiedAidCatalog(makeOption("SA"), INSTITUTION_SCHOLARSHIPS, BASE_PROFILE);
    assert.equal(
      saCatalog.filter((i) => i.sourceKind === "legal_work_scenario").length,
      0,
    );

    // Applying Knapsack adds ONLY 0-hour verified scholarship value to annualNeedGrant,
    // and syncs work hours cleanly without adding job wages into annualNeedGrant
    const optRes = optimizeAidKnapsack(
      [
        { id: "s1", name: "Verified Grant", category: "grant", annualValueUsd: 3_000, weeklyHours: 0 },
        { id: "w1", name: "Legal Work 10h", category: "work_study", annualValueUsd: 4_500, weeklyHours: 10 },
      ],
      16,
      10_000,
    );
    const applied = applyKnapsackPackageToOptions([sgOpt], sgOpt.id, optRes, null);
    assert.ok(applied);
    // annualNeedGrant increased by ONLY $3,000 (0-hr grant), NOT $7,500!
    assert.equal(applied.options[0].annualNeedGrant, 3_000);
    assert.equal(applied.syncedWorkHours, 10);
  });
});
