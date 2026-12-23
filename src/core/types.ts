export interface StudentProfile {
  name: string;
  division: "College/University";
  major: string;
  expectedStartingSalary: number;
  annualFamilyContribution: number;
  workHoursPerWeek: number;
  hourlyWage: number;
  weeksPerYear: number;
  defaultLoanAprPercent: number;
  loanTermYears: number;
}

export interface CollegeOption {
  id: string;
  name: string;
  type: "transfer_2plus2" | "public_in_state" | "private_merit" | "custom";
  annualTuitionYears1To2: number;
  annualTuitionYears3To4: number;
  annualLivingCost: number;
  annualMeritScholarship: number;
  annualNeedGrant: number;
  tuitionInflationPercent: number;
  scholarshipRenewalGpa?: number;
}

export interface WhatIfParams {
  loseMeritAfterYear1?: boolean;
  loanAprPercentOverride?: number;
  workHoursPerWeekOverride?: number;
  tuitionInflationPercentOverride?: number;
}

export interface YearBreakdown {
  year: 1 | 2 | 3 | 4;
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

export interface CashflowAlert {
  code: "ANNUAL_LOAN_SPIKE" | "HIGH_DEBT_TO_INCOME" | "SCHOLARSHIP_LOSS";
  severity: "warning" | "critical";
  year?: number;
  message: string;
}

export interface SimulationResult {
  optionId: string;
  optionName: string;
  optionType: CollegeOption["type"];
  years: YearBreakdown[];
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

export interface ComparisonSummary {
  results: SimulationResult[];
  lowestDebtOptionId: string;
  fastestRoiOptionId: string;
  maxDebtSavingsUsd: number;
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
