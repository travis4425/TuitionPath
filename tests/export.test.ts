import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { exportComparisonCsv, exportComparisonMarkdown } from "../src/core/export";
import type { ComparisonSummary, SimulationResult, StudentProfile } from "../src/core/types";

const SAMPLE_PROFILE: StudentProfile = {
  name: "Alex Rivera",
  division: "College/University",
  major: "Computer Science",
  expectedStartingSalary: 82_000,
  annualFamilyContribution: 5_000,
  workHoursPerWeek: 12,
  hourlyWage: 16,
  weeksPerYear: 30,
  defaultLoanAprPercent: 6.5,
  loanTermYears: 10,
};

function makeResult(overrides: Partial<SimulationResult> = {}): SimulationResult {
  return {
    optionId: "opt-1",
    optionName: "State University",
    optionType: "public_in_state",
    semesters: [],
    years: [],
    studySemestersCount: 8,
    coopSemestersCount: 0,
    summerTermsCount: 0,
    calendarYearsToGraduate: 4,
    totalCreditsRequiredOnCampus: 120,
    overloadAndRetakeExtraTuitionUsd: 0,
    totalCoopEarningsUsd: 0,
    earlyOrDelayedSalaryImpactUsd: 0,
    trueNetEconomicCostUsd: 82_499.6,
    totalGrossCost: 92_000,
    totalAid: 20_000,
    totalWorkIncome: 23_040,
    totalFamilyPaid: 20_000,
    totalDebtAtGraduation: 28_960,
    monthlyLoanPayment: 328.83,
    totalLoanInterest: 10_499.6,
    totalRepayment: 39_459.6,
    breakEvenRoiYears: 2.2,
    alerts: [],
    riskLevel: "low",
    ...overrides,
  };
}

function makeSummary(
  results: SimulationResult[],
  overrides: Partial<ComparisonSummary> = {},
): ComparisonSummary {
  return {
    results,
    lowestDebtOptionId: results[0]?.optionId ?? "",
    fastestRoiOptionId: results[0]?.optionId ?? "",
    bestEconomicOptionId: results[0]?.optionId ?? "",
    fastestGradOptionId: results[0]?.optionId ?? "",
    maxDebtSavingsUsd: 18_500,
    playbook: [],
    appliedWhatIf: {
      loseMeritAfterYear1: false,
    },
    ...overrides,
  };
}

describe("exportComparisonMarkdown", () => {
  it("renders title, metadata, formatted USD table rows, winner callout, and alerts", () => {
    const optTransfer = makeResult({
      optionId: "transfer",
      optionName: "2+2 Transfer Path",
      optionType: "transfer_2plus2",
      totalGrossCost: 70_000,
      totalAid: 16_000,
      totalDebtAtGraduation: 10_460,
      monthlyLoanPayment: 118.77,
      totalLoanInterest: 3_792.4,
      totalRepayment: 14_252.4,
      breakEvenRoiYears: 1.6,
      riskLevel: "low",
      alerts: [],
    });
    const optPrivate = makeResult({
      optionId: "private",
      optionName: "Private Merit College",
      optionType: "private_merit",
      totalGrossCost: 168_000,
      totalAid: 88_000,
      totalDebtAtGraduation: 36_960,
      monthlyLoanPayment: 419.67,
      totalLoanInterest: 13_400.4,
      totalRepayment: 50_360.4,
      breakEvenRoiYears: 3.1,
      riskLevel: "high",
      alerts: [
        {
          code: "SCHOLARSHIP_LOSS",
          severity: "warning",
          year: 2,
          message: "Losing $22,000/yr merit aid starting Year 2 adds $66,000 in unmet cost.",
        },
        {
          code: "ANNUAL_LOAN_SPIKE",
          severity: "critical",
          year: 3,
          message: "Year 3 borrowing spikes to $24,500.",
        },
      ],
    });

    const summary = makeSummary([optTransfer, optPrivate], {
      lowestDebtOptionId: "transfer",
      fastestRoiOptionId: "transfer",
      maxDebtSavingsUsd: 26_500,
      appliedWhatIf: {
        loseMeritAfterYear1: true,
        loanAprPercentOverride: 7.25,
      },
    });

    const md = exportComparisonMarkdown(SAMPLE_PROFILE, summary);

    assert.match(md, /^# UniAtlas Cost & Debt Comparison — Alex Rivera/m);
    assert.match(md, /College\/University/);
    assert.match(md, /Computer Science/);
    assert.match(md, /\$82,000/);
    assert.match(md, /loseMeritAfterYear1:\s*true/i);
    assert.match(md, /7\.25%/);

    // Table headers
    assert.match(
      md,
      /\|\s*Option\s*\|\s*Gross Cost\s*\|\s*Total Aid\s*\|\s*Debt at Graduation\s*\|\s*Monthly Payment\s*\|\s*Total Interest\s*\|\s*Break-Even ROI \(yrs\)\s*\|\s*Risk\s*\|/,
    );

    // Formatted USD rows
    assert.match(md, /\|\s*2\+2 Transfer Path\s*\|\s*\$70,000\s*\|\s*\$16,000\s*\|\s*\$10,460\s*\|\s*\$118\.77\s*\|\s*\$3,792\.40\s*\|\s*1\.6\s*\|\s*low\s*\|/);
    assert.match(md, /\|\s*Private Merit College\s*\|\s*\$168,000\s*\|\s*\$88,000\s*\|\s*\$36,960\s*\|\s*\$419\.67\s*\|\s*\$13,400\.40\s*\|\s*3\.1\s*\|\s*high\s*\|/);

    // Winner callout
    assert.match(md, /Lowest Debt.*2\+2 Transfer Path/);
    assert.match(md, /Fastest ROI.*2\+2 Transfer Path/);
    assert.match(md, /Max Debt Savings.*\$26,500/);

    // Alerts section
    assert.match(md, /SCHOLARSHIP_LOSS/);
    assert.match(md, /ANNUAL_LOAN_SPIKE/);
    assert.match(md, /Year 3 borrowing spikes to \$24,500/);
  });

  it("escapes pipes and neutralizes newlines in profile and option names so table structure holds", () => {
    const dirtyProfile: StudentProfile = {
      ...SAMPLE_PROFILE,
      name: "Jordan | Hacker\n## Injected Heading",
      major: "Math |\r\nData",
    };
    const dirtyOption = makeResult({
      optionId: "dirty",
      optionName: "Evil | College\n| Fake | Row |",
      alerts: [
        {
          code: "ANNUAL_LOAN_SPIKE",
          severity: "warning",
          year: 2,
          message: "Alert | with pipe\nand newline",
        },
      ],
    });
    const summary = makeSummary([dirtyOption], {
      lowestDebtOptionId: "dirty",
      fastestRoiOptionId: "dirty",
      maxDebtSavingsUsd: 0,
    });

    const md = exportComparisonMarkdown(dirtyProfile, summary);

    // Header must remain a single line without injected markdown heading
    const firstLine = md.split("\n")[0];
    assert.equal(firstLine, "# UniAtlas Cost & Debt Comparison — Jordan \\| Hacker ## Injected Heading");
    assert.equal(md.includes("\n## Injected Heading"), false);

    // Table data row must contain escaped pipes and no raw newline inside the row
    const tableLines = md.split("\n").filter((line) => line.startsWith("|"));
    assert.equal(tableLines.length, 3); // header + separator + 1 data row
    assert.ok(tableLines[2].includes("Evil \\| College \\| Fake \\| Row \\|"));
    assert.equal(md.includes("\n| Fake | Row |"), false);

    // Major and alert message must also escape pipes and strip CR/LF
    assert.ok(md.includes("**Major:** Math \\| Data"));
    assert.equal(md.includes("\nData"), false);
    assert.ok(md.includes(": Alert \\| with pipe and newline"));
    assert.equal(md.includes("\nand newline"), false);
  });

  it("escapes backslashes before pipes so School\\|Name cannot leave an unescaped delimiter", () => {
    const trickyOption = makeResult({
      optionId: "tricky",
      optionName: "School\\|Name",
    });
    const summary = makeSummary([trickyOption], {
      lowestDebtOptionId: "tricky",
      fastestRoiOptionId: "tricky",
      maxDebtSavingsUsd: 0,
    });

    const md = exportComparisonMarkdown(SAMPLE_PROFILE, summary);
    const tableLines = md.split("\n").filter((line) => line.startsWith("|"));

    assert.equal(tableLines.length, 3);
    assert.ok(tableLines[2].includes("| School\\\\\\|Name |"));
    assert.ok(md.includes("- **Lowest Debt:** School\\\\\\|Name"));
    assert.equal(md.includes("School\\\\|Name"), false);
  });

  it("formats VND exports cleanly and includes includeLivingCosts and academic What-If overrides", () => {
    const opt = makeResult({
      optionId: "vn-opt",
      optionName: "HUST",
      totalGrossCost: 10_000,
      totalAid: 2_000,
      totalDebtAtGraduation: 5_000,
      monthlyLoanPayment: 100,
      totalLoanInterest: 500,
    });
    const summary = makeSummary([opt], {
      lowestDebtOptionId: "vn-opt",
      fastestRoiOptionId: "vn-opt",
      maxDebtSavingsUsd: 1_000,
      appliedWhatIf: {
        loseMeritAfterYear1: false,
        includeLivingCosts: false,
        creditsPerSemesterOverride: 18,
        apOrTransferCreditsOverride: 15,
        summerCreditsPerYearOverride: 3,
        failedOrRetakenCreditsOverride: 6,
      },
    });

    const mdVnd = exportComparisonMarkdown(SAMPLE_PROFILE, summary, "VND");
    assert.match(mdVnd, /^# UniAtlas Cost & Debt Comparison — Alex Rivera/m);
    assert.ok(mdVnd.includes("Currency:** VND (1 USD = 25,400 VND)"));
    assert.ok(mdVnd.includes("254,000,000 VND"));
    assert.ok(mdVnd.includes("includeLivingCosts: false"));
    assert.ok(mdVnd.includes("creditsPerSemesterOverride: 18 cr/sem"));
    assert.ok(mdVnd.includes("apOrTransferCreditsOverride: 15 cr"));
    assert.ok(mdVnd.includes("summerCreditsPerYearOverride: 3 cr/yr"));
    assert.ok(mdVnd.includes("failedOrRetakenCreditsOverride: 6 cr"));

    const csvVnd = exportComparisonCsv(summary, "VND");
    const lines = csvVnd.trimEnd().split("\n");
    assert.ok(lines[0].includes("total_gross_cost_vnd,total_aid_vnd"));
    assert.ok(lines[1].includes("254000000,50800000"));
  });
});

describe("exportComparisonCsv", () => {
  it("writes the exact header row and cleanly formats numeric and string columns", () => {
    const summary = makeSummary([
      makeResult({
        optionId: "state-u",
        optionName: "State University",
        optionType: "public_in_state",
        totalGrossCost: 92_000,
        totalAid: 20_000,
        totalWorkIncome: 23_040,
        totalFamilyPaid: 20_000,
        totalDebtAtGraduation: 28_960,
        monthlyLoanPayment: 328.83,
        totalLoanInterest: 10_499.6,
        totalRepayment: 39_459.6,
        breakEvenRoiYears: 2.2,
        riskLevel: "moderate",
        alerts: [
          {
            code: "ANNUAL_LOAN_SPIKE",
            severity: "warning",
            year: 4,
            message: "Year 4 spike",
          },
        ],
      }),
    ]);

    const csv = exportComparisonCsv(summary);
    const lines = csv.trimEnd().split("\n");

    assert.equal(lines.length, 2);
    assert.equal(
      lines[0],
      "option_id,option_name,option_type,total_gross_cost,total_aid,total_work_income,total_family_paid,total_debt_at_graduation,monthly_loan_payment,total_loan_interest,total_repayment,break_even_roi_years,risk_level,alert_count",
    );
    assert.equal(
      lines[1],
      "state-u,State University,public_in_state,92000,20000,23040,20000,28960,328.83,10499.6,39459.6,2.2,moderate,1",
    );
  });

  it("applies RFC-4180 quoting for commas, quotes, and newlines", () => {
    const summary = makeSummary([
      makeResult({
        optionId: "opt,1",
        optionName: 'State "Flagship", Campus\nNorth',
      }),
    ]);

    const csv = exportComparisonCsv(summary);
    const dataPortion = csv.slice(csv.indexOf("\n") + 1).trimEnd();

    assert.ok(dataPortion.startsWith('"opt,1","State ""Flagship"", Campus\nNorth",'));
  });

  it("neutralizes spreadsheet formula-injection payloads starting with =, +, -, @, \\t, or \\r (and leading whitespace)", () => {
    const payloads = [
      "=CMD('calc')",
      "+1+1",
      "-2+3",
      "@SUM(A1:A2)",
      "\t=1",
      "\r=1",
      "  =HYPERLINK(\"http://evil.example\")",
    ];

    const summary = makeSummary(
      payloads.map((payload, idx) =>
        makeResult({
          optionId: `id-${idx}`,
          optionName: payload,
        }),
      ),
    );

    const csv = exportComparisonCsv(summary);

    // Every dangerous payload must have a leading apostrophe inside RFC-4180 quotes
    assert.ok(csv.includes('"\'=CMD(\'calc\')"'), "missing neutralization for = payload");
    assert.ok(csv.includes('"\'+1+1"'), "missing neutralization for + payload");
    assert.ok(csv.includes('"\'-2+3"'), "missing neutralization for - payload");
    assert.ok(csv.includes('"\'@SUM(A1:A2)"'), "missing neutralization for @ payload");
    assert.ok(csv.includes('"\'\t=1"'), "missing neutralization for \\t payload");
    assert.ok(csv.includes('"\'\r=1"'), "missing neutralization for \\r payload");
    assert.ok(
      csv.includes('"\'  =HYPERLINK(""http://evil.example"")"'),
      "missing neutralization for leading-whitespace formula payload",
    );
  });
});
