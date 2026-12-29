import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { VERIFIED_INSTITUTIONS, getInstitutionMajors, institutionToCollegeOption } from "../src/core/institutions";
import {
  INSTITUTION_SCHOLARSHIPS,
  SCHOLARSHIP_HUNTING_PLAYBOOK,
  applyScholarshipToOption,
  clearScholarshipFromOption,
  computeProfileUpgradeImpacts,
  evaluateScholarshipReadiness,
  getScholarshipContinent,
  getScholarshipCountry,
  getScholarshipType,
  getScholarshipsForInstitution,
} from "../src/core/scholarships";
import { compareOptions } from "../src/core/finance";
import { STUDENT_PRESETS } from "../src/core/presets";
import { CONTINENT_CODES, MAJOR_FIELD_CODES, REGION_TO_CONTINENT, type RegionCode, type StudentHunterProfile } from "../src/core/types";

describe("v3 global 6-continent catalog (105+ schools) & typed scholarships (110+)", () => {
  it("covers all 6 continents, 34+ countries (incl. NO, EE, DE>=6, FI>=4, NL>=5, UK>=5, FR>=3) and 5 VN cities with majors", () => {
    const regions = new Set<RegionCode>(VERIFIED_INSTITUTIONS.map((i) => i.region));
    assert.ok(regions.size >= 34, `Expected >=34 countries in catalog, got ${regions.size}`);
    for (const r of ["VN", "US", "CA", "AU", "SG", "DE", "JP", "KR", "UK", "FR", "NL", "FI", "SE", "CH", "IT", "NO", "EE"] as RegionCode[]) {
      assert.ok(regions.has(r), `Missing region ${r}`);
    }

    const instContinents = new Set(VERIFIED_INSTITUTIONS.map((i) => REGION_TO_CONTINENT[i.region]));
    for (const c of CONTINENT_CODES) {
      assert.ok(instContinents.has(c), `Missing continent ${c} in university catalog`);
    }

    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "NO").length >= 2, "Expected >=2 Norwegian universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "EE").length >= 2, "Expected >=2 Estonian universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "DE").length >= 6, "Expected >=6 German universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "FI").length >= 4, "Expected >=4 Finnish universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "NL").length >= 5, "Expected >=5 Dutch universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "UK").length >= 5, "Expected >=5 UK universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "FR").length >= 3, "Expected >=3 French universities");

    const vnCities = new Set(
      VERIFIED_INSTITUTIONS.filter((i) => i.region === "VN").map((i) => i.cityOrProvince),
    );
    for (const city of ["Hà Nội", "TP.HCM", "Đà Nẵng", "Huế", "Cần Thơ"]) {
      assert.ok(vnCities.has(city), `Missing Vietnam city ${city}`);
    }
    assert.ok(VERIFIED_INSTITUTIONS.length >= 100, `Expected >=100 verified universities, got ${VERIFIED_INSTITUTIONS.length}`);

    const validMajors = new Set(MAJOR_FIELD_CODES);
    for (const inst of VERIFIED_INSTITUTIONS) {
      assert.ok(inst.majors && inst.majors.length >= 1, `Missing majors on ${inst.id}`);
      const resolved = getInstitutionMajors(inst);
      assert.ok(resolved.length >= 1, `getInstitutionMajors empty for ${inst.id}`);
      for (const m of inst.majors) {
        assert.ok(validMajors.has(m), `Invalid major ${m} on ${inst.id}`);
      }
    }
  });

  it("maps at least one verified typed HTTPS scholarship with hunting tips to EVERY institution", () => {
    assert.ok(INSTITUTION_SCHOLARSHIPS.length >= 105, `Expected >=105 scholarships, got ${INSTITUTION_SCHOLARSHIPS.length}`);
    assert.equal(SCHOLARSHIP_HUNTING_PLAYBOOK.length, 5);
    const validTypes = new Set(["merit", "need_based", "government", "tuition_waiver", "corporate"]);
    for (const inst of VERIFIED_INSTITUTIONS) {
      const list = getScholarshipsForInstitution(inst.id, inst.region);
      assert.ok(list.length >= 1, `No scholarship mapped for ${inst.id}`);
      for (const s of list) {
        assert.match(s.officialUrl, /^https:\/\//);
        assert.ok(s.huntingTips.length >= 1);
        assert.ok(validTypes.has(getScholarshipType(s)), `Invalid scholarship type on ${s.id}`);
      }
    }
  });

  it("evaluates scholarship readiness tiers (strong_match, stretch, gap) accurately", () => {
    const uscTrustee = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "usc-trustee-100")!;
    const fulbrightNeed = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "fulbright-vn-need-80")!;
    const rmitCurrent = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "rmit-vn-current-academic")!;

    const starApplicant: StudentHunterProfile = {
      gpaScale4: 3.92,
      ieltsScore: 8.0,
      studentStage: "incoming",
      hasResearchOrOlympiad: true,
      hasCommunityLeadership: true,
      needsFinancialAid: false,
      hasAdmissionOffer: true,
    };
    // USC Trustee is claim-verified with external Nov 1 committee interview gate -> MANUAL_REVIEW_REQUIRED (stretch), zero blocking profile gaps
    const uscRes = evaluateScholarshipReadiness(uscTrustee, starApplicant);
    assert.equal(uscRes.status, "MANUAL_REVIEW_REQUIRED");
    assert.equal(uscRes.tier, "stretch");
    assert.equal(uscRes.canSimulateHypothetical, true);
    assert.equal(uscRes.gaps.length, 0);
    assert.equal(uscRes.blockingReasons.length, 0);

    // Enrolled GPA-only cutoff award returns strong_match / ELIGIBLE when all criteria met
    const strongRes = evaluateScholarshipReadiness(rmitCurrent, {
      ...starApplicant,
      studentStage: "current",
    });
    assert.equal(strongRes.status, "ELIGIBLE");
    assert.equal(strongRes.tier, "strong_match");
    assert.equal(strongRes.gaps.length, 0);

    const noNeedRes = evaluateScholarshipReadiness(fulbrightNeed, starApplicant);
    assert.notEqual(noNeedRes.tier, "strong_match");
    assert.ok(noNeedRes.gaps.some((g) => g.toLowerCase().includes("financial need")));

    const lowerApplicant: StudentHunterProfile = {
      gpaScale4: 2.8,
      ieltsScore: 5.5,
      studentStage: "incoming",
      hasResearchOrOlympiad: false,
      hasCommunityLeadership: false,
      needsFinancialAid: false,
      hasAdmissionOffer: false,
    };
    const gapRes = evaluateScholarshipReadiness(uscTrustee, lowerApplicant);
    assert.equal(gapRes.tier, "gap");
    assert.ok(gapRes.gaps.length >= 2);
    assert.ok(gapRes.blockingReasons.length >= 2);
    assert.ok(gapRes.unverifiedRequirements.length >= 1);
  });

  it("applies and clears scholarships cleanly and propagates NUS bond warnings", () => {
    const nusInst = VERIFIED_INSTITUTIONS.find((i) => i.id === "nus-singapore")!;
    const nusAward = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "nus-intl-ug-100")!;
    const baseOpt = institutionToCollegeOption(nusInst, "test-nus");
    const withAward = applyScholarshipToOption(baseOpt, nusAward);

    assert.equal(withAward.activeScholarshipId, "nus-intl-ug-100");
    assert.equal(withAward.tuitionPercentScholarship, 100);
    assert.ok(withAward.bondWarning?.includes("3-year"));

    const cleared = clearScholarshipFromOption(withAward);
    assert.equal(cleared.activeScholarshipId, undefined);
    assert.equal(cleared.tuitionPercentScholarship, 0);
    assert.equal(cleared.annualMeritScholarship, 0);
  });

  it("models 3-year degrees (Melbourne/TUM 90 cr) alongside 4-year degrees (120 cr) in the same comparison", () => {
    const preset = STUDENT_PRESETS.find((p) => p.id === "accelerated-vs-retake")!;
    assert.ok(preset);
    const summary = compareOptions(preset.options, preset.profile);
    const melb = summary.results.find((r) => r.institutionId === "unimelb-au")!;
    const tum = summary.results.find((r) => r.institutionId === "tum-munich")!;
    const waterloo = summary.results.find((r) => r.institutionId === "waterloo-coop")!;

    assert.equal(melb.calendarYearsToGraduate, 3);
    assert.equal(tum.calendarYearsToGraduate, 3);
    assert.ok(waterloo.calendarYearsToGraduate >= 4);
  });

  it("blocks ineligible scholarships strictly (incoming vs current stage, GPA, IELTS, financial need)", () => {
    const rmitCurrent = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "rmit-vn-current-academic")!;
    const fpt100 = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "fpt-nguyen-van-dao-100")!;
    const fulbrightNeed = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "fulbright-vn-need-80")!;

    const incomingAverage: StudentHunterProfile = {
      gpaScale4: 3.5,
      ieltsScore: 6.5,
      studentStage: "incoming",
      hasResearchOrOlympiad: false,
      hasCommunityLeadership: false,
      needsFinancialAid: false,
    };

    const rmitRes = evaluateScholarshipReadiness(rmitCurrent, incomingAverage);
    assert.equal(rmitRes.eligible, false);
    assert.equal(rmitRes.totalCriteria, 2);
    assert.equal(rmitRes.metCount, 1);
    assert.ok(rmitRes.blockingReasons.some((r) => r.toLowerCase().includes("currently enrolled")));

    const needRes = evaluateScholarshipReadiness(fulbrightNeed, incomingAverage);
    assert.equal(needRes.eligible, false);
    assert.ok(needRes.blockingReasons.some((r) => r.toLowerCase().includes("financial need")));

    // FPT Nguyen Van Dao does not require IELTS 6.5 (only Olympiad/portfolio + leadership); holistic interview -> MANUAL_REVIEW_REQUIRED (0 profile blockers, simulatable)
    const fptQualified: StudentHunterProfile = {
      gpaScale4: 3.7,
      ieltsScore: 5.5,
      studentStage: "incoming",
      hasResearchOrOlympiad: true,
      hasCommunityLeadership: true,
      needsFinancialAid: false,
    };
    const fptRes = evaluateScholarshipReadiness(fpt100, fptQualified);
    assert.equal(fptRes.status, "MANUAL_REVIEW_REQUIRED");
    assert.equal(fptRes.canSimulateHypothetical, true);
    assert.equal(fptRes.blockingReasons.length, 0);

    // Enrolled student qualifies for RMIT Academic Achievement when GPA >= 3.4
    const rmitCurrentRes = evaluateScholarshipReadiness(rmitCurrent, {
      ...incomingAverage,
      studentStage: "current",
      gpaScale4: 3.5,
    });
    assert.equal(rmitCurrentRes.eligible, true);
  });

  it("starts all 5 presets at honest published sticker price with zero pre-applied scholarships", () => {
    for (const preset of STUDENT_PRESETS) {
      for (const opt of preset.options) {
        assert.equal(opt.activeScholarshipId, undefined, `${preset.id}/${opt.id} has pre-applied scholarship`);
        assert.equal(opt.tuitionPercentScholarship ?? 0, 0, `${preset.id}/${opt.id} has pre-baked % waiver`);
        assert.equal(opt.annualMeritScholarship, 0, `${preset.id}/${opt.id} has pre-baked merit`);
      }
    }
  });

  it("models multi-year tuition step schedules and per-course billing (RMIT 24 courses / 3 yrs)", () => {
    const preset = STUDENT_PRESETS.find((p) => p.id === "vn-tech-pathways")!;
    const summary = compareOptions(preset.options, preset.profile);
    const rmit = summary.results.find((r) => r.institutionId === "rmit-vietnam")!;
    assert.equal(rmit.billingModel, "per_course");
    assert.equal(rmit.calendarYearsToGraduate, 3);
    assert.ok(rmit.years[2].tuition > rmit.years[0].tuition, "RMIT tuition should rise from Year 1 to Year 3");

    const vn3 = STUDENT_PRESETS.find((p) => p.id === "vn-3-mien")!;
    const vn3Summary = compareOptions(vn3.options, vn3.profile);
    const hust = vn3Summary.results.find((r) => r.institutionId === "hust-standard")!;
    assert.equal(hust.billingModel, "per_credit");
    assert.ok(hust.years[3].tuition > hust.years[0].tuition, "HUST tuition should rise across years");
  });

  it("covers all 6 inhabited continents and Western/Northern/Southern/Central Europe (incl. NO & EE) with 105+ verified HTTPS scholarships", () => {
    assert.ok(INSTITUTION_SCHOLARSHIPS.length >= 105, `Expected >=105 scholarships, got ${INSTITUTION_SCHOLARSHIPS.length}`);
    const continents = new Set(INSTITUTION_SCHOLARSHIPS.map((s) => getScholarshipContinent(s)));
    for (const c of CONTINENT_CODES) {
      assert.ok(continents.has(c), `Missing continent ${c}`);
    }
    const countries = new Set(INSTITUTION_SCHOLARSHIPS.map((s) => getScholarshipCountry(s)));
    assert.ok(countries.size >= 34, `Expected >=34 countries, got ${countries.size}`);
    for (const euCountry of ["UK", "FR", "DE", "NL", "BE", "IE", "CH", "AT", "IT", "ES", "SE", "FI", "DK", "HU", "PL", "NO", "EE"] as const) {
      assert.ok(countries.has(euCountry), `Missing European country ${euCountry}`);
    }
    for (const s of INSTITUTION_SCHOLARSHIPS) {
      assert.match(s.officialUrl, /^https:\/\//, `Non-HTTPS URL on ${s.id}: ${s.officialUrl}`);
      assert.ok(s.huntingTips.length >= 1, `Missing hunting tips on ${s.id}`);
    }
  });

  it("aligns 4-state eligibility status and readiness tier strictly across all scholarships", () => {
    const defaultHunter: StudentHunterProfile = {
      gpaScale4: 3.5,
      ieltsScore: 6.5,
      studentStage: "incoming",
      hasResearchOrOlympiad: false,
      hasCommunityLeadership: false,
      needsFinancialAid: false,
    };
    for (const s of INSTITUTION_SCHOLARSHIPS) {
      const m = evaluateScholarshipReadiness(s, defaultHunter);
      if (m.status === "ELIGIBLE") {
        assert.equal(m.eligible, true, `${s.id}: ELIGIBLE must have eligible=true`);
        assert.equal(m.blockingReasons.length, 0, `${s.id}: ELIGIBLE must have 0 blockingReasons`);
        assert.equal(m.unverifiedRequirements.length, 0, `${s.id}: ELIGIBLE must have 0 unverifiedRequirements`);
        assert.equal(m.tier, "strong_match", `${s.id}: ELIGIBLE must be strong_match`);
      } else if (m.status === "MANUAL_REVIEW_REQUIRED" || m.status === "INSUFFICIENT_INFORMATION") {
        assert.equal(m.eligible, false, `${s.id}: ${m.status} must NOT set eligible=true`);
        assert.equal(m.blockingReasons.length, 0, `${s.id}: ${m.status} must have 0 blockingReasons`);
        assert.ok(m.unverifiedRequirements.length > 0, `${s.id}: ${m.status} must explain unverifiedRequirements`);
        assert.equal(m.tier, "stretch", `${s.id}: ${m.status} must map to stretch tier`);
      } else {
        assert.equal(m.status, "INELIGIBLE");
        assert.equal(m.eligible, false, `${s.id}: INELIGIBLE must have eligible=false`);
        assert.ok(m.blockingReasons.length >= 1, `${s.id}: INELIGIBLE must have >=1 blockingReason`);
        const expectedTier = m.blockingReasons.length === 1 ? "stretch" : "gap";
        assert.equal(
          m.tier,
          expectedTier,
          `Tier mismatch on ${s.id}: blockingReasons=${m.blockingReasons.length}, got ${m.tier}, expected ${expectedTier}`,
        );
      }
    }
  });

  it("does not leak bondWarning, renewalGpa, or maxSemesters when clearing or swapping scholarships", () => {
    const melbInst = VERIFIED_INSTITUTIONS.find((i) => i.id === "unimelb-au")!;
    const dfatAward = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "australia-awards-dfat")!;
    const melbMerit = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "unimelb-intl-50")!;
    const delftInst = VERIFIED_INSTITUTIONS.find((i) => i.id === "tu-delft-nl")!;
    const nlAward = INSTITUTION_SCHOLARSHIPS.find((s) => s.id === "nl-scholarship-netherlands")!;

    const baseMelb = institutionToCollegeOption(melbInst, "test-melb");
    const withDfat = applyScholarshipToOption(baseMelb, dfatAward);
    assert.ok(withDfat.bondWarning, "DFAT should attach a bond warning");

    // Swapping to an unbonded award must NOT keep DFAT's bond warning
    const swapped = applyScholarshipToOption(withDfat, melbMerit);
    assert.equal(swapped.bondWarning, melbInst.bondWarning);

    // Clearing must restore original institution fields cleanly
    const clearedMelb = clearScholarshipFromOption(withDfat);
    assert.equal(clearedMelb.bondWarning, melbInst.bondWarning);
    assert.equal(clearedMelb.scholarshipRenewalGpa, melbInst.scholarshipRenewalGpa);
    assert.equal(clearedMelb.maxScholarshipSemesters, melbInst.maxScholarshipSemesters);

    // Clearing NL Scholarship (maxSemesters: 2) must restore TU Delft's original maxScholarshipSemesters
    const baseDelft = institutionToCollegeOption(delftInst, "test-delft");
    const withNl = applyScholarshipToOption(baseDelft, nlAward);
    assert.equal(withNl.maxScholarshipSemesters, 2);
    const clearedDelft = clearScholarshipFromOption(withNl);
    assert.equal(clearedDelft.maxScholarshipSemesters, delftInst.maxScholarshipSemesters);
  });

  it("merges nationwide government awards with direct school awards without leaking regional grants or mis-mapping Cambridge", () => {
    const polyFrIds = getScholarshipsForInstitution("polytechnique-fr", "FR").map((s) => s.id);
    assert.ok(polyFrIds.includes("france-polytechnique-bachelor"));
    assert.ok(polyFrIds.includes("france-eiffel-campusfrance"), "polytechnique-fr should include nationwide Eiffel award");

    const uamEsIds = getScholarshipsForInstitution("uam-madrid-es", "ES").map((s) => s.id);
    assert.ok(uamEsIds.includes("spain-uam-excellence"));
    assert.ok(uamEsIds.includes("spain-fundacion-carolina"), "uam-madrid-es should include nationwide Fundación Carolina");

    const kuLeuvenIds = getScholarshipsForInstitution("ku-leuven-be", "BE").map((s) => s.id);
    assert.ok(kuLeuvenIds.includes("belgium-kuleuven-scholarships"));
    assert.ok(kuLeuvenIds.includes("belgium-ghent-master-mind"), "ku-leuven-be should include Flemish Master Mind");

    // State / city / school-specific grants must NOT leak to unrelated schools
    const mitIds = getScholarshipsForInstitution("mit-us", "US").map((s) => s.id);
    assert.ok(!mitIds.includes("uc-blue-and-gold"), "California UC Blue & Gold must not attach to MIT");

    const tuBerlinIds = getScholarshipsForInstitution("tu-berlin-de", "DE").map((s) => s.id);
    assert.ok(!tuBerlinIds.includes("tum-intl-waiver"), "Bavarian TUM waiver must not attach to TU Berlin");
    assert.ok(tuBerlinIds.includes("daad-germany-gov"), "Nationwide DAAD should attach to TU Berlin");

    const bolognaIds = getScholarshipsForInstitution("bologna-it", "IT").map((s) => s.id);
    assert.ok(!bolognaIds.includes("italy-polimi-dsu"), "PoliMi DSU must not attach to Bologna");
    assert.ok(!bolognaIds.includes("italy-sapienza-laziodisco"), "Sapienza LazioDiSCo must not attach to Bologna");
    assert.ok(bolognaIds.includes("italy-maeci-gov"), "Nationwide MAECI should attach to Bologna");

    const tsinghuaIds = getScholarshipsForInstitution("tsinghua-cn", "CN").map((s) => s.id);
    assert.ok(!tsinghuaIds.includes("china-fudan-shanghai-gov"), "Shanghai SGS must not attach to Tsinghua");
    assert.ok(tsinghuaIds.includes("csc-china-gov"), "Nationwide CSC should attach to Tsinghua");

    // Cambridge Trust must NOT be mapped to Oxford
    const oxfordIds = getScholarshipsForInstitution("oxford-uk", "UK").map((s) => s.id);
    assert.ok(oxfordIds.includes("reach-oxford-uk"));
    assert.ok(!oxfordIds.includes("cambridge-trust-uk"), "cambridge-trust-uk must NOT map to oxford-uk");
  });

  it("computeProfileUpgradeImpacts returns exact deterministic counterfactual deltas, sorted descending, respecting caps", () => {
    const baseHunter: StudentHunterProfile = {
      gpaScale4: 3.5,
      ieltsScore: 6.5,
      studentStage: "incoming",
      hasResearchOrOlympiad: false,
      hasCommunityLeadership: false,
      needsFinancialAid: false,
    };

    const impacts = computeProfileUpgradeImpacts(INSTITUTION_SCHOLARSHIPS, baseHunter);
    assert.equal(impacts.length, 4);

    // Verify descending order by unlockedCount
    for (let i = 1; i < impacts.length; i += 1) {
      assert.ok(
        impacts[i - 1].unlockedCount >= impacts[i].unlockedCount,
        `Impacts not sorted descending at index ${i}`,
      );
    }

    // Verify exact delta against direct re-evaluation for every candidate
    const baseEligible = INSTITUTION_SCHOLARSHIPS.filter(
      (s) => evaluateScholarshipReadiness(s, baseHunter).eligible,
    ).length;

    for (const impact of impacts) {
      assert.equal(impact.baseEligibleCount, baseEligible);
      const patched: StudentHunterProfile = { ...baseHunter, ...impact.patch };
      const expectedNext = INSTITUTION_SCHOLARSHIPS.filter(
        (s) => evaluateScholarshipReadiness(s, patched).eligible,
      ).length;
      assert.equal(impact.nextEligibleCount, expectedNext);
      assert.equal(impact.unlockedCount, expectedNext - baseEligible);
      assert.equal(impact.unlockedIds.length, impact.unlockedCount);
    }

    const gpaImpact = impacts.find((u) => u.id === "gpa_plus")!;
    assert.equal(gpaImpact.patch.gpaScale4, 3.7);
    assert.equal(gpaImpact.targetValue, "3.70");

    const ieltsImpact = impacts.find((u) => u.id === "ielts_plus")!;
    assert.equal(ieltsImpact.patch.ieltsScore, 7.0);
    assert.equal(ieltsImpact.targetValue, "7.0");

    // Verify caps at GPA 4.0 and IELTS 9.0 and exclusion of already-held boolean traits
    const nearCapHunter: StudentHunterProfile = {
      gpaScale4: 3.9,
      ieltsScore: 8.8,
      studentStage: "incoming",
      hasResearchOrOlympiad: true,
      hasCommunityLeadership: false,
      needsFinancialAid: false,
    };
    const nearCapImpacts = computeProfileUpgradeImpacts(INSTITUTION_SCHOLARSHIPS, nearCapHunter);
    assert.equal(nearCapImpacts.length, 3);
    assert.equal(nearCapImpacts.find((u) => u.id === "research"), undefined);
    assert.equal(nearCapImpacts.find((u) => u.id === "gpa_plus")?.patch.gpaScale4, 4.0);
    assert.equal(nearCapImpacts.find((u) => u.id === "ielts_plus")?.patch.ieltsScore, 9.0);

    const maxedHunter: StudentHunterProfile = {
      gpaScale4: 4.0,
      ieltsScore: 9.0,
      studentStage: "incoming",
      hasResearchOrOlympiad: true,
      hasCommunityLeadership: true,
      needsFinancialAid: true,
    };
    assert.deepEqual(computeProfileUpgradeImpacts(INSTITUTION_SCHOLARSHIPS, maxedHunter), []);
  });
});
