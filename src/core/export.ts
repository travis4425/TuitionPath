import {
  USD_TO_VND_RATE,
  type ComparisonSummary,
  type DisplayCurrency,
  type SimulationResult,
  type StudentProfile,
} from "./types";

const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r]/;
const CSV_QUOTE_REQUIRED_RE = /[",\n\r]/;

const CSV_HEADERS_USD = [
  "option_id",
  "option_name",
  "option_type",
  "total_gross_cost",
  "total_aid",
  "total_work_income",
  "total_family_paid",
  "total_debt_at_graduation",
  "monthly_loan_payment",
  "total_loan_interest",
  "total_repayment",
  "break_even_roi_years",
  "risk_level",
  "alert_count",
] as const;

const CSV_HEADERS_VND = [
  "option_id",
  "option_name",
  "option_type",
  "total_gross_cost_vnd",
  "total_aid_vnd",
  "total_work_income_vnd",
  "total_family_paid_vnd",
  "total_debt_at_graduation_vnd",
  "monthly_loan_payment_vnd",
  "total_loan_interest_vnd",
  "total_repayment_vnd",
  "break_even_roi_years",
  "risk_level",
  "alert_count",
] as const;

/**
 * Neutralize Markdown table delimiters and line breaks so user-supplied text
 * cannot break table alignment or inject new Markdown blocks.
 */
function escapeMarkdownText(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\\/g, "\\\\").replace(/\|/g, "\\|").trim();
}

function formatAmount(value: number, currency: DisplayCurrency = "USD"): string {
  if (!Number.isFinite(value)) return currency === "VND" ? "0 VND" : "$0";
  if (currency === "VND") {
    const vnd = Math.round(value * USD_TO_VND_RATE);
    const normalized = vnd === 0 ? 0 : vnd;
    return `${normalized.toLocaleString("en-US")} VND`;
  }
  const rounded = Math.round(value * 100) / 100;
  const normalized = rounded === 0 ? 0 : rounded;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(normalized) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(normalized);
}

function scaleCsvMoney(value: number, currency: DisplayCurrency): number {
  if (!Number.isFinite(value)) return 0;
  if (currency === "VND") {
    const vnd = Math.round(value * USD_TO_VND_RATE);
    return vnd === 0 ? 0 : vnd;
  }
  return value;
}

function formatAppliedWhatIf(applied: ComparisonSummary["appliedWhatIf"]): string {
  const parts = [`loseMeritAfterYear1: ${applied.loseMeritAfterYear1}`];
  if (applied.includeLivingCosts !== undefined) {
    parts.push(`includeLivingCosts: ${applied.includeLivingCosts}`);
  }
  if (applied.loanAprPercentOverride !== undefined) {
    parts.push(`loanAprPercentOverride: ${applied.loanAprPercentOverride}%`);
  }
  if (applied.workHoursPerWeekOverride !== undefined) {
    parts.push(`workHoursPerWeekOverride: ${applied.workHoursPerWeekOverride} hrs/wk`);
  }
  if (applied.tuitionInflationPercentOverride !== undefined) {
    parts.push(`tuitionInflationPercentOverride: ${applied.tuitionInflationPercentOverride}%`);
  }
  if (applied.creditsPerSemesterOverride !== undefined) {
    parts.push(`creditsPerSemesterOverride: ${applied.creditsPerSemesterOverride} cr/sem`);
  }
  if (applied.apOrTransferCreditsOverride !== undefined) {
    parts.push(`apOrTransferCreditsOverride: ${applied.apOrTransferCreditsOverride} cr`);
  }
  if (applied.summerCreditsPerYearOverride !== undefined) {
    parts.push(`summerCreditsPerYearOverride: ${applied.summerCreditsPerYearOverride} cr/yr`);
  }
  if (applied.failedOrRetakenCreditsOverride !== undefined) {
    parts.push(`failedOrRetakenCreditsOverride: ${applied.failedOrRetakenCreditsOverride} cr`);
  }
  return parts.join(", ");
}

function resolveOptionName(results: SimulationResult[], optionId: string): string {
  return results.find((result) => result.optionId === optionId)?.optionName ?? optionId;
}

/**
 * Format a single CSV cell per RFC-4180 while neutralizing spreadsheet formula injection.
 * Finite numeric inputs are emitted directly as numbers so non-negative totals remain numeric;
 * string inputs whose raw or left-trimmed value starts with `=`, `+`, `-`, `@`, `\t`, or `\r`
 * are prefixed with `'` before RFC-4180 quoting.
 */
export function csvCell(value: string | number): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "0";
    return value === 0 ? "0" : String(value);
  }

  const needsFormulaGuard =
    FORMULA_INJECTION_PREFIX_RE.test(value) ||
    FORMULA_INJECTION_PREFIX_RE.test(value.trimStart());
  const neutralized = needsFormulaGuard ? `'${value}` : value;

  if (CSV_QUOTE_REQUIRED_RE.test(neutralized) || neutralized.startsWith("'")) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }

  return neutralized;
}

/**
 * Export a degree comparison report in Markdown with escaped user text,
 * formatted USD or VND metrics, winner callouts, and cashflow alerts.
 */
export function exportComparisonMarkdown(
  profile: StudentProfile,
  summary: ComparisonSummary,
  currency: DisplayCurrency = "USD",
): string {
  const currencyNote =
    currency === "VND"
      ? ` | **Currency:** VND (1 USD = ${USD_TO_VND_RATE.toLocaleString("en-US")} VND)`
      : "";
  const lines: string[] = [
    `# UniAtlas Cost & Debt Comparison — ${escapeMarkdownText(profile.name)}`,
    "",
    `**Division:** ${escapeMarkdownText(profile.division)} | **Major:** ${escapeMarkdownText(profile.major)} | **Expected Starting Salary:** ${formatAmount(profile.expectedStartingSalary, currency)}${currencyNote} | **What-If:** ${formatAppliedWhatIf(summary.appliedWhatIf)}`,
    "",
    "| Option | Gross Cost | Total Aid | Debt at Graduation | Monthly Payment | Total Interest | Break-Even ROI (yrs) | Risk |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ];

  for (const result of summary.results) {
    lines.push(
      `| ${escapeMarkdownText(result.optionName)} | ${formatAmount(result.totalGrossCost, currency)} | ${formatAmount(result.totalAid, currency)} | ${formatAmount(result.totalDebtAtGraduation, currency)} | ${formatAmount(result.monthlyLoanPayment, currency)} | ${formatAmount(result.totalLoanInterest, currency)} | ${result.breakEvenRoiYears} | ${escapeMarkdownText(result.riskLevel)} |`,
    );
  }

  const lowestDebtName = resolveOptionName(summary.results, summary.lowestDebtOptionId);
  const fastestRoiName = resolveOptionName(summary.results, summary.fastestRoiOptionId);

  lines.push(
    "",
    "## Winner Summary",
    `- **Lowest Debt:** ${escapeMarkdownText(lowestDebtName)}`,
    `- **Fastest ROI:** ${escapeMarkdownText(fastestRoiName)}`,
    `- **Max Debt Savings:** ${formatAmount(summary.maxDebtSavingsUsd, currency)}`,
    "",
    "## Cashflow Alerts",
  );

  const alertLines = summary.results.flatMap((result) =>
    result.alerts.map((alert) => {
      const yearSuffix = alert.year !== undefined ? `, Year ${alert.year}` : "";
      return `- [${alert.severity.toUpperCase()}] **${escapeMarkdownText(result.optionName)}** (${alert.code}${yearSuffix}): ${escapeMarkdownText(alert.message)}`;
    }),
  );

  if (alertLines.length === 0) {
    lines.push("- None");
  } else {
    lines.push(...alertLines);
  }

  return `${lines.join("\n")}\n`;
}

/**
 * Export a comparison summary as RFC-4180 CSV with formula-injection protection.
 */
export function exportComparisonCsv(
  summary: ComparisonSummary,
  currency: DisplayCurrency = "USD",
): string {
  const headers = currency === "VND" ? CSV_HEADERS_VND : CSV_HEADERS_USD;
  const rows: string[] = [headers.join(",")];

  for (const result of summary.results) {
    const cells = [
      csvCell(result.optionId),
      csvCell(result.optionName),
      csvCell(result.optionType),
      csvCell(scaleCsvMoney(result.totalGrossCost, currency)),
      csvCell(scaleCsvMoney(result.totalAid, currency)),
      csvCell(scaleCsvMoney(result.totalWorkIncome, currency)),
      csvCell(scaleCsvMoney(result.totalFamilyPaid, currency)),
      csvCell(scaleCsvMoney(result.totalDebtAtGraduation, currency)),
      csvCell(scaleCsvMoney(result.monthlyLoanPayment, currency)),
      csvCell(scaleCsvMoney(result.totalLoanInterest, currency)),
      csvCell(scaleCsvMoney(result.totalRepayment, currency)),
      csvCell(result.breakEvenRoiYears),
      csvCell(result.riskLevel),
      csvCell(result.alerts.length),
    ];
    rows.push(cells.join(","));
  }

  return `${rows.join("\n")}\n`;
}
