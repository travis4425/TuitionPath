import {
  REGION_TO_CONTINENT,
  type CollegeOption,
  type ContinentCode,
  type EligibilityStatus,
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

  // BUG-008 fix: NEVER fall back to returning private scholarships of other institutions in the same country.
  return [];
}

export function evaluateScholarshipReadiness(
  scholarship: InstitutionScholarship,
  hunter: StudentHunterProfile,
): ScholarshipMatchResult {
  const gaps: string[] = [];
  const blockingReasons: string[] = [];
  const unverifiedRequirements: string[] = [];
  const missingExamReasons: string[] = [];
  const strengths: string[] = [];
  let score = 55;
  let totalCriteria = 0;
  let metCount = 0;

  // 0. Degree level gate (BUG-005 / BUG-007: Master's-only awards cannot match undergraduate profiles)
  const userDegree = hunter.degreeLevel ?? "bachelor";
  const reqDegree = scholarship.degreeLevel ?? "bachelor";
  if (reqDegree === "master" && userDegree !== "master") {
    totalCriteria += 1;
    score -= 45;
    const msg = "Only for Master's / Graduate (Second Cycle) programs — not undergraduate Bachelor's";
    gaps.push(msg);
    blockingReasons.push(msg);
  } else if (reqDegree === "bachelor" && userDegree === "master") {
    totalCriteria += 1;
    score -= 45;
    const msg = "Only for undergraduate Bachelor's programs — not Master's / Graduate";
    gaps.push(msg);
    blockingReasons.push(msg);
  }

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

  // 2. GPA minimum (only enforced as hard cutoff when official cutoff > 0; advisory benchmarks never hard-block)
  if (scholarship.minGpa4 > 0 && scholarship.minGpaIsOfficialCutoff !== false) {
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
  } else if (scholarship.advisoryGpaBenchmark !== undefined) {
    if (hunter.gpaScale4 >= scholarship.advisoryGpaBenchmark) {
      score += 12;
      strengths.push(
        `GPA ${hunter.gpaScale4.toFixed(2)} aligns with competitive reference (~${scholarship.advisoryGpaBenchmark.toFixed(2)}, not an official hard cutoff)`,
      );
    } else {
      gaps.push(
        `Competitive reference ~${scholarship.advisoryGpaBenchmark.toFixed(2)} GPA (no official hard cutoff published)`,
      );
    }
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

  // 7. Required standardized exams not collected in numeric profile (BUG-005 / BUG-007)
  if (scholarship.requiredExams && scholarship.requiredExams.length > 0) {
    for (const exam of scholarship.requiredExams) {
      const isSat = exam.toLowerCase().includes("sat");
      if (isSat && hunter.satScore !== undefined && hunter.satScore >= 1200) {
        totalCriteria += 1;
        metCount += 1;
        strengths.push(`SAT score (${hunter.satScore}) supplied for ${exam}`);
      } else {
        totalCriteria += 1;
        const msg = `Requires ${exam} score (not collected/verified in profile)`;
        missingExamReasons.push(msg);
        unverifiedRequirements.push(msg);
        gaps.push(msg);
      }
    }
  }

  // 8. Admission-offer prerequisite (BUG-013: e.g. University of Sydney VC Intl requires unconditional offer)
  const ruleText = `${scholarship.name} ${scholarship.deadlineWindow} ${scholarship.coverageSummary} ${scholarship.huntingTips.join(" ")}`;
  const requiresOffer =
    scholarship.requiresAdmissionOffer === true ||
    /\b(unconditional offer|offer letter|offer-holder|after.*offer|admission offer|studyinfo\.fi)\b/i.test(
      ruleText,
    );
  if (requiresOffer) {
    totalCriteria += 1;
    if (hunter.hasAdmissionOffer === true) {
      metCount += 1;
      strengths.push("Admission offer confirmed in profile");
    } else {
      const msg = "Requires an eligible/unconditional university admission offer (not confirmed in profile)";
      missingExamReasons.push(msg);
      unverifiedRequirements.push(msg);
      gaps.push(msg);
    }
  }

  // 9. External institutional / governmental gates not measurable by GPA/IELTS alone
  if (scholarship.requiredExternalChecks && scholarship.requiredExternalChecks.length > 0) {
    for (const check of scholarship.requiredExternalChecks) {
      unverifiedRequirements.push(check);
    }
  } else if (
    /\b(citizenship|nationality|dac-list|embassy|nomination|asean|developing countr|isee|california resident)\b/i.test(
      ruleText,
    )
  ) {
    unverifiedRequirements.push(
      "Citizenship, residency, or nomination criteria must be verified directly with the awarding body",
    );
  }

  let status: EligibilityStatus;
  let eligible: boolean;
  let canSimulateHypothetical: boolean;
  let tier: ScholarshipMatchResult["tier"];

  if (blockingReasons.length > 0) {
    status = "INELIGIBLE";
    eligible = false;
    canSimulateHypothetical = false;
    tier = blockingReasons.length === 1 ? "stretch" : "gap";
  } else if (missingExamReasons.length > 0) {
    status = "INSUFFICIENT_INFORMATION";
    eligible = false;
    // Allow hypothetical simulation ONLY if missing item is solely an admission offer (not mandatory exam scores like GRE/SAT/TOLC)
    const missingRealExam = (scholarship.requiredExams ?? []).some((exam) => {
      const isSat = exam.toLowerCase().includes("sat");
      return !(isSat && hunter.satScore !== undefined && hunter.satScore >= 1200);
    });
    canSimulateHypothetical = !missingRealExam;
    tier = "stretch";
  } else if (unverifiedRequirements.length > 0) {
    status = "MANUAL_REVIEW_REQUIRED";
    eligible = false;
    canSimulateHypothetical = true;
    tier = "stretch";
  } else {
    status = "ELIGIBLE";
    eligible = true;
    canSimulateHypothetical = true;
    tier = "strong_match";
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  return {
    scholarship,
    status,
    tier,
    readinessScore: clamped,
    eligible,
    canSimulateHypothetical,
    metCount,
    totalCriteria,
    blockingReasons,
    unverifiedRequirements,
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
