import type {
  AidItem,
  AppliedKnapsackState,
  CashflowAlert,
  CollegeOption,
  ComparisonSummary,
  DtiAffordabilityMetrics,
  DtiBand,
  OptimizationResult,
  PlaybookAction,
  SemesterBreakdown,
  SimulationResult,
  StudentProfile,
  WhatIfParams,
  YearBreakdown,
} from "./types";

const ANNUAL_LOAN_WARNING_USD = 12_000;
const ANNUAL_LOAN_CRITICAL_USD = 22_000;
const MIN_ANNUAL_SURPLUS_USD = 12_000;
const POST_GRAD_SURPLUS_RATE = 0.45;
const MAX_KNAPSACK_WEEKLY_HOURS = 168;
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

/**
 * Standard amortizing monthly loan payment (PMT).
 * Returns 0 for non-positive/non-finite principal or termYears, and falls back
 * to straight-line division when annualAprPercent <= 0 (or underflows).
 */
export function calculateMonthlyLoanPayment(
  principal: number,
  annualAprPercent: number,
  termYears = 10,
): number {
  if (!Number.isFinite(principal) || !Number.isFinite(termYears)) {
    return 0;
  }
  if (principal <= 0 || termYears <= 0) {
    return 0;
  }
  const totalMonths = termYears * 12;
  if (!Number.isFinite(annualAprPercent) || annualAprPercent <= 0) {
    return round2(principal / totalMonths);
  }
  const monthlyRate = annualAprPercent / 100 / 12;
  const factor = Math.pow(1 + monthlyRate, totalMonths);
  if (!Number.isFinite(factor)) {
    return round2(principal * monthlyRate);
  }
  if (factor <= 1) {
    return round2(principal / totalMonths);
  }
  return round2((principal * (monthlyRate * factor)) / (factor - 1));
}

function resolveCoopSlotIndices(studyTarget: number, coopCount: number): Set<number> {
  const slots = new Set<number>();
  if (coopCount <= 0) return slots;
  // Place co-ops naturally between sophomore and senior study terms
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
 * Deterministic semester-by-semester degree simulation supporting:
 * - Separate Years 1–2 vs Years 3+ base tuition with compounding annual inflation
 * - Flat-rate credit windows & per-credit overload / summer / retake surcharges
 * - Prior AP/transfer credits (early graduation) & failed/retaken credits (extra terms)
 * - Fixed merit awards, % tuition waivers (scaling with inflation), Year-1-only entry grants,
 *   8-semester scholarship expiration cliffs, and GPA retention risk from >=9 failed credits
 * - Full-time paid Co-op semesters ($0 tuition, net earnings carry-forward)
 * - Early/delayed career starting-salary opportunity cost
 */
export function simulateCollegeOption(
  option: CollegeOption,
  profile: StudentProfile,
  whatIf?: WhatIfParams,
): SimulationResult {
  const loseMeritAfterYear1 = whatIf?.loseMeritAfterYear1 ?? false;
  const includeLivingCosts = whatIf?.includeLivingCosts ?? true;
  const aprPercent = whatIf?.loanAprPercentOverride ?? profile.defaultLoanAprPercent;
  const workHours = whatIf?.workHoursPerWeekOverride ?? profile.workHoursPerWeek;
  const inflationPercent = whatIf?.tuitionInflationPercentOverride ?? option.tuitionInflationPercent;
  const inflationRate = inflationPercent / 100;
  const growthBase = Math.max(0, 1 + inflationRate);

  const totalDegreeCredits = Math.max(
    30,
    option.totalDegreeCredits ?? profile.totalDegreeCredits ?? DEFAULT_DEGREE_CREDITS,
  );
  const apCredits = Math.max(0, whatIf?.apOrTransferCreditsOverride ?? profile.apOrTransferCredits ?? 0);
  const failedCredits = Math.max(0, whatIf?.failedOrRetakenCreditsOverride ?? profile.failedOrRetakenCredits ?? 0);
  const creditsPerSemester = Math.max(
    6,
    Math.min(24, whatIf?.creditsPerSemesterOverride ?? profile.creditsPerSemester ?? DEFAULT_CREDITS_PER_SEM),
  );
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

  const annualWorkIncome = round2(workHours * profile.hourlyWage * profile.weeksPerYear);
  const semesterWorkIncome = round2(annualWorkIncome / 2);
  const semesterFamilyContribution = round2(profile.annualFamilyContribution / 2);
  const semesterLivingCost = includeLivingCosts ? round2(option.annualLivingCost / 2) : 0;

  let remainingCredits = totalCreditsRequiredOnCampus;
  let studySemIndex = 0;
  let coopPlaced = 0;
  let summerTermsCount = 0;
  let calendarStep = 0; // Each Fall/Spring/Co-op increments 0.5 yr
  let cumulativeDebt = 0;
  let cashCarryForward = 0;
  let overloadAndRetakeExtraTuitionUsd = 0;
  let totalCoopEarningsUsd = 0;

  let totalGrossCost = 0;
  let totalAid = 0;
  let totalWorkIncome = 0;
  let totalFamilyPaid = 0;

  const semesters: SemesterBreakdown[] = [];
  const gpaRetentionLost = failedCredits >= 9;

  for (let slot = 1; slot <= MAX_SIMULATION_SEMESTERS && (remainingCredits > 0 || coopPlaced < desiredCoopCount); slot++) {
    calendarStep += 1;
    const academicYear = Math.ceil(calendarStep / 2);
    const term: "Fall" | "Spring" = calendarStep % 2 === 1 ? "Fall" : "Spring";

    // Place scheduled Co-op term (only while student still has remaining study or is mid-degree)
    if (coopPlaced < desiredCoopCount && coopSlots.has(slot) && remainingCredits > 0) {
      coopPlaced += 1;
      const grossCost = semesterLivingCost;
      const availableCash = round2(cashCarryForward + coopNetPerTerm);
      const loanNeeded = round2(Math.max(0, grossCost - availableCash));
      cashCarryForward = round2(Math.max(0, availableCash - grossCost));
      cumulativeDebt = round2(cumulativeDebt + loanNeeded);
      totalGrossCost = round2(totalGrossCost + grossCost);
      totalCoopEarningsUsd = round2(totalCoopEarningsUsd + coopNetPerTerm);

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
        loanNeeded,
        cumulativeDebt,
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
      inflationFactor =
        year1Ref > 0 ? inflatedAnnualTuition / year1Ref : 1;
    } else {
      inflationFactor = Math.pow(growthBase, academicYear - 1);
      inflatedAnnualTuition = round2(baseAnnualTuition * inflationFactor);
    }
    const inflatedPerCredit = round2(basePerCredit * inflationFactor);

    const creditsTaken = Math.min(remainingCredits, creditsPerSemester);
    remainingCredits = Math.max(0, remainingCredits - creditsTaken);

    const fullSemTuition =
      term === "Fall"
        ? round2(inflatedAnnualTuition / 2)
        : round2(inflatedAnnualTuition - round2(inflatedAnnualTuition / 2));

    const billingModel = option.billingModel ?? "flat_rate_band";
    let tuitionBase: number;
    let overloadTuition: number;

    if (billingModel === "per_credit") {
      // Pay strictly for the credits of the courses enrolled this semester (e.g., 1 course = 2–4 cr).
      const standardSemesters = totalDegreeCredits <= 96 ? 6 : 8;
      const standardSemCredits = Math.max(12, Math.round(totalDegreeCredits / standardSemesters));
      const semPerCredit = inflatedAnnualTuition / (standardSemCredits * 2);
      tuitionBase = round2(creditsTaken * semPerCredit);
      overloadTuition = 0;
    } else if (billingModel === "per_course") {
      // Pay per discrete course (e.g., RMIT: 12 RMIT CP/course, 4 courses/sem × 6 sems = 24 courses).
      const cpc = Math.max(1, option.creditsPerCourse ?? 4);
      const coursesTaken = Math.max(1, Math.ceil(creditsTaken / cpc));
      const baseCoursesPerSem = Math.max(1, Math.round(DEFAULT_CREDITS_PER_SEM / cpc));
      const unitCoursePrice =
        option.costPerCourseUsd !== undefined && option.costPerCourseUsd > 0
          ? round2(option.costPerCourseUsd * inflationFactor)
          : round2(fullSemTuition / baseCoursesPerSem);
      tuitionBase = round2(coursesTaken * unitCoursePrice);
      overloadTuition = 0;
    } else if (billingModel === "per_semester_block") {
      // Fixed semester package within standard credit cap; underload reduces proportionally, overload adds per-credit fee.
      tuitionBase =
        creditsTaken < flatMin
          ? round2(fullSemTuition * (creditsTaken / flatMin))
          : fullSemTuition;
      const overloadCredits = Math.max(0, creditsTaken - flatMax);
      overloadTuition = round2(overloadCredits * inflatedPerCredit);
    } else {
      // US flat-rate band (default).
      tuitionBase =
        creditsTaken < flatMin
          ? round2(fullSemTuition * (creditsTaken / DEFAULT_CREDITS_PER_SEM))
          : fullSemTuition;
      const overloadCredits = Math.max(0, creditsTaken - flatMax);
      overloadTuition = round2(overloadCredits * inflatedPerCredit);
    }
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

    const grossCost = round2(tuition + semesterLivingCost);
    const outOfPocketNet = round2(Math.max(0, grossCost - meritScholarship - needGrant - oneTimeGrant));

    const cashIn = round2(cashCarryForward + semesterWorkIncome + semesterFamilyContribution);
    const carryUsed = round2(Math.min(cashCarryForward, outOfPocketNet));
    const loanNeeded = round2(Math.max(0, outOfPocketNet - cashIn));
    cashCarryForward = round2(Math.max(0, cashIn - outOfPocketNet));
    cumulativeDebt = round2(cumulativeDebt + loanNeeded);

    totalGrossCost = round2(totalGrossCost + grossCost);
    totalAid = round2(totalAid + meritScholarship + needGrant + oneTimeGrant);
    totalWorkIncome = round2(totalWorkIncome + semesterWorkIncome);
    totalFamilyPaid = round2(totalFamilyPaid + semesterFamilyContribution);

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
      loanNeeded,
      cumulativeDebt,
      meritActive,
      scholarshipExpiredCliff:
        scholarshipExpiredCliff && (fullMeritPerYear > 0 || percentWaiver > 0),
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
      const sumLoan = round2(Math.max(0, sumGross - cashCarryForward));
      const sumCarryUsed = round2(Math.min(cashCarryForward, sumGross));
      cashCarryForward = round2(Math.max(0, cashCarryForward - sumGross));
      cumulativeDebt = round2(cumulativeDebt + sumLoan);
      totalGrossCost = round2(totalGrossCost + sumGross);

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
        loanNeeded: sumLoan,
        cumulativeDebt,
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
        livingCost: sem.livingCost,
        grossCost: sem.grossCost,
        meritScholarship: sem.meritScholarship,
        needGrant: round2(sem.needGrant + sem.oneTimeGrant),
        workIncome: round2(sem.workIncome + sem.coopEarnings),
        familyContribution: sem.familyContribution,
        outOfPocketNet: round2(Math.max(0, sem.grossCost - yrAid)),
        annualLoanNeeded: sem.loanNeeded,
        cumulativeDebt: sem.cumulativeDebt,
        meritActive: sem.meritActive,
      });
    } else {
      existing.tuition = round2(existing.tuition + sem.tuition);
      existing.livingCost = round2(existing.livingCost + sem.livingCost);
      existing.grossCost = round2(existing.grossCost + sem.grossCost);
      existing.meritScholarship = round2(existing.meritScholarship + sem.meritScholarship);
      existing.needGrant = round2(existing.needGrant + sem.needGrant + sem.oneTimeGrant);
      existing.workIncome = round2(existing.workIncome + sem.workIncome + sem.coopEarnings);
      existing.familyContribution = round2(existing.familyContribution + sem.familyContribution);
      existing.outOfPocketNet = round2(
        Math.max(0, existing.grossCost - existing.meritScholarship - existing.needGrant),
      );
      existing.annualLoanNeeded = round2(existing.annualLoanNeeded + sem.loanNeeded);
      existing.cumulativeDebt = sem.cumulativeDebt;
      existing.meritActive = existing.meritActive || sem.meritActive;
    }
  }
  const years = Array.from(yearMap.values()).sort((a, b) => a.year - b.year);

  const totalDebtAtGraduation = round2(cumulativeDebt);
  const safeTermYears = Number.isFinite(profile.loanTermYears) ? profile.loanTermYears : 0;
  const monthlyLoanPayment = calculateMonthlyLoanPayment(
    totalDebtAtGraduation,
    aprPercent,
    safeTermYears,
  );
  const totalRepayment =
    safeTermYears > 0 ? round2(monthlyLoanPayment * safeTermYears * 12) : 0;
  const totalLoanInterest = round2(Math.max(0, totalRepayment - totalDebtAtGraduation));

  const calendarYearsToGraduate = round1((studySemIndex + coopPlaced) * 0.5);
  const earlyOrDelayedSalaryImpactUsd = round2(
    (4.0 - calendarYearsToGraduate) * profile.expectedStartingSalary,
  );

  const totalOutOfPocketPlusDebt = round2(totalFamilyPaid + totalWorkIncome + totalRepayment);
  const trueNetEconomicCostUsd = round2(totalOutOfPocketPlusDebt - earlyOrDelayedSalaryImpactUsd);
  const annualPostGradSurplus = Math.max(
    MIN_ANNUAL_SURPLUS_USD,
    profile.expectedStartingSalary * POST_GRAD_SURPLUS_RATE,
  );
  const breakEvenRoiYears = round1(totalOutOfPocketPlusDebt / annualPostGradSurplus);

  // Build actionable cashflow & trajectory alerts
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

  for (const row of years) {
    if (row.annualLoanNeeded > ANNUAL_LOAN_WARNING_USD) {
      const isCritical = row.annualLoanNeeded > ANNUAL_LOAN_CRITICAL_USD;
      const thresholdUsd = isCritical ? ANNUAL_LOAN_CRITICAL_USD : ANNUAL_LOAN_WARNING_USD;
      alerts.push({
        code: "ANNUAL_LOAN_SPIKE",
        severity: isCritical ? "critical" : "warning",
        year: row.year,
        message: `Year ${row.year} borrowing spikes to ${formatAlertUsd(row.annualLoanNeeded)} (${isCritical ? "above" : "exceeds"} ${formatAlertUsd(thresholdUsd)} threshold).`,
        params: { year: row.year, loanUsd: row.annualLoanNeeded, thresholdUsd },
      });
    }
  }

  if (totalDebtAtGraduation > profile.expectedStartingSalary) {
    alerts.push({
      code: "HIGH_DEBT_TO_INCOME",
      severity: "critical",
      message: `Projected graduation debt (${formatAlertUsd(totalDebtAtGraduation)}) exceeds expected starting salary (${formatAlertUsd(profile.expectedStartingSalary)}).`,
      params: { debtUsd: totalDebtAtGraduation, salaryUsd: profile.expectedStartingSalary },
    });
  }

  const riskLevel: SimulationResult["riskLevel"] = alerts.some((a) => a.severity === "critical")
    ? "high"
    : alerts.some((a) => a.severity === "warning")
      ? "moderate"
      : "low";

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
    calendarYearsToGraduate,
    totalCreditsRequiredOnCampus,
    overloadAndRetakeExtraTuitionUsd,
    totalCoopEarningsUsd,
    earlyOrDelayedSalaryImpactUsd,
    trueNetEconomicCostUsd,
    totalGrossCost,
    totalAid,
    totalWorkIncome,
    totalFamilyPaid,
    totalDebtAtGraduation,
    monthlyLoanPayment,
    totalLoanInterest,
    totalRepayment,
    breakEvenRoiYears,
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

  const lowestDebtResult =
    summary.results.find((r) => r.optionId === summary.lowestDebtOptionId) ?? summary.results[0];
  const highestDebtResult = summary.results.reduce((a, b) =>
    b.totalDebtAtGraduation > a.totalDebtAtGraduation ? b : a,
  );
  const currentCredits =
    summary.appliedWhatIf.creditsPerSemesterOverride ?? profile.creditsPerSemester ?? DEFAULT_CREDITS_PER_SEM;
  const currentFailed =
    summary.appliedWhatIf.failedOrRetakenCreditsOverride ?? profile.failedOrRetakenCredits ?? 0;

  // 1. Pathway arbitrage recommendation
  if (summary.maxDebtSavingsUsd > 0 && highestDebtResult.optionId !== lowestDebtResult.optionId) {
    const termYears =
      Number.isFinite(profile.loanTermYears) && profile.loanTermYears > 0
        ? profile.loanTermYears
        : 10;
    actions.push({
      id: "pathway-arbitrage",
      category: "arbitrage",
      priority: "high",
      title: `Choose ${lowestDebtResult.optionName} over ${highestDebtResult.optionName}`,
      impactUsd: summary.maxDebtSavingsUsd,
      impactLabel: `Save ${formatAlertUsd(summary.maxDebtSavingsUsd)} debt`,
      targetOptionName: lowestDebtResult.optionName,
      detail: `Cuts graduation borrowing from ${formatAlertUsd(highestDebtResult.totalDebtAtGraduation)} to ${formatAlertUsd(lowestDebtResult.totalDebtAtGraduation)} (${formatAlertUsd(lowestDebtResult.monthlyLoanPayment)}/mo vs ${formatAlertUsd(highestDebtResult.monthlyLoanPayment)}/mo over ${termYears} years).`,
      params: {
        best: lowestDebtResult.optionName,
        worst: highestDebtResult.optionName,
        highDebtUsd: highestDebtResult.totalDebtAtGraduation,
        lowDebtUsd: lowestDebtResult.totalDebtAtGraduation,
        lowMoUsd: lowestDebtResult.monthlyLoanPayment,
        highMoUsd: highestDebtResult.monthlyLoanPayment,
        years: termYears,
      },
    });
  }

  // 2. Flat-rate credit pacing opportunity (try bumping credits/sem up to 18)
  if (currentCredits < 18) {
    const candidate = options.find((o) => o.id === highestDebtResult.optionId) ?? options[0];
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
    // Quantify proactive downside buffer if 2 courses (6 credits) fail
    const watchOpt = options.find((o) => o.id === highestDebtResult.optionId) ?? options[0];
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
    const meritAtStake = round2(lostSim.totalDebtAtGraduation - safeSim.totalDebtAtGraduation);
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
        detail: `Maintaining a ${renewalGpaStr}+ GPA preserves ${formatAlertUsd(meritAtStake)} in debt protection across Years 2–4. Keep weekly work capped below burnout levels.`,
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
 * Simulate all provided college options and identify lowest debt, fastest ROI,
 * best true economic outcome (including early/delayed salary), fastest graduation,
 * max debt savings, and an actionable Decision Playbook.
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
    ...(whatIf?.loanAprPercentOverride !== undefined
      ? { loanAprPercentOverride: whatIf.loanAprPercentOverride }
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

  let lowestDebt = results[0];
  let highestDebt = results[0];
  let fastestRoi = results[0];
  let bestEconomic = results[0];
  let fastestGrad = results[0];

  for (const res of results.slice(1)) {
    if (res.totalDebtAtGraduation < lowestDebt.totalDebtAtGraduation) {
      lowestDebt = res;
    }
    if (res.totalDebtAtGraduation > highestDebt.totalDebtAtGraduation) {
      highestDebt = res;
    }
    if (
      res.breakEvenRoiYears < fastestRoi.breakEvenRoiYears ||
      (res.breakEvenRoiYears === fastestRoi.breakEvenRoiYears &&
        res.totalDebtAtGraduation < fastestRoi.totalDebtAtGraduation)
    ) {
      fastestRoi = res;
    }
    if (res.trueNetEconomicCostUsd < bestEconomic.trueNetEconomicCostUsd) {
      bestEconomic = res;
    }
    if (
      res.calendarYearsToGraduate < fastestGrad.calendarYearsToGraduate ||
      (res.calendarYearsToGraduate === fastestGrad.calendarYearsToGraduate &&
        res.totalDebtAtGraduation < fastestGrad.totalDebtAtGraduation)
    ) {
      fastestGrad = res;
    }
  }

  const maxDebtSavingsUsd = round2(highestDebt.totalDebtAtGraduation - lowestDebt.totalDebtAtGraduation);
  const partialSummary = {
    results,
    lowestDebtOptionId: lowestDebt.optionId,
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
 * Computes post-graduation monthly Debt-to-Income (DTI) ratio and standard
 * affordability safety band from a verified simulation result and expected starting salary.
 */
export function calculateDtiMetrics(
  result: SimulationResult,
  expectedStartingSalary: number,
): DtiAffordabilityMetrics {
  const safeSalary =
    Number.isFinite(expectedStartingSalary) && expectedStartingSalary > 0
      ? expectedStartingSalary
      : 0;
  const monthlyGrossIncomeUsd = safeSalary > 0 ? round2(safeSalary / 12) : 0;

  let dtiPercent: number;
  let band: DtiBand;
  if (result.totalDebtAtGraduation <= 0) {
    dtiPercent = 0;
    band = "debt_free";
  } else if (monthlyGrossIncomeUsd <= 0) {
    dtiPercent = 100;
    band = "high_burden";
  } else {
    dtiPercent = round1((result.monthlyLoanPayment / monthlyGrossIncomeUsd) * 100);
    band = dtiPercent <= 8 ? "safe" : dtiPercent <= 15 ? "manageable" : "high_burden";
  }

  return {
    optionId: result.optionId,
    optionName: result.optionName,
    monthlyLoanPaymentUsd: result.monthlyLoanPayment,
    monthlyGrossIncomeUsd,
    dtiPercent,
    band,
    totalDebtAtGraduationUsd: result.totalDebtAtGraduation,
    totalLoanInterestUsd: result.totalLoanInterest,
    breakEvenRoiYears: result.breakEvenRoiYears,
  };
}

/**
 * Exact 0/1 dynamic-programming knapsack maximizing total annual aid/work
 * funding subject to integer-ceiling weekly work hours <= floor(maxWeeklyHours).
 * Capacity is capped at 168 hrs/week and non-finite entries are excluded.
 */
export function optimizeAidKnapsack(
  items: AidItem[],
  maxWeeklyHours: number,
  targetGapUsd: number,
): OptimizationResult {
  const safeMaxHours = Number.isFinite(maxWeeklyHours) ? Math.max(0, maxWeeklyHours) : 0;
  const capacity = Math.min(MAX_KNAPSACK_WEEKLY_HOURS, Math.floor(safeMaxHours));
  const safeTargetGap = Number.isFinite(targetGapUsd) ? round2(Math.max(0, targetGapUsd)) : 0;

  const validItems = items.filter(
    (item) =>
      Number.isFinite(item.annualValueUsd) &&
      Number.isFinite(item.weeklyHours) &&
      item.annualValueUsd > 0 &&
      item.weeklyHours >= 0,
  );
  const zeroHourItems = validItems.filter((item) => item.weeklyHours === 0);
  const positiveHourItems = validItems.filter((item) => item.weeklyHours > 0);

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

  const chosenIds = new Set<string>(zeroHourItems.map((item) => item.id));
  let remainingCapacity = capacity;
  for (let i = itemCount; i >= 1; i--) {
    if (dp[i][remainingCapacity] > dp[i - 1][remainingCapacity]) {
      const item = positiveHourItems[i - 1];
      chosenIds.add(item.id);
      remainingCapacity -= Math.ceil(item.weeklyHours);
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

  return {
    selectedItems,
    totalAnnualValueUsd,
    totalWeeklyHours,
    maxWeeklyHours: safeMaxHours,
    targetGapUsd: safeTargetGap,
    remainingGapUsd,
    gapCoveredPercent,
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
    return { ...opt, annualNeedGrant: applied.prevAnnualNeedGrant };
  });
  return changed ? next : options;
}

/**
 * Applies the optimal Knapsack aid package onto `targetOptionId` without double-counting
 * or stacking: any previously applied package is cleanly undone first, then the optimal
 * annual funding is added to `targetOption.annualNeedGrant`.
 */
export function applyKnapsackPackageToOptions(
  options: CollegeOption[],
  targetOptionId: string,
  optimization: OptimizationResult,
  previousApplied: AppliedKnapsackState | null,
): { options: CollegeOption[]; applied: AppliedKnapsackState } | null {
  const addedAnnualUsd = Math.round(optimization.totalAnnualValueUsd);
  if (!Number.isFinite(addedAnnualUsd) || addedAnnualUsd <= 0) {
    return null;
  }
  const cleanOptions = undoKnapsackPackageFromOptions(options, previousApplied);
  const target = cleanOptions.find((o) => o.id === targetOptionId);
  if (!target) return null;

  const prevAnnualNeedGrant = target.annualNeedGrant;
  const nextOptions = cleanOptions.map((opt) =>
    opt.id === targetOptionId
      ? { ...opt, annualNeedGrant: round2(opt.annualNeedGrant + addedAnnualUsd) }
      : opt,
  );

  return {
    options: nextOptions,
    applied: {
      targetOptionId: target.id,
      targetOptionName: target.name,
      prevAnnualNeedGrant,
      addedAnnualUsd,
      totalWeeklyHours: optimization.totalWeeklyHours,
      itemCount: optimization.selectedItems.length,
    },
  };
}
