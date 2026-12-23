import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { VERIFIED_INSTITUTIONS, institutionToCollegeOption } from "../src/core/institutions";
import {
  INSTITUTION_SCHOLARSHIPS,
  SCHOLARSHIP_HUNTING_PLAYBOOK,
  applyScholarshipToOption,
  clearScholarshipFromOption,
  evaluateScholarshipReadiness,
  getScholarshipsForInstitution,
} from "../src/core/scholarships";
import { compareOptions } from "../src/core/finance";
import { STUDENT_PRESETS } from "../src/core/presets";
import type { RegionCode, StudentHunterProfile } from "../src/core/types";

describe("v3 multi-province Vietnam + 8-country global catalog & scholarships", () => {
  it("covers all 8 countries and 5 distinct Vietnamese cities/provinces", () => {
    const regions = new Set<RegionCode>(VERIFIED_INSTITUTIONS.map((i) => i.region));
    for (const r of ["VN", "US", "CA", "AU", "SG", "DE", "JP", "KR"] as RegionCode[]) {
      assert.ok(regions.has(r), `Missing region ${r}`);
    }

    const vnCities = new Set(
      VERIFIED_INSTITUTIONS.filter((i) => i.region === "VN").map((i) => i.cityOrProvince),
    );
    for (const city of ["Hà Nội", "TP.HCM", "Đà Nẵng", "Huế", "Cần Thơ"]) {
      assert.ok(vnCities.has(city), `Missing Vietnam city ${city}`);
    }
    assert.ok(VERIFIED_INSTITUTIONS.length >= 26);
  });

  it("maps at least one verified scholarship with hunting tips to EVERY institution", () => {
    assert.ok(INSTITUTION_SCHOLARSHIPS.length >= 20);
    assert.equal(SCHOLARSHIP_HUNTING_PLAYBOOK.length, 5);
    for (const inst of VERIFIED_INSTITUTIONS) {
      const list = getScholarshipsForInstitution(inst.id, inst.region);
      assert.ok(list.length >= 1, `No scholarship mapped for ${inst.id}`);
      for (const s of list) {
        assert.match(s.officialUrl, /^https:\/\//);
        assert.ok(s.huntingTips.length >= 1);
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
});
