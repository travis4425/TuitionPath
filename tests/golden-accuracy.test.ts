import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildMatrixAnalytics } from "../src/core/comparison-matrix.js";
import { exportComparisonCsv, exportComparisonMarkdown } from "../src/core/export.js";
import {
  applyKnapsackPackageToOptions,
  buildVerifiedAidCatalog,
  compareOptions,
  optimizeAidKnapsack,
  simulateCollegeOption,
  undoKnapsackPackageFromOptions,
} from "../src/core/finance.js";
import { CATALOG_METADATA } from "../src/core/metadata.js";
import {
  VERIFIED_INSTITUTIONS,
  findInstitutionById,
  getInstitutionVerificationStatus,
  institutionToCollegeOption,
} from "../src/core/institutions.js";
import {
  applyScholarshipToOption,
  INSTITUTION_SCHOLARSHIPS,
  evaluateScholarshipReadiness,
  getScholarshipsForInstitution,
} from "../src/core/scholarships.js";
import { filterScholarshipsForInstitution } from "../src/core/scholarship-utils.js";
import {
  parseWorkspaceSnapshot,
  rehydrateOptionsFromCatalog,
  serializeWorkspace,
} from "../src/client/workspace-state.js";
import { collectUniqueUrls } from "../scripts/verify-links.js";
import { COUNTRY_POLICIES } from "../src/core/country-policies.js";
import { DATASET_VERSION, type StudentHunterProfile, type StudentProfile } from "../src/core/types.js";
import { VERIFIED_INSTITUTION_AUDITS } from "../src/core/verified-institutions-audit.js";
import { VERIFIED_SCHOLARSHIP_AUDITS } from "../src/core/verified-scholarships-audit.js";

/**
 * Independent Golden Accuracy Test Suite (Cosmo Hacks 2026 Audit Closure)
 * Expected values are sourced directly from official .edu / .gov pages —
 * NEVER derived from the catalog records under test.
 */

const BASE_PROFILE: StudentProfile = {
  name: "Audit Student",
  division: "College/University",
  major: "Computer Science",
  region: "JP",
  expectedStartingSalary: 45_000,
  annualFamilyContribution: 5_000,
  workHoursPerWeek: 0,
  hourlyWage: 0,
  weeksPerYear: 0,
  totalDegreeCredits: 120,
  apOrTransferCredits: 0,
  creditsPerSemester: 15,
  summerCreditsPerYear: 0,
  failedOrRetakenCredits: 0,
};

const STRONG_UG_HUNTER: StudentHunterProfile = {
  gpaScale4: 3.9,
  ieltsScore: 7.5,
  degreeLevel: "bachelor",
  studentStage: "incoming",
  hasResearchOrOlympiad: true,
  hasCommunityLeadership: true,
  needsFinancialAid: false,
};

describe("Independent Golden Accuracy & Audit Regression Suite (BUG-001..BUG-010)", () => {
  it("BUG-001: UTokyo 2025+ undergraduate cohort uses ¥642,960/yr + ¥282,000 one-time admission fee (not legacy ¥535,800)", () => {
    const utokyo = findInstitutionById("utokyo-japan")!;
    assert.ok(utokyo);
    assert.equal(utokyo.verificationStatus, "verified");
    assert.equal(utokyo.nativeTuitionAmount, 642_960);
    assert.equal(utokyo.nativeTuitionCurrency, "JPY");
    assert.equal(utokyo.billingModel, "fixed_annual");
    assert.ok((utokyo.oneTimeAdmissionFeeUsd ?? 0) >= 1_700, "Must include ¥282,000 one-time admission fee");
    assert.ok(utokyo.annualTuitionYears1To2 >= 4_100 && utokyo.annualTuitionYears1To2 <= 4_500);
    assert.ok(!utokyo.localCurrencyNote?.includes("535,800"), "Must not display legacy 2024 tuition as 2025+ rate");

    const sim = simulateCollegeOption(institutionToCollegeOption(utokyo), BASE_PROFILE, {
      includeLivingCosts: false,
    });
    // BUG-014: Pure tuition MUST remain ¥642,960/yr (NEVER conflated with ¥282,000 admission fee)
    assert.equal(sim.years[0].tuition, utokyo.annualTuitionYears1To2);
    assert.equal(sim.years[0].admissionFeeUsd, utokyo.oneTimeAdmissionFeeUsd);
    assert.equal(sim.years[1].tuition, utokyo.annualTuitionYears1To2);
    assert.equal(sim.years[1].admissionFeeUsd, 0);
    assert.equal(sim.totalTuitionFeesUsd, utokyo.annualTuitionYears1To2 * 4);
    assert.equal(sim.totalAdmissionFeesUsd, utokyo.oneTimeAdmissionFeeUsd);
    assert.equal(sim.totalGrossCost, sim.totalTuitionFeesUsd + sim.totalAdmissionFeesUsd);
  });

  it("BUG-002 & BUG-012: TUM Non-EU 3-Yr BSc uses €2,000–€3,000/sem range labeled verified_range (not exact verified)", () => {
    const tum = findInstitutionById("tum-munich")!;
    assert.ok(tum);
    assert.equal(tum.verificationStatus, "verified_range");
    assert.deepEqual(tum.nativeTuitionRange, { min: 2_000, max: 3_000 });
    assert.equal(tum.degreeLevel, "bachelor");
    assert.equal(tum.billingModel, "fixed_semester");
    assert.equal(tum.nativeTuitionCurrency, "EUR");
    assert.ok((tum.mandatoryAnnualFeesUsd ?? 0) > 0, "TUM separates mandatory student union semester fees");
    assert.ok(
      tum.nativeTuitionAmount! >= 2_000 && tum.nativeTuitionAmount! <= 3_000,
      `TUM BSc semester fee must be in €2,000–€3,000 range, got €${tum.nativeTuitionAmount}`,
    );
    assert.ok(tum.annualTuitionYears1To2 >= 4_300 && tum.annualTuitionYears1To2 <= 6_600);
  });

  it("BUG-003: De Anza -> UC Berkeley pathway explicitly disclaims TAG and labels CA Resident scope", () => {
    const pathway = findInstitutionById("de-anza-uc-berkeley-2plus2")!;
    assert.ok(pathway);
    assert.equal(pathway.verificationStatus, "verified");
    assert.equal(pathway.studentCategory, "domestic_resident");
    assert.ok(!pathway.name.includes("(2+2 TAG)"), "UC Berkeley does NOT participate in TAG");
    assert.match(pathway.citationNote, /NOT participate in TAG/i);
  });

  it("BUG-004: KAIST scholarship does not fabricate hard 3.5 GPA / 6.5 IELTS cutoffs and preserves 2.7/4.3 renewal scale", () => {
    const kaist = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "kaist-intl-full")!;
    assert.ok(kaist);
    assert.equal(kaist.minGpaIsOfficialCutoff, false);
    assert.equal(kaist.minGpa4, 0);
    assert.equal(kaist.minIelts, undefined);
    assert.equal(kaist.renewalGpa, 2.7);
    assert.equal(kaist.renewalGpaScale, 4.3);

    // Must return MANUAL_REVIEW_REQUIRED (not ELIGIBLE) because admission selection is an external gate
    const res = evaluateScholarshipReadiness(kaist, STRONG_UG_HUNTER);
    assert.equal(res.status, "MANUAL_REVIEW_REQUIRED");
    assert.equal(res.eligible, false);
    assert.equal(res.canSimulateHypothetical, true);
    assert.ok(res.unverifiedRequirements.some((r) => r.includes("2.7/4.3")));
  });

  it("BUG-005 & BUG-007: Bologna International Talents (Master's + GRE) and exam-gated awards never false-positive as ELIGIBLE", () => {
    const uniboMaster = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "italy-unibo-talents")!;
    assert.ok(uniboMaster);
    assert.equal(uniboMaster.degreeLevel, "master");
    assert.ok(uniboMaster.requiredExams?.some((e) => e.includes("GRE")));

    // Undergraduate applicant MUST be INELIGIBLE for Master's-only International Talents @Unibo
    const ugRes = evaluateScholarshipReadiness(uniboMaster, STRONG_UG_HUNTER);
    assert.equal(ugRes.status, "INELIGIBLE");
    assert.equal(ugRes.eligible, false);
    assert.equal(ugRes.canSimulateHypothetical, false);

    // Master's applicant with financial need but WITHOUT GRE score MUST be INSUFFICIENT_INFORMATION (not ELIGIBLE)
    const masterWithoutGre = evaluateScholarshipReadiness(uniboMaster, {
      ...STRONG_UG_HUNTER,
      degreeLevel: "master",
      needsFinancialAid: true,
    });
    assert.equal(masterWithoutGre.status, "INSUFFICIENT_INFORMATION");
    assert.equal(masterWithoutGre.eligible, false);
    assert.equal(masterWithoutGre.canSimulateHypothetical, false);

    // Bologna Bachelor's ER.GO scholarship without SAT/TOLC is also INSUFFICIENT_INFORMATION (not ELIGIBLE)
    const ergo = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "italy-ergo-bologna-ug")!;
    assert.ok(ergo);
    const ergoNoExam = evaluateScholarshipReadiness(ergo, {
      ...STRONG_UG_HUNTER,
      needsFinancialAid: true,
    });
    assert.equal(ergoNoExam.status, "INSUFFICIENT_INFORMATION");
    assert.equal(ergoNoExam.eligible, false);

    // KFUPM SAT-track without SAT score MUST be INSUFFICIENT_INFORMATION
    const kfupm = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "saudi-kfupm-full-ug")!;
    const kfupmNoSat = evaluateScholarshipReadiness(kfupm, STRONG_UG_HUNTER);
    assert.equal(kfupmNoSat.status, "INSUFFICIENT_INFORMATION");
    assert.equal(kfupmNoSat.eligible, false);

    // Master's-only awards (ETH ESOP, Eiffel, TU Delft van Effen, KAUST) must reject undergraduate profiles
    for (const gradId of [
      "eth-zurich-esop-ch",
      "france-eiffel-campusfrance",
      "netherlands-tudelft-excellence",
      "saudi-kaust-fellowship",
    ]) {
      const award = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === gradId)!;
      const r = evaluateScholarshipReadiness(award, STRONG_UG_HUNTER);
      assert.equal(r.status, "INELIGIBLE", `Undergraduate must not be eligible for Master's award ${gradId}`);
      assert.equal(r.eligible, false);
    }
  });

  it("BUG-006: Fixed annual/semester institutions NEVER silently prorate tuition down on a light final semester", () => {
    const utokyo = institutionToCollegeOption(findInstitutionById("utokyo-japan")!);
    const tum = institutionToCollegeOption(findInstitutionById("tum-munich")!);

    // Take 16 cr/sem on a 120 cr degree -> final semester 8 has only 8 credits (< flatMin 12)
    const utokyoSim = simulateCollegeOption(utokyo, BASE_PROFILE, {
      creditsPerSemesterOverride: 16,
      includeLivingCosts: false,
    });
    const lastSem = utokyoSim.semesters[utokyoSim.semesters.length - 1];
    assert.equal(lastSem.creditsTaken, 8);
    assert.equal(
      lastSem.tuitionBase,
      Math.round((utokyo.annualTuitionYears3To4 / 2) * 100) / 100,
      "UTokyo fixed_annual must NOT prorate down on an 8-credit final semester",
    );

    // Take 16 cr/sem on TUM 90 cr degree -> final semester 6 has only 10 credits (< flatMin 12)
    const tumSim = simulateCollegeOption(tum, BASE_PROFILE, {
      creditsPerSemesterOverride: 16,
      includeLivingCosts: false,
    });
    const tumLast = tumSim.semesters[tumSim.semesters.length - 1];
    assert.equal(tumLast.creditsTaken, 10);
    assert.equal(
      tumLast.tuitionBase,
      tum.annualTuitionYears3To4 / 2,
      "TUM fixed_semester must NOT prorate down on a 10-credit final semester",
    );

    // By contrast, USC explicitly verifies per-unit underload billing ($2,467/unit < 12 units)
    const usc = institutionToCollegeOption(findInstitutionById("usc-private")!);
    const uscSim = simulateCollegeOption(usc, BASE_PROFILE, {
      creditsPerSemesterOverride: 17,
      includeLivingCosts: false,
    });
    const uscLast = uscSim.semesters[uscSim.semesters.length - 1];
    assert.ok(uscLast.creditsTaken < 12);
    assert.ok(
      uscLast.tuitionBase < usc.annualTuitionYears3To4 / 2,
      "USC with verified allowUnderloadProration should bill part-time final term per-unit",
    );
  });

  it("BUG-008: filterScholarshipsForInstitution never leaks School A's private scholarship to an unmapped School B in the same country", () => {
    const customSyntheticInst = "synthetic-unmapped-school-us";
    const list = filterScholarshipsForInstitution(
      INSTITUTION_SCHOLARSHIPS,
      customSyntheticInst,
      "US",
      VERIFIED_INSTITUTIONS,
    );
    // Every returned award MUST be explicitly marked nationwide: true (never MIT/USC/UC private awards!)
    for (const s of list) {
      assert.equal(
        s.nationwide,
        true,
        `Leaked non-nationwide scholarship ${s.id} onto unmapped US school`,
      );
    }

    // Even for a country with ZERO nationwide scholarships, must return [] (not another school's private award)
    const syntheticOnly = INSTITUTION_SCHOLARSHIPS.filter((s) => !s.nationwide);
    const leaked = filterScholarshipsForInstitution(syntheticOnly, "unknown-school-kr", "KR");
    assert.deepEqual(leaked, []);

    // KAUST fellowship must NOT be mapped to KFUPM
    const kfupmIds = getScholarshipsForInstitution("kfupm-sa", "SA").map((s) => s.id);
    assert.ok(kfupmIds.includes("saudi-kfupm-full-ug"));
    assert.ok(!kfupmIds.includes("saudi-kaust-fellowship"), "KAUST is a separate graduate university");
  });

  it("BUG-009 & BUG-010: Audit collector covers all 35 country-policy .gov URLs and provenance never mislabels unverified benchmarks", () => {
    const allUrls = collectUniqueUrls();
    const urlSet = new Set(allUrls.map((e) => e.url));
    for (const policy of Object.values(COUNTRY_POLICIES)) {
      assert.ok(urlSet.has(policy.studentWorkLaw.immigrationUrl), `Missing work URL for ${policy.region}`);
      assert.ok(urlSet.has(policy.statutoryMinWage.wageLawUrl), `Missing wage URL for ${policy.region}`);
      assert.ok(urlSet.has(policy.proofOfFunds.pofUrl), `Missing PoF URL for ${policy.region}`);
      assert.ok(urlSet.has(policy.postStudyWork.postStudyUrl), `Missing postStudy URL for ${policy.region}`);
    }

    // Every verified / verified_range institution must carry full claim-level provenance
    const verifiedInsts = VERIFIED_INSTITUTIONS.filter((i) => {
      const s = getInstitutionVerificationStatus(i);
      return s === "verified" || s === "verified_range";
    });
    assert.ok(verifiedInsts.length >= 20, `Expected >=20 source-verified flagship institutions, got ${verifiedInsts.length}`);
    for (const inst of verifiedInsts) {
      assert.ok(inst.nativeTuitionAmount !== undefined, `Verified ${inst.id} missing nativeTuitionAmount`);
      assert.ok(inst.nativeTuitionCurrency, `Verified ${inst.id} missing nativeTuitionCurrency`);
      assert.ok(inst.verifiedAt, `Verified ${inst.id} missing verifiedAt`);
      assert.ok(inst.evidenceExcerpt, `Verified ${inst.id} missing evidenceExcerpt`);
      assert.ok(inst.billingModel, `Verified ${inst.id} missing billingModel`);
      if (inst.verificationStatus === "verified_range") {
        assert.ok(inst.nativeTuitionRange, `verified_range ${inst.id} must specify nativeTuitionRange`);
      }
    }

    // Every institution across all 111 must have an explicit billingModel
    for (const inst of VERIFIED_INSTITUTIONS) {
      assert.ok(inst.billingModel, `Institution ${inst.id} missing explicit billingModel`);
    }
  });

  it("BUG-011: Stale localStorage snapshots automatically rehydrate to latest verified catalog fees & stamp datasetVersion", () => {
    const staleUtokyo = {
      ...institutionToCollegeOption(findInstitutionById("utokyo-japan")!),
      name: "University of Tokyo (National Rate)",
      annualTuitionYears1To2: 3_600,
      annualTuitionYears3To4: 3_600,
      oneTimeAdmissionFeeUsd: undefined,
      billingModel: undefined,
    };
    const staleTum = {
      ...institutionToCollegeOption(findInstitutionById("tum-munich")!),
      annualTuitionYears1To2: 9_600,
      annualTuitionYears3To4: 9_600,
    };

    const raw = serializeWorkspace({
      profile: BASE_PROFILE,
      hunter: STRONG_UG_HUNTER,
      options: [staleUtokyo, staleTum],
      whatIf: { loseMeritAfterYear1: false },
    });
    const parsed = parseWorkspaceSnapshot(raw, {
      profile: BASE_PROFILE,
      hunter: STRONG_UG_HUNTER,
    });
    assert.ok(parsed);
    assert.equal(parsed.datasetVersion, DATASET_VERSION);

    const { options: fresh, refreshedCount } = rehydrateOptionsFromCatalog(
      parsed.options,
      VERIFIED_INSTITUTIONS,
      INSTITUTION_SCHOLARSHIPS,
    );
    assert.equal(refreshedCount, 2);
    assert.equal(fresh[0].annualTuitionYears1To2, 4_286);
    assert.equal(fresh[0].oneTimeAdmissionFeeUsd, 1_880);
    assert.equal(fresh[0].billingModel, "fixed_annual");
    assert.equal(fresh[1].annualTuitionYears1To2, 5_400);
    assert.equal(fresh[1].verificationStatus, "verified_range");
  });

  it("BUG-011 (Legacy v1 without datasetVersion): migrates stale fees while preserving active scholarship re-applied against fresh catalog", () => {
    const legacyRaw = JSON.stringify({
      v: 1,
      profile: BASE_PROFILE,
      hunter: STRONG_UG_HUNTER,
      whatIf: { loseMeritAfterYear1: false },
      options: [
        {
          ...institutionToCollegeOption(findInstitutionById("kaist-korea")!),
          annualTuitionYears1To2: 9_999,
          annualTuitionYears3To4: 9_999,
          activeScholarshipId: "kaist-intl-full",
          activeScholarshipName: "KAIST International Undergraduate Scholarship",
          tuitionPercentScholarship: 100,
        },
      ],
    });
    const parsed = parseWorkspaceSnapshot(legacyRaw, {
      profile: BASE_PROFILE,
      hunter: STRONG_UG_HUNTER,
    });
    assert.ok(parsed);
    assert.equal(parsed.datasetVersion, undefined, "Legacy payload had no datasetVersion");

    const { options: migrated, refreshedCount } = rehydrateOptionsFromCatalog(
      parsed.options,
      VERIFIED_INSTITUTIONS,
      INSTITUTION_SCHOLARSHIPS,
    );
    assert.equal(refreshedCount, 1);
    const kaistFresh = findInstitutionById("kaist-korea")!;
    assert.equal(migrated[0].annualTuitionYears1To2, kaistFresh.annualTuitionYears1To2);
    assert.equal(migrated[0].activeScholarshipId, "kaist-intl-full");
    assert.equal(migrated[0].tuitionPercentScholarship, 100);
  });

  it("BUG-013: University of Sydney VC International Scholarship never falsely returns ELIGIBLE without admission offer", () => {
    const usyd = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "usyd-vc-intl-au")!;
    assert.ok(usyd);

    // Without admission offer -> MUST be INSUFFICIENT_INFORMATION (Potentially Eligible), NEVER ELIGIBLE
    const noOffer = evaluateScholarshipReadiness(usyd, {
      ...STRONG_UG_HUNTER,
      hasAdmissionOffer: false,
    });
    assert.equal(noOffer.status, "INSUFFICIENT_INFORMATION");
    assert.equal(noOffer.eligible, false);
    assert.ok(noOffer.unverifiedRequirements.some((r) => /admission offer/i.test(r)));

    // Even WITH admission offer -> competitive selection committee gate => MANUAL_REVIEW_REQUIRED (never guaranteed ELIGIBLE)
    const withOffer = evaluateScholarshipReadiness(usyd, {
      ...STRONG_UG_HUNTER,
      hasAdmissionOffer: true,
    });
    assert.equal(withOffer.status, "MANUAL_REVIEW_REQUIRED");
    assert.equal(withOffer.eligible, false);
    assert.equal(withOffer.canSimulateHypothetical, true);
  });

  it("BUG-014: 5-part cost separation holds exact accounting identity across UTokyo, TUM, and LMU Munich", () => {
    for (const id of ["utokyo-japan", "tum-munich", "lmu-munich-de", "nus-singapore"]) {
      const inst = findInstitutionById(id)!;
      const sim = simulateCollegeOption(institutionToCollegeOption(inst), BASE_PROFILE, {
        includeLivingCosts: true,
      });
      const expectedCoa =
        Math.round(
          (sim.totalTuitionFeesUsd +
            sim.totalAdmissionFeesUsd +
            sim.totalMandatoryFeesUsd +
            sim.totalLivingCostUsd) *
            100,
        ) / 100;
      assert.equal(
        sim.totalGrossCost,
        expectedCoa,
        `5-part COA accounting mismatch on ${id}: ${sim.totalGrossCost} !== ${expectedCoa}`,
      );
    }

    // LMU Munich specifically has $0 tuition + separate mandatory semester fees
    const lmuSim = simulateCollegeOption(
      institutionToCollegeOption(findInstitutionById("lmu-munich-de")!),
      BASE_PROFILE,
      { includeLivingCosts: false },
    );
    assert.equal(lmuSim.totalTuitionFeesUsd, 0);
    assert.ok(lmuSim.totalMandatoryFeesUsd > 0);
    assert.equal(lmuSim.totalGrossCost, lmuSim.totalMandatoryFeesUsd);
  });

  it("BUG-015: Knapsack optimizer enforces mutual exclusion so GKS (100%) and KAIST Full (100%) NEVER double-count", () => {
    const kaistOpt = institutionToCollegeOption(findInstitutionById("kaist-korea")!);
    const catalog = buildVerifiedAidCatalog(kaistOpt, INSTITUTION_SCHOLARSHIPS, {
      hourlyWage: 7.48,
      weeksPerYear: 30,
    });

    const primaryAwards = catalog.filter((i) => i.exclusiveGroup === "primary_tuition_award");
    assert.ok(primaryAwards.length >= 2, "KAIST catalog should contain >=2 mutually exclusive 100% awards (KAIST + GKS)");

    const optRes = optimizeAidKnapsack(catalog, 20, 10_000);
    const chosenPrimary = optRes.selectedItems.filter(
      (i) => i.exclusiveGroup === "primary_tuition_award",
    );
    assert.equal(
      chosenPrimary.length,
      1,
      `Must pick AT MOST 1 primary 100% tuition award (got ${chosenPrimary.map((x) => x.id).join(", ")})`,
    );
    const totalWaiverPct = optRes.selectedItems.reduce(
      (sum, i) => sum + (i.tuitionWaiverPercent ?? 0),
      0,
    );
    assert.ok(totalWaiverPct <= 100, `Combined tuition waiver cannot exceed 100%, got ${totalWaiverPct}%`);
    assert.ok((optRes.excludedConflictsCount ?? 0) >= 1, "Must record excluded conflicting award count");
  });

  it("BUG-016 & BUG-019: Playbook and Markdown export strictly separate Baseline (Without confirmed scholarship) from Hypothetical (Unconfirmed award)", () => {
    const kaistBase = institutionToCollegeOption(findInstitutionById("kaist-korea")!);
    const tumBase = institutionToCollegeOption(findInstitutionById("tum-munich")!);
    const kaistSchol = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "kaist-intl-full")!;
    const kaistWithHyp = applyScholarshipToOption(kaistBase, kaistSchol);

    const summary = compareOptions([kaistWithHyp, tumBase], BASE_PROFILE, {
      includeLivingCosts: false,
    });
    const kaistSim = summary.results.find((r) => r.optionId === kaistWithHyp.id)!;
    const tumSim = summary.results.find((r) => r.optionId === tumBase.id)!;

    assert.equal(kaistSim.fundingCertainty, "hypothetical");
    assert.equal(tumSim.fundingCertainty, "guaranteed");
    assert.ok(
      (kaistSim.baselineFundingGapUsd ?? 0) > kaistSim.totalFundingGapUsd,
      "KAIST baseline gap (without confirmed scholarship) must exceed its $0 hypothetical gap",
    );

    // Confirmed baseline recommendation must NEVER recommend KAIST over TUM using unconfirmed aid
    const baselineArb = summary.playbook.find((a) => a.id === "pathway-arbitrage");
    if (baselineArb) {
      assert.equal(baselineArb.certainty, "confirmed");
      assert.match(baselineArb.title, /without confirmed scholarship/i);
      if ((tumSim.baselineFundingGapUsd ?? 0) < (kaistSim.baselineFundingGapUsd ?? 0)) {
        assert.equal(baselineArb.targetOptionName, tumSim.optionName);
      }
    }

    // Separate hypothetical card must be explicitly tagged hypothetical & unconfirmed
    const hypArb = summary.playbook.find((a) => a.id === "pathway-arbitrage-hypothetical");
    assert.ok(hypArb, "Must emit a separate hypothetical playbook card when unconfirmed aid changes outcome");
    assert.equal(hypArb.certainty, "hypothetical");
    assert.match(hypArb.title, /hypothetical/i);
    assert.match(hypArb.detail, /without confirmed scholarship/i);

    // Markdown export must include Scenario Separation section
    const md = exportComparisonMarkdown(BASE_PROFILE, summary, "USD");
    assert.match(md, /Scenario Separation \(Without Confirmed Scholarship vs\. Hypothetical\)/);
    assert.match(md, /Lowest Baseline Funding Gap \(Without Confirmed Scholarship\)/);
  });

  it("BUG-020: Multiple-Choice 0/1 Knapsack DP finds global optimum (beats greedy counterexample A=$7k/60% vs B=$6k/50% + C=$6k/50%)", () => {
    const items = [
      {
        id: "schol-a",
        name: "Scholarship A (60% waiver)",
        category: "scholarship" as const,
        annualValueUsd: 7_000,
        weeklyHours: 0,
        tuitionWaiverPercent: 60,
        certainty: "hypothetical" as const,
      },
      {
        id: "schol-b",
        name: "Scholarship B (50% waiver)",
        category: "scholarship" as const,
        annualValueUsd: 6_000,
        weeklyHours: 0,
        tuitionWaiverPercent: 50,
        certainty: "hypothetical" as const,
      },
      {
        id: "schol-c",
        name: "Scholarship C (50% waiver)",
        category: "scholarship" as const,
        annualValueUsd: 6_000,
        weeklyHours: 0,
        tuitionWaiverPercent: 50,
        certainty: "hypothetical" as const,
      },
    ];

    // Target gap $12,000: Greedy picks A ($7,000, 60%) and leaves $5,000 gap;
    // Exact DP MUST pick B + C ($12,000, 100%) and close the entire gap!
    const exact12k = optimizeAidKnapsack(items, 20, 12_000);
    const chosenIds12k = exact12k.selectedItems.map((i) => i.id).sort();
    assert.deepEqual(chosenIds12k, ["schol-b", "schol-c"]);
    assert.equal(exact12k.totalAnnualValueUsd, 12_000);
    assert.equal(exact12k.remainingGapUsd, 0);
    assert.equal(exact12k.stopReason, "gap_closed_min_hours");

    // Target gap $15,000 (uncoverable by 0-hour awards alone): Exact DP MUST still maximize to $12,000 (B + C), not $7,000 (A)
    const exact15k = optimizeAidKnapsack(items, 0, 15_000);
    const chosenIds15k = exact15k.selectedItems.map((i) => i.id).sort();
    assert.deepEqual(chosenIds15k, ["schol-b", "schol-c"]);
    assert.equal(exact15k.totalAnnualValueUsd, 12_000);
    assert.equal(exact15k.remainingGapUsd, 3_000);
  });

  it("BUG-022: Single-source CATALOG_METADATA matches live catalogs and README has zero stale/contradictory counts", () => {
    assert.equal(CATALOG_METADATA.totalInstitutions, VERIFIED_INSTITUTIONS.length);
    assert.equal(CATALOG_METADATA.totalScholarships, INSTITUTION_SCHOLARSHIPS.length);
    assert.equal(CATALOG_METADATA.totalCountries, Object.keys(COUNTRY_POLICIES).length);
    assert.equal(
      CATALOG_METADATA.verifiedInstitutions + CATALOG_METADATA.benchmarkInstitutions,
      CATALOG_METADATA.totalInstitutions,
    );

    const readme = fs.readFileSync(path.resolve(process.cwd(), "README.md"), "utf8");
    assert.ok(
      !readme.includes("111 verified universities"),
      "README must not claim all 111 universities are verified",
    );
    assert.ok(
      !readme.includes("116 Verified") && !readme.includes("116 verified") && !readme.includes("116 Scholarships") && !readme.includes("116 international"),
      "README must not contain stale 116 scholarship counts (actual is 117)",
    );
    assert.ok(
      !readme.includes("122 automated tests") && !readme.includes("130/130") && !readme.includes("130 passing"),
      "README must not contain stale 122 or 130 test counts",
    );
    assert.ok(readme.includes(`${CATALOG_METADATA.totalScholarships}`), "README must reflect live scholarship count");
    assert.ok(
      readme.includes(`${CATALOG_METADATA.verifiedInstitutions} \`.edu\`-verified`) &&
        readme.includes(`${CATALOG_METADATA.benchmarkInstitutions} estimated benchmarks`),
      "README must reflect exact verified + benchmark institution split",
    );
    assert.ok(
      readme.includes(`${CATALOG_METADATA.verifiedScholarships}/${CATALOG_METADATA.totalScholarships}`),
      "README must reflect exact claim-verified scholarship ratio",
    );
  });

  it("BUG-023: Apply Optimal Package NEVER reduces Baseline Funding Gap and replaces conflicting primary scholarship cleanly with Undo", () => {
    const utokyoOpt = institutionToCollegeOption(findInstitutionById("utokyo-japan")!);
    const tumOpt = institutionToCollegeOption(findInstitutionById("tum-munich")!);
    const kaistBase = institutionToCollegeOption(findInstitutionById("kaist-korea")!);
    const kaistSchol = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "kaist-intl-full")!;
    const kaistWithFull = applyScholarshipToOption(kaistBase, kaistSchol);

    const beforeSummary = compareOptions([utokyoOpt, tumOpt, kaistWithFull], BASE_PROFILE, {
      includeLivingCosts: false,
    });
    const kaistBefore = beforeSummary.results.find((r) => r.optionId === kaistWithFull.id)!;
    const baselineBefore = kaistBefore.baselineFundingGapUsd!;
    assert.ok(baselineBefore > 0, "KAIST must have positive baseline gap before Apply");

    // Simulate Optimizer selecting GKS ($13,250, 100% primary_tuition_award)
    const gksOpt = optimizeAidKnapsack(
      [
        {
          id: "schol-gks",
          name: "Global Korea Scholarship (GKS)",
          category: "grant",
          annualValueUsd: 13_250,
          weeklyHours: 0,
          exclusiveGroup: "primary_tuition_award",
          tuitionWaiverPercent: 100,
          certainty: "hypothetical",
        },
      ],
      20,
      Math.round(baselineBefore / 4),
    );
    const applied = applyKnapsackPackageToOptions(
      [utokyoOpt, tumOpt, kaistWithFull],
      kaistWithFull.id,
      gksOpt,
      null,
    );
    assert.ok(applied);

    const kaistAfterOpt = applied.options.find((o) => o.id === kaistWithFull.id)!;
    // Must replace KAIST Full instead of stacking GKS + KAIST Full
    assert.equal(kaistAfterOpt.tuitionPercentScholarship, 0);
    assert.equal(kaistAfterOpt.annualMeritScholarship, 0);
    assert.equal(kaistAfterOpt.annualNeedGrant, 13_250);
    assert.equal(kaistAfterOpt.activeScholarshipName, "Global Korea Scholarship (GKS)");

    // Baseline Funding Gap MUST remain strictly invariant (NEVER drop to $0!)
    const afterSummary = compareOptions(applied.options, BASE_PROFILE, {
      includeLivingCosts: false,
    });
    const kaistAfter = afterSummary.results.find((r) => r.optionId === kaistWithFull.id)!;
    assert.equal(kaistAfter.fundingCertainty, "hypothetical");
    assert.equal(
      kaistAfter.baselineFundingGapUsd,
      baselineBefore,
      "Apply Optimal Package MUST NOT reduce Baseline Funding Gap",
    );

    // Undo restores KAIST Full cleanly
    const restored = undoKnapsackPackageFromOptions(applied.options, applied.applied);
    const kaistUndone = restored.find((o) => o.id === kaistWithFull.id)!;
    assert.equal(kaistUndone.annualNeedGrant, 0);
    assert.equal(kaistUndone.tuitionPercentScholarship, 100);
    assert.equal(kaistUndone.activeScholarshipId, "kaist-intl-full");
  });

  it("BUG-024: Optimizer strictly minimizes overshoot for compatible 0%-waiver scholarships (A=$2k, B=$3k, gap=$2k -> ONLY A)", () => {
    const simple = optimizeAidKnapsack(
      [
        { id: "A", name: "Grant A", category: "grant", annualValueUsd: 2_000, weeklyHours: 0, tuitionWaiverPercent: 0 },
        { id: "B", name: "Grant B", category: "grant", annualValueUsd: 3_000, weeklyHours: 0, tuitionWaiverPercent: 0 },
      ],
      20,
      2_000,
    );
    assert.deepEqual(
      simple.selectedItems.map((i) => i.id),
      ["A"],
    );
    assert.equal(simple.totalAnnualValueUsd, 2_000);
    assert.equal(simple.remainingGapUsd, 0);
    assert.equal(simple.stopReason, "gap_closed_min_hours");

    // Harder 3-item exact subset-sum check: A=$2k, B=$3.5k, C=$3k, gap=$5k -> MUST pick A+C ($5k, $0 excess)
    const harder = optimizeAidKnapsack(
      [
        { id: "A", name: "Grant A", category: "grant", annualValueUsd: 2_000, weeklyHours: 0, tuitionWaiverPercent: 0 },
        { id: "B", name: "Grant B", category: "grant", annualValueUsd: 3_500, weeklyHours: 0, tuitionWaiverPercent: 0 },
        { id: "C", name: "Grant C", category: "grant", annualValueUsd: 3_000, weeklyHours: 0, tuitionWaiverPercent: 0 },
      ],
      20,
      5_000,
    );
    assert.deepEqual(
      harder.selectedItems.map((i) => i.id).sort(),
      ["A", "C"],
    );
    assert.equal(harder.totalAnnualValueUsd, 5_000);
    assert.equal(harder.remainingGapUsd, 0);
  });

  it("BUG-027 (Pre-pruning >22 groups with $100k awards): A=$2k, B=$3.5k, C=$3k + 20 x $100k awards -> exact A+C=$5k (exact_bnb)", () => {
    const hugeAwards = Array.from({ length: 20 }, (_, idx) => ({
      id: `huge-${idx + 1}`,
      name: `Huge Award #${idx + 1}`,
      category: "grant" as const,
      annualValueUsd: 100_000,
      weeklyHours: 0,
      tuitionWaiverPercent: 0,
    }));
    const res = optimizeAidKnapsack(
      [
        { id: "A", name: "Grant A", category: "grant", annualValueUsd: 2_000, weeklyHours: 0, tuitionWaiverPercent: 0 },
        { id: "B", name: "Grant B", category: "grant", annualValueUsd: 3_500, weeklyHours: 0, tuitionWaiverPercent: 0 },
        { id: "C", name: "Grant C", category: "grant", annualValueUsd: 3_000, weeklyHours: 0, tuitionWaiverPercent: 0 },
        ...hugeAwards,
      ],
      20,
      5_000,
    );
    assert.deepEqual(
      res.selectedItems.map((i) => i.id).sort(),
      ["A", "C"],
    );
    assert.equal(res.totalAnnualValueUsd, 5_000);
    assert.equal(res.remainingGapUsd, 0);
    assert.equal(res.solverMode, "exact_bnb");
  });

  it("BUG-027 (Multi-Sum DP fallback >22 under-gap groups): A=$2k, B=$3.5k, C=$3k + 22 small grants -> exact A+C=$5k (exact_dp)", () => {
    const smallGrants = Array.from({ length: 22 }, (_, idx) => ({
      id: `small-${idx + 1}`,
      name: `Micro Grant #${idx + 1}`,
      category: "grant" as const,
      annualValueUsd: 11 + idx,
      weeklyHours: 0,
      tuitionWaiverPercent: 0,
    }));
    const res = optimizeAidKnapsack(
      [
        { id: "A", name: "Grant A", category: "grant", annualValueUsd: 2_000, weeklyHours: 0, tuitionWaiverPercent: 0 },
        { id: "B", name: "Grant B", category: "grant", annualValueUsd: 3_500, weeklyHours: 0, tuitionWaiverPercent: 0 },
        { id: "C", name: "Grant C", category: "grant", annualValueUsd: 3_000, weeklyHours: 0, tuitionWaiverPercent: 0 },
        ...smallGrants,
      ],
      20,
      5_000,
    );
    assert.deepEqual(
      res.selectedItems.map((i) => i.id).sort(),
      ["A", "C"],
    );
    assert.equal(res.totalAnnualValueUsd, 5_000);
    assert.equal(res.remainingGapUsd, 0);
    assert.equal(res.solverMode, "exact_dp");
  });

  it("BUG-023 (Multi-school Apply -> Switch -> Undo stress test): zero baseline drift and clean conflict restoration across UTokyo, TUM & KAIST", () => {
    const utokyo = institutionToCollegeOption(findInstitutionById("utokyo-japan")!);
    const tum = institutionToCollegeOption(findInstitutionById("tum-munich")!);
    const kaist = applyScholarshipToOption(
      institutionToCollegeOption(findInstitutionById("kaist-korea")!),
      INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "kaist-intl-full")!,
    );

    const initSummary = compareOptions([utokyo, tum, kaist], BASE_PROFILE, {
      includeLivingCosts: false,
    });
    const baseBySchool = Object.fromEntries(
      initSummary.results.map((r) => [r.optionId, r.baselineFundingGapUsd]),
    );

    // 1) Apply GKS to KAIST (replaces KAIST Full)
    const gksPkg = optimizeAidKnapsack(
      [
        {
          id: "schol-gks",
          name: "Global Korea Scholarship (GKS)",
          category: "grant",
          annualValueUsd: 13_250,
          weeklyHours: 0,
          exclusiveGroup: "primary_tuition_award",
          tuitionWaiverPercent: 100,
        },
      ],
      20,
      5_000,
    );
    const step1 = applyKnapsackPackageToOptions([utokyo, tum, kaist], kaist.id, gksPkg, null)!;
    const sum1 = compareOptions(step1.options, BASE_PROFILE, { includeLivingCosts: false });
    for (const r of sum1.results) {
      assert.equal(r.baselineFundingGapUsd, baseBySchool[r.optionId], `Baseline drifted on ${r.optionId} at step 1`);
    }

    // 2) Switch Optimizer target to TUM (must restore KAIST Full cleanly and apply DAAD to TUM without changing TUM baseline!)
    const daadPkg = optimizeAidKnapsack(
      [
        {
          id: "schol-daad",
          name: "DAAD Scholarship",
          category: "grant",
          annualValueUsd: 6_000,
          weeklyHours: 0,
          exclusiveGroup: "primary_tuition_award",
          tuitionWaiverPercent: 100,
        },
      ],
      20,
      5_000,
    );
    const step2 = applyKnapsackPackageToOptions(step1.options, tum.id, daadPkg, step1.applied)!;
    const kaistAfterSwitch = step2.options.find((o) => o.id === kaist.id)!;
    assert.equal(kaistAfterSwitch.tuitionPercentScholarship, 100);
    assert.equal(kaistAfterSwitch.annualNeedGrant, 0);
    assert.equal(kaistAfterSwitch.activeScholarshipId, "kaist-intl-full");

    const sum2 = compareOptions(step2.options, BASE_PROFILE, { includeLivingCosts: false });
    for (const r of sum2.results) {
      assert.equal(r.baselineFundingGapUsd, baseBySchool[r.optionId], `Baseline drifted on ${r.optionId} at step 2`);
    }

    // 3) Undo final package -> TUM returns to $0 grant & guaranteed baseline
    const undone = undoKnapsackPackageFromOptions(step2.options, step2.applied);
    const tumFinal = undone.find((o) => o.id === tum.id)!;
    assert.equal(tumFinal.annualNeedGrant, 0);
    assert.equal(tumFinal.activeScholarshipId, undefined);
  });

  it("ISSUE-028: baselineTrueNetEconomicCostUsd remains strictly invariant under hypothetical scholarship simulation", () => {
    const kaistBase = institutionToCollegeOption(findInstitutionById("kaist-korea")!);
    const kaistWithHyp = applyScholarshipToOption(
      kaistBase,
      INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "kaist-intl-full")!,
    );

    const baseSim = simulateCollegeOption(kaistBase, BASE_PROFILE, { includeLivingCosts: false });
    const hypSim = simulateCollegeOption(kaistWithHyp, BASE_PROFILE, { includeLivingCosts: false });

    assert.equal(hypSim.fundingCertainty, "hypothetical");
    assert.ok(hypSim.trueNetEconomicCostUsd < baseSim.trueNetEconomicCostUsd);
    assert.equal(
      hypSim.baselineTrueNetEconomicCostUsd,
      baseSim.trueNetEconomicCostUsd,
      "Hypothetical scholarship MUST NOT distort baselineTrueNetEconomicCostUsd",
    );
  });

  it("BUG-018: Optimizer stops immediately with 0 items and 0 work hours when Funding Gap is already $0", () => {
    const kaistOpt = institutionToCollegeOption(findInstitutionById("kaist-korea")!);
    const catalog = buildVerifiedAidCatalog(kaistOpt, INSTITUTION_SCHOLARSHIPS, {
      hourlyWage: 7.48,
      weeksPerYear: 30,
    });

    const zeroGap = optimizeAidKnapsack(catalog, 20, 0);
    assert.equal(zeroGap.selectedItems.length, 0);
    assert.equal(zeroGap.totalAnnualValueUsd, 0);
    assert.equal(zeroGap.totalWeeklyHours, 0);
    assert.equal(zeroGap.stopReason, "already_funded");

    // When a single 0-hour scholarship already closes the entire gap, optimizer adds ZERO part-time work hours
    const smallGap = optimizeAidKnapsack(catalog, 20, 6_000);
    assert.equal(smallGap.totalWeeklyHours, 0, "Should not add unnecessary work hours when 1 scholarship closes the gap");
    assert.equal(smallGap.stopReason, "gap_closed_min_hours");
  });

  it("Wave 2 Data Verification Sprint: zero dead audit keys & >50% verified institutions + >30% claim-verified scholarships", () => {
    const instIds = new Set(VERIFIED_INSTITUTIONS.map((i) => i.id));
    const scholIds = new Set(INSTITUTION_SCHOLARSHIPS.map((s) => s.id));

    for (const auditId of Object.keys(VERIFIED_INSTITUTION_AUDITS)) {
      assert.ok(instIds.has(auditId), `Dead institution audit key: ${auditId}`);
    }
    for (const auditId of Object.keys(VERIFIED_SCHOLARSHIP_AUDITS)) {
      assert.ok(scholIds.has(auditId), `Dead scholarship audit key: ${auditId}`);
    }

    assert.equal(CATALOG_METADATA.verifiedInstitutions, 65);
    assert.equal(CATALOG_METADATA.benchmarkInstitutions, 47);
    assert.ok(CATALOG_METADATA.verifiedInstitutionPercent > 55);
    assert.equal(CATALOG_METADATA.verifiedScholarships, 38);
    assert.equal(CATALOG_METADATA.sourceLinkedScholarships, 79);
    assert.ok(CATALOG_METADATA.verifiedScholarshipPercent > 30);
    assert.equal(
      CATALOG_METADATA.verifiedScholarships + CATALOG_METADATA.sourceLinkedScholarships,
      CATALOG_METADATA.totalScholarships,
    );
  });

  it("Wave 2 Institution Audits: German public €0 tuition separation, Bologna €2,040 cap & Kyoto ¥282,000 admission fee", () => {
    for (const deFreeId of ["rwth-aachen-de", "humboldt-berlin-de", "tu-berlin-de"]) {
      const inst = findInstitutionById(deFreeId)!;
      assert.ok(inst);
      assert.equal(inst.verificationStatus, "verified");
      assert.equal(inst.annualTuitionYears1To2, 0, `${deFreeId} must have €0 tuition`);
      assert.ok((inst.mandatoryAnnualFeesUsd ?? 0) > 500, `${deFreeId} must separate mandatory semester fees`);
    }

    const bologna = findInstitutionById("bologna-it")!;
    assert.equal(bologna.verificationStatus, "verified");
    assert.equal(bologna.nativeTuitionAmount, 2_040);
    assert.ok((bologna.mandatoryAnnualFeesUsd ?? 0) >= 150);

    const kyoto = findInstitutionById("kyoto-jp")!;
    assert.equal(kyoto.verificationStatus, "verified");
    assert.equal(kyoto.nativeTuitionAmount, 535_800);
    assert.ok((kyoto.oneTimeAdmissionFeeUsd ?? 0) >= 1_700, "Kyoto must include ¥282,000 one-time admission fee");
  });

  it("Wave 2 Scholarship Audits: Master's-only gov awards reject undergrads, NL Scholarship is one-time, GKS/RMIT cutoffs verified", () => {
    for (const masterOnlyId of [
      "australia-awards-dfat",
      "manaaki-nz-gov",
      "ireland-goi-ies",
      "finland-helsinki-scholarship",
    ]) {
      const award = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === masterOnlyId)!;
      assert.equal(award.verificationStatus, "verified");
      assert.equal(award.degreeLevel, "master");
      const res = evaluateScholarshipReadiness(award, STRONG_UG_HUNTER);
      assert.equal(res.status, "INELIGIBLE", `Undergrad must be INELIGIBLE for Master's-only ${masterOnlyId}`);
      assert.equal(res.canSimulateHypothetical, false);
    }

    const nl = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "nl-scholarship-netherlands")!;
    assert.equal(nl.verificationStatus, "verified");
    assert.equal(nl.oneTimeUsd, 5_400);
    assert.equal(nl.annualFixedUsd, 0);

    const gks = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "gks-korea-ug")!;
    assert.equal(gks.minGpa4, 2.64);
    assert.equal(gks.minGpaIsOfficialCutoff, true);

    const rmitVc = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "rmit-vn-vc-100")!;
    assert.equal(rmitVc.minGpa4, 3.6);
    assert.equal(rmitVc.minIelts, 6.5);
  });

  it("BUG-030: HUST splits Standard (28–35M), ELITECH Standard (35–45M) & IT-E10 Data Science & AI (64–67M) with direct tuition URL & simulator parity", () => {
    const hustStd = findInstitutionById("hust-standard")!;
    const hustElitech = findInstitutionById("hust-elitech")!;
    const hustAi = findInstitutionById("hust-ai-ds")!;

    assert.ok(hustStd && hustElitech && hustAi);
    for (const h of [hustStd, hustElitech, hustAi]) {
      assert.equal(h.verificationStatus, "verified_range");
      assert.match(
        h.officialSourceUrl,
        /hust\.edu\.vn\/vi\/sinh-vien\/hoc-bong-hoc-phi\/hoc-phi-654580\.html/,
        `${h.id} must link directly to HUST official tuition schedule page`,
      );
      assert.equal(
        h.tuitionStepSchedule?.[0],
        h.annualTuitionYears1To2,
        `${h.id} tuitionStepSchedule[0] must match audited annualTuitionYears1To2`,
      );
    }

    assert.ok(!hustElitech.name.includes("/ AI"), "HUST ELITECH Standard must not conflate IT-E10 AI");
    assert.deepEqual(hustElitech.nativeTuitionRange, { min: 35_000_000, max: 45_000_000 });
    assert.deepEqual(hustAi.nativeTuitionRange, { min: 64_000_000, max: 67_000_000 });
    assert.equal(hustElitech.annualTuitionYears1To2, 1_575);
    assert.equal(hustAi.annualTuitionYears1To2, 2_579);

    // Financial Simulator must reflect distinct 4-year total tuition: Standard < ELITECH < DS & AI (+63.7%)
    const simStd = simulateCollegeOption(institutionToCollegeOption(hustStd), BASE_PROFILE, { includeLivingCosts: false });
    const simElitech = simulateCollegeOption(institutionToCollegeOption(hustElitech), BASE_PROFILE, { includeLivingCosts: false });
    const simAi = simulateCollegeOption(institutionToCollegeOption(hustAi), BASE_PROFILE, { includeLivingCosts: false });
    assert.ok(simStd.totalTuitionFeesUsd < simElitech.totalTuitionFeesUsd);
    assert.ok(simElitech.totalTuitionFeesUsd * 1.55 < simAi.totalTuitionFeesUsd);

    // HUST DS & AI must have mapped scholarships
    const aiSchols = getScholarshipsForInstitution("hust-ai-ds", "VN");
    assert.ok(aiSchols.some((s) => s.id === "vn-kkht-top"));
  });

  it("BUG-030 Global Parity Invariant: ZERO drift between tuitionStepSchedule[0] and audited annualTuitionYears1To2 across all 112 institutions", () => {
    for (const inst of VERIFIED_INSTITUTIONS) {
      if (inst.tuitionStepSchedule && inst.tuitionStepSchedule.length > 0) {
        assert.equal(
          inst.tuitionStepSchedule[0],
          inst.annualTuitionYears1To2,
          `Simulator drift detected on ${inst.id}: step0=${inst.tuitionStepSchedule[0]} vs annualTuitionYears1To2=${inst.annualTuitionYears1To2}`,
        );
      }
    }
  });

  it("BUG-031: HUST Standard, ELITECH, and IT-E10 achieve exact Y1 tuition & 4.0-yr/8-sem parity at standard 16.5 cr/sem load", () => {
    for (const id of ["hust-standard", "hust-elitech", "hust-ai-ds"]) {
      const inst = findInstitutionById(id)!;
      assert.ok(inst, `Missing ${id}`);
      const opt = institutionToCollegeOption(inst);
      const sim = simulateCollegeOption(opt, BASE_PROFILE, {
        creditsPerSemesterOverride: 16.5,
        includeLivingCosts: false,
      });

      assert.equal(sim.publishedAnnualTuitionY1Usd, inst.annualTuitionYears1To2);
      assert.ok(
        Math.abs((sim.simulatedAnnualTuitionY1Usd ?? 0) - (sim.publishedAnnualTuitionY1Usd ?? 0)) <= 1,
        `${id} at 16.5 cr/sem: simulated Y1 ($${sim.simulatedAnnualTuitionY1Usd}) must match published Y1 ($${sim.publishedAnnualTuitionY1Usd}) within $1`,
      );
      assert.equal(sim.years[0].tuition, sim.simulatedAnnualTuitionY1Usd);
      assert.equal(sim.standardDurationYears, 4);
      assert.equal(sim.standardSemesters, 8);
      assert.equal(sim.calendarYearsToGraduate, 4);
      assert.equal(sim.semestersToGraduate, 8);
      assert.equal(sim.studySemestersCount, 8);
      assert.equal(sim.standardCreditsPerSemester, 16.5);
      assert.equal(sim.simulatedCreditsPerSemester, 16.5);
    }
  });

  it("BUG-031 & BUG-032: HUST IT-E10 at default 15 cr/sem exposes Published vs Simulated Y1 tuition and Standard vs Projected completion end-to-end", () => {
    const hustAi = findInstitutionById("hust-ai-ds")!;
    const opt = institutionToCollegeOption(hustAi);
    const sim = simulateCollegeOption(opt, BASE_PROFILE, { includeLivingCosts: false });

    assert.equal(sim.publishedAnnualTuitionY1Usd, 2_579);
    assert.ok(
      (sim.simulatedAnnualTuitionY1Usd ?? 0) < (sim.publishedAnnualTuitionY1Usd ?? 0),
      "At 15 cr/sem (< 16.5 standard), simulated Y1 tuition must be strictly below published Y1 tuition",
    );
    // Exact credit-pacing formula parity: 2579 * (15 / 16.5) = 2344.55
    const expectedPacedY1 = (2_579 * 15) / 16.5;
    assert.ok(
      Math.abs((sim.simulatedAnnualTuitionY1Usd ?? 0) - expectedPacedY1) <= 1,
      `Expected simulated Y1 ~$${expectedPacedY1.toFixed(2)}, got $${sim.simulatedAnnualTuitionY1Usd}`,
    );
    assert.equal(sim.standardDurationYears, 4);
    assert.equal(sim.standardSemesters, 8);
    assert.equal(sim.calendarYearsToGraduate, 4.5);
    assert.equal(sim.semestersToGraduate, 9);
    assert.equal(sim.standardCreditsPerSemester, 16.5);
    assert.equal(sim.simulatedCreditsPerSemester, 15);

    // Propagated cleanly to ComparisonMatrix analytics
    const matrix = buildMatrixAnalytics(
      [opt],
      [sim],
      VERIFIED_INSTITUTIONS,
      INSTITUTION_SCHOLARSHIPS,
      STRONG_UG_HUNTER,
    );
    assert.equal(matrix.columns.length, 1);
    const col = matrix.columns[0];
    assert.equal(col.publishedAnnualTuitionY1Usd, 2_579);
    assert.equal(col.simulatedAnnualTuitionY1Usd, Math.round(sim.simulatedAnnualTuitionY1Usd!));
    assert.equal(col.hasCreditPaceTuitionDelta, true);
    assert.equal(col.standardDurationYears, 4);
    assert.equal(col.standardSemesters, 8);
    assert.equal(col.semestersToGraduate, 9);
    assert.equal(col.standardCreditsPerSemester, 16.5);
    assert.equal(col.simulatedCreditsPerSemester, 15);
    assert.equal(col.hasDurationPaceDelta, true);
  });

  it("BUG-031 Global per_credit Parity & BUG-032 3-Yr/3.5-Yr Standard Duration: exact parity across every per_credit track", () => {
    const perCreditInsts = VERIFIED_INSTITUTIONS.filter((i) => i.billingModel === "per_credit");
    assert.ok(perCreditInsts.length >= 10);
    for (const inst of perCreditInsts) {
      const opt = institutionToCollegeOption(inst);
      const probe = simulateCollegeOption(opt, BASE_PROFILE, { includeLivingCosts: false });
      const atStandard = simulateCollegeOption(opt, BASE_PROFILE, {
        creditsPerSemesterOverride: probe.standardCreditsPerSemester,
        includeLivingCosts: false,
      });
      assert.ok(
        Math.abs((atStandard.simulatedAnnualTuitionY1Usd ?? 0) - inst.annualTuitionYears1To2) <= 1,
        `${inst.id} @ ${probe.standardCreditsPerSemester} cr/sem drifted: sim=${atStandard.simulatedAnnualTuitionY1Usd} vs pub=${inst.annualTuitionYears1To2}`,
      );
      assert.equal(atStandard.calendarYearsToGraduate, atStandard.standardDurationYears);
      assert.equal(atStandard.semestersToGraduate, atStandard.standardSemesters);
    }

    // 3-yr track (TUM, 90 cr) and 3.5-yr track (WUT Warsaw Tech, 105 cr)
    const tumSim = simulateCollegeOption(
      institutionToCollegeOption(findInstitutionById("tum-munich")!),
      BASE_PROFILE,
      { includeLivingCosts: false },
    );
    assert.equal(tumSim.standardDurationYears, 3);
    assert.equal(tumSim.standardSemesters, 6);
    assert.equal(tumSim.standardCreditsPerSemester, 15);
    assert.equal(tumSim.calendarYearsToGraduate, 3);
    assert.equal(tumSim.semestersToGraduate, 6);

    const wutSim = simulateCollegeOption(
      institutionToCollegeOption(findInstitutionById("wut-warsaw-pl")!),
      BASE_PROFILE,
      { includeLivingCosts: false },
    );
    assert.equal(wutSim.standardDurationYears, 3.5);
    assert.equal(wutSim.standardSemesters, 7);
    assert.equal(wutSim.standardCreditsPerSemester, 15);
    assert.equal(wutSim.calendarYearsToGraduate, 3.5);
    assert.equal(wutSim.semestersToGraduate, 7);
  });

  it("BUG-033 Metadata Distinction: distinguishes 112 catalog program entries from 104 distinct universities and bumps DATASET_VERSION to 2026-12-29.v7", () => {
    assert.equal(DATASET_VERSION, "2026-12-29.v7");
    assert.equal(CATALOG_METADATA.datasetVersion, "2026-12-29.v7");
    assert.equal(CATALOG_METADATA.totalInstitutions, 112);
    assert.equal(CATALOG_METADATA.totalPrograms, 112);
    assert.equal(CATALOG_METADATA.distinctUniversities, 104);
    assert.ok(CATALOG_METADATA.distinctUniversities < CATALOG_METADATA.totalPrograms);
  });

  it("BUG-034 Global Funding Accounting Invariant: holds exact Applied + Aid + Gap === GrossCost and Applied + Surplus === Available across ALL 112 programs at $0, $5k, and $25k", () => {
    assert.equal(VERIFIED_INSTITUTIONS.length, 112);
    for (const annualFamilyContribution of [0, 5_000, 25_000]) {
      const testProfile: StudentProfile = {
        ...BASE_PROFILE,
        annualFamilyContribution,
      };
      for (const includeLivingCosts of [false, true]) {
        for (const inst of VERIFIED_INSTITUTIONS) {
          const opt = institutionToCollegeOption(inst);
          const sim = simulateCollegeOption(opt, testProfile, { includeLivingCosts });
          const aidApplied = sim.totalAidAppliedUsd!;
          const availableSelf = sim.availableSelfFundingUsd!;
          const appliedSelf = sim.appliedSelfFundingUsd!;
          const surplus = sim.surplusFundingUsd!;

          assert.equal(typeof aidApplied, "number");
          assert.equal(typeof availableSelf, "number");
          assert.equal(typeof appliedSelf, "number");
          assert.equal(typeof surplus, "number");

          assert.ok(
            Math.abs(aidApplied + appliedSelf + sim.totalFundingGapUsd - sim.totalGrossCost) <= 2,
            `BUG-034 identity failed on ${inst.id} (fam=$${annualFamilyContribution}, living=${includeLivingCosts}): aid(${aidApplied}) + applied(${appliedSelf}) + gap(${sim.totalFundingGapUsd}) !== gross(${sim.totalGrossCost})`,
          );
          assert.ok(
            appliedSelf <= sim.totalGrossCost + 1,
            `BUG-034 appliedSelf (${appliedSelf}) exceeded totalGrossCost (${sim.totalGrossCost}) on ${inst.id}`,
          );
          assert.ok(
            surplus >= 0,
            `BUG-034 negative surplus (${surplus}) on ${inst.id}`,
          );
          assert.ok(
            Math.abs(appliedSelf + surplus - availableSelf) <= 2,
            `BUG-034 conservation failed on ${inst.id}: applied(${appliedSelf}) + surplus(${surplus}) !== available(${availableSelf})`,
          );
        }
      }
    }
  });

  it("BUG-034 HUST Standard Surplus Case: separates Applied Self-Funding === Total Cost from Unused Budget Surplus across Simulation, Markdown, and CSV exports", () => {
    const hustStd = findInstitutionById("hust-standard")!;
    const opt = institutionToCollegeOption(hustStd);
    const surplusProfile: StudentProfile = {
      ...BASE_PROFILE,
      region: "VN",
      annualFamilyContribution: 2_360, // $10,620 available over 4.5 yrs vs ~$5,622 tuition
    };
    const summary = compareOptions([opt], surplusProfile, { includeLivingCosts: false });
    const sim = summary.results[0];

    assert.equal(sim.totalAid, 0);
    assert.equal(sim.totalAidAppliedUsd, 0);
    assert.equal(sim.totalFundingGapUsd, 0);
    assert.equal(sim.appliedSelfFundingUsd, sim.totalGrossCost);
    assert.ok((sim.availableSelfFundingUsd ?? 0) > sim.totalGrossCost);
    assert.ok((sim.surplusFundingUsd ?? 0) > 0);
    assert.ok(
      Math.abs((sim.appliedSelfFundingUsd! + sim.surplusFundingUsd!) - sim.availableSelfFundingUsd!) <= 0.01,
    );

    // Markdown export must distinguish Applied Self-Funding from Unused Surplus
    const md = exportComparisonMarkdown(surplusProfile, summary, "USD");
    assert.match(md, /## Funding Breakdown \(Applied vs\. Surplus\)/);
    assert.match(md, /Self-Funded Applied/);
    assert.match(md, /Unused Surplus:/);

    // CSV export must never report total_family_paid exceeding total_gross_cost
    const csv = exportComparisonCsv(summary, "USD");
    const dataCols = csv.trimEnd().split("\n")[1].split(",");
    const csvGross = Number(dataCols[3]);
    const csvFamilyPaid = Number(dataCols[6]);
    assert.ok(
      csvFamilyPaid <= csvGross + 0.01,
      `CSV total_family_paid (${csvFamilyPaid}) must not exceed total_gross_cost (${csvGross})`,
    );
  });

  it("BUG-035 Year-5 Schedule Parity: ComparisonMatrix annualTuitionSchedule exposes ALL simulated years dynamically (3-yr, 4-yr, and 4.5-yr Year 5+)", () => {
    const hustAi = findInstitutionById("hust-ai-ds")!;
    const opt = institutionToCollegeOption(hustAi);

    for (const crPerSem of [15, 16]) {
      const sim = simulateCollegeOption(opt, BASE_PROFILE, {
        creditsPerSemesterOverride: crPerSem,
        includeLivingCosts: false,
      });
      const matrix = buildMatrixAnalytics(
        [opt],
        [sim],
        VERIFIED_INSTITUTIONS,
        INSTITUTION_SCHOLARSHIPS,
        STRONG_UG_HUNTER,
      );
      const col = matrix.columns[0];
      assert.equal(col.annualTuitionSchedule.length, 5, `HUST IT-E10 @ ${crPerSem} cr/sem must expose all 5 years`);
      assert.equal(col.annualTuitionSchedule[4].year, 5);
      assert.ok(col.annualTuitionSchedule[4].tuitionUsd > 0, `Year 5 tuition must be > 0 at ${crPerSem} cr/sem`);
      assert.equal(col.annualTuitionSchedule[4].semestersCount, 1);
      const scheduleSum = col.annualTuitionSchedule.reduce((s, e) => s + e.tuitionUsd, 0);
      assert.ok(
        Math.abs(scheduleSum - sim.totalTuitionFeesUsd) <= 1,
        `Schedule sum ($${scheduleSum}) must match totalTuitionFeesUsd ($${sim.totalTuitionFeesUsd}) within $1 at ${crPerSem} cr/sem`,
      );
    }

    // Verify 3-yr (TUM) and 4-yr (UTokyo) dynamic schedule parity as well
    const tumOpt = institutionToCollegeOption(findInstitutionById("tum-munich")!);
    const utokyoOpt = institutionToCollegeOption(findInstitutionById("utokyo-japan")!);
    const tumSim = simulateCollegeOption(tumOpt, BASE_PROFILE, { includeLivingCosts: false });
    const utokyoSim = simulateCollegeOption(utokyoOpt, BASE_PROFILE, { includeLivingCosts: false });
    const mixedMatrix = buildMatrixAnalytics(
      [tumOpt, utokyoOpt],
      [tumSim, utokyoSim],
      VERIFIED_INSTITUTIONS,
      INSTITUTION_SCHOLARSHIPS,
      STRONG_UG_HUNTER,
    );
    assert.equal(mixedMatrix.columns[0].annualTuitionSchedule.length, 3);
    assert.equal(mixedMatrix.columns[1].annualTuitionSchedule.length, 4);
  });

  it("BUG-037 CSV Co-op Earnings Parity: exportComparisonCsv preserves exact aid + work(incl. co-op) + family + gap === grossCost across Co-op schools and all 112 programs", () => {
    const coopIds = ["northeastern-coop", "waterloo-coop", "fpt-university", "fpt-danang"];
    const coopOpts = coopIds.map((id) => {
      const inst = findInstitutionById(id)!;
      assert.ok(inst, `Missing Co-op institution ${id}`);
      return institutionToCollegeOption(inst);
    });

    const zeroFamProfile: StudentProfile = {
      ...BASE_PROFILE,
      annualFamilyContribution: 0,
      workHoursPerWeek: 10,
      hourlyWage: 12,
      weeksPerYear: 12,
    };

    const coopSummary = compareOptions(coopOpts, zeroFamProfile, { includeLivingCosts: true });
    const coopCsv = exportComparisonCsv(coopSummary, "USD");
    const coopRows = coopCsv.trimEnd().split("\n").slice(1);
    assert.equal(coopRows.length, coopIds.length);

    for (let i = 0; i < coopRows.length; i++) {
      const cols = coopRows[i].split(",");
      const gross = Number(cols[3]);
      const aid = Number(cols[4]);
      const work = Number(cols[5]);
      const family = Number(cols[6]);
      const gap = Number(cols[7]);
      const sim = coopSummary.results[i];
      assert.ok(
        Math.abs(aid + work + family + gap - gross) <= 1,
        `BUG-037 CSV mismatch on ${sim.optionId}: aid(${aid}) + work(${work}) + family(${family}) + gap(${gap}) !== gross(${gross})`,
      );
      if (sim.totalCoopEarningsUsd > 0) {
        assert.ok(
          work >= sim.totalCoopEarningsUsd || work + family >= sim.appliedSelfFundingUsd! - 0.01,
          `BUG-037 CSV dropped co-op earnings on ${sim.optionId}: work=${work}, coop=${sim.totalCoopEarningsUsd}`,
        );
      }
    }

    // Verify CSV accounting identity across ALL 112 programs at $0 and $25,000 family contribution
    for (const fam of [0, 25_000]) {
      const allOpts = VERIFIED_INSTITUTIONS.map((inst) => institutionToCollegeOption(inst));
      const summary = compareOptions(
        allOpts,
        { ...BASE_PROFILE, annualFamilyContribution: fam },
        { includeLivingCosts: true },
      );
      const csv = exportComparisonCsv(summary, "USD");
      const lines = csv.trimEnd().split("\n").slice(1);
      assert.equal(lines.length, VERIFIED_INSTITUTIONS.length);
      for (const line of lines) {
        // Parse from end to safely handle commas inside quoted option_name
        const parts = line.split(",");
        const n = parts.length;
        const gross = Number(parts[n - 11]);
        const aid = Number(parts[n - 10]);
        const work = Number(parts[n - 9]);
        const family = Number(parts[n - 8]);
        const gap = Number(parts[n - 7]);
        assert.ok(
          Math.abs(aid + work + family + gap - gross) <= 1,
          `BUG-037 global CSV mismatch (fam=$${fam}): ${line}`,
        );
        assert.ok(
          work + family <= gross + 1,
          `BUG-037 CSV self-funded (${work + family}) exceeded gross (${gross}): ${line}`,
        );
      }
    }
  });
});
