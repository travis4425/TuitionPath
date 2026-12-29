import {
  getCountryPolicy,
  getEffectiveTermHourCap,
  resolveStatutoryMinWage,
  type CountryPolicy,
  type ResolvedStatutoryWage,
} from "./country-policies.js";
import {
  evaluateScholarshipReadiness,
  filterScholarshipsForInstitution,
} from "./scholarship-utils.js";
import type {
  CollegeOption,
  InstitutionBenchmark,
  InstitutionScholarship,
  MajorField,
  RegionCode,
  ScholarshipMatchResult,
  SimulationResult,
  StudentHunterProfile,
} from "./types.js";

export interface BestEligibleScholarshipInfo {
  match: ScholarshipMatchResult;
  scholarship: InstitutionScholarship;
  estimatedTuitionReductionUsd: number;
  grossAidValueUsd: number;
}

export interface AnnualTuitionScheduleEntry {
  year: number;
  tuitionUsd: number;
  credits: number;
  semestersCount: number;
}

export interface MatrixColumnData {
  option: CollegeOption;
  result: SimulationResult;
  institution?: InstitutionBenchmark;
  region: RegionCode;
  totalPublishedTuitionUsd: number;
  year1TuitionUsd: number;
  /** Published/audited Year-1 annual tuition (rounded USD, BUG-031). */
  publishedAnnualTuitionY1Usd: number;
  /** Actual Year-1 simulated tuition at current credit pace (rounded USD, BUG-031). */
  simulatedAnnualTuitionY1Usd: number;
  /** True when simulated Y1 tuition diverges from published Y1 tuition by > $1 (e.g. per_credit pacing). */
  hasCreditPaceTuitionDelta: boolean;
  /** Standard catalog duration in years (e.g. 3.0, 3.5, 4.0, BUG-032). */
  standardDurationYears: number;
  /** Standard catalog study semesters (`Math.round(standardDurationYears * 2)`, BUG-032). */
  standardSemesters: number;
  /** Projected total regular semesters to graduate at current credit pace (BUG-032). */
  semestersToGraduate: number;
  /** Standard credits/semester required to finish on standard schedule (e.g. 16.5 for 132-cr 4-yr HUST). */
  standardCreditsPerSemester: number;
  /** Effective credits/semester used in this simulation (e.g. 15). */
  simulatedCreditsPerSemester: number;
  /** True when projected completion differs from standard program duration/semesters (BUG-032). */
  hasDurationPaceDelta: boolean;
  /** Full dynamic per-year tuition & credit schedule covering ALL simulated years 1..N (never sliced to 4; BUG-035). */
  annualTuitionSchedule: AnnualTuitionScheduleEntry[];
  avgAnnualTuitionUsd: number;
  activeNetTuitionUsd: number;
  potentialNetTuitionUsd: number;
  potentialSavingsUsd: number;
  deltaFromBaselineUsd: number;
  publishedBarPercent: number;
  schoolScholarships: InstitutionScholarship[];
  eligibleCount: number;
  bestEligible: BestEligibleScholarshipInfo | null;
  closestStretch: ScholarshipMatchResult | null;
  minWaiverPct: number;
  maxWaiverPct: number;
  lowestMinGpa4: number | null;
  lowestMinIelts: number | null;
  deadlineWindows: string[];
  bondNotes: string[];
  majors: MajorField[];
  policy: CountryPolicy;
  effectiveWorkCapHrs: number;
  resolvedMinWage: ResolvedStatutoryWage;
}

export type MatrixRowId =
  | "totalTuition"
  | "year1Tuition"
  | "avgAnnualTuition"
  | "nativeNote"
  | "escalation"
  | "billing"
  | "activeSchol"
  | "bestEligible"
  | "potentialNet"
  | "scholCount"
  | "requirements"
  | "bond"
  | "majors"
  | "type"
  | "duration"
  | "coop"
  | "workCap"
  | "minWage"
  | "visaPof"
  | "postStudy";

export interface MatrixAnalytics {
  columns: MatrixColumnData[];
  baselineOptionId: string | null;
  isBaselinePinned: boolean;
  maxPublishedTuitionUsd: number;
  bestInRow: Partial<Record<MatrixRowId, Set<string>>>;
  rowHasDifference: Record<MatrixRowId, boolean>;
  verdict: {
    lowestTuition: MatrixColumnData | null;
    lowestNetTuition: MatrixColumnData | null;
    longestPostStudy: MatrixColumnData | null;
  };
}

export function estimateScholarshipDegreeValue(
  scholarship: InstitutionScholarship,
  totalPublishedTuitionUsd: number,
  studySemestersCount: number,
): { estimatedTuitionReductionUsd: number; grossAidValueUsd: number } {
  const studySems = Math.max(1, studySemestersCount || 8);
  const coveredSems = Math.min(studySems, Math.max(1, scholarship.maxSemesters || studySems));
  const avgTuitionPerSem = totalPublishedTuitionUsd / studySems;
  const waiverUsd = avgTuitionPerSem * coveredSems * (scholarship.tuitionPercentWaiver / 100);
  const fixedUsd = (scholarship.annualFixedUsd / 2) * coveredSems;
  const grossAidValueUsd = Math.round(waiverUsd + fixedUsd + scholarship.oneTimeUsd);
  const estimatedTuitionReductionUsd = Math.min(
    Math.round(totalPublishedTuitionUsd),
    Math.max(0, grossAidValueUsd),
  );
  return { estimatedTuitionReductionUsd, grossAidValueUsd };
}

function findBestIds(
  columns: MatrixColumnData[],
  getter: (c: MatrixColumnData) => number | null,
  mode: "min" | "max",
  requirePositive = false,
): Set<string> {
  const out = new Set<string>();
  if (columns.length < 2) return out;
  const entries = columns
    .map((c) => ({ id: c.option.id, val: getter(c) }))
    .filter((e): e is { id: string; val: number } => e.val !== null && Number.isFinite(e.val));
  if (entries.length < 2) return out;

  const vals = entries.map((e) => e.val);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  if (minVal === maxVal) return out;

  const target = mode === "min" ? minVal : maxVal;
  if (requirePositive && target <= 0) return out;

  for (const e of entries) {
    if (e.val === target) out.add(e.id);
  }
  return out;
}

export function buildMatrixAnalytics(
  options: readonly CollegeOption[],
  results: readonly SimulationResult[],
  institutions: readonly InstitutionBenchmark[],
  scholarships: readonly InstitutionScholarship[],
  hunter: StudentHunterProfile,
  pinnedBaselineId?: string | null,
): MatrixAnalytics {
  const resultById = new Map(results.map((r) => [r.optionId, r]));
  const instById = new Map(institutions.map((i) => [i.id, i]));

  const rawColumns: MatrixColumnData[] = [];
  for (const opt of options) {
    const res = resultById.get(opt.id);
    if (!res) continue;

    const inst = instById.get(opt.institutionId ?? opt.id);
    const region: RegionCode = opt.region ?? res.region ?? inst?.region ?? "VN";
    const totalPublishedTuitionUsd = Math.round(
      res.years.reduce((sum, y) => sum + y.tuition, 0),
    );
    const publishedY1Exact = res.publishedAnnualTuitionY1Usd ?? opt.annualTuitionYears1To2;
    const simulatedY1Exact =
      res.simulatedAnnualTuitionY1Usd ?? (res.years[0]?.tuition ?? opt.annualTuitionYears1To2);
    const publishedAnnualTuitionY1Usd = Math.round(publishedY1Exact);
    const simulatedAnnualTuitionY1Usd = Math.round(simulatedY1Exact);
    const year1TuitionUsd = simulatedAnnualTuitionY1Usd;
    const hasCreditPaceTuitionDelta = Math.abs(simulatedY1Exact - publishedY1Exact) > 1;
    const totalCr = opt.totalDegreeCredits ?? inst?.totalDegreeCredits ?? 120;
    const standardSemesters =
      res.standardSemesters ?? (totalCr <= 96 ? 6 : totalCr <= 112 ? 7 : 8);
    const standardDurationYears =
      res.standardDurationYears ?? Math.round((standardSemesters / 2) * 10) / 10;
    const semestersToGraduate =
      res.semestersToGraduate ?? res.studySemestersCount + res.coopSemestersCount;
    const standardCreditsPerSemester =
      res.standardCreditsPerSemester ?? Math.round((totalCr / standardSemesters) * 10) / 10;
    const simulatedCreditsPerSemester =
      res.simulatedCreditsPerSemester ?? standardCreditsPerSemester;
    const hasDurationPaceDelta =
      Math.abs(res.calendarYearsToGraduate - standardDurationYears) > 0.05 ||
      semestersToGraduate !== standardSemesters;
    // BUG-035: expose ALL simulated years dynamically (Years 1..N including Year 5+) without slicing
    const annualTuitionSchedule: AnnualTuitionScheduleEntry[] = res.years.map((y) => {
      const yearSems = res.semesters.filter((s) => s.academicYear === y.year);
      const credits =
        Math.round(yearSems.reduce((sum, s) => sum + s.creditsTaken, 0) * 100) / 100;
      return {
        year: y.year,
        tuitionUsd: Math.round(y.tuition * 100) / 100,
        credits,
        semestersCount: yearSems.length,
      };
    });
    const avgAnnualTuitionUsd = Math.round(
      res.calendarYearsToGraduate > 0
        ? totalPublishedTuitionUsd / res.calendarYearsToGraduate
        : year1TuitionUsd,
    );
    const activeNetTuitionUsd = Math.max(0, Math.round(totalPublishedTuitionUsd - res.totalAid));

    const schoolScholarships = filterScholarshipsForInstitution(
      scholarships,
      opt.institutionId ?? opt.id,
      region,
      institutions,
    );

    const evaluated = schoolScholarships.map((s) => {
      const match = evaluateScholarshipReadiness(s, hunter);
      const val = estimateScholarshipDegreeValue(
        s,
        totalPublishedTuitionUsd,
        res.studySemestersCount,
      );
      return {
        match,
        scholarship: s,
        ...val,
      };
    });

    const eligibleList = evaluated
      .filter((e) => e.match.eligible)
      .sort(
        (a, b) =>
          b.grossAidValueUsd - a.grossAidValueUsd ||
          b.scholarship.tuitionPercentWaiver - a.scholarship.tuitionPercentWaiver ||
          b.match.readinessScore - a.match.readinessScore,
      );

    const bestEligible: BestEligibleScholarshipInfo | null = eligibleList[0] ?? null;

    const stretchList = evaluated
      .filter((e) => !e.match.eligible)
      .sort(
        (a, b) =>
          a.match.blockingReasons.length - b.match.blockingReasons.length ||
          b.match.readinessScore - a.match.readinessScore ||
          b.grossAidValueUsd - a.grossAidValueUsd,
      );
    const closestStretch = stretchList[0]?.match ?? null;

    const bestReduction = Math.max(
      res.totalAid,
      bestEligible?.estimatedTuitionReductionUsd ?? 0,
    );
    const potentialNetTuitionUsd = Math.max(
      0,
      Math.round(totalPublishedTuitionUsd - bestReduction),
    );
    const potentialSavingsUsd = Math.max(0, totalPublishedTuitionUsd - potentialNetTuitionUsd);

    const positiveWaivers = schoolScholarships
      .map((s) => s.tuitionPercentWaiver)
      .filter((w) => w > 0);
    const minWaiverPct = positiveWaivers.length > 0 ? Math.min(...positiveWaivers) : 0;
    const maxWaiverPct = positiveWaivers.length > 0 ? Math.max(...positiveWaivers) : 0;

    const gpas = schoolScholarships.map((s) => s.minGpa4).filter((g) => g > 0);
    const ieltsVals = schoolScholarships
      .map((s) => s.minIelts)
      .filter((v): v is number => typeof v === "number" && v > 0);
    const lowestMinGpa4 = gpas.length > 0 ? Math.min(...gpas) : null;
    const lowestMinIelts = ieltsVals.length > 0 ? Math.min(...ieltsVals) : null;

    const deadlineWindows = Array.from(
      new Set(
        schoolScholarships
          .map((s) => s.deadlineWindow.trim())
          .filter((d) => d.length > 0),
      ),
    ).slice(0, 2);

    const bondSet = new Set<string>();
    if (res.bondWarning) bondSet.add(res.bondWarning);
    if (bestEligible?.scholarship.bondNote) bondSet.add(bestEligible.scholarship.bondNote);
    for (const s of schoolScholarships) {
      if (s.bondNote && bondSet.size < 2) bondSet.add(s.bondNote);
    }

    const policy = getCountryPolicy(region);
    const effectiveWorkCapHrs = getEffectiveTermHourCap(region);
    const resolvedMinWage = resolveStatutoryMinWage(
      region,
      res.cityOrProvince ?? inst?.cityOrProvince ?? opt.name,
    );

    rawColumns.push({
      option: opt,
      result: res,
      institution: inst,
      region,
      totalPublishedTuitionUsd,
      year1TuitionUsd,
      publishedAnnualTuitionY1Usd,
      simulatedAnnualTuitionY1Usd,
      hasCreditPaceTuitionDelta,
      standardDurationYears,
      standardSemesters,
      semestersToGraduate,
      standardCreditsPerSemester,
      simulatedCreditsPerSemester,
      hasDurationPaceDelta,
      annualTuitionSchedule,
      avgAnnualTuitionUsd,
      activeNetTuitionUsd,
      potentialNetTuitionUsd,
      potentialSavingsUsd,
      deltaFromBaselineUsd: 0,
      publishedBarPercent: 0,
      schoolScholarships,
      eligibleCount: eligibleList.length,
      bestEligible,
      closestStretch,
      minWaiverPct,
      maxWaiverPct,
      lowestMinGpa4,
      lowestMinIelts,
      deadlineWindows,
      bondNotes: Array.from(bondSet),
      majors: inst?.majors ? [...inst.majors] : [],
      policy,
      effectiveWorkCapHrs,
      resolvedMinWage,
    });
  }

  const maxPublishedTuitionUsd = Math.max(
    0,
    ...rawColumns.map((c) => c.totalPublishedTuitionUsd),
  );

  const pinnedCol = pinnedBaselineId
    ? rawColumns.find((c) => c.option.id === pinnedBaselineId) ?? null
    : null;
  const cheapestCol =
    rawColumns.length > 0
      ? [...rawColumns].sort(
          (a, b) => a.totalPublishedTuitionUsd - b.totalPublishedTuitionUsd,
        )[0]
      : null;
  const baselineCol = pinnedCol ?? cheapestCol;
  const baselineTuition = baselineCol?.totalPublishedTuitionUsd ?? 0;

  const columns: MatrixColumnData[] = rawColumns.map((c) => ({
    ...c,
    deltaFromBaselineUsd: c.totalPublishedTuitionUsd - baselineTuition,
    publishedBarPercent:
      maxPublishedTuitionUsd > 0
        ? Math.max(4, Math.round((c.totalPublishedTuitionUsd / maxPublishedTuitionUsd) * 100))
        : 0,
  }));

  const bestInRow: Partial<Record<MatrixRowId, Set<string>>> = {
    totalTuition: findBestIds(columns, (c) => c.totalPublishedTuitionUsd, "min"),
    year1Tuition: findBestIds(columns, (c) => c.year1TuitionUsd, "min"),
    avgAnnualTuition: findBestIds(columns, (c) => c.avgAnnualTuitionUsd, "min"),
    potentialNet: findBestIds(columns, (c) => c.potentialNetTuitionUsd, "min"),
    bestEligible: findBestIds(
      columns,
      (c) => c.bestEligible?.grossAidValueUsd ?? 0,
      "max",
      true,
    ),
    duration: findBestIds(columns, (c) => c.result.calendarYearsToGraduate, "min"),
    workCap: findBestIds(columns, (c) => c.effectiveWorkCapHrs, "max", true),
    postStudy: findBestIds(
      columns,
      (c) => c.policy.postStudyWork.postStudyMaxMonths,
      "max",
      true,
    ),
  };

  const hasDiff = (extract: (c: MatrixColumnData) => string): boolean => {
    if (columns.length < 2) return true;
    return new Set(columns.map(extract)).size > 1;
  };

  const rowHasDifference: Record<MatrixRowId, boolean> = {
    totalTuition: hasDiff((c) => String(c.totalPublishedTuitionUsd)),
    year1Tuition: hasDiff(
      (c) => `${c.publishedAnnualTuitionY1Usd}|${c.simulatedAnnualTuitionY1Usd}`,
    ),
    avgAnnualTuition: hasDiff((c) => String(c.avgAnnualTuitionUsd)),
    nativeNote: hasDiff((c) => c.result.localCurrencyNote ?? c.institution?.localCurrencyNote ?? ""),
    escalation: hasDiff(
      (c) =>
        `${c.option.tuitionInflationPercent}|${c.annualTuitionSchedule.map((y) => `${y.year}:${Math.round(y.tuitionUsd)}`).join(",")}`,
    ),
    billing: hasDiff(
      (c) =>
        `${c.option.billingModel ?? ""}|${c.option.totalDegreeCredits ?? 0}|${c.option.flatRateMinCredits ?? 0}-${c.option.flatRateMaxCredits ?? 0}|${c.option.perCreditOverloadUsd ?? 0}`,
    ),
    activeSchol: hasDiff((c) => c.result.activeScholarshipId ?? ""),
    bestEligible: hasDiff((c) => c.bestEligible?.scholarship.id ?? ""),
    potentialNet: hasDiff((c) => String(c.potentialNetTuitionUsd)),
    scholCount: hasDiff(
      (c) => `${c.eligibleCount}/${c.schoolScholarships.length}|${c.minWaiverPct}-${c.maxWaiverPct}`,
    ),
    requirements: hasDiff(
      (c) => `${c.lowestMinGpa4 ?? ""}|${c.lowestMinIelts ?? ""}|${c.deadlineWindows.join(",")}`,
    ),
    bond: hasDiff(
      (c) =>
        `${c.bondNotes.join("|")}|${c.option.scholarshipRenewalGpa ?? c.institution?.scholarshipRenewalGpa ?? ""}`,
    ),
    majors: hasDiff((c) => [...c.majors].sort().join(",")),
    type: hasDiff((c) => c.option.type),
    duration: hasDiff(
      (c) =>
        `${c.standardDurationYears.toFixed(1)}|${c.standardSemesters}|${c.result.calendarYearsToGraduate.toFixed(1)}|${c.semestersToGraduate}`,
    ),
    coop: hasDiff(
      (c) =>
        `${c.result.coopSemestersCount}|${c.option.coopNetEarningsPerTermUsd ?? 0}`,
    ),
    workCap: hasDiff(
      (c) =>
        `${c.region}|${c.effectiveWorkCapHrs}|${c.policy.studentWorkLaw.waitingPeriodMonths}`,
    ),
    minWage: hasDiff(
      (c) =>
        `${c.resolvedMinWage.currency}|${c.resolvedMinWage.hourlyLocal ?? "none"}|${c.resolvedMinWage.hourlyUsd ?? "none"}`,
    ),
    visaPof: hasDiff(
      (c) =>
        `${c.policy.proofOfFunds.isDomesticNoVisaPof ? "dom" : "intl"}|${c.policy.proofOfFunds.livingAmountLocal ?? "case"}|${c.policy.proofOfFunds.localCurrency}`,
    ),
    postStudy: hasDiff(
      (c) =>
        `${c.policy.postStudyWork.postStudyMaxMonths}|${c.policy.postStudyWork.postStudyVisaName}`,
    ),
  };

  const lowestTuition =
    columns.length > 0
      ? [...columns].sort((a, b) => a.totalPublishedTuitionUsd - b.totalPublishedTuitionUsd)[0]
      : null;
  const lowestNetTuition =
    columns.length > 0
      ? [...columns].sort(
          (a, b) =>
            a.potentialNetTuitionUsd - b.potentialNetTuitionUsd ||
            a.totalPublishedTuitionUsd - b.totalPublishedTuitionUsd,
        )[0]
      : null;
  const longestPostStudy =
    columns.length > 0
      ? [...columns].sort(
          (a, b) =>
            b.policy.postStudyWork.postStudyMaxMonths -
              a.policy.postStudyWork.postStudyMaxMonths ||
            b.effectiveWorkCapHrs - a.effectiveWorkCapHrs,
        )[0]
      : null;

  return {
    columns,
    baselineOptionId: baselineCol?.option.id ?? null,
    isBaselinePinned: Boolean(pinnedCol),
    maxPublishedTuitionUsd,
    bestInRow,
    rowHasDifference,
    verdict: {
      lowestTuition,
      lowestNetTuition,
      longestPostStudy,
    },
  };
}
