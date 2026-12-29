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
    trueNetEconomicCostUsd: 72_000,
    totalTuitionFeesUsd: 44_000,
    totalAdmissionFeesUsd: 0,
    totalMandatoryFeesUsd: 0,
    totalLivingCostUsd: 48_000,
    totalGrossCost: 92_000,
    totalAid: 20_000,
    totalWorkIncome: 23_040,
    totalFamilyPaid: 20_000,
    totalFundingGapUsd: 28_960,
    annualFundingGapUsd: 7_240,
    costToSalaryMultiple: 0.9,
    visaPof: {
      region: "US",
      status: "shortfall",
      year1NetTuitionUsd: 10_000,
      officialLivingPofUsd: 12_000,
      officialLivingPofLocal: null,
      localCurrency: "USD",
      totalRequiredYear1Usd: 22_000,
      upfrontLiquidFundsUsd: 5_000,
      shortfallUsd: 17_000,
      year1CoveragePercent: 45,
      holdingRule: "SEVP I-20 financial proof.",
      pofSourceLabel: "DHS SEVP",
      pofUrl: "https://studyinthestates.dhs.gov",
    },
    effectiveWorkHoursPerWeek: 12,
    legalWorkHourCap: 20,
    totalDebtAtGraduation: 28_960,
    monthlyLoanPayment: 0,
    totalLoanInterest: 0,
    totalRepayment: 28_960,
    breakEvenRoiYears: 0.9,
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
  it("renders title, independence notice, Funding Gap & Visa PoF USD table rows, winner callout, and alerts", () => {
    const optTransfer = makeResult({
      optionId: "transfer",
      optionName: "2+2 Transfer Path",
      optionType: "transfer_2plus2",
      totalGrossCost: 70_000,
      totalAid: 16_000,
      totalFundingGapUsd: 10_460,
      annualFundingGapUsd: 2_615,
      totalDebtAtGraduation: 10_460,
      costToSalaryMultiple: 0.7,
      breakEvenRoiYears: 0.7,
      visaPof: { ...makeResult().visaPof, shortfallUsd: 8_000 },
      riskLevel: "low",
      alerts: [],
    });
    const optPrivate = makeResult({
      optionId: "private",
      optionName: "Private Merit College",
      optionType: "private_merit",
      totalGrossCost: 168_000,
      totalAid: 88_000,
      totalFundingGapUsd: 36_960,
      annualFundingGapUsd: 9_240,
      totalDebtAtGraduation: 36_960,
      costToSalaryMultiple: 1.5,
      breakEvenRoiYears: 1.5,
      visaPof: { ...makeResult().visaPof, shortfallUsd: 25_000 },
      riskLevel: "high",
      alerts: [
        {
          code: "SCHOLARSHIP_LOSS",
          severity: "warning",
          year: 2,
          message: "Losing $22,000/yr merit aid starting Year 2 adds $66,000 in unmet cost.",
        },
        {
          code: "FUNDING_GAP_UNCOVERED",
          severity: "critical",
          message: "Unfunded gap of $36,960 (46.2% of net cost).",
        },
      ],
    });

    const summary = makeSummary([optTransfer, optPrivate], {
      lowestDebtOptionId: "transfer",
      fastestRoiOptionId: "transfer",
      maxDebtSavingsUsd: 26_500,
      appliedWhatIf: {
        loseMeritAfterYear1: true,
        workHoursPerWeekOverride: 15,
      },
    });

    const md = exportComparisonMarkdown(SAMPLE_PROFILE, summary);

    assert.match(md, /^# UniAtlas Cost & Funding Gap Comparison — Alex Rivera/m);
    assert.ok(md.includes("UniAtlas does NOT provide, broker, or model bank loans"));
    assert.match(md, /College\/University/);
    assert.match(md, /Computer Science/);
    assert.match(md, /\$82,000/);
    assert.match(md, /loseMeritAfterYear1:\s*true/i);
    assert.match(md, /15 hrs\/wk/);

    assert.match(
      md,
      /\|\s*Option\s*\|\s*Gross Cost\s*\|\s*Total Aid\s*\|\s*Total Funding Gap\s*\|\s*Annual Gap\s*\|\s*Y1 Visa PoF Shortfall\s*\|\s*Cost\/Salary \(x\)\s*\|\s*Risk\s*\|/,
    );
    assert.match(md, /\|\s*2\+2 Transfer Path\s*\|\s*\$70,000\s*\|\s*\$16,000\s*\|\s*\$10,460\s*\|\s*\$2,615\s*\|\s*\$8,000\s*\|\s*0\.7x\s*\|\s*low\s*\|/);
    assert.match(md, /\|\s*Private Merit College\s*\|\s*\$168,000\s*\|\s*\$88,000\s*\|\s*\$36,960\s*\|\s*\$9,240\s*\|\s*\$25,000\s*\|\s*1\.5x\s*\|\s*high\s*\|/);

    assert.match(md, /Lowest Funding Gap.*2\+2 Transfer Path/);
    assert.match(md, /Lowest Cost\/Salary Multiple.*2\+2 Transfer Path/);
    assert.match(md, /Max Funding Gap Savings.*\$26,500/);

    assert.match(md, /SCHOLARSHIP_LOSS/);
    assert.match(md, /FUNDING_GAP_UNCOVERED/);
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
          code: "FUNDING_GAP_UNCOVERED",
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

    const firstLine = md.split("\n")[0];
    assert.equal(firstLine, "# UniAtlas Cost & Funding Gap Comparison — Jordan \\| Hacker ## Injected Heading");
    assert.equal(md.includes("\n## Injected Heading"), false);

    const tableLines = md.split("\n").filter((line) => line.startsWith("|"));
    assert.equal(tableLines.length, 3);
    assert.ok(tableLines[2].includes("Evil \\| College \\| Fake \\| Row \\|"));
    assert.equal(md.includes("\n| Fake | Row |"), false);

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
    assert.ok(md.includes("- **Lowest Funding Gap:** School\\\\\\|Name"));
    assert.equal(md.includes("School\\\\|Name"), false);
  });

  it("formats VND exports cleanly and includes includeLivingCosts and academic What-If overrides", () => {
    const opt = makeResult({
      optionId: "vn-opt",
      optionName: "HUST",
      totalGrossCost: 10_000,
      totalAid: 2_000,
      totalFundingGapUsd: 5_000,
      annualFundingGapUsd: 1_250,
      totalDebtAtGraduation: 5_000,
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
    assert.match(mdVnd, /^# UniAtlas Cost & Funding Gap Comparison — Alex Rivera/m);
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
    assert.ok(lines[0].includes("total_funding_gap_vnd"));
    assert.ok(lines[1].includes("254000000,50800000"));
  });
});

describe("exportComparisonCsv", () => {
  it("writes the exact Funding Gap & Visa PoF header row and cleanly formats numeric and string columns", () => {
    const summary = makeSummary([
      makeResult({
        optionId: "state-u",
        optionName: "State University",
        optionType: "public_in_state",
        totalGrossCost: 92_000,
        totalAid: 20_000,
        totalWorkIncome: 23_040,
        totalFamilyPaid: 20_000,
        totalFundingGapUsd: 28_960,
        annualFundingGapUsd: 7_240,
        costToSalaryMultiple: 0.9,
        riskLevel: "moderate",
        alerts: [
          {
            code: "FUNDING_GAP_UNCOVERED",
            severity: "warning",
            message: "Unfunded gap",
          },
        ],
      }),
    ]);

    const csv = exportComparisonCsv(summary);
    const lines = csv.trimEnd().split("\n");

    assert.equal(lines.length, 2);
    assert.equal(
      lines[0],
      "option_id,option_name,option_type,total_gross_cost,total_aid,total_work_income,total_family_paid,total_funding_gap_usd,annual_funding_gap_usd,visa_pof_required_y1_usd,visa_pof_shortfall_y1_usd,cost_to_salary_multiple,risk_level,alert_count",
    );
    assert.equal(
      lines[1],
      "state-u,State University,public_in_state,92000,20000,23040,20000,28960,7240,22000,17000,0.9,moderate,1",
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
