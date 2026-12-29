import {
  getCountryPolicy,
  getEffectiveTermHourCap,
  getEffectiveWaitingSemesters,
  resolveStatutoryMinWage,
} from "./country-policies.js";
import type {
  AidItem,
  AppliedKnapsackState,
  CashflowAlert,
  CollegeOption,
  ComparisonSummary,
  InstitutionScholarship,
  OptimizationResult,
  PlaybookAction,
  RegionCode,
  SemesterBreakdown,
  SimulationResult,
  StudentProfile,
  VisaPofEvaluation,
  WhatIfParams,
  YearBreakdown,
} from "./types.js";

const MAX_KNAPSACK_WEEKLY_HOURS = 48;
const MAX_SIMULATION_SEMESTERS = 16;

const DEFAULT_DEGREE_CREDITS = 120;
const DEFAULT_CREDITS_PER_SEM = 15;
const DEFAULT_FLAT_MIN_CREDITS = 12;
const DEFAULT_FLAT_MAX_CREDITS = 18;
const DEFAULT_MAX_SCHOLARSHIP_SEMESTERS = 8;

/**
 * Round a finite number to 2 decimal places (cents), avoiding binary
 * floating-point artifacts such as `1.005 * 100 === 100.49999999999999`.
 */
export function round2(value: number): number {
  if (!Number.isFinite(value) || value === 0) {
    return 0;
  }
  const absScaled = Math.abs(value) * 100;
  const rounded = Math.round(absScaled + Number.EPSILON * Math.max(1, absScaled) * 4) / 100;
  const signed = value < 0 ? -rounded : rounded;
  return Object.is(signed, -0) ? 0 : signed;
}

function round1(value: number): number {
  if (!Number.isFinite(value) || value === 0) {
    return 0;
  }
  const absScaled = Math.abs(value) * 10;
  const rounded = Math.round(absScaled + Number.EPSILON * Math.max(1, absScaled) * 4) / 10;
  const signed = value < 0 ? -rounded : rounded;
  return Object.is(signed, -0) ? 0 : signed;
}

function formatAlertUsd(value: number): string {
  const safe = Number.isFinite(value) ? (Object.is(value, -0) ? 0 : value) : 0;
  const hasCents = Math.abs(safe - Math.round(safe)) > 1e-9;
  return `$${safe.toLocaleString("en-US", {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  })}`;
}

function resolveStandardStudySemesters(totalDegreeCredits: number): number {
  if (totalDegreeCredits <= 72) {
    return Math.max(2, Math.round(totalDegreeCredits / DEFAULT_CREDITS_PER_SEM));
  }
  if (totalDegreeCredits <= 96) {
    return 6; // Standard 3-year Bachelor's (90–96 cr)
  }
  if (totalDegreeCredits <= 112) {
    return 7; // Standard 3.5-year / 210 ECTS engineering Bachelor's (e.g., 105 cr)
  }
  if (totalDegreeCredits <= 144) {
    return 8; // Standard 4-year Bachelor's (120–132 cr)
  }
  return Math.max(8, Math.round(totalDegreeCredits / DEFAULT_CREDITS_PER_SEM));
}

function resolveCoopSlotIndices(studyTarget: number, coopCount: number): Set<number> {
  const slots = new Set<number>();
  if (coopCount <= 0) return slots;
  const candidates = [4, 6, 8, 5, 7];
  for (const c of candidates) {
    if (slots.size >= coopCount) break;
    if (c <= Math.max(studyTarget + coopCount, 8)) {
      slots.add(c);
    }
  }
  return slots;
}

/**
 * Evaluates Year-1 Official Visa Proof-of-Funds readiness against verified `.gov`
 * immigration thresholds. Strictly EXCLUDES future projected part-time wages because
 * embassies require upfront liquid funds, scholarships, or blocked accounts.
 */
export function evaluateVisaProofOfFunds(
  option: Pick<CollegeOption, "region" | "cityOrProvince" | "name" | "annualLivingCost">,
  profile: Pick<StudentProfile, "annualFamilyContribution" | "region">,
  year1: Pick<
    YearBreakdown,
    "tuition" | "livingCost" | "grossCost" | "meritScholarship" | "needGrant" | "workIncome" | "familyContribution"
  > & { admissionFeeUsd?: number; mandatoryFeesUsd?: number },
): VisaPofEvaluation {
  const region: RegionCode = option.region ?? profile.region ?? "VN";
  const policy = getCountryPolicy(region);
  const pof = policy.proofOfFunds;

  const year1Aid = round2(Math.max(0, year1.meritScholarship + year1.needGrant));
  const year1AcademicBill = round2(
    year1.tuition + (year1.admissionFeeUsd ?? 0) + (year1.mandatoryFeesUsd ?? 0),
  );
  const year1NetTuitionUsd = round2(Math.max(0, year1AcademicBill - year1Aid));
  const upfrontLiquidFundsUsd = round2(Math.max(0, profile.annualFamilyContribution));
  const year1TotalCovered = round2(year1Aid + upfrontLiquidFundsUsd + Math.max(0, year1.workIncome));
  const year1CoveragePercent =
    year1.grossCost > 0
      ? round1(Math.min(100, (year1TotalCovered / year1.grossCost) * 100))
      : 100;

  if (pof.isDomesticNoVisaPof) {
    return {
      region,
      status: "domestic_no_visa",
      year1NetTuitionUsd,
      officialLivingPofUsd: 0,
      officialLivingPofLocal: null,
      localCurrency: pof.localCurrency,
      totalRequiredYear1Usd: 0,
      upfrontLiquidFundsUsd,
      shortfallUsd: 0,
      year1CoveragePercent,
      holdingRule: pof.holdingRule,
      pofSourceLabel: pof.pofSourceLabel,
      pofUrl: pof.pofUrl,
    };
  }

  // Resolve metro override (e.g., London £14,130 vs Outside London £10,827; Seoul KRW 20M vs Regional KRW 16M)
  const hay = `${option.cityOrProvince ?? ""} ${option.name ?? ""}`.toLowerCase();
  let officialLivingPofLocal = pof.livingAmountLocal;
  let officialLivingPofUsd = pof.livingAmountUsdApprox;

  if (pof.metroOverride && pof.metroOverride.match.some((m) => hay.includes(m.toLowerCase()))) {
    officialLivingPofLocal = pof.metroOverride.livingAmountLocal;
    officialLivingPofUsd = pof.metroOverride.livingAmountUsdApprox;
  }

  // Countries without a single flat statutory living sum (e.g., US Form I-20 COA, JP, SG, HK, TW, CN, IN, HU, AE, TR, SA, BR)
  // use the institution's published annual living estimate as the Year-1 living benchmark.
  const effectiveLivingPofUsd =
    officialLivingPofUsd !== null
      ? round2(officialLivingPofUsd)
      : round2(Math.max(0, option.annualLivingCost));

  const totalRequiredYear1Usd = pof.addYear1Tuition
    ? round2(year1NetTuitionUsd + effectiveLivingPofUsd)
    : round2(Math.max(effectiveLivingPofUsd, year1NetTuitionUsd));

  // Embassies do NOT count projected future part-time wages toward upfront visa PoF
  const shortfallUsd = round2(Math.max(0, totalRequiredYear1Usd - upfrontLiquidFundsUsd));

  return {
    region,
    status: shortfallUsd > 0 ? "shortfall" : "meets_requirement",
    year1NetTuitionUsd,
    officialLivingPofUsd: effectiveLivingPofUsd,
    officialLivingPofLocal,
    localCurrency: pof.localCurrency,
    totalRequiredYear1Usd,
    upfrontLiquidFundsUsd,
    shortfallUsd,
    year1CoveragePercent,
    holdingRule: pof.holdingRule,
    pofSourceLabel: pof.pofSourceLabel,
    pofUrl: pof.pofUrl,
  };
}

/**
 * Deterministic semester-by-semester degree simulation with:
 * - Zero assumed bank loans, zero loan interest, zero monthly bank payments
 * - Primary honest metric: Unfunded Gap (`totalFundingGapUsd` / `annualFundingGapUsd`)
 * - Official `.gov` per-country legal work-hour clamping, waiting periods (KR/CH 6m, TR 12m),
 *   SA/IN 0h off-campus prohibition, and US F-1 Year-1 on-campus flag
 * - Official Year-1 Visa Proof-of-Funds readiness check (excluding future part-time wages)
 * - Clean Cost-to-Gross-Salary Multiple (`totalOutlay / expectedStartingSalary`, no $12k floor distortion)
 */
export function simulateCollegeOption(
  option: CollegeOption,
  profile: StudentProfile,
  whatIf?: WhatIfParams,
): SimulationResult {
  const loseMeritAfterYear1 = whatIf?.loseMeritAfterYear1 ?? false;
  const includeLivingCosts = whatIf?.includeLivingCosts ?? true;
  const requestedWorkHours = Math.max(0, whatIf?.workHoursPerWeekOverride ?? profile.workHoursPerWeek);
  const inflationPercent = whatIf?.tuitionInflationPercentOverride ?? option.tuitionInflationPercent;
  const inflationRate = inflationPercent / 100;
  const growthBase = Math.max(0, 1 + inflationRate);

  const effectiveRegion: RegionCode = option.region ?? profile.region ?? "VN";
  const policy = getCountryPolicy(effectiveRegion);
  const legalWorkHourCap = getEffectiveTermHourCap(effectiveRegion);
  const effectiveWorkHoursPerWeek = Math.min(requestedWorkHours, legalWorkHourCap);
  const workHoursClampedFrom =
    requestedWorkHours > legalWorkHourCap ? requestedWorkHours : undefined;
  const waitingSemesters = getEffectiveWaitingSemesters(effectiveRegion);

  const totalDegreeCredits = Math.max(
    30,
    option.totalDegreeCredits ?? profile.totalDegreeCredits ?? DEFAULT_DEGREE_CREDITS,
  );
  const standardSemesters = resolveStandardStudySemesters(totalDegreeCredits);
  const standardDurationYears = round1(standardSemesters / 2);
  const standardCreditsPerSemester = round1(totalDegreeCredits / standardSemesters);
  const apCredits = Math.max(0, whatIf?.apOrTransferCreditsOverride ?? profile.apOrTransferCredits ?? 0);
  const failedCredits = Math.max(0, whatIf?.failedOrRetakenCreditsOverride ?? profile.failedOrRetakenCredits ?? 0);
  const creditsPerSemester = Math.max(
    6,
    Math.min(24, whatIf?.creditsPerSemesterOverride ?? profile.creditsPerSemester ?? DEFAULT_CREDITS_PER_SEM),
  );
  const simulatedCreditsPerSemester = round1(creditsPerSemester);
  const publishedAnnualTuitionY1Usd = round2(Math.max(0, option.annualTuitionYears1To2));
  const summerCreditsPerYear = Math.max(
    0,
    Math.min(12, whatIf?.summerCreditsPerYearOverride ?? profile.summerCreditsPerYear ?? 0),
  );

  const flatMin = Math.max(1, option.flatRateMinCredits ?? DEFAULT_FLAT_MIN_CREDITS);
  const flatMax = Math.max(flatMin, option.flatRateMaxCredits ?? DEFAULT_FLAT_MAX_CREDITS);
  const basePerCreditFallback =
    Math.max(option.annualTuitionYears1To2, option.annualTuitionYears3To4) / 30;
  const basePerCredit = option.perCreditOverloadUsd ?? round2(basePerCreditFallback);

  const fullMeritPerYear = Math.max(0, option.annualMeritScholarship);
  const fullNeedPerYear = Math.max(0, option.annualNeedGrant);
  const percentWaiver = Math.max(0, Math.min(100, option.tuitionPercentScholarship ?? 0));
  const oneTimeEntryGrant = Math.max(0, option.oneTimeEntryGrantUsd ?? 0);
  const maxScholarshipSemesters = Math.max(
    1,
    option.maxScholarshipSemesters ?? DEFAULT_MAX_SCHOLARSHIP_SEMESTERS,
  );
  const desiredCoopCount = Math.max(0, Math.min(3, Math.floor(option.coopSemestersCount ?? 0)));
  const coopNetPerTerm = Math.max(0, option.coopNetEarningsPerTermUsd ?? 0);

  const totalCreditsRequiredOnCampus = Math.max(12, totalDegreeCredits - apCredits + failedCredits);
  const estimatedStudyTerms = Math.ceil(totalCreditsRequiredOnCampus / creditsPerSemester);
  const coopSlots = resolveCoopSlotIndices(estimatedStudyTerms, desiredCoopCount);

  const annualWorkIncome = round2(effectiveWorkHoursPerWeek * profile.hourlyWage * profile.weeksPerYear);
  const baseSemesterWorkIncome = round2(annualWorkIncome / 2);
  const semesterFamilyContribution = round2(profile.annualFamilyContribution / 2);
  const semesterLivingCost = includeLivingCosts ? round2(option.annualLivingCost / 2) : 0;

  let remainingCredits = totalCreditsRequiredOnCampus;
  let studySemIndex = 0;
  let coopPlaced = 0;
  let summerTermsCount = 0;
  let calendarStep = 0;
  let cumulativeFundingGap = 0;
  let cashCarryForward = 0;
  let overloadAndRetakeExtraTuitionUsd = 0;
  let totalCoopEarningsUsd = 0;

  let totalTuitionFeesUsd = 0;
  let totalAdmissionFeesUsd = 0;
  let totalMandatoryFeesUsd = 0;
  let totalLivingCostUsd = 0;
  let totalGrossCost = 0;
  let totalAid = 0;
  let totalAidAppliedUsd = 0;
  let totalWorkIncome = 0;
  let totalFamilyPaid = 0;
  let appliedSelfFundingUsd = 0;
  const semesterMandatoryFees = round2(Math.max(0, option.mandatoryAnnualFeesUsd ?? 0) / 2);

  const semesters: SemesterBreakdown[] = [];
  const gpaRetentionLost = failedCredits >= 9;

  for (let slot = 1; slot <= MAX_SIMULATION_SEMESTERS && (remainingCredits > 0 || coopPlaced < desiredCoopCount); slot++) {
    calendarStep += 1;
    const academicYear = Math.ceil(calendarStep / 2);
    const term: "Fall" | "Spring" = calendarStep % 2 === 1 ? "Fall" : "Spring";

    // Scheduled Co-op term
    if (coopPlaced < desiredCoopCount && coopSlots.has(slot) && remainingCredits > 0) {
      coopPlaced += 1;
      const grossCost = semesterLivingCost;
      const availableCash = round2(cashCarryForward + coopNetPerTerm);
      const appliedSelf = round2(Math.min(availableCash, grossCost));
      const fundingGapUsd = round2(Math.max(0, grossCost - availableCash));
      cashCarryForward = round2(Math.max(0, availableCash - grossCost));
      cumulativeFundingGap = round2(cumulativeFundingGap + fundingGapUsd);
      totalLivingCostUsd = round2(totalLivingCostUsd + semesterLivingCost);
      totalGrossCost = round2(totalGrossCost + grossCost);
      totalCoopEarningsUsd = round2(totalCoopEarningsUsd + coopNetPerTerm);
      appliedSelfFundingUsd = round2(appliedSelfFundingUsd + appliedSelf);

      semesters.push({
        index: semesters.length + 1,
        academicYear,
        term: "Co-op",
        kind: "coop",
        creditsTaken: 0,
        creditsRemainingAfter: remainingCredits,
        tuitionBase: 0,
        overloadTuition: 0,
        tuition: 0,
        admissionFeeUsd: 0,
        mandatoryFeesUsd: 0,
        livingCost: semesterLivingCost,
        grossCost,
        meritFixed: 0,
        meritPercentWaiver: 0,
        meritScholarship: 0,
        needGrant: 0,
        oneTimeGrant: 0,
        workIncome: 0,
        coopEarnings: coopNetPerTerm,
        familyContribution: 0,
        cashCarryInUsed: round2(availableCash - coopNetPerTerm),
        fundingGapUsd,
        cumulativeFundingGapUsd: cumulativeFundingGap,
        loanNeeded: fundingGapUsd,
        cumulativeDebt: cumulativeFundingGap,
        meritActive: false,
        scholarshipExpiredCliff: false,
      });
      continue;
    }

    if (remainingCredits <= 0) {
      break;
    }

    studySemIndex += 1;
    const baseAnnualTuition =
      academicYear <= 2 ? option.annualTuitionYears1To2 : option.annualTuitionYears3To4;
    const stepSchedule =
      whatIf?.tuitionInflationPercentOverride === undefined &&
      option.tuitionStepSchedule &&
      option.tuitionStepSchedule.length > 0
        ? option.tuitionStepSchedule
        : undefined;

    let inflatedAnnualTuition: number;
    let inflationFactor: number;
    if (stepSchedule) {
      if (academicYear <= stepSchedule.length) {
        inflatedAnnualTuition = round2(stepSchedule[academicYear - 1]);
      } else {
        const lastStep = stepSchedule[stepSchedule.length - 1];
        inflatedAnnualTuition = round2(
          lastStep * Math.pow(growthBase, academicYear - stepSchedule.length),
        );
      }
      const year1Ref = stepSchedule[0] > 0 ? stepSchedule[0] : baseAnnualTuition;
      inflationFactor = year1Ref > 0 ? inflatedAnnualTuition / year1Ref : 1;
    } else {
      inflationFactor = Math.pow(growthBase, academicYear - 1);
      inflatedAnnualTuition = round2(baseAnnualTuition * inflationFactor);
    }
    const inflatedPerCredit = round2(basePerCredit * inflationFactor);

    const creditsTaken = Math.min(remainingCredits, creditsPerSemester);
    const nextRemaining = remainingCredits - creditsTaken;
    remainingCredits = nextRemaining < 1e-6 ? 0 : round2(nextRemaining);

    const fullSemTuition =
      term === "Fall"
        ? round2(inflatedAnnualTuition / 2)
        : round2(inflatedAnnualTuition - round2(inflatedAnnualTuition / 2));

    const billingModel = option.billingModel ?? "flat_rate_band";
    let tuitionBase: number;
    let overloadTuition: number;

    if (billingModel === "per_credit") {
      // BUG-031 fix: use exact unrounded standard annual credit load (e.g., 132 / 8 * 2 = 33 cr/yr = 16.5 cr/sem)
      // instead of Math.round(16.5) -> 17 (34 cr/yr), guaranteeing exact parity with published annual tuition at standard pace.
      const standardCreditsPerYear = Math.max(24, (totalDegreeCredits / standardSemesters) * 2);
      tuitionBase = round2((inflatedAnnualTuition * creditsTaken) / standardCreditsPerYear);
      overloadTuition = 0;
    } else if (billingModel === "per_course") {
      const cpc = Math.max(1, option.creditsPerCourse ?? 4);
      const coursesTaken = Math.max(1, Math.ceil(creditsTaken / cpc));
      const baseCoursesPerSem = Math.max(1, Math.round(DEFAULT_CREDITS_PER_SEM / cpc));
      const unitCoursePrice =
        option.costPerCourseUsd !== undefined && option.costPerCourseUsd > 0
          ? round2(option.costPerCourseUsd * inflationFactor)
          : round2(fullSemTuition / baseCoursesPerSem);
      tuitionBase = round2(coursesTaken * unitCoursePrice);
      overloadTuition = 0;
    } else if (
      billingModel === "fixed_annual" ||
      billingModel === "fixed_semester" ||
      billingModel === "per_semester_block"
    ) {
      // BUG-006 fix: fixed annual/semester institutions NEVER silently prorate down on light final semesters
      // unless explicitly enabled via a verified official bursar underload policy.
      tuitionBase =
        creditsTaken < flatMin && option.allowUnderloadProration === true
          ? Math.min(fullSemTuition, round2(creditsTaken * inflatedPerCredit))
          : fullSemTuition;
      const overloadCredits = Math.max(0, creditsTaken - flatMax);
      overloadTuition =
        option.perCreditOverloadUsd && option.perCreditOverloadUsd > 0
          ? round2(overloadCredits * inflatedPerCredit)
          : 0;
    } else {
      // flat_rate_band: prorate below flatMin ONLY when allowUnderloadProration is explicitly verified.
      tuitionBase =
        creditsTaken < flatMin && option.allowUnderloadProration === true
          ? Math.min(fullSemTuition, round2(creditsTaken * inflatedPerCredit))
          : fullSemTuition;
      const overloadCredits = Math.max(0, creditsTaken - flatMax);
      overloadTuition = round2(overloadCredits * inflatedPerCredit);
    }
    const admissionFeeThisSem =
      studySemIndex === 1 && option.oneTimeAdmissionFeeUsd && option.oneTimeAdmissionFeeUsd > 0
        ? round2(option.oneTimeAdmissionFeeUsd)
        : 0;
    // BUG-014 fix: keep pure tuition strictly separate from admission fees & mandatory student fees
    const tuition = round2(tuitionBase + overloadTuition);
    overloadAndRetakeExtraTuitionUsd = round2(overloadAndRetakeExtraTuitionUsd + overloadTuition);

    const meritLostByWhatIf = loseMeritAfterYear1 && academicYear >= 2;
    const meritLostByGpa = gpaRetentionLost && studySemIndex >= 3;
    const scholarshipExpiredCliff = studySemIndex > maxScholarshipSemesters;
    const meritActive = !meritLostByWhatIf && !meritLostByGpa && !scholarshipExpiredCliff;

    const meritFixed = meritActive ? round2(fullMeritPerYear / 2) : 0;
    const meritPercentWaiver = meritActive
      ? round2((tuitionBase * percentWaiver) / 100)
      : 0;
    const meritScholarship = round2(meritFixed + meritPercentWaiver);
    const needGrant = round2(fullNeedPerYear / 2);
    const oneTimeGrant = academicYear === 1 ? round2(oneTimeEntryGrant / 2) : 0;

    // Enforce statutory waiting period (KR 6m -> Sem 1 = $0; CH 6m -> Sem 1 = $0; TR 12m -> Year 1 = $0)
    // and KR D-2 GPA >= 2.0 gate when student suffers >=9 failed credits.
    const inWaitingPeriod = studySemIndex <= waitingSemesters;
    const krGpaWorkBlocked = effectiveRegion === "KR" && gpaRetentionLost && studySemIndex >= 3;
    const semesterWorkIncome =
      inWaitingPeriod || krGpaWorkBlocked ? 0 : baseSemesterWorkIncome;
    const workOnCampusOnly = Boolean(
      policy.studentWorkLaw.firstYearOnCampusOnly && academicYear === 1 && semesterWorkIncome > 0,
    );

    const grossCost = round2(tuition + admissionFeeThisSem + semesterMandatoryFees + semesterLivingCost);
    const termAidGross = round2(meritScholarship + needGrant + oneTimeGrant);
    const termAidApplied = round2(Math.min(grossCost, termAidGross));
    const outOfPocketNet = round2(Math.max(0, grossCost - termAidGross));

    const cashIn = round2(cashCarryForward + semesterWorkIncome + semesterFamilyContribution);
    const carryUsed = round2(Math.min(cashCarryForward, outOfPocketNet));
    const appliedSelf = round2(Math.min(cashIn, outOfPocketNet));
    const fundingGapUsd = round2(Math.max(0, outOfPocketNet - cashIn));
    cashCarryForward = round2(Math.max(0, cashIn - outOfPocketNet));
    cumulativeFundingGap = round2(cumulativeFundingGap + fundingGapUsd);

    totalTuitionFeesUsd = round2(totalTuitionFeesUsd + tuition);
    totalAdmissionFeesUsd = round2(totalAdmissionFeesUsd + admissionFeeThisSem);
    totalMandatoryFeesUsd = round2(totalMandatoryFeesUsd + semesterMandatoryFees);
    totalLivingCostUsd = round2(totalLivingCostUsd + semesterLivingCost);
    totalGrossCost = round2(totalGrossCost + grossCost);
    totalAid = round2(totalAid + termAidGross);
    totalAidAppliedUsd = round2(totalAidAppliedUsd + termAidApplied);
    totalWorkIncome = round2(totalWorkIncome + semesterWorkIncome);
    totalFamilyPaid = round2(totalFamilyPaid + semesterFamilyContribution);
    appliedSelfFundingUsd = round2(appliedSelfFundingUsd + appliedSelf);

    semesters.push({
      index: semesters.length + 1,
      academicYear,
      term,
      kind: "study",
      creditsTaken,
      creditsRemainingAfter: remainingCredits,
      tuitionBase,
      overloadTuition,
      tuition,
      admissionFeeUsd: admissionFeeThisSem,
      mandatoryFeesUsd: semesterMandatoryFees,
      livingCost: semesterLivingCost,
      grossCost,
      meritFixed,
      meritPercentWaiver,
      meritScholarship,
      needGrant,
      oneTimeGrant,
      workIncome: semesterWorkIncome,
      coopEarnings: 0,
      familyContribution: semesterFamilyContribution,
      cashCarryInUsed: carryUsed,
      fundingGapUsd,
      cumulativeFundingGapUsd: cumulativeFundingGap,
      loanNeeded: fundingGapUsd,
      cumulativeDebt: cumulativeFundingGap,
      meritActive,
      scholarshipExpiredCliff:
        scholarshipExpiredCliff && (fullMeritPerYear > 0 || percentWaiver > 0),
      ...(inWaitingPeriod && effectiveWorkHoursPerWeek > 0 ? { workWaitingZeroIncome: true } : {}),
      ...(workOnCampusOnly ? { workOnCampusOnly: true } : {}),
    });

    // Optional Summer fast-track / retake term after each Spring semester
    if (term === "Spring" && summerCreditsPerYear > 0 && remainingCredits > 0) {
      summerTermsCount += 1;
      const sumCredits = Math.min(remainingCredits, summerCreditsPerYear);
      remainingCredits = Math.max(0, remainingCredits - sumCredits);
      const sumTuition = round2(sumCredits * inflatedPerCredit);
      overloadAndRetakeExtraTuitionUsd = round2(overloadAndRetakeExtraTuitionUsd + sumTuition);
      const sumLiving = includeLivingCosts ? round2(option.annualLivingCost * 0.12) : 0;
      const sumGross = round2(sumTuition + sumLiving);
      const sumAppliedSelf = round2(Math.min(cashCarryForward, sumGross));
      const sumGap = round2(Math.max(0, sumGross - cashCarryForward));
      const sumCarryUsed = round2(Math.min(cashCarryForward, sumGross));
      cashCarryForward = round2(Math.max(0, cashCarryForward - sumGross));
      cumulativeFundingGap = round2(cumulativeFundingGap + sumGap);
      totalTuitionFeesUsd = round2(totalTuitionFeesUsd + sumTuition);
      totalLivingCostUsd = round2(totalLivingCostUsd + sumLiving);
      totalGrossCost = round2(totalGrossCost + sumGross);
      appliedSelfFundingUsd = round2(appliedSelfFundingUsd + sumAppliedSelf);

      semesters.push({
        index: semesters.length + 1,
        academicYear,
        term: "Summer",
        kind: "summer",
        creditsTaken: sumCredits,
        creditsRemainingAfter: remainingCredits,
        tuitionBase: 0,
        overloadTuition: sumTuition,
        tuition: sumTuition,
        admissionFeeUsd: 0,
        mandatoryFeesUsd: 0,
        livingCost: sumLiving,
        grossCost: sumGross,
        meritFixed: 0,
        meritPercentWaiver: 0,
        meritScholarship: 0,
        needGrant: 0,
        oneTimeGrant: 0,
        workIncome: 0,
        coopEarnings: 0,
        familyContribution: 0,
        cashCarryInUsed: sumCarryUsed,
        fundingGapUsd: sumGap,
        cumulativeFundingGapUsd: cumulativeFundingGap,
        loanNeeded: sumGap,
        cumulativeDebt: cumulativeFundingGap,
        meritActive: false,
        scholarshipExpiredCliff: false,
      });
    }
  }

  // Aggregate semesters cleanly by academic year
  const yearMap = new Map<number, YearBreakdown>();
  for (const sem of semesters) {
    const existing = yearMap.get(sem.academicYear);
    if (!existing) {
      const yrAid = round2(sem.meritScholarship + sem.needGrant + sem.oneTimeGrant);
      yearMap.set(sem.academicYear, {
        year: sem.academicYear,
        tuition: sem.tuition,
        admissionFeeUsd: sem.admissionFeeUsd,
        mandatoryFeesUsd: sem.mandatoryFeesUsd,
        livingCost: sem.livingCost,
        grossCost: sem.grossCost,
        meritScholarship: sem.meritScholarship,
        needGrant: round2(sem.needGrant + sem.oneTimeGrant),
        workIncome: round2(sem.workIncome + sem.coopEarnings),
        familyContribution: sem.familyContribution,
        outOfPocketNet: round2(Math.max(0, sem.grossCost - yrAid)),
        annualFundingGapUsd: sem.fundingGapUsd,
        cumulativeFundingGapUsd: sem.cumulativeFundingGapUsd,
        annualLoanNeeded: sem.fundingGapUsd,
        cumulativeDebt: sem.cumulativeFundingGapUsd,
        meritActive: sem.meritActive,
      });
    } else {
      existing.tuition = round2(existing.tuition + sem.tuition);
      existing.admissionFeeUsd = round2(existing.admissionFeeUsd + sem.admissionFeeUsd);
      existing.mandatoryFeesUsd = round2(existing.mandatoryFeesUsd + sem.mandatoryFeesUsd);
      existing.livingCost = round2(existing.livingCost + sem.livingCost);
      existing.grossCost = round2(existing.grossCost + sem.grossCost);
      existing.meritScholarship = round2(existing.meritScholarship + sem.meritScholarship);
      existing.needGrant = round2(existing.needGrant + sem.needGrant + sem.oneTimeGrant);
      existing.workIncome = round2(existing.workIncome + sem.workIncome + sem.coopEarnings);
      existing.familyContribution = round2(existing.familyContribution + sem.familyContribution);
      existing.outOfPocketNet = round2(
        Math.max(0, existing.grossCost - existing.meritScholarship - existing.needGrant),
      );
      existing.annualFundingGapUsd = round2(existing.annualFundingGapUsd + sem.fundingGapUsd);
      existing.cumulativeFundingGapUsd = sem.cumulativeFundingGapUsd;
      existing.annualLoanNeeded = existing.annualFundingGapUsd;
      existing.cumulativeDebt = sem.cumulativeFundingGapUsd;
      existing.meritActive = existing.meritActive || sem.meritActive;
    }
  }
  const years = Array.from(yearMap.values()).sort((a, b) => a.year - b.year);

  // Zero assumed bank loans, zero monthly payments, zero loan interest
  const totalFundingGapUsd = round2(cumulativeFundingGap);
  const availableSelfFundingUsd = round2(
    totalFamilyPaid + totalWorkIncome + totalCoopEarningsUsd,
  );
  appliedSelfFundingUsd = round2(Math.min(appliedSelfFundingUsd, availableSelfFundingUsd));
  const surplusFundingUsd = round2(Math.max(0, availableSelfFundingUsd - appliedSelfFundingUsd));
  const semestersToGraduate = studySemIndex + coopPlaced;
  const calendarYearsToGraduate = round1(semestersToGraduate * 0.5);
  const simulatedAnnualTuitionY1Usd = round2(years[0]?.tuition ?? 0);
  const annualFundingGapUsd =
    calendarYearsToGraduate > 0
      ? round2(totalFundingGapUsd / calendarYearsToGraduate)
      : totalFundingGapUsd;

  const earlyOrDelayedSalaryImpactUsd = round2(
    (4.0 - calendarYearsToGraduate) * profile.expectedStartingSalary,
  );

  // BUG-034 fix: Outlay reflects ONLY actual self-funding applied + unfunded gap (never unused budget surplus)
  const totalOutlay = round2(appliedSelfFundingUsd + totalFundingGapUsd);
  const trueNetEconomicCostUsd = round2(totalOutlay - earlyOrDelayedSalaryImpactUsd);

  // Clean Cost-to-Gross-Salary Multiple (no arbitrary $12,000 surplus floor distortion)
  const safeSalary =
    Number.isFinite(profile.expectedStartingSalary) && profile.expectedStartingSalary > 0
      ? profile.expectedStartingSalary
      : 0;
  const costToSalaryMultiple = safeSalary > 0 ? round1(totalOutlay / safeSalary) : 0;

  // Official Year-1 Visa Proof-of-Funds check (excludes projected future part-time wages)
  const year1Row: YearBreakdown = years[0] ?? {
    year: 1,
    tuition: option.annualTuitionYears1To2,
    admissionFeeUsd: option.oneTimeAdmissionFeeUsd ?? 0,
    mandatoryFeesUsd: option.mandatoryAnnualFeesUsd ?? 0,
    livingCost: includeLivingCosts ? option.annualLivingCost : 0,
    grossCost:
      option.annualTuitionYears1To2 +
      (option.oneTimeAdmissionFeeUsd ?? 0) +
      (option.mandatoryAnnualFeesUsd ?? 0) +
      (includeLivingCosts ? option.annualLivingCost : 0),
    meritScholarship: 0,
    needGrant: 0,
    workIncome: 0,
    familyContribution: profile.annualFamilyContribution,
    outOfPocketNet: option.annualTuitionYears1To2,
    annualFundingGapUsd: 0,
    cumulativeFundingGapUsd: 0,
    annualLoanNeeded: 0,
    cumulativeDebt: 0,
    meritActive: false,
  };
  const visaPof = evaluateVisaProofOfFunds(
    {
      region: effectiveRegion,
      cityOrProvince: option.cityOrProvince,
      name: option.name,
      annualLivingCost: option.annualLivingCost,
    },
    profile,
    year1Row,
  );

  // Build honest cashflow, academic, visa PoF, and work-law alerts (zero fabricated bank-loan alerts)
  const alerts: CashflowAlert[] = [];
  const hasMeritAward = fullMeritPerYear > 0 || percentWaiver > 0;

  if (loseMeritAfterYear1 && hasMeritAward) {
    const lostAnnualEst =
      fullMeritPerYear + round2((option.annualTuitionYears3To4 * percentWaiver) / 100);
    alerts.push({
      code: "SCHOLARSHIP_LOSS",
      severity: "warning",
      year: 2,
      message: `Losing ~${formatAlertUsd(lostAnnualEst)}/yr merit aid starting Year 2 removes renewal protection across remaining terms.`,
      params: { annualUsd: lostAnnualEst },
    });
  }

  if (oneTimeEntryGrant >= 2_000) {
    alerts.push({
      code: "FRONTLOADED_AID_DROP",
      severity: "warning",
      year: 2,
      message: `${formatAlertUsd(oneTimeEntryGrant)} Year-1 entry grant does not renew in Year 2+, raising net cost next year.`,
      params: { grantUsd: oneTimeEntryGrant },
    });
  }

  if (gpaRetentionLost && hasMeritAward) {
    alerts.push({
      code: "GPA_RETENTION_RISK",
      severity: "critical",
      year: 2,
      message: `${failedCredits} failed/retaken credits triggers renewal GPA risk — merit aid suspended starting Semester 3.`,
      params: { credits: failedCredits },
    });
  }

  const cliffSemesters = semesters.filter((s) => s.scholarshipExpiredCliff);
  if (cliffSemesters.length > 0) {
    alerts.push({
      code: "SCHOLARSHIP_EXPIRED_EXTRA_TERM",
      severity: "critical",
      year: cliffSemesters[0].academicYear,
      message: `Degree spills into ${cliffSemesters.length} extra term(s) past the ${maxScholarshipSemesters}-semester scholarship cap — full sticker tuition applies.`,
      params: { extraTerms: cliffSemesters.length, maxSem: maxScholarshipSemesters },
    });
  }

  const overloadCount = semesters.filter((s) => s.kind === "study" && s.overloadTuition > 0).length;
  if (overloadCount > 0) {
    alerts.push({
      code: "OVERLOAD_SURCHARGE",
      severity: "warning",
      message: `${creditsPerSemester} cr/sem exceeds flat-rate window (${flatMin}–${flatMax} cr), adding ${formatAlertUsd(overloadAndRetakeExtraTuitionUsd)} in per-credit/summer tuition.`,
      params: {
        credits: creditsPerSemester,
        min: flatMin,
        max: flatMax,
        extraUsd: overloadAndRetakeExtraTuitionUsd,
      },
    });
  }

  if (workHoursClampedFrom !== undefined) {
    alerts.push({
      code: "WORK_HOURS_CLAMPED_TO_LEGAL_CAP",
      severity: legalWorkHourCap === 0 ? "critical" : "warning",
      message: `${policy.countryName} student visa caps term-time work at ${legalWorkHourCap} hrs/wk — clamped from ${workHoursClampedFrom} hrs/wk.`,
      params: {
        country: policy.countryName,
        cap: legalWorkHourCap,
        requested: workHoursClampedFrom,
      },
    });
  }

  if (waitingSemesters > 0 && effectiveWorkHoursPerWeek > 0) {
    alerts.push({
      code: "WORK_WAITING_PERIOD_ZERO_INCOME",
      severity: "warning",
      year: 1,
      message: `${policy.countryName} requires a ${policy.studentWorkLaw.waitingPeriodMonths}-month waiting period before student work — first ${waitingSemesters} semester(s) modeled at $0 work income.`,
      params: {
        country: policy.countryName,
        months: policy.studentWorkLaw.waitingPeriodMonths,
        sems: waitingSemesters,
      },
    });
  }

  if (
    effectiveWorkHoursPerWeek > 0 &&
    (policy.studentWorkLaw.requiresPriorPermit ||
      policy.studentWorkLaw.firstYearOnCampusOnly ||
      policy.studentWorkLaw.approvedInstitutionsOnly)
  ) {
    const permitLabel = policy.studentWorkLaw.permitName ?? policy.studentWorkLaw.visaName;
    alerts.push({
      code: "WORK_PERMIT_PREREQUISITE",
      severity: "warning",
      message: `${policy.countryName} requires ${permitLabel} before legal part-time work.`,
      params: {
        country: policy.countryName,
        permit: permitLabel,
      },
    });
  }

  if (visaPof.status === "shortfall" && visaPof.shortfallUsd > 0) {
    alerts.push({
      code: "VISA_POF_SHORTFALL",
      severity: "critical",
      year: 1,
      message: `Year-1 upfront funds (${formatAlertUsd(visaPof.upfrontLiquidFundsUsd)}) are ${formatAlertUsd(visaPof.shortfallUsd)} below ${policy.countryName}'s official visa proof-of-funds requirement (${formatAlertUsd(visaPof.totalRequiredYear1Usd)}; excludes future part-time wages).`,
      params: {
        country: policy.countryName,
        upfrontUsd: visaPof.upfrontLiquidFundsUsd,
        shortfallUsd: visaPof.shortfallUsd,
        requiredUsd: visaPof.totalRequiredYear1Usd,
      },
    });
  }

  if (totalFundingGapUsd > 0) {
    const totalNetCost = round2(Math.max(1, totalGrossCost - totalAid));
    const gapPct = round1(Math.min(100, (totalFundingGapUsd / totalNetCost) * 100));
    alerts.push({
      code: "FUNDING_GAP_UNCOVERED",
      severity: gapPct > 30 ? "critical" : "warning",
      message: `Unfunded gap of ${formatAlertUsd(totalFundingGapUsd)} (${gapPct}% of net cost) requires additional scholarships, family savings, or lower-cost options.`,
      params: {
        gapUsd: totalFundingGapUsd,
        pct: gapPct,
      },
    });
  }

  const riskLevel: SimulationResult["riskLevel"] = alerts.some((a) => a.severity === "critical")
    ? "high"
    : alerts.some((a) => a.severity === "warning")
      ? "moderate"
      : "low";

  const hasUnconfirmedAid =
    Boolean(option.activeScholarshipId) ||
    fullMeritPerYear > 0 ||
    fullNeedPerYear > 0 ||
    percentWaiver > 0 ||
    oneTimeEntryGrant > 0;
  const fundingCertainty: SimulationResult["fundingCertainty"] = hasUnconfirmedAid
    ? "hypothetical"
    : "guaranteed";

  // BUG-019, BUG-023 & ISSUE-028: Always compute exact baseline figures WITHOUT ANY unconfirmed/hypothetical aid
  // (including merit scholarships, tuition waivers, entry grants, AND Knapsack-applied unconfirmed grants).
  let baselineFundingGapUsd = totalFundingGapUsd;
  let baselineTotalNetCostUsd = round2(Math.max(0, totalGrossCost - totalAid));
  let baselineTrueNetEconomicCostUsd = trueNetEconomicCostUsd;
  if (hasUnconfirmedAid) {
    const baselineOption: CollegeOption = {
      ...option,
      annualMeritScholarship: 0,
      annualNeedGrant: 0,
      tuitionPercentScholarship: 0,
      oneTimeEntryGrantUsd: 0,
      activeScholarshipId: undefined,
      activeScholarshipName: undefined,
    };
    const baselineSim = simulateCollegeOption(baselineOption, profile, whatIf);
    baselineFundingGapUsd = baselineSim.totalFundingGapUsd;
    baselineTotalNetCostUsd = round2(Math.max(0, baselineSim.totalGrossCost - baselineSim.totalAid));
    baselineTrueNetEconomicCostUsd = baselineSim.trueNetEconomicCostUsd;
  }

  return {
    optionId: option.id,
    optionName: option.name,
    optionType: option.type,
    institutionId: option.institutionId,
    region: option.region,
    cityOrProvince: option.cityOrProvince,
    officialSourceUrl: option.officialSourceUrl,
    sourceLabel: option.sourceLabel,
    academicYear: option.academicYear,
    localCurrencyNote: option.localCurrencyNote,
    billingBadge: option.billingBadge,
    billingModel: option.billingModel,
    oneTimeAdmissionFeeUsd: option.oneTimeAdmissionFeeUsd,
    mandatoryAnnualFeesUsd: option.mandatoryAnnualFeesUsd,
    nativeTuitionAmount: option.nativeTuitionAmount,
    nativeTuitionRange: option.nativeTuitionRange,
    nativeTuitionCurrency: option.nativeTuitionCurrency,
    nativeBillingPeriod: option.nativeBillingPeriod,
    entryCohort: option.entryCohort,
    degreeLevel: option.degreeLevel,
    studentCategory: option.studentCategory,
    verificationStatus: option.verificationStatus,
    verifiedAt: option.verifiedAt,
    evidenceExcerpt: option.evidenceExcerpt,
    creditsPerCourse: option.creditsPerCourse,
    costPerCourseUsd: option.costPerCourseUsd,
    tuitionStepSchedule: option.tuitionStepSchedule,
    escalationNote: option.escalationNote,
    activeScholarshipId: option.activeScholarshipId,
    activeScholarshipName: option.activeScholarshipName,
    bondWarning: option.bondWarning,
    semesters,
    years,
    studySemestersCount: studySemIndex,
    coopSemestersCount: coopPlaced,
    summerTermsCount,
    semestersToGraduate,
    calendarYearsToGraduate,
    standardDurationYears,
    standardSemesters,
    standardCreditsPerSemester,
    simulatedCreditsPerSemester,
    publishedAnnualTuitionY1Usd,
    simulatedAnnualTuitionY1Usd,
    totalCreditsRequiredOnCampus,
    overloadAndRetakeExtraTuitionUsd,
    totalCoopEarningsUsd,
    earlyOrDelayedSalaryImpactUsd,
    trueNetEconomicCostUsd,
    totalTuitionFeesUsd,
    totalAdmissionFeesUsd,
    totalMandatoryFeesUsd,
    totalLivingCostUsd,
    totalGrossCost,
    totalAid,
    totalAidAppliedUsd,
    totalWorkIncome,
    totalFamilyPaid,
    availableSelfFundingUsd,
    appliedSelfFundingUsd,
    surplusFundingUsd,
    totalFundingGapUsd,
    annualFundingGapUsd,
    costToSalaryMultiple,
    fundingCertainty,
    baselineFundingGapUsd,
    baselineTotalNetCostUsd,
    baselineTrueNetEconomicCostUsd,
    visaPof,
    effectiveWorkHoursPerWeek,
    legalWorkHourCap,
    ...(workHoursClampedFrom !== undefined ? { workHoursClampedFrom } : {}),
    totalDebtAtGraduation: totalFundingGapUsd,
    monthlyLoanPayment: 0,
    totalLoanInterest: 0,
    totalRepayment: totalFundingGapUsd,
    breakEvenRoiYears: costToSalaryMultiple,
    alerts,
    riskLevel,
  };
}

/**
 * Generates quantified, personalized decision playbook actions using fast
 * deterministic counterfactual simulations on the active student's options.
 */
export function generateActionPlaybook(
  profile: StudentProfile,
  options: CollegeOption[],
  summary: Pick<ComparisonSummary, "results" | "lowestDebtOptionId" | "bestEconomicOptionId" | "maxDebtSavingsUsd" | "appliedWhatIf">,
): PlaybookAction[] {
  if (options.length === 0 || summary.results.length === 0) return [];
  const actions: PlaybookAction[] = [];

  const lowestGapResult =
    summary.results.find((r) => r.optionId === summary.lowestDebtOptionId) ?? summary.results[0];
  const highestGapResult = summary.results.reduce((a, b) =>
    b.totalFundingGapUsd > a.totalFundingGapUsd ? b : a,
  );
  const currentCredits =
    summary.appliedWhatIf.creditsPerSemesterOverride ?? profile.creditsPerSemester ?? DEFAULT_CREDITS_PER_SEM;
  const currentFailed =
    summary.appliedWhatIf.failedOrRetakenCreditsOverride ?? profile.failedOrRetakenCredits ?? 0;

  // 1. Pathway arbitrage recommendation (BUG-016 & BUG-019):
  //    Strictly separate Confirmed Baseline (Without unconfirmed scholarship) from Hypothetical scenarios.
  const getBaselineGap = (r: SimulationResult) => r.baselineFundingGapUsd ?? r.totalFundingGapUsd;
  const baselineLowest = summary.results.reduce((a, b) =>
    getBaselineGap(b) < getBaselineGap(a) ? b : a,
  );
  const baselineHighest = summary.results.reduce((a, b) =>
    getBaselineGap(b) > getBaselineGap(a) ? b : a,
  );
  const baselineSavingsUsd = round2(
    Math.max(0, getBaselineGap(baselineHighest) - getBaselineGap(baselineLowest)),
  );

  if (baselineSavingsUsd > 0 && baselineHighest.optionId !== baselineLowest.optionId) {
    actions.push({
      id: "pathway-arbitrage",
      category: "arbitrage",
      priority: "high",
      certainty: "confirmed",
      title: `Without confirmed scholarship: Choose ${baselineLowest.optionName} over ${baselineHighest.optionName}`,
      impactUsd: baselineSavingsUsd,
      impactLabel: `Save ${formatAlertUsd(baselineSavingsUsd)} baseline gap`,
      targetOptionName: baselineLowest.optionName,
      detail: `Based solely on published costs (excluding unconfirmed scholarships), ${baselineLowest.optionName} cuts the unfunded gap from ${formatAlertUsd(getBaselineGap(baselineHighest))} to ${formatAlertUsd(getBaselineGap(baselineLowest))} (saving ${formatAlertUsd(baselineSavingsUsd)} out-of-pocket).`,
      params: {
        best: baselineLowest.optionName,
        worst: baselineHighest.optionName,
        highGapUsd: getBaselineGap(baselineHighest),
        lowGapUsd: getBaselineGap(baselineLowest),
        savingsUsd: baselineSavingsUsd,
      },
    });
  }

  // Separate conditional card whenever a hypothetical unconfirmed scholarship materially changes the outcome
  const hypotheticalResults = summary.results.filter((r) => r.fundingCertainty === "hypothetical");
  if (hypotheticalResults.length > 0) {
    const bestHypothetical = hypotheticalResults.reduce((a, b) =>
      b.totalFundingGapUsd < a.totalFundingGapUsd ? b : a,
    );
    const baselineSelfGap = getBaselineGap(bestHypothetical);
    const conditionalDeltaVsBaseline = round2(
      Math.max(0, getBaselineGap(baselineLowest) - bestHypothetical.totalFundingGapUsd),
    );
    const conditionalSelfRelief = round2(
      Math.max(0, baselineSelfGap - bestHypothetical.totalFundingGapUsd),
    );
    const awardLabel = bestHypothetical.activeScholarshipName ?? "pending scholarship";
    const hypImpactUsd =
      conditionalDeltaVsBaseline > 0 ? conditionalDeltaVsBaseline : conditionalSelfRelief;

    if (hypImpactUsd > 0) {
      actions.push({
        id: "pathway-arbitrage-hypothetical",
        category: "arbitrage",
        priority: "medium",
        certainty: "hypothetical",
        title: `Hypothetical only (if awarded ${awardLabel}): ${bestHypothetical.optionName}`,
        impactUsd: hypImpactUsd,
        impactLabel: `Up to ${formatAlertUsd(hypImpactUsd)} (if awarded)`,
        targetOptionName: bestHypothetical.optionName,
        detail: `Without confirmed scholarship, ${bestHypothetical.optionName}'s baseline unfunded gap is ${formatAlertUsd(baselineSelfGap)}. ONLY if ${awardLabel} is officially awarded would its gap drop to ${formatAlertUsd(bestHypothetical.totalFundingGapUsd)}${
          bestHypothetical.optionId !== baselineLowest.optionId && conditionalDeltaVsBaseline > 0
            ? ` (${formatAlertUsd(conditionalDeltaVsBaseline)} below ${baselineLowest.optionName}'s unassisted baseline of ${formatAlertUsd(getBaselineGap(baselineLowest))})`
            : ""
        }. Do not treat unconfirmed aid as guaranteed.`,
        params: {
          school: bestHypothetical.optionName,
          award: awardLabel,
          baselineGapUsd: baselineSelfGap,
          hypGapUsd: bestHypothetical.totalFundingGapUsd,
          savingsUsd: hypImpactUsd,
          baselineWinner: baselineLowest.optionName,
          baselineWinnerGapUsd: getBaselineGap(baselineLowest),
        },
      });
    }
  }

  // 2. Flat-rate credit pacing opportunity (try bumping credits/sem up to 18)
  if (currentCredits < 18) {
    const candidate = options.find((o) => o.id === highestGapResult.optionId) ?? options[0];
    const maxCr = Math.min(18, candidate.flatRateMaxCredits ?? 18);
    const baseSim = simulateCollegeOption(candidate, profile, summary.appliedWhatIf);
    const fastSim = simulateCollegeOption(candidate, profile, {
      ...summary.appliedWhatIf,
      creditsPerSemesterOverride: maxCr,
    });
    const economicGain = round2(baseSim.trueNetEconomicCostUsd - fastSim.trueNetEconomicCostUsd);
    if (economicGain > 500 && fastSim.calendarYearsToGraduate < baseSim.calendarYearsToGraduate) {
      actions.push({
        id: "flat-rate-overload",
        category: "pacing",
        priority: "high",
        title: `Maximize the flat-rate window (${maxCr} cr/sem)`,
        impactUsd: economicGain,
        impactLabel: `+${formatAlertUsd(economicGain)} net value`,
        targetOptionName: candidate.name,
        detail: `Finishes in ${fastSim.calendarYearsToGraduate} yrs instead of ${baseSim.calendarYearsToGraduate} yrs without paying extra per-credit fees inside the flat-rate window, unlocking earlier salary and skipping extra living terms.`,
        params: {
          maxCr,
          fastYrs: fastSim.calendarYearsToGraduate,
          baseYrs: baseSim.calendarYearsToGraduate,
          school: candidate.name,
        },
      });
    }
  }

  // 3. Retake / extra-semester cliff protection
  const cliffOpt = options.find((o) => {
    const r = summary.results.find((res) => res.optionId === o.id);
    return r && r.alerts.some((a) => a.code === "SCHOLARSHIP_EXPIRED_EXTRA_TERM" || a.code === "GPA_RETENTION_RISK");
  });
  if (cliffOpt && currentFailed > 0) {
    const withRetakes = simulateCollegeOption(cliffOpt, profile, summary.appliedWhatIf);
    const rescued = simulateCollegeOption(cliffOpt, profile, {
      ...summary.appliedWhatIf,
      failedOrRetakenCreditsOverride: 0,
    });
    const recoverySavings = round2(withRetakes.trueNetEconomicCostUsd - rescued.trueNetEconomicCostUsd);
    if (recoverySavings > 0) {
      actions.push({
        id: "retake-rescue",
        category: "retake",
        priority: "high",
        title: `Prevent ${currentFailed} retaken credits from spilling past Semester 8`,
        impactUsd: recoverySavings,
        impactLabel: `Avoid ${formatAlertUsd(recoverySavings)} loss`,
        targetOptionName: cliffOpt.name,
        detail: `Clearing prerequisites via tutoring or low-cost transfer summer credits keeps merit aid intact and avoids paying full sticker tuition plus delayed career earnings.`,
        params: {
          credits: currentFailed,
          school: cliffOpt.name,
        },
      });
    }
  } else {
    const watchOpt = options.find((o) => o.id === highestGapResult.optionId) ?? options[0];
    const baseSim = simulateCollegeOption(watchOpt, profile, summary.appliedWhatIf);
    const failSim = simulateCollegeOption(watchOpt, profile, {
      ...summary.appliedWhatIf,
      failedOrRetakenCreditsOverride: currentFailed + 6,
    });
    const riskCost = round2(failSim.trueNetEconomicCostUsd - baseSim.trueNetEconomicCostUsd);
    if (riskCost > 0) {
      actions.push({
        id: "retake-buffer",
        category: "retake",
        priority: "medium",
        title: `Budget for the hidden cost of retaking 2 courses (6 cr)`,
        impactUsd: riskCost,
        impactLabel: `${formatAlertUsd(riskCost)} risk`,
        targetOptionName: watchOpt.name,
        detail: `Failing just 2 courses at ${watchOpt.name} adds ${formatAlertUsd(riskCost)} in true economic cost (extra term tuition, living expenses, or delayed graduation).`,
        params: {
          school: watchOpt.name,
          riskUsd: riskCost,
        },
      });
    }
  }

  // 4. Merit-aid renewal GPA protection
  const meritOpt = options.find((o) => o.annualMeritScholarship > 0 || (o.tuitionPercentScholarship ?? 0) > 0);
  if (meritOpt && !summary.appliedWhatIf.loseMeritAfterYear1) {
    const safeSim = simulateCollegeOption(meritOpt, profile, summary.appliedWhatIf);
    const lostSim = simulateCollegeOption(meritOpt, profile, {
      ...summary.appliedWhatIf,
      loseMeritAfterYear1: true,
    });
    const meritAtStake = round2(lostSim.totalFundingGapUsd - safeSim.totalFundingGapUsd);
    if (meritAtStake > 0) {
      const renewalGpaStr = meritOpt.scholarshipRenewalGpa?.toFixed(1) ?? "3.0";
      actions.push({
        id: "merit-gpa-guard",
        category: "scholarship",
        priority: meritAtStake >= 25_000 ? "high" : "medium",
        title: `Protect renewal GPA at ${meritOpt.name}`,
        impactUsd: meritAtStake,
        impactLabel: `${formatAlertUsd(meritAtStake)} at stake`,
        targetOptionName: meritOpt.name,
        detail: `Maintaining a ${renewalGpaStr}+ GPA preserves ${formatAlertUsd(meritAtStake)} in funding protection across Years 2–4. Keep weekly work capped below burnout levels.`,
        params: {
          school: meritOpt.name,
          gpa: renewalGpaStr,
          stakeUsd: meritAtStake,
        },
      });
    }
  }

  return actions.slice(0, 4);
}

/**
 * Simulate all provided college options and identify lowest funding gap, lowest cost-to-salary multiple,
 * best true economic outcome (including early/delayed salary), fastest graduation,
 * max funding-gap savings, and an actionable Decision Playbook.
 */
export function compareOptions(
  options: CollegeOption[],
  profile: StudentProfile,
  whatIf?: WhatIfParams,
): ComparisonSummary {
  if (options.length === 0) {
    throw new Error("At least one college option is required to compare.");
  }

  const appliedWhatIf: ComparisonSummary["appliedWhatIf"] = {
    loseMeritAfterYear1: whatIf?.loseMeritAfterYear1 ?? false,
    ...(whatIf?.includeLivingCosts !== undefined
      ? { includeLivingCosts: whatIf.includeLivingCosts }
      : {}),
    ...(whatIf?.workHoursPerWeekOverride !== undefined
      ? { workHoursPerWeekOverride: whatIf.workHoursPerWeekOverride }
      : {}),
    ...(whatIf?.tuitionInflationPercentOverride !== undefined
      ? { tuitionInflationPercentOverride: whatIf.tuitionInflationPercentOverride }
      : {}),
    ...(whatIf?.creditsPerSemesterOverride !== undefined
      ? { creditsPerSemesterOverride: whatIf.creditsPerSemesterOverride }
      : {}),
    ...(whatIf?.apOrTransferCreditsOverride !== undefined
      ? { apOrTransferCreditsOverride: whatIf.apOrTransferCreditsOverride }
      : {}),
    ...(whatIf?.summerCreditsPerYearOverride !== undefined
      ? { summerCreditsPerYearOverride: whatIf.summerCreditsPerYearOverride }
      : {}),
    ...(whatIf?.failedOrRetakenCreditsOverride !== undefined
      ? { failedOrRetakenCreditsOverride: whatIf.failedOrRetakenCreditsOverride }
      : {}),
  };

  const results = options.map((option) => simulateCollegeOption(option, profile, appliedWhatIf));

  let lowestGap = results[0];
  let highestGap = results[0];
  let fastestRoi = results[0];
  let bestEconomic = results[0];
  let fastestGrad = results[0];

  for (const res of results.slice(1)) {
    if (res.totalFundingGapUsd < lowestGap.totalFundingGapUsd) {
      lowestGap = res;
    }
    if (res.totalFundingGapUsd > highestGap.totalFundingGapUsd) {
      highestGap = res;
    }
    if (
      res.costToSalaryMultiple < fastestRoi.costToSalaryMultiple ||
      (res.costToSalaryMultiple === fastestRoi.costToSalaryMultiple &&
        res.totalFundingGapUsd < fastestRoi.totalFundingGapUsd)
    ) {
      fastestRoi = res;
    }
    if (res.trueNetEconomicCostUsd < bestEconomic.trueNetEconomicCostUsd) {
      bestEconomic = res;
    }
    if (
      res.calendarYearsToGraduate < fastestGrad.calendarYearsToGraduate ||
      (res.calendarYearsToGraduate === fastestGrad.calendarYearsToGraduate &&
        res.totalFundingGapUsd < fastestGrad.totalFundingGapUsd)
    ) {
      fastestGrad = res;
    }
  }

  const maxDebtSavingsUsd = round2(highestGap.totalFundingGapUsd - lowestGap.totalFundingGapUsd);
  const partialSummary = {
    results,
    lowestDebtOptionId: lowestGap.optionId,
    fastestRoiOptionId: fastestRoi.optionId,
    bestEconomicOptionId: bestEconomic.optionId,
    fastestGradOptionId: fastestGrad.optionId,
    maxDebtSavingsUsd,
    appliedWhatIf,
  };

  return {
    ...partialSummary,
    playbook: generateActionPlaybook(profile, options, partialSummary),
  };
}

/**
 * Builds a 100% transparent, non-fabricated aid & legal part-time work catalog
 * for a given CollegeOption by combining:
 *  1) Verified 0-hour scholarships from `scholarships.ts` matching the school/region, AND
 *  2) Legal country-specific part-time work blocks computed mathematically from `country-policies.ts`
 *     (respecting legal hour caps and statutory minimum wages; 0 blocks for SA/IN where off-campus work is prohibited).
 */
export function buildVerifiedAidCatalog(
  option: CollegeOption,
  scholarships: readonly InstitutionScholarship[],
  profile: Pick<StudentProfile, "hourlyWage" | "weeksPerYear">,
): AidItem[] {
  const items: AidItem[] = [];
  const region: RegionCode = option.region ?? "VN";
  const policy = getCountryPolicy(region);
  const instId = option.institutionId ?? option.id;

  // Group 1: Real undergraduate-compatible scholarships (0 hrs/wk) with mutual-exclusion groups (BUG-015)
  const matching = scholarships.filter(
    (s) =>
      s.degreeLevel !== "master" &&
      (s.institutionIds.includes(instId) ||
        (Boolean(s.nationwide) && s.regions.includes(region))),
  );
  const seenSchol = new Set<string>();
  for (const s of matching.slice(0, 6)) {
    if (seenSchol.has(s.id)) continue;
    seenSchol.add(s.id);
    const waiverUsd = round2((option.annualTuitionYears1To2 * s.tuitionPercentWaiver) / 100);
    const annualVal = round2(waiverUsd + s.annualFixedUsd);
    if (annualVal <= 0) continue;
    const isPrimaryNonStackable =
      s.tuitionPercentWaiver >= 50 || s.provider === "Government";
    items.push({
      id: `schol-${s.id}`,
      name: s.name,
      category: s.provider === "Government" ? "grant" : "scholarship",
      annualValueUsd: annualVal,
      weeklyHours: 0,
      notes: s.coverageSummary,
      sourceKind: "verified_scholarship",
      officialUrl: s.officialUrl,
      ...(isPrimaryNonStackable ? { exclusiveGroup: "primary_tuition_award" } : {}),
      tuitionWaiverPercent: s.tuitionPercentWaiver,
      certainty: "hypothetical",
    });
  }

  // Group 2: Legal country-specific part-time work blocks (non-overlapping so 0/1 knapsack never exceeds legal cap)
  const legalCap = getEffectiveTermHourCap(region);
  if (legalCap > 0) {
    const resolvedWage = resolveStatutoryMinWage(region, option.cityOrProvince ?? option.name);
    const effectiveWage =
      resolvedWage.hasStatutoryMinWage && resolvedWage.hourlyUsd !== null
        ? resolvedWage.hourlyUsd
        : Math.max(0, profile.hourlyWage);
    const weeks = Math.max(0, Math.min(52, profile.weeksPerYear));
    const waitingSems = getEffectiveWaitingSemesters(region);
    // Adjust Year-1 effective work fraction when statutory waiting period applies (e.g. KR/CH 6m -> 50% Year 1)
    const activeFraction = waitingSems >= 2 ? 0.5 : waitingSems === 1 ? 0.75 : 1.0;

    if (effectiveWage > 0 && weeks > 0) {
      const safeBlockHours = Math.min(10, legalCap);
      const safeAnnual = round2(safeBlockHours * effectiveWage * weeks * activeFraction);
      if (safeAnnual > 0) {
        const wageLabel = resolvedWage.hasStatutoryMinWage
          ? `${resolvedWage.currency} ${resolvedWage.hourlyLocal}/hr (~$${effectiveWage.toFixed(2)}/hr)`
          : `User est. $${effectiveWage.toFixed(2)}/hr (no statutory min wage)`;
        items.push({
          id: `legal-work-safe-${region}`,
          name: `${policy.countryName} Legal Part-Time (${safeBlockHours} hrs/wk — Academic-Safe)`,
          category: "work_study",
          annualValueUsd: safeAnnual,
          weeklyHours: safeBlockHours,
          notes: `${policy.studentWorkLaw.visaName} · ${wageLabel} × ${weeks} wks/yr${waitingSems > 0 ? ` (adjusted for ${policy.studentWorkLaw.waitingPeriodMonths}-mo wait)` : ""}.`,
          sourceKind: "legal_work_scenario",
          officialUrl: policy.studentWorkLaw.immigrationUrl,
        });
      }

      const extraHours = Math.max(0, Math.min(legalCap, 30) - safeBlockHours);
      if (extraHours >= 4) {
        const extraAnnual = round2(extraHours * effectiveWage * weeks * activeFraction);
        if (extraAnnual > 0) {
          items.push({
            id: `legal-work-cap-${region}`,
            name: `${policy.countryName} Additional Legal Shift (+${extraHours} hrs/wk up to ${Math.min(legalCap, 30)}h cap)`,
            category: "assistantship",
            annualValueUsd: extraAnnual,
            weeklyHours: extraHours,
            notes: `Brings total weekly hours to legal ceiling (${policy.studentWorkLaw.termCapDetail}).`,
            sourceKind: "legal_work_scenario",
            officialUrl: policy.studentWorkLaw.immigrationUrl,
          });
        }
      }
    }
  }

  return items;
}

/**
 * Multiple-Choice / Mutual-Exclusion 0/1 Knapsack optimizer (BUG-015 & BUG-018):
 *  1) Stops immediately with 0 items & 0 work hours when targetGapUsd <= 0 (already funded).
 *  2) Enforces strict mutual exclusion per `exclusiveGroup` (at most 1 primary full-tuition award
 *     such as GKS vs KAIST Full Scholarship) and caps combined `tuitionWaiverPercent <= 100%`.
 *  3) Minimizes weekly work hours once `targetGapUsd` is closed (never recommends extra work hours
 *     when scholarships already cover 100% of the gap).
 */
export function optimizeAidKnapsack(
  items: AidItem[],
  maxWeeklyHours: number,
  targetGapUsd: number,
): OptimizationResult {
  const safeMaxHours = Number.isFinite(maxWeeklyHours) ? Math.max(0, maxWeeklyHours) : 0;
  const capacity = Math.min(MAX_KNAPSACK_WEEKLY_HOURS, Math.floor(safeMaxHours));
  const safeTargetGap = Number.isFinite(targetGapUsd) ? round2(Math.max(0, targetGapUsd)) : 0;

  // BUG-018 fix: When funding gap is already $0, stop immediately (0 extra scholarships, 0 extra work hours)
  if (safeTargetGap <= 0) {
    return {
      selectedItems: [],
      totalAnnualValueUsd: 0,
      totalWeeklyHours: 0,
      maxWeeklyHours: safeMaxHours,
      targetGapUsd: 0,
      remainingGapUsd: 0,
      gapCoveredPercent: 100,
      excludedConflictsCount: 0,
      stopReason: "already_funded",
      exclusivityNote: "Funding gap is already $0 — no additional aid or part-time work needed.",
    };
  }

  const validItems = items.filter(
    (item) =>
      Number.isFinite(item.annualValueUsd) &&
      Number.isFinite(item.weeklyHours) &&
      item.annualValueUsd > 0 &&
      item.weeklyHours >= 0,
  );
  const zeroHourItems = validItems.filter((item) => item.weeklyHours === 0);
  const positiveHourItems = validItems.filter((item) => item.weeklyHours > 0);

  // BUG-015, BUG-020 & BUG-024 fix: Exact Multiple-Choice 0/1 Knapsack Solver over zero-hour scholarships
  // Enforces:
  //  - At most 1 item per `exclusiveGroup`
  //  - Combined `tuitionWaiverPercent <= 100%` (0.1% integer precision: 0..1000 units)
  //  - Strictly minimizes overshoot above `safeTargetGap` when gap is closable (fixes BUG-024:
  //    A=$2k/0%, B=$3k/0%, gap=$2k -> picks ONLY A=$2k, NOT A+B=$5k;
  //    and A=$2k/0%, B=$3.5k/0%, C=$3k/0%, gap=$5k -> picks A+C=$5k!)
  //  - Maximizes valid coverage when gap cannot be closed by 0-hour awards alone (fixes BUG-020:
  //    A=$7k/60%, B=$6k/50%, C=$6k/50% -> picks B+C=$12k/100%)
  const WAIVER_SCALE = 10;
  const MAX_WAIVER_UNITS = 100 * WAIVER_SCALE;

  const groupedMap = new Map<string, AidItem[]>();
  const choiceGroups: AidItem[][] = [];
  for (const item of zeroHourItems) {
    const waiverUnits = Math.round(Math.max(0, item.tuitionWaiverPercent ?? 0) * WAIVER_SCALE);
    if (waiverUnits > MAX_WAIVER_UNITS) continue;
    if (item.exclusiveGroup) {
      const grp = groupedMap.get(item.exclusiveGroup);
      if (grp) {
        grp.push(item);
      } else {
        const nextGrp = [item];
        groupedMap.set(item.exclusiveGroup, nextGrp);
        choiceGroups.push(nextGrp);
      }
    } else {
      choiceGroups.push([item]);
    }
  }

  interface ZeroSolution {
    value: number;
    units: number;
    items: AidItem[];
  }

  const isBetterClosing = (cand: ZeroSolution, cur: ZeroSolution | null): boolean => {
    if (!cur) return true;
    if (cand.value !== cur.value) return cand.value < cur.value; // minimize overshoot strictly
    if (cand.items.length !== cur.items.length) return cand.items.length < cur.items.length;
    return cand.units < cur.units;
  };

  const isBetterUnder = (cand: ZeroSolution, cur: ZeroSolution | null): boolean => {
    if (!cur) return true;
    if (cand.value !== cur.value) return cand.value > cur.value; // maximize valid funding
    if (cand.units !== cur.units) return cand.units < cur.units;
    return cand.items.length < cur.items.length;
  };

  let bestClosing: ZeroSolution | null = null;
  let bestUnder: ZeroSolution | null = null;

  // BUG-027 Step 1: Any single item with annualValueUsd >= safeTargetGap can ONLY serve as a 1-item closing solution
  // (combining it with any positive-value item strictly increases overshoot). Evaluate in O(N) and prune before search!
  const remainingGroups: AidItem[][] = [];
  for (const group of choiceGroups) {
    const subItems: AidItem[] = [];
    for (const item of group) {
      const wUnits = Math.round(Math.max(0, item.tuitionWaiverPercent ?? 0) * WAIVER_SCALE);
      if (item.annualValueUsd >= safeTargetGap) {
        const singleCand: ZeroSolution = {
          value: round2(item.annualValueUsd),
          units: wUnits,
          items: [item],
        };
        if (isBetterClosing(singleCand, bestClosing)) {
          bestClosing = singleCand;
        }
      } else {
        subItems.push(item);
      }
    }
    if (subItems.length > 0) {
      remainingGroups.push(subItems);
    }
  }

  // Sort remaining (< safeTargetGap) groups by highest item value descending for rapid branch-and-bound pruning
  const sortedGroups = [...remainingGroups].sort(
    (ga, gb) =>
      Math.max(...gb.map((i) => i.annualValueUsd)) - Math.max(...ga.map((i) => i.annualValueUsd)),
  );
  const groupCount = sortedGroups.length;
  const suffixMaxVal = new Array<number>(groupCount + 1).fill(0);
  for (let i = groupCount - 1; i >= 0; i--) {
    suffixMaxVal[i] = round2(
      suffixMaxVal[i + 1] + Math.max(...sortedGroups[i].map((item) => item.annualValueUsd)),
    );
  }

  const MAX_BNB_NODES = 100_000;
  let visitedNodes = 0;
  let bnbExhausted = false;
  let solverMode: OptimizationResult["solverMode"] = "exact_bnb";

  if (groupCount <= 22) {
    const currentItems: AidItem[] = [];
    const dfs = (idx: number, val: number, units: number): void => {
      visitedNodes += 1;
      if (visitedNodes > MAX_BNB_NODES) {
        bnbExhausted = true;
        return;
      }

      if (currentItems.length > 0) {
        if (val >= safeTargetGap) {
          const cand: ZeroSolution = { value: val, units, items: [...currentItems] };
          if (isBetterClosing(cand, bestClosing)) {
            bestClosing = cand;
          }
          return;
        }
        const candUnder: ZeroSolution = { value: val, units, items: [...currentItems] };
        if (isBetterUnder(candUnder, bestUnder)) {
          bestUnder = candUnder;
        }
      }

      if (idx >= groupCount) return;

      // Upper-bound pruning
      const maxReachable = round2(val + suffixMaxVal[idx]);
      if (bestClosing !== null && maxReachable < safeTargetGap) return;
      if (bestClosing === null && bestUnder !== null && maxReachable <= bestUnder.value) return;

      const group = sortedGroups[idx];
      for (const item of group) {
        const wUnits = Math.round(Math.max(0, item.tuitionWaiverPercent ?? 0) * WAIVER_SCALE);
        const nextUnits = units + wUnits;
        if (nextUnits > MAX_WAIVER_UNITS) continue;
        const nextVal = round2(val + item.annualValueUsd);
        if (bestClosing !== null && nextVal > bestClosing.value) continue;
        currentItems.push(item);
        dfs(idx + 1, nextVal, nextUnits);
        currentItems.pop();
        if (bnbExhausted) return;
      }

      dfs(idx + 1, val, units);
    };

    dfs(0, 0, 0);
  } else {
    bnbExhausted = true;
  }

  // BUG-027 Step 2: Exact Multi-Sum Pareto DP fallback for >22 strictly under-gap groups.
  // Keeps ALL reachable funding sums < safeTargetGap (lowest waiver% per exact sum), so intermediate sums
  // like $2,000 are NEVER overwritten by $3,500 when $2,000 + $3,000 = $5,000 is the exact optimum!
  // Only downgrades to `bounded_heuristic` with explicit disclosure if distinct sums exceed MAX_FALLBACK_STATES.
  if (bnbExhausted) {
    const MAX_FALLBACK_STATES = 4_096;
    let truncatedStates = false;
    let underBySum = new Map<number, ZeroSolution>();
    underBySum.set(0, { value: 0, units: 0, items: [] });

    for (const group of sortedGroups) {
      const nextBySum = new Map<number, ZeroSolution>(underBySum);
      for (const item of group) {
        const wUnits = Math.round(Math.max(0, item.tuitionWaiverPercent ?? 0) * WAIVER_SCALE);
        for (const prev of underBySum.values()) {
          const nu = prev.units + wUnits;
          if (nu > MAX_WAIVER_UNITS) continue;
          const nv = round2(prev.value + item.annualValueUsd);
          if (bestClosing !== null && nv > bestClosing.value) continue;
          const cand: ZeroSolution = { value: nv, units: nu, items: [...prev.items, item] };
          if (nv >= safeTargetGap) {
            if (isBetterClosing(cand, bestClosing)) {
              bestClosing = cand;
            }
          } else {
            const sumKey = Math.round(nv * 100);
            const existing = nextBySum.get(sumKey);
            if (
              !existing ||
              cand.units < existing.units ||
              (cand.units === existing.units && cand.items.length < existing.items.length)
            ) {
              nextBySum.set(sumKey, cand);
            }
          }
        }
      }

      if (nextBySum.size > MAX_FALLBACK_STATES) {
        truncatedStates = true;
        // Retain 0 + highest/closest-to-gap states to stay strictly bounded against DoS
        const entries = Array.from(nextBySum.entries()).sort((a, b) => b[0] - a[0]);
        const pruned = new Map<number, ZeroSolution>();
        const zeroState = nextBySum.get(0);
        if (zeroState) pruned.set(0, zeroState);
        for (const [k, v] of entries) {
          if (pruned.size >= MAX_FALLBACK_STATES) break;
          pruned.set(k, v);
        }
        underBySum = pruned;
      } else {
        underBySum = nextBySum;
      }
    }

    for (const st of underBySum.values()) {
      if (st.items.length > 0 && isBetterUnder(st, bestUnder)) {
        bestUnder = st;
      }
    }
    solverMode = truncatedStates ? "bounded_heuristic" : "exact_dp";
  }

  const chosenZeroItems = bestClosing?.items ?? bestUnder?.items ?? [];
  const zeroHourTotal = round2(chosenZeroItems.reduce((sum, item) => sum + item.annualValueUsd, 0));
  const excludedConflictsCount = Math.max(0, zeroHourItems.length - chosenZeroItems.length);

  const chosenIds = new Set<string>(chosenZeroItems.map((item) => item.id));
  const gapAfterZeroHour = round2(Math.max(0, safeTargetGap - zeroHourTotal));

  let stopReason: OptimizationResult["stopReason"] = "max_valid_funding";

  if (gapAfterZeroHour <= 0) {
    // Scholarships already closed the gap -> add ZERO part-time work hours!
    stopReason = "gap_closed_min_hours";
  } else if (positiveHourItems.length > 0 && capacity > 0) {
    const itemCount = positiveHourItems.length;
    const dp: number[][] = Array.from({ length: itemCount + 1 }, () =>
      new Array<number>(capacity + 1).fill(0),
    );

    for (let i = 1; i <= itemCount; i++) {
      const item = positiveHourItems[i - 1];
      const weight = Math.ceil(item.weeklyHours);
      const value = item.annualValueUsd;
      for (let w = 0; w <= capacity; w++) {
        const skip = dp[i - 1][w];
        if (weight <= w) {
          const take = dp[i - 1][w - weight] + value;
          dp[i][w] = take > skip ? take : skip;
        } else {
          dp[i][w] = skip;
        }
      }
    }

    // BUG-018: Pick minimum weekly work hours that closes the remaining gap; else max funding at fewest hours
    let bestW = 0;
    let closedGap = false;
    for (let w = 0; w <= capacity; w++) {
      if (dp[itemCount][w] >= gapAfterZeroHour) {
        bestW = w;
        closedGap = true;
        break;
      }
    }
    if (closedGap) {
      stopReason = "gap_closed_min_hours";
    } else {
      let bestVal = -1;
      for (let w = 0; w <= capacity; w++) {
        if (dp[itemCount][w] > bestVal) {
          bestVal = dp[itemCount][w];
          bestW = w;
        }
      }
      stopReason = "max_valid_funding";
    }

    let remainingCapacity = bestW;
    for (let i = itemCount; i >= 1; i--) {
      if (dp[i][remainingCapacity] > dp[i - 1][remainingCapacity]) {
        const item = positiveHourItems[i - 1];
        chosenIds.add(item.id);
        remainingCapacity -= Math.ceil(item.weeklyHours);
      }
    }
  }

  const selectedItems = validItems.filter((item) => chosenIds.has(item.id));
  const totalAnnualValueUsd = round2(
    selectedItems.reduce((sum, item) => sum + item.annualValueUsd, 0),
  );
  const totalWeeklyHours = round2(
    selectedItems.reduce((sum, item) => sum + item.weeklyHours, 0),
  );
  const remainingGapUsd = round2(Math.max(0, safeTargetGap - totalAnnualValueUsd));
  const gapCoveredPercent =
    safeTargetGap <= 0
      ? 100
      : round2(Math.min(100, (totalAnnualValueUsd / safeTargetGap) * 100));

  const baseExclusivityNote =
    excludedConflictsCount > 0
      ? `Mutual exclusion enforced: excluded ${excludedConflictsCount} overlapping/redundant award(s) (max 1 primary full-tuition award, <=100% tuition coverage).`
      : stopReason === "gap_closed_min_hours"
        ? "Stopped at minimum weekly work hours needed to close the funding gap."
        : undefined;

  const exclusivityNote =
    solverMode === "bounded_heuristic"
      ? `${baseExclusivityNote ? `${baseExclusivityNote} ` : ""}Bounded heuristic fallback used due to large item count — global optimality not guaranteed.`
      : baseExclusivityNote;

  return {
    selectedItems,
    totalAnnualValueUsd,
    totalWeeklyHours,
    maxWeeklyHours: safeMaxHours,
    targetGapUsd: safeTargetGap,
    remainingGapUsd,
    gapCoveredPercent,
    excludedConflictsCount,
    stopReason,
    solverMode,
    ...(exclusivityNote ? { exclusivityNote } : {}),
  };
}

/**
 * Reverses a previously applied Knapsack aid package on the matching CollegeOption,
 * restoring its exact prior `annualNeedGrant` without affecting other schools.
 */
export function undoKnapsackPackageFromOptions(
  options: CollegeOption[],
  applied: AppliedKnapsackState | null,
): CollegeOption[] {
  if (!applied) return options;
  let changed = false;
  const next = options.map((opt) => {
    if (opt.id !== applied.targetOptionId) return opt;
    changed = true;
    const restored: CollegeOption = {
      ...opt,
      annualNeedGrant: applied.prevAnnualNeedGrant,
    };
    if (applied.prevAnnualMeritScholarship !== undefined) {
      restored.annualMeritScholarship = applied.prevAnnualMeritScholarship;
    }
    if (applied.prevTuitionPercentScholarship !== undefined) {
      restored.tuitionPercentScholarship = applied.prevTuitionPercentScholarship;
    }
    if (applied.prevOneTimeEntryGrantUsd !== undefined) {
      restored.oneTimeEntryGrantUsd = applied.prevOneTimeEntryGrantUsd;
    }
    if ("prevActiveScholarshipId" in applied) {
      restored.activeScholarshipId = applied.prevActiveScholarshipId;
    }
    if ("prevActiveScholarshipName" in applied) {
      restored.activeScholarshipName = applied.prevActiveScholarshipName;
    }
    return restored;
  });
  return changed ? next : options;
}

/**
 * Applies the optimal Knapsack package onto `targetOptionId` WITHOUT double-counting
 * work income OR mutually exclusive primary full-tuition awards (BUG-023):
 * - If the package selects a mutually exclusive primary tuition award (e.g. GKS 100%)
 *   and `targetOption` already had a simulated primary award (e.g. KAIST Full 100%),
 *   the conflicting prior scholarship is cleanly REPLACED (and backed up for Undo)
 *   so two 100% awards can NEVER stack.
 * - All applied 0-hour scholarship grants remain strictly marked hypothetical and NEVER
 *   reduce `baselineFundingGapUsd`.
 * - Positive-hour legal work items are returned as `syncedWorkHours` (never added to grants).
 */
export function applyKnapsackPackageToOptions(
  options: CollegeOption[],
  targetOptionId: string,
  optimization: OptimizationResult,
  previousApplied: AppliedKnapsackState | null,
  currentWorkHoursOverride?: number,
): { options: CollegeOption[]; applied: AppliedKnapsackState; syncedWorkHours?: number } | null {
  if (optimization.selectedItems.length === 0 || optimization.totalAnnualValueUsd <= 0) {
    return null;
  }
  const cleanOptions = undoKnapsackPackageFromOptions(options, previousApplied);
  const target = cleanOptions.find((o) => o.id === targetOptionId);
  if (!target) return null;

  const zeroHourItems = optimization.selectedItems.filter((item) => item.weeklyHours === 0);
  const zeroHourAwardUsd = Math.round(
    zeroHourItems.reduce((sum, item) => sum + item.annualValueUsd, 0),
  );
  const legalCap = getEffectiveTermHourCap(target.region);
  const rawWorkHours = Math.round(
    optimization.selectedItems
      .filter((item) => item.weeklyHours > 0)
      .reduce((sum, item) => sum + item.weeklyHours, 0),
  );
  const syncedWorkHours = rawWorkHours > 0 ? Math.min(rawWorkHours, legalCap) : undefined;

  if (zeroHourAwardUsd <= 0 && syncedWorkHours === undefined) {
    return null;
  }

  // BUG-023: Detect if Knapsack selects a primary tuition award that conflicts with an existing simulated scholarship
  const incomingPrimaryAward = zeroHourItems.find(
    (item) =>
      item.exclusiveGroup === "primary_tuition_award" || (item.tuitionWaiverPercent ?? 0) >= 50,
  );
  const targetHasExistingPrimary =
    Boolean(target.activeScholarshipId) ||
    (target.tuitionPercentScholarship ?? 0) >= 50 ||
    target.annualMeritScholarship > 0;
  const shouldReplacePrimary = Boolean(incomingPrimaryAward && targetHasExistingPrimary);
  const primaryDisplayItem = incomingPrimaryAward ?? zeroHourItems[0];

  const prevAnnualNeedGrant = target.annualNeedGrant;
  const prevAnnualMeritScholarship = target.annualMeritScholarship;
  const prevTuitionPercentScholarship = target.tuitionPercentScholarship ?? 0;
  const prevOneTimeEntryGrantUsd = target.oneTimeEntryGrantUsd ?? 0;
  const prevActiveScholarshipId = target.activeScholarshipId;
  const prevActiveScholarshipName = target.activeScholarshipName;

  const nextOptions = cleanOptions.map((opt) => {
    if (opt.id !== targetOptionId) return opt;
    if (shouldReplacePrimary) {
      return {
        ...opt,
        annualMeritScholarship: 0,
        tuitionPercentScholarship: 0,
        oneTimeEntryGrantUsd: 0,
        annualNeedGrant: round2(opt.annualNeedGrant + zeroHourAwardUsd),
        activeScholarshipId: incomingPrimaryAward!.id,
        activeScholarshipName: incomingPrimaryAward!.name,
      };
    }
    return {
      ...opt,
      annualNeedGrant: round2(opt.annualNeedGrant + zeroHourAwardUsd),
      ...(zeroHourAwardUsd > 0 && !opt.activeScholarshipName && primaryDisplayItem
        ? {
            activeScholarshipId: primaryDisplayItem.id,
            activeScholarshipName: primaryDisplayItem.name,
          }
        : {}),
    };
  });

  return {
    options: nextOptions,
    ...(syncedWorkHours !== undefined ? { syncedWorkHours } : {}),
    applied: {
      targetOptionId: target.id,
      targetOptionName: target.name,
      prevAnnualNeedGrant,
      ...(shouldReplacePrimary
        ? {
            prevAnnualMeritScholarship,
            prevTuitionPercentScholarship,
            prevOneTimeEntryGrantUsd,
            prevActiveScholarshipId,
            prevActiveScholarshipName,
            ...(prevActiveScholarshipName
              ? { replacedConflictingAwardName: prevActiveScholarshipName }
              : {}),
          }
        : zeroHourAwardUsd > 0 && !prevActiveScholarshipName
          ? {
              prevActiveScholarshipId,
              prevActiveScholarshipName,
            }
          : {}),
      addedAnnualUsd:
        zeroHourAwardUsd > 0 ? zeroHourAwardUsd : Math.round(optimization.totalAnnualValueUsd),
      totalWeeklyHours: syncedWorkHours ?? 0,
      itemCount: optimization.selectedItems.length,
      ...(syncedWorkHours !== undefined ? { syncedWorkHours } : {}),
      ...(previousApplied?.prevWorkHoursOverride !== undefined
        ? { prevWorkHoursOverride: previousApplied.prevWorkHoursOverride }
        : currentWorkHoursOverride !== undefined
          ? { prevWorkHoursOverride: currentWorkHoursOverride }
          : {}),
    },
  };
}
