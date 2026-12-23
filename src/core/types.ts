export type RegionCode = "US" | "VN";

export interface InstitutionBenchmark {
  id: string;
  name: string;
  shortName: string;
  region: RegionCode;
  type: CollegeOption["type"];
  academicYear: string;
  annualTuitionYears1To2: number;
  annualTuitionYears3To4: number;
  annualLivingCost: number;
  tuitionInflationPercent: number;
  flatRateMinCredits: number;
  flatRateMaxCredits: number;
  perCreditOverloadUsd: number;
  totalDegreeCredits: number;
  defaultCoopSemesters: number;
  coopNetEarningsPerTermUsd: number;
  defaultMeritScholarship?: number;
  defaultTuitionPercentScholarship?: number;
  defaultNeedGrant?: number;
  scholarshipRenewalGpa?: number;
  maxScholarshipSemesters: number;
  localCurrencyNote?: string;
  officialSourceUrl: string;
  sourceLabel: string;
  citationNote: string;
  billingBadge: string;
}

export interface StudentProfile {
  name: string;
  division: "College/University";
  major: string;
  region?: RegionCode;
  expectedStartingSalary: number;
  annualFamilyContribution: number;
  workHoursPerWeek: number;
  hourlyWage: number;
  weeksPerYear: number;
  defaultLoanAprPercent: number;
  loanTermYears: number;
  totalDegreeCredits?: number;
  apOrTransferCredits?: number;
  creditsPerSemester?: number;
  summerCreditsPerYear?: number;
  failedOrRetakenCredits?: number;
}

export interface CollegeOption {
  id: string;
  name: string;
  type: "transfer_2plus2" | "public_in_state" | "private_merit" | "custom";
  institutionId?: string;
  region?: RegionCode;
  officialSourceUrl?: string;
  sourceLabel?: string;
  academicYear?: string;
  localCurrencyNote?: string;
  billingBadge?: string;
  annualTuitionYears1To2: number;
  annualTuitionYears3To4: number;
  annualLivingCost: number;
  annualMeritScholarship: number;
  annualNeedGrant: number;
  tuitionInflationPercent: number;
  scholarshipRenewalGpa?: number;
  flatRateMinCredits?: number;
  flatRateMaxCredits?: number;
  perCreditOverloadUsd?: number;
  tuitionPercentScholarship?: number;
  oneTimeEntryGrantUsd?: number;
  maxScholarshipSemesters?: number;
  coopSemestersCount?: number;
  coopNetEarningsPerTermUsd?: number;
}

export interface WhatIfParams {
  loseMeritAfterYear1?: boolean;
  loanAprPercentOverride?: number;
  workHoursPerWeekOverride?: number;
  tuitionInflationPercentOverride?: number;
  creditsPerSemesterOverride?: number;
  apOrTransferCreditsOverride?: number;
  summerCreditsPerYearOverride?: number;
  failedOrRetakenCreditsOverride?: number;
}

export interface SemesterBreakdown {
  index: number;
  academicYear: number;
  term: "Fall" | "Spring" | "Summer" | "Co-op";
  kind: "study" | "summer" | "coop";
  creditsTaken: number;
  creditsRemainingAfter: number;
  tuitionBase: number;
  overloadTuition: number;
  tuition: number;
  livingCost: number;
  grossCost: number;
  meritFixed: number;
  meritPercentWaiver: number;
  meritScholarship: number;
  needGrant: number;
  oneTimeGrant: number;
  workIncome: number;
  coopEarnings: number;
  familyContribution: number;
  cashCarryInUsed: number;
  loanNeeded: number;
  cumulativeDebt: number;
  meritActive: boolean;
  scholarshipExpiredCliff: boolean;
}

export interface YearBreakdown {
  year: number;
  tuition: number;
  livingCost: number;
  grossCost: number;
  meritScholarship: number;
  needGrant: number;
  workIncome: number;
  familyContribution: number;
  outOfPocketNet: number;
  annualLoanNeeded: number;
  cumulativeDebt: number;
  meritActive: boolean;
}

export type AlertCode =
  | "ANNUAL_LOAN_SPIKE"
  | "HIGH_DEBT_TO_INCOME"
  | "SCHOLARSHIP_LOSS"
  | "SCHOLARSHIP_EXPIRED_EXTRA_TERM"
  | "GPA_RETENTION_RISK"
  | "FRONTLOADED_AID_DROP"
  | "OVERLOAD_SURCHARGE";

export interface CashflowAlert {
  code: AlertCode;
  severity: "warning" | "critical";
  year?: number;
  message: string;
}

export interface SimulationResult {
  optionId: string;
  optionName: string;
  optionType: CollegeOption["type"];
  region?: RegionCode;
  officialSourceUrl?: string;
  sourceLabel?: string;
  academicYear?: string;
  localCurrencyNote?: string;
  billingBadge?: string;
  semesters: SemesterBreakdown[];
  years: YearBreakdown[];
  studySemestersCount: number;
  coopSemestersCount: number;
  summerTermsCount: number;
  calendarYearsToGraduate: number;
  totalCreditsRequiredOnCampus: number;
  overloadAndRetakeExtraTuitionUsd: number;
  totalCoopEarningsUsd: number;
  earlyOrDelayedSalaryImpactUsd: number;
  trueNetEconomicCostUsd: number;
  totalGrossCost: number;
  totalAid: number;
  totalWorkIncome: number;
  totalFamilyPaid: number;
  totalDebtAtGraduation: number;
  monthlyLoanPayment: number;
  totalLoanInterest: number;
  totalRepayment: number;
  breakEvenRoiYears: number;
  alerts: CashflowAlert[];
  riskLevel: "low" | "moderate" | "high";
}

export interface PlaybookAction {
  id: string;
  category: "pacing" | "retake" | "scholarship" | "arbitrage";
  title: string;
  impactUsd: number;
  impactLabel: string;
  detail: string;
  targetOptionName?: string;
  priority: "high" | "medium";
}

export interface ComparisonSummary {
  results: SimulationResult[];
  lowestDebtOptionId: string;
  fastestRoiOptionId: string;
  bestEconomicOptionId: string;
  fastestGradOptionId: string;
  maxDebtSavingsUsd: number;
  playbook: PlaybookAction[];
  appliedWhatIf: Required<Pick<WhatIfParams, "loseMeritAfterYear1">> & WhatIfParams;
}

export interface AidItem {
  id: string;
  name: string;
  category: "scholarship" | "grant" | "work_study" | "assistantship";
  annualValueUsd: number;
  weeklyHours: number;
  notes?: string;
}

export interface OptimizationResult {
  selectedItems: AidItem[];
  totalAnnualValueUsd: number;
  totalWeeklyHours: number;
  maxWeeklyHours: number;
  targetGapUsd: number;
  remainingGapUsd: number;
  gapCoveredPercent: number;
}

export interface StudentPreset {
  id: string;
  label: string;
  region: RegionCode;
  tagline: string;
  profile: StudentProfile;
  options: CollegeOption[];
  aidCatalog: AidItem[];
}

export interface SavedPlan {
  id: string;
  title: string;
  createdAt: string;
  profile: StudentProfile;
  options: CollegeOption[];
  whatIf: WhatIfParams;
  summary: ComparisonSummary;
}
