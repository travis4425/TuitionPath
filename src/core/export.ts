import type { ComparisonSummary, SimulationResult, StudentProfile } from "./types";

const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r]/;
const CSV_QUOTE_REQUIRED_RE = /[",\n\r]/;

const CSV_HEADERS = [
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

/**
 * Neutralize Markdown table delimiters and line breaks so user-supplied text
 * cannot break table alignment or inject new Markdown blocks.
 */
function escapeMarkdownText(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\\/g, "\\\\").replace(/\|/g, "\\|").trim();
}

function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0";
  const rounded = Math.round(value * 100) / 100;
  const normalized = rounded === 0 ? 0 : rounded;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(normalized) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(normalized);
}

function formatAppliedWhatIf(applied: ComparisonSummary["appliedWhatIf"]): string {
  const parts = [`loseMeritAfterYear1: ${applied.loseMeritAfterYear1}`];
  if (applied.loanAprPercentOverride !== undefined) {
    parts.push(`loanAprPercentOverride: ${applied.loanAprPercentOverride}%`);
  }
  if (applied.workHoursPerWeekOverride !== undefined) {
    parts.push(`workHoursPerWeekOverride: ${applied.workHoursPerWeekOverride} hrs/wk`);
  }
  if (applied.tuitionInflationPercentOverride !== undefined) {
    parts.push(`tuitionInflationPercentOverride: ${applied.tuitionInflationPercentOverride}%`);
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
 * Export a 4-year comparison report in Markdown with escaped user text,
 * formatted USD metrics, winner callouts, and cashflow alerts.
 */
export function exportComparisonMarkdown(
  profile: StudentProfile,
  summary: ComparisonSummary,
): string {
  const lines: string[] = [
    `# TuitionPath 4-Year Comparison — ${escapeMarkdownText(profile.name)}`,
    "",
    `**Division:** ${escapeMarkdownText(profile.division)} | **Major:** ${escapeMarkdownText(profile.major)} | **Expected Starting Salary:** ${formatUsd(profile.expectedStartingSalary)} | **What-If:** ${formatAppliedWhatIf(summary.appliedWhatIf)}`,
    "",
    "| Option | Gross Cost | Total Aid | Debt at Graduation | Monthly Payment | Total Interest | Break-Even ROI (yrs) | Risk |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ];

  for (const result of summary.results) {
    lines.push(
      `| ${escapeMarkdownText(result.optionName)} | ${formatUsd(result.totalGrossCost)} | ${formatUsd(result.totalAid)} | ${formatUsd(result.totalDebtAtGraduation)} | ${formatUsd(result.monthlyLoanPayment)} | ${formatUsd(result.totalLoanInterest)} | ${result.breakEvenRoiYears} | ${escapeMarkdownText(result.riskLevel)} |`,
    );
  }

  const lowestDebtName = resolveOptionName(summary.results, summary.lowestDebtOptionId);
  const fastestRoiName = resolveOptionName(summary.results, summary.fastestRoiOptionId);

  lines.push(
    "",
    "## Winner Summary",
    `- **Lowest Debt:** ${escapeMarkdownText(lowestDebtName)}`,
    `- **Fastest ROI:** ${escapeMarkdownText(fastestRoiName)}`,
    `- **Max Debt Savings:** ${formatUsd(summary.maxDebtSavingsUsd)}`,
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
 * Export a 4-year comparison summary as RFC-4180 CSV with formula-injection protection.
 */
export function exportComparisonCsv(summary: ComparisonSummary): string {
  const rows: string[] = [CSV_HEADERS.join(",")];

  for (const result of summary.results) {
    const cells = [
      csvCell(result.optionId),
      csvCell(result.optionName),
      csvCell(result.optionType),
      csvCell(result.totalGrossCost),
      csvCell(result.totalAid),
      csvCell(result.totalWorkIncome),
      csvCell(result.totalFamilyPaid),
      csvCell(result.totalDebtAtGraduation),
      csvCell(result.monthlyLoanPayment),
      csvCell(result.totalLoanInterest),
      csvCell(result.totalRepayment),
      csvCell(result.breakEvenRoiYears),
      csvCell(result.riskLevel),
      csvCell(result.alerts.length),
    ];
    rows.push(cells.join(","));
  }

  return `${rows.join("\n")}\n`;
}
