import {
  REGION_TO_CONTINENT,
  type CollegeOption,
  type ContinentCode,
  type InstitutionBenchmark,
  type InstitutionScholarship,
  type ProfileUpgradeId,
  type ProfileUpgradeImpact,
  type RegionCode,
  type ScholarshipCountryCode,
  type ScholarshipMatchResult,
  type ScholarshipType,
  type StudentHunterProfile,
} from "./types.js";

/**
 * Pure, data-free scholarship helpers safe to import in the client bundle
 * without pulling the static `INSTITUTION_SCHOLARSHIPS` or `VERIFIED_INSTITUTIONS` catalogs.
 */

export function getScholarshipType(s: InstitutionScholarship): ScholarshipType {
  if (s.scholarshipType) return s.scholarshipType;
  if (s.requiresFinancialNeed) return "need_based";
  if (s.provider === "Government") return "government";
  if (s.provider === "Corporate") return "corporate";
  if (s.tuitionPercentWaiver > 0 && s.annualFixedUsd === 0) return "tuition_waiver";
  return "merit";
}

export function getScholarshipCountry(s: InstitutionScholarship): ScholarshipCountryCode {
  return s.countryCode ?? s.regions[0] ?? "US";
}

export function getScholarshipContinent(s: InstitutionScholarship): ContinentCode {
  if (s.continent) return s.continent;
  const country = getScholarshipCountry(s);
  return REGION_TO_CONTINENT[country] ?? "ASIA";
}

export function filterScholarshipsForInstitution(
  scholarships: readonly InstitutionScholarship[],
  institutionId?: string,
  region?: RegionCode,
  institutions?: readonly Pick<InstitutionBenchmark, "id" | "region">[],
): InstitutionScholarship[] {
  const effectiveRegion =
    region ??
    (institutionId && institutions
      ? institutions.find((i) => i.id === institutionId)?.region
      : undefined);

  const direct = institutionId
    ? scholarships.filter((s) => s.institutionIds.includes(institutionId))
    : [];
  const nationwide = effectiveRegion
    ? scholarships.filter(
        (s) => s.nationwide === true && s.regions.includes(effectiveRegion),
      )
    : [];

  if (direct.length > 0 || nationwide.length > 0) {
    const merged: InstitutionScholarship[] = [];
    const seen = new Set<string>();
    for (const s of [...direct, ...nationwide]) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        merged.push(s);
      }
    }
    return merged;
  }

  if (effectiveRegion) {
    return scholarships.filter((s) => s.regions.includes(effectiveRegion));
  }
  return [];
}

export function evaluateScholarshipReadiness(
  scholarship: InstitutionScholarship,
  hunter: StudentHunterProfile,
): ScholarshipMatchResult {
  const gaps: string[] = [];
  const blockingReasons: string[] = [];
  const strengths: string[] = [];
  let score = 55;
  let totalCriteria = 0;
  let metCount = 0;

  // 1. Student stage eligibility
  totalCriteria += 1;
  const stage = hunter.studentStage ?? "incoming";
  const reqStage = scholarship.eligibleStage ?? "both";
  if (reqStage === "current" && stage !== "current") {
    score -= 35;
    const msg = "Only for currently enrolled university students (requires completed semesters/credits)";
    gaps.push(msg);
    blockingReasons.push(msg);
  } else if (reqStage === "incoming" && stage === "current") {
    score -= 35;
    const msg = "Only for incoming freshmen applying for admission (not current students)";
    gaps.push(msg);
    blockingReasons.push(msg);
  } else {
    metCount += 1;
  }

  // 2. GPA minimum
  totalCriteria += 1;
  if (hunter.gpaScale4 >= scholarship.minGpa4) {
    score += 20;
    metCount += 1;
    strengths.push(`GPA ${hunter.gpaScale4.toFixed(2)} meets ${scholarship.minGpa4.toFixed(2)}+ cutoff`);
  } else {
    const diff = scholarship.minGpa4 - hunter.gpaScale4;
    score -= diff >= 0.4 ? 28 : 14;
    const msg = `Need GPA ${scholarship.minGpa4.toFixed(2)}+ (currently ${hunter.gpaScale4.toFixed(2)})`;
    gaps.push(msg);
    blockingReasons.push(msg);
  }

  // 3. IELTS minimum (if required)
  if (scholarship.minIelts !== undefined) {
    totalCriteria += 1;
    if (hunter.ieltsScore >= scholarship.minIelts) {
      score += 12;
      metCount += 1;
      strengths.push(`IELTS ${hunter.ieltsScore.toFixed(1)} clears ${scholarship.minIelts.toFixed(1)}+`);
    } else {
      score -= 18;
      const msg = `Need IELTS ${scholarship.minIelts.toFixed(1)}+ (currently ${hunter.ieltsScore.toFixed(1)})`;
      gaps.push(msg);
      blockingReasons.push(msg);
    }
  }

  // 4. Portfolio / Olympiad / Research spike (if required)
  if (scholarship.requiresPortfolioOrOlympiad) {
    totalCriteria += 1;
    if (hunter.hasResearchOrOlympiad) {
      score += 10;
      metCount += 1;
      strengths.push("Has Olympiad / research / shipped project spike");
    } else {
      score -= 16;
      const msg = "Requires Olympiad / research / verifiable project proof";
      gaps.push(msg);
      blockingReasons.push(msg);
    }
  }

  // 5. Leadership & Essay / Interview readiness (if required)
  if (scholarship.requiresEssayOrInterview) {
    totalCriteria += 1;
    if (hunter.hasCommunityLeadership) {
      score += 6;
      metCount += 1;
      strengths.push("Leadership story ready for essays & interviews");
    } else {
      score -= 10;
      const msg = "Requires leadership profile & essay/interview readiness";
      gaps.push(msg);
      blockingReasons.push(msg);
    }
  }

  // 6. Documented financial need (if required)
  if (scholarship.requiresFinancialNeed) {
    totalCriteria += 1;
    if (hunter.needsFinancialAid) {
      score += 10;
      metCount += 1;
      strengths.push("Matches financial-need eligibility");
    } else {
      score -= 30;
      const msg = "Requires documented family financial need";
      gaps.push(msg);
      blockingReasons.push(msg);
    }
  }

  const eligible = blockingReasons.length === 0;
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier: ScholarshipMatchResult["tier"] = eligible
    ? "strong_match"
    : blockingReasons.length === 1
      ? "stretch"
      : "gap";

  return {
    scholarship,
    tier,
    readinessScore: clamped,
    eligible,
    metCount,
    totalCriteria,
    blockingReasons,
    gaps,
    strengths,
  };
}

export function applyScholarshipToOptionWithBase(
  option: CollegeOption,
  scholarship: InstitutionScholarship,
  baseInst?: Pick<
    InstitutionBenchmark,
    "bondWarning" | "scholarshipRenewalGpa" | "maxScholarshipSemesters"
  >,
): CollegeOption {
  return {
    ...option,
    activeScholarshipId: scholarship.id,
    activeScholarshipName: scholarship.name,
    tuitionPercentScholarship: scholarship.tuitionPercentWaiver,
    annualMeritScholarship: scholarship.annualFixedUsd,
    oneTimeEntryGrantUsd: scholarship.oneTimeUsd,
    maxScholarshipSemesters: scholarship.maxSemesters,
    scholarshipRenewalGpa: scholarship.renewalGpa ?? baseInst?.scholarshipRenewalGpa,
    bondWarning: scholarship.bondNote ?? baseInst?.bondWarning,
  };
}

export function clearScholarshipFromOptionWithBase(
  option: CollegeOption,
  baseInst?: Pick<
    InstitutionBenchmark,
    "bondWarning" | "scholarshipRenewalGpa" | "maxScholarshipSemesters"
  >,
): CollegeOption {
  const {
    activeScholarshipId: _id,
    activeScholarshipName: _name,
    bondWarning: _bond,
    scholarshipRenewalGpa: _gpa,
    maxScholarshipSemesters: _maxSem,
    ...rest
  } = option;
  return {
    ...rest,
    tuitionPercentScholarship: 0,
    annualMeritScholarship: 0,
    oneTimeEntryGrantUsd: 0,
    ...(baseInst?.bondWarning !== undefined ? { bondWarning: baseInst.bondWarning } : {}),
    ...(baseInst?.scholarshipRenewalGpa !== undefined
      ? { scholarshipRenewalGpa: baseInst.scholarshipRenewalGpa }
      : {}),
    ...(baseInst?.maxScholarshipSemesters !== undefined
      ? { maxScholarshipSemesters: baseInst.maxScholarshipSemesters }
      : {}),
  };
}

const UPGRADE_TIE_ORDER: Record<ProfileUpgradeId, number> = {
  ielts_plus: 0,
  gpa_plus: 1,
  leadership: 2,
  research: 3,
};

/**
 * Deterministic counterfactual analysis: evaluates which single-step profile
 * upgrades unlock the most currently ineligible scholarships.
 */
export function computeProfileUpgradeImpacts(
  scholarships: readonly InstitutionScholarship[],
  hunter: StudentHunterProfile,
): ProfileUpgradeImpact[] {
  const baseEligibleIds = new Set<string>();
  for (const s of scholarships) {
    if (evaluateScholarshipReadiness(s, hunter).eligible) {
      baseEligibleIds.add(s.id);
    }
  }
  const baseEligibleCount = baseEligibleIds.size;

  const candidates: Array<{
    id: ProfileUpgradeId;
    targetValue?: string;
    patch: Partial<StudentHunterProfile>;
  }> = [];

  if (hunter.gpaScale4 < 4.0) {
    const nextGpa = Math.min(4.0, Math.round((hunter.gpaScale4 + 0.2) * 100) / 100);
    if (nextGpa > hunter.gpaScale4) {
      candidates.push({
        id: "gpa_plus",
        targetValue: nextGpa.toFixed(2),
        patch: { gpaScale4: nextGpa },
      });
    }
  }

  if (hunter.ieltsScore < 9.0) {
    const nextIelts = Math.min(9.0, Math.round((hunter.ieltsScore + 0.5) * 10) / 10);
    if (nextIelts > hunter.ieltsScore) {
      candidates.push({
        id: "ielts_plus",
        targetValue: nextIelts.toFixed(1),
        patch: { ieltsScore: nextIelts },
      });
    }
  }

  if (!hunter.hasResearchOrOlympiad) {
    candidates.push({
      id: "research",
      patch: { hasResearchOrOlympiad: true },
    });
  }

  if (!hunter.hasCommunityLeadership) {
    candidates.push({
      id: "leadership",
      patch: { hasCommunityLeadership: true },
    });
  }

  const impacts: ProfileUpgradeImpact[] = candidates.map((cand) => {
    const nextHunter: StudentHunterProfile = { ...hunter, ...cand.patch };
    let nextEligibleCount = 0;
    const unlockedIds: string[] = [];
    for (const s of scholarships) {
      if (evaluateScholarshipReadiness(s, nextHunter).eligible) {
        nextEligibleCount += 1;
        if (!baseEligibleIds.has(s.id)) {
          unlockedIds.push(s.id);
        }
      }
    }
    return {
      id: cand.id,
      ...(cand.targetValue !== undefined ? { targetValue: cand.targetValue } : {}),
      patch: cand.patch,
      baseEligibleCount,
      nextEligibleCount,
      unlockedCount: Math.max(0, nextEligibleCount - baseEligibleCount),
      unlockedIds,
    };
  });

  impacts.sort(
    (a, b) =>
      b.unlockedCount - a.unlockedCount ||
      UPGRADE_TIE_ORDER[a.id] - UPGRADE_TIE_ORDER[b.id],
  );

  return impacts;
}
