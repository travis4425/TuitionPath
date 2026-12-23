import type {
  AidItem,
  CashflowAlert,
  CollegeOption,
  ComparisonSummary,
  OptimizationResult,
  SimulationResult,
  StudentProfile,
  WhatIfParams,
  YearBreakdown,
} from "./types";

const ANNUAL_LOAN_WARNING_USD = 12_000;
const ANNUAL_LOAN_CRITICAL_USD = 22_000;
const MIN_POST_GRAD_SURPLUS_USD = 12_000;
const POST_GRAD_SURPLUS_RATE = 0.45;

/**
 * Round a numeric currency value to 2 decimal places using magnitude-scaled epsilon
 * so IEEE-754 half-up cases (e.g., 35.855, 11800 * 1.035^2) do not lose precision or emit -0.
 */
export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const absScaled = Math.abs(value) * 100;
  const rounded =
    (sign * Math.round(absScaled + Number.EPSILON * Math.max(1, absScaled) * 4)) / 100;
  return rounded === 0 ? 0 : rounded;
}

function round1(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const absScaled = Math.abs(value) * 10;
  const rounded =
    (sign * Math.round(absScaled + Number.EPSILON * Math.max(1, absScaled) * 4)) / 10;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Compute the fixed monthly amortizing loan payment (PMT), safely returning 0 on non-positive inputs.
 */
export function calculateMonthlyLoanPayment(
  principal: number,
  annualAprPercent: number,
  termYears = 10,
): number {
  if (
    !Number.isFinite(principal) ||
    !Number.isFinite(termYears) ||
    principal <= 0 ||
    termYears <= 0
  ) {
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

/**
 * Deterministically simulate 4 years of college cashflow, debt accumulation, repayment, ROI, and alerts.
 * Tuition compounds annually as `baseTuition * (1 + inflationRate)^(year - 1)`; living cost stays flat
 * for transparent, auditable student budgeting.
 */
function formatAlertUsd(value: number): string {
  const safe = Number.isFinite(value) ? (Object.is(value, -0) ? 0 : value) : 0;
  const hasCents = Math.abs(safe - Math.round(safe)) > 1e-9;
  return `$${safe.toLocaleString("en-US", {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  })}`;
}

export function simulateCollegeOption(
  option: CollegeOption,
  profile: StudentProfile,
  whatIf?: WhatIfParams,
): SimulationResult {
  const loseMeritAfterYear1 = Boolean(whatIf?.loseMeritAfterYear1);
  const aprPercent = whatIf?.loanAprPercentOverride ?? profile.defaultLoanAprPercent;
  const workHours = Math.max(0, whatIf?.workHoursPerWeekOverride ?? profile.workHoursPerWeek);
  const inflationPercent = whatIf?.tuitionInflationPercentOverride ?? option.tuitionInflationPercent;
  const inflationRate = inflationPercent / 100;
  const growthBase = Math.max(0, 1 + inflationRate);
  const termYears =
    Number.isFinite(profile.loanTermYears) && profile.loanTermYears > 0
      ? profile.loanTermYears
      : 10;

  const workIncomePerYear = round2(
    workHours * Math.max(0, profile.hourlyWage) * Math.max(0, profile.weeksPerYear),
  );
  const familyContributionPerYear = round2(Math.max(0, profile.annualFamilyContribution));
  const needGrantPerYear = round2(Math.max(0, option.annualNeedGrant));
  const fullMeritPerYear = round2(Math.max(0, option.annualMeritScholarship));
  const livingCostPerYear = round2(Math.max(0, option.annualLivingCost));

  const years: YearBreakdown[] = [];
  let cumulativeDebt = 0;
  let totalGrossCost = 0;
  let totalAid = 0;
  let totalWorkIncome = 0;
  let totalFamilyPaid = 0;

  for (const year of [1, 2, 3, 4] as const) {
    const baseTuition = year <= 2 ? option.annualTuitionYears1To2 : option.annualTuitionYears3To4;
    const tuition = round2(Math.max(0, baseTuition) * Math.pow(growthBase, year - 1));
    const livingCost = livingCostPerYear;
    const grossCost = round2(tuition + livingCost);

    const meritActive = !(loseMeritAfterYear1 && year >= 2);
    const meritScholarship = meritActive ? fullMeritPerYear : 0;
    const needGrant = needGrantPerYear;

    const outOfPocketNet = round2(Math.max(0, grossCost - meritScholarship - needGrant));
    const annualLoanNeeded = round2(
      Math.max(0, outOfPocketNet - workIncomePerYear - familyContributionPerYear),
    );
    cumulativeDebt = round2(cumulativeDebt + annualLoanNeeded);

    totalGrossCost = round2(totalGrossCost + grossCost);
    totalAid = round2(totalAid + meritScholarship + needGrant);
    totalWorkIncome = round2(totalWorkIncome + workIncomePerYear);
    totalFamilyPaid = round2(totalFamilyPaid + familyContributionPerYear);

    years.push({
      year,
      tuition,
      livingCost,
      grossCost,
      meritScholarship,
      needGrant,
      workIncome: workIncomePerYear,
      familyContribution: familyContributionPerYear,
      outOfPocketNet,
      annualLoanNeeded,
      cumulativeDebt,
      meritActive,
    });
  }

  const totalDebtAtGraduation = cumulativeDebt;
  const monthlyLoanPayment = calculateMonthlyLoanPayment(
    totalDebtAtGraduation,
    aprPercent,
    termYears,
  );
  const totalRepayment = round2(monthlyLoanPayment * termYears * 12);
  const totalLoanInterest = round2(Math.max(0, totalRepayment - totalDebtAtGraduation));

  const totalOutOfPocketPlusDebt = round2(totalFamilyPaid + totalWorkIncome + totalRepayment);
  const annualPostGradSurplus = Math.max(
    MIN_POST_GRAD_SURPLUS_USD,
    profile.expectedStartingSalary * POST_GRAD_SURPLUS_RATE,
  );
  const breakEvenRoiYears = round1(totalOutOfPocketPlusDebt / annualPostGradSurplus);

  const alerts: CashflowAlert[] = [];

  if (loseMeritAfterYear1 && option.annualMeritScholarship > 0) {
    alerts.push({
      code: "SCHOLARSHIP_LOSS",
      severity: "warning",
      year: 2,
      message: `Losing ${formatAlertUsd(fullMeritPerYear)}/yr merit aid starting Year 2 adds ${formatAlertUsd(round2(fullMeritPerYear * 3))} in unmet cost across Years 2–4.`,
    });
  }

  for (const row of years) {
    if (row.annualLoanNeeded > ANNUAL_LOAN_WARNING_USD) {
      const isCritical = row.annualLoanNeeded > ANNUAL_LOAN_CRITICAL_USD;
      alerts.push({
        code: "ANNUAL_LOAN_SPIKE",
        severity: isCritical ? "critical" : "warning",
        year: row.year,
        message: `Year ${row.year} borrowing spikes to ${formatAlertUsd(row.annualLoanNeeded)} (${isCritical ? "above" : "exceeds"} ${formatAlertUsd(isCritical ? ANNUAL_LOAN_CRITICAL_USD : ANNUAL_LOAN_WARNING_USD)} threshold).`,
      });
    }
  }

  if (totalDebtAtGraduation > profile.expectedStartingSalary) {
    alerts.push({
      code: "HIGH_DEBT_TO_INCOME",
      severity: "critical",
      message: `Projected graduation debt (${formatAlertUsd(totalDebtAtGraduation)}) exceeds expected starting salary (${formatAlertUsd(profile.expectedStartingSalary)}).`,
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
    years,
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
 * Simulate and compare multiple college pathways under the same profile and What-If parameters.
 */
export function compareOptions(
  options: CollegeOption[],
  profile: StudentProfile,
  whatIf?: WhatIfParams,
): ComparisonSummary {
  if (options.length === 0) {
    throw new Error("At least one college option is required for comparison.");
  }

  const results = options.map((option) => simulateCollegeOption(option, profile, whatIf));

  let lowestDebt = results[0];
  let highestDebt = results[0];
  let fastestRoi = results[0];

  for (let i = 1; i < results.length; i += 1) {
    const candidate = results[i];
    if (candidate.totalDebtAtGraduation < lowestDebt.totalDebtAtGraduation) {
      lowestDebt = candidate;
    }
    if (candidate.totalDebtAtGraduation > highestDebt.totalDebtAtGraduation) {
      highestDebt = candidate;
    }
    if (candidate.breakEvenRoiYears < fastestRoi.breakEvenRoiYears) {
      fastestRoi = candidate;
    }
  }

  const appliedWhatIf: ComparisonSummary["appliedWhatIf"] = {
    loseMeritAfterYear1: Boolean(whatIf?.loseMeritAfterYear1),
    ...(whatIf?.loanAprPercentOverride !== undefined
      ? { loanAprPercentOverride: whatIf.loanAprPercentOverride }
      : {}),
    ...(whatIf?.workHoursPerWeekOverride !== undefined
      ? { workHoursPerWeekOverride: whatIf.workHoursPerWeekOverride }
      : {}),
    ...(whatIf?.tuitionInflationPercentOverride !== undefined
      ? { tuitionInflationPercentOverride: whatIf.tuitionInflationPercentOverride }
      : {}),
  };

  return {
    results,
    lowestDebtOptionId: lowestDebt.optionId,
    fastestRoiOptionId: fastestRoi.optionId,
    maxDebtSavingsUsd: round2(highestDebt.totalDebtAtGraduation - lowestDebt.totalDebtAtGraduation),
    appliedWhatIf,
  };
}

/**
 * 0/1 dynamic-programming knapsack optimizer maximizing total annual aid/work funding
 * within `maxWeeklyHours`. Zero-hour positive awards are always selected; positive-hour
 * item weights are rounded up to integer hours so actual selected hours never exceed the cap.
 */
export function optimizeAidKnapsack(
  items: AidItem[],
  maxWeeklyHours: number,
  targetGapUsd: number,
): OptimizationResult {
  const safeMaxHours = Number.isFinite(maxWeeklyHours) ? Math.max(0, maxWeeklyHours) : 0;
  const capacity = Math.min(168, Math.floor(safeMaxHours));
  const safeTargetGap = Number.isFinite(targetGapUsd) ? Math.max(0, targetGapUsd) : 0;

  const validItems = items
    .map((item, originalIndex) => ({ item, originalIndex }))
    .filter(
      ({ item }) =>
        Number.isFinite(item.annualValueUsd) &&
        Number.isFinite(item.weeklyHours) &&
        item.annualValueUsd > 0 &&
        item.weeklyHours >= 0,
    );

  const zeroHourEntries = validItems.filter(({ item }) => Math.ceil(item.weeklyHours) === 0);
  const weightedEntries = validItems.filter(({ item }) => Math.ceil(item.weeklyHours) > 0);

  const n = weightedEntries.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(capacity + 1).fill(0));
  const keep: boolean[][] = Array.from({ length: n + 1 }, () =>
    new Array<boolean>(capacity + 1).fill(false),
  );

  for (let i = 1; i <= n; i += 1) {
    const { item } = weightedEntries[i - 1];
    const weight = Math.ceil(item.weeklyHours);
    const value = item.annualValueUsd;

    for (let w = 0; w <= capacity; w += 1) {
      const skipValue = dp[i - 1][w];
      if (weight <= w) {
        const takeValue = dp[i - 1][w - weight] + value;
        if (takeValue > skipValue) {
          dp[i][w] = takeValue;
          keep[i][w] = true;
          continue;
        }
      }
      dp[i][w] = skipValue;
    }
  }

  const chosenIndices = new Set<number>();
  for (const { originalIndex } of zeroHourEntries) {
    chosenIndices.add(originalIndex);
  }

  let remainingCapacity = capacity;
  for (let i = n; i >= 1; i -= 1) {
    if (keep[i][remainingCapacity]) {
      const entry = weightedEntries[i - 1];
      chosenIndices.add(entry.originalIndex);
      remainingCapacity -= Math.ceil(entry.item.weeklyHours);
    }
  }

  const selectedItems = items.filter((_, idx) => chosenIndices.has(idx));
  const totalAnnualValueUsd = round2(
    selectedItems.reduce((sum, item) => sum + item.annualValueUsd, 0),
  );
  const totalWeeklyHours = round2(selectedItems.reduce((sum, item) => sum + item.weeklyHours, 0));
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
    targetGapUsd: round2(safeTargetGap),
    remainingGapUsd,
    gapCoveredPercent,
  };
}
