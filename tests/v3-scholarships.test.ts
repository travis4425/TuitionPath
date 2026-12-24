import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { VERIFIED_INSTITUTIONS, institutionToCollegeOption } from "../src/core/institutions";
import {
  INSTITUTION_SCHOLARSHIPS,
  SCHOLARSHIP_HUNTING_PLAYBOOK,
  applyScholarshipToOption,
  clearScholarshipFromOption,
  evaluateScholarshipReadiness,
  getScholarshipContinent,
  getScholarshipCountry,
  getScholarshipType,
  getScholarshipsForInstitution,
} from "../src/core/scholarships";
import { compareOptions } from "../src/core/finance";
import { STUDENT_PRESETS } from "../src/core/presets";
import { CONTINENT_CODES, REGION_TO_CONTINENT, type RegionCode, type StudentHunterProfile } from "../src/core/types";

describe("v3 global 6-continent catalog (65+ schools) & typed scholarships (75+)", () => {
  it("covers all 6 continents, 30+ countries (incl. DE>=4, FI>=2, NL>=2, UK>=3, FR>=2) and 5 VN cities", () => {
    const regions = new Set<RegionCode>(VERIFIED_INSTITUTIONS.map((i) => i.region));
    assert.ok(regions.size >= 30, `Expected >=30 countries in catalog, got ${regions.size}`);
    for (const r of ["VN", "US", "CA", "AU", "SG", "DE", "JP", "KR", "UK", "FR", "NL", "FI", "SE", "CH", "IT"] as RegionCode[]) {
      assert.ok(regions.has(r), `Missing region ${r}`);
    }

    const instContinents = new Set(VERIFIED_INSTITUTIONS.map((i) => REGION_TO_CONTINENT[i.region]));
    for (const c of CONTINENT_CODES) {
      assert.ok(instContinents.has(c), `Missing continent ${c} in university catalog`);
    }

    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "DE").length >= 4, "Expected >=4 German universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "FI").length >= 2, "Expected >=2 Finnish universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "NL").length >= 2, "Expected >=2 Dutch universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "UK").length >= 3, "Expected >=3 UK universities");
    assert.ok(VERIFIED_INSTITUTIONS.filter((i) => i.region === "FR").length >= 2, "Expected >=2 French universities");

    const vnCities = new Set(
      VERIFIED_INSTITUTIONS.filter((i) => i.region === "VN").map((i) => i.cityOrProvince),
    );
    for (const city of ["Hà Nội", "TP.HCM", "Đà Nẵng", "Huế", "Cần Thơ"]) {
      assert.ok(vnCities.has(city), `Missing Vietnam city ${city}`);
    }
    assert.ok(VERIFIED_INSTITUTIONS.length >= 60, `Expected >=60 verified universities, got ${VERIFIED_INSTITUTIONS.length}`);
  });

  it("maps at least one verified typed HTTPS scholarship with hunting tips to EVERY institution", () => {
    assert.ok(INSTITUTION_SCHOLARSHIPS.length >= 75, `Expected >=75 scholarships, got ${INSTITUTION_SCHOLARSHIPS.length}`);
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

    const starApplicant: StudentHunterProfile = {
      gpaScale4: 3.92,
      ieltsScore: 8.0,
      hasResearchOrOlympiad: true,
      hasCommunityLeadership: true,
      needsFinancialAid: false,
    };
    const strongRes = evaluateScholarshipReadiness(uscTrustee, starApplicant);
    assert.equal(strongRes.tier, "strong_match");
    assert.equal(strongRes.gaps.length, 0);

    const noNeedRes = evaluateScholarshipReadiness(fulbrightNeed, starApplicant);
    assert.notEqual(noNeedRes.tier, "strong_match");
    assert.ok(noNeedRes.gaps.some((g) => g.toLowerCase().includes("financial need")));

    const lowerApplicant: StudentHunterProfile = {
      gpaScale4: 2.8,
      ieltsScore: 5.5,
      hasResearchOrOlympiad: false,
      hasCommunityLeadership: false,
      needsFinancialAid: false,
    };
    const gapRes = evaluateScholarshipReadiness(uscTrustee, lowerApplicant);
    assert.equal(gapRes.tier, "gap");
    assert.ok(gapRes.gaps.length >= 2);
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
    assert.ok(rmitRes.blockingReasons.some((r) => r.toLowerCase().includes("currently enrolled")));

    const needRes = evaluateScholarshipReadiness(fulbrightNeed, incomingAverage);
    assert.equal(needRes.eligible, false);
    assert.ok(needRes.blockingReasons.some((r) => r.toLowerCase().includes("financial need")));

    // FPT Nguyễn Văn Đạo does not require IELTS 6.5 (only Olympiad/portfolio + GPA + leadership)
    const fptQualified: StudentHunterProfile = {
      gpaScale4: 3.7,
      ieltsScore: 5.5,
      studentStage: "incoming",
      hasResearchOrOlympiad: true,
      hasCommunityLeadership: true,
      needsFinancialAid: false,
    };
    const fptRes = evaluateScholarshipReadiness(fpt100, fptQualified);
    assert.equal(fptRes.eligible, true);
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

  it("covers all 6 inhabited continents and Western/Northern/Southern/Central Europe with 60+ verified HTTPS scholarships", () => {
    assert.ok(INSTITUTION_SCHOLARSHIPS.length >= 60, `Expected >=60 scholarships, got ${INSTITUTION_SCHOLARSHIPS.length}`);
    const continents = new Set(INSTITUTION_SCHOLARSHIPS.map((s) => getScholarshipContinent(s)));
    for (const c of CONTINENT_CODES) {
      assert.ok(continents.has(c), `Missing continent ${c}`);
    }
    const countries = new Set(INSTITUTION_SCHOLARSHIPS.map((s) => getScholarshipCountry(s)));
    assert.ok(countries.size >= 30, `Expected >=30 countries, got ${countries.size}`);
    for (const euCountry of ["UK", "FR", "DE", "NL", "BE", "IE", "CH", "AT", "IT", "ES", "SE", "FI", "DK", "HU", "PL"] as const) {
      assert.ok(countries.has(euCountry), `Missing European country ${euCountry}`);
    }
    for (const s of INSTITUTION_SCHOLARSHIPS) {
      assert.match(s.officialUrl, /^https:\/\//, `Non-HTTPS URL on ${s.id}: ${s.officialUrl}`);
      assert.ok(s.huntingTips.length >= 1, `Missing hunting tips on ${s.id}`);
    }
  });
});
