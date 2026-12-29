import {
  USD_TO_VND_RATE,
  type ComparisonSummary,
  type DisplayCurrency,
  type SimulationResult,
  type StudentProfile,
} from "./types.js";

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
  "total_funding_gap_usd",
  "annual_funding_gap_usd",
  "visa_pof_required_y1_usd",
  "visa_pof_shortfall_y1_usd",
  "cost_to_salary_multiple",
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
  "total_funding_gap_vnd",
  "annual_funding_gap_vnd",
  "visa_pof_required_y1_vnd",
  "visa_pof_shortfall_y1_vnd",
  "cost_to_salary_multiple",
  "risk_level",
  "alert_count",
] as const;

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

function roundMoney2(value: number): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  return Math.round(value * 100) / 100;
}

function resolveFundingAccounting(result: SimulationResult): {
  aidAppliedUsd: number;
  availableSelfUsd: number;
  appliedSelfUsd: number;
  surplusUsd: number;
  fundingGapUsd: number;
} {
  const fundingGapUsd = roundMoney2(
    Math.max(0, result.totalFundingGapUsd ?? result.totalDebtAtGraduation),
  );
  const grossCost = roundMoney2(Math.max(0, result.totalGrossCost));
  const aidAppliedUsd =
    result.totalAidAppliedUsd !== undefined
      ? roundMoney2(Math.max(0, result.totalAidAppliedUsd))
      : roundMoney2(Math.min(grossCost, Math.max(0, result.totalAid)));
  const availableSelfUsd =
    result.availableSelfFundingUsd !== undefined
      ? roundMoney2(Math.max(0, result.availableSelfFundingUsd))
      : roundMoney2(
          Math.max(
            0,
            result.totalFamilyPaid + result.totalWorkIncome + (result.totalCoopEarningsUsd ?? 0),
          ),
        );
  const costAfterAid = roundMoney2(Math.max(0, grossCost - aidAppliedUsd));
  const appliedSelfUsd =
    result.appliedSelfFundingUsd !== undefined
      ? roundMoney2(Math.max(0, result.appliedSelfFundingUsd))
      : roundMoney2(Math.min(availableSelfUsd, Math.max(0, costAfterAid - fundingGapUsd)));
  const surplusUsd =
    result.surplusFundingUsd !== undefined
      ? roundMoney2(Math.max(0, result.surplusFundingUsd))
      : roundMoney2(Math.max(0, availableSelfUsd - appliedSelfUsd));
  return { aidAppliedUsd, availableSelfUsd, appliedSelfUsd, surplusUsd, fundingGapUsd };
}

function resolveAppliedSelfSplit(
  result: SimulationResult,
  appliedSelfUsd: number,
): { appliedWorkUsd: number; appliedFamilyUsd: number } {
  const rawWork = roundMoney2(
    Math.max(0, result.totalWorkIncome + (result.totalCoopEarningsUsd ?? 0)),
  );
  const rawFamily = roundMoney2(Math.max(0, result.totalFamilyPaid));
  if (rawWork + rawFamily <= appliedSelfUsd + 1e-6) {
    return { appliedWorkUsd: rawWork, appliedFamilyUsd: rawFamily };
  }
  const appliedFamilyUsd = roundMoney2(Math.min(rawFamily, appliedSelfUsd));
  const appliedWorkUsd = roundMoney2(
    Math.min(rawWork, Math.max(0, appliedSelfUsd - appliedFamilyUsd)),
  );
  return { appliedWorkUsd, appliedFamilyUsd };
}

/**
 * Format a single CSV cell per RFC-4180 while neutralizing spreadsheet formula injection.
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
 * honest Funding Gap & Visa PoF metrics (zero fabricated bank loans),
 * winner callouts, and cashflow/legal alerts.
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
    `# UniAtlas Cost & Funding Gap Comparison — ${escapeMarkdownText(profile.name)}`,
    "",
    `**Division:** ${escapeMarkdownText(profile.division)} | **Major:** ${escapeMarkdownText(profile.major)} | **Est. Gross Starting Salary:** ${formatAmount(profile.expectedStartingSalary, currency)}${currencyNote} | **What-If:** ${formatAppliedWhatIf(summary.appliedWhatIf)}`,
    "",
    "> *Independence notice: UniAtlas does NOT provide, broker, or model bank loans. All figures reflect published tuition, verified aid, family budget, legal part-time work caps, and official Year-1 Visa Proof-of-Funds.*",
    "",
    "| Option | Gross Cost | Total Aid | Total Funding Gap | Annual Gap | Y1 Visa PoF Shortfall | Cost/Salary (x) | Risk |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ];

  for (const result of summary.results) {
    const pofShortfall = result.visaPof?.shortfallUsd ?? 0;
    const gapTotal = result.totalFundingGapUsd ?? result.totalDebtAtGraduation;
    const gapAnnual = result.annualFundingGapUsd ?? 0;
    const multiple = result.costToSalaryMultiple ?? result.breakEvenRoiYears;
    lines.push(
      `| ${escapeMarkdownText(result.optionName)} | ${formatAmount(result.totalGrossCost, currency)} | ${formatAmount(result.totalAid, currency)} | ${formatAmount(gapTotal, currency)} | ${formatAmount(gapAnnual, currency)} | ${formatAmount(pofShortfall, currency)} | ${multiple}x | ${escapeMarkdownText(result.riskLevel)} |`,
    );
  }

  lines.push("", "## Funding Breakdown (Applied vs. Surplus)");
  for (const result of summary.results) {
    const { aidAppliedUsd, availableSelfUsd, appliedSelfUsd, surplusUsd, fundingGapUsd } =
      resolveFundingAccounting(result);
    const surplusNote =
      surplusUsd > 0
        ? `; Unused Surplus: ${formatAmount(surplusUsd, currency)} (not spent on college costs)`
        : "";
    lines.push(
      `- **${escapeMarkdownText(result.optionName)}**: Total Cost ${formatAmount(result.totalGrossCost, currency)} = Aid Applied ${formatAmount(aidAppliedUsd, currency)} + Self-Funded Applied ${formatAmount(appliedSelfUsd, currency)} + Funding Gap ${formatAmount(fundingGapUsd, currency)} (Available Self-Funding: ${formatAmount(availableSelfUsd, currency)}${surplusNote})`,
    );
  }

  const lowestGapName = resolveOptionName(summary.results, summary.lowestDebtOptionId);
  const lowestMultipleName = resolveOptionName(summary.results, summary.fastestRoiOptionId);
  const hasHypothetical = summary.results.some((r) => r.fundingCertainty === "hypothetical");
  const baselineLowestResult =
    summary.results.length > 0
      ? summary.results.reduce((a, b) =>
          (b.baselineFundingGapUsd ?? b.totalFundingGapUsd) <
          (a.baselineFundingGapUsd ?? a.totalFundingGapUsd)
            ? b
            : a,
        )
      : null;

  lines.push(
    "",
    "## Winner Summary",
    `- **Lowest Funding Gap${hasHypothetical ? " (With Simulated Hypothetical Aid)" : ""}:** ${escapeMarkdownText(lowestGapName)}`,
    ...(hasHypothetical && baselineLowestResult
      ? [
          `- **Lowest Baseline Funding Gap (Without Confirmed Scholarship):** ${escapeMarkdownText(baselineLowestResult.optionName)} (${formatAmount(baselineLowestResult.baselineFundingGapUsd ?? baselineLowestResult.totalFundingGapUsd, currency)})`,
        ]
      : []),
    `- **Lowest Cost/Salary Multiple:** ${escapeMarkdownText(lowestMultipleName)}`,
    `- **Max Funding Gap Savings${hasHypothetical ? " (Conditional on Hypothetical Aid)" : ""}:** ${formatAmount(summary.maxDebtSavingsUsd, currency)}`,
  );

  if (hasHypothetical) {
    lines.push(
      "",
      "## Scenario Separation (Without Confirmed Scholarship vs. Hypothetical)",
      ...summary.results.map((r) => {
        const baseGap = r.baselineFundingGapUsd ?? r.totalFundingGapUsd;
        const simGap = r.totalFundingGapUsd ?? r.totalDebtAtGraduation;
        const label =
          r.fundingCertainty === "hypothetical"
            ? `Hypothetical (${escapeMarkdownText(r.activeScholarshipName ?? "simulated scholarship")})`
            : "Confirmed Baseline";
        return `- **${escapeMarkdownText(r.optionName)}** [${label}]: Without confirmed scholarship = ${formatAmount(baseGap, currency)} gap | With simulated aid = ${formatAmount(simGap, currency)} gap`;
      }),
    );
  }

  lines.push("", "## Cashflow & Legal Alerts");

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
    const { aidAppliedUsd, appliedSelfUsd, fundingGapUsd } = resolveFundingAccounting(result);
    const { appliedWorkUsd, appliedFamilyUsd } = resolveAppliedSelfSplit(result, appliedSelfUsd);
    const gapAnnual = result.annualFundingGapUsd ?? 0;
    const pofReq = result.visaPof?.totalRequiredYear1Usd ?? 0;
    const pofShort = result.visaPof?.shortfallUsd ?? 0;
    const multiple = result.costToSalaryMultiple ?? result.breakEvenRoiYears;
    const cells = [
      csvCell(result.optionId),
      csvCell(result.optionName),
      csvCell(result.optionType),
      csvCell(scaleCsvMoney(result.totalGrossCost, currency)),
      csvCell(scaleCsvMoney(aidAppliedUsd, currency)),
      csvCell(scaleCsvMoney(appliedWorkUsd, currency)),
      csvCell(scaleCsvMoney(appliedFamilyUsd, currency)),
      csvCell(scaleCsvMoney(fundingGapUsd, currency)),
      csvCell(scaleCsvMoney(gapAnnual, currency)),
      csvCell(scaleCsvMoney(pofReq, currency)),
      csvCell(scaleCsvMoney(pofShort, currency)),
      csvCell(multiple),
      csvCell(result.riskLevel),
      csvCell(result.alerts.length),
    ];
    rows.push(cells.join(","));
  }

  return `${rows.join("\n")}\n`;
}
