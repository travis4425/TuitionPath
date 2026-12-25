export type RegionCode =
  | "VN"
  | "US"
  | "CA"
  | "AU"
  | "SG"
  | "DE"
  | "JP"
  | "KR"
  | "UK"
  | "FR"
  | "NL"
  | "BE"
  | "IE"
  | "CH"
  | "AT"
  | "IT"
  | "ES"
  | "SE"
  | "FI"
  | "DK"
  | "HU"
  | "PL"
  | "NO"
  | "EE"
  | "CN"
  | "HK"
  | "TW"
  | "IN"
  | "NZ"
  | "AE"
  | "TR"
  | "SA"
  | "ZA"
  | "BR"
  | "MX";

export type ContinentCode =
  | "ASIA"
  | "EUROPE"
  | "NORTH_AMERICA"
  | "OCEANIA"
  | "MIDDLE_EAST_AFRICA"
  | "SOUTH_AMERICA";

export type ScholarshipCountryCode = RegionCode;

export type ScholarshipType =
  | "merit"
  | "need_based"
  | "government"
  | "tuition_waiver"
  | "corporate";

export type MajorField =
  | "cs_ai"
  | "engineering"
  | "business_finance"
  | "medicine_health"
  | "natural_sciences"
  | "design_architecture"
  | "law_policy"
  | "humanities_media";

export const MAJOR_FIELD_CODES: readonly MajorField[] = [
  "cs_ai",
  "engineering",
  "business_finance",
  "medicine_health",
  "natural_sciences",
  "design_architecture",
  "law_policy",
  "humanities_media",
] as const;

export const MAJOR_FIELD_LABELS: Record<MajorField, string> = {
  cs_ai: "Computer Science & AI",
  engineering: "Engineering & Robotics",
  business_finance: "Business, Finance & Economics",
  medicine_health: "Medicine & Life Sciences",
  natural_sciences: "Natural Sciences & Math",
  design_architecture: "Design, Media & Architecture",
  law_policy: "Law, Policy & International Relations",
  humanities_media: "Humanities & Social Sciences",
};

export const CONTINENT_CODES: readonly ContinentCode[] = [
  "ASIA",
  "EUROPE",
  "NORTH_AMERICA",
  "OCEANIA",
  "MIDDLE_EAST_AFRICA",
  "SOUTH_AMERICA",
] as const;

export const REGION_TO_CONTINENT: Record<ScholarshipCountryCode, ContinentCode> = {
  VN: "ASIA",
  SG: "ASIA",
  KR: "ASIA",
  JP: "ASIA",
  CN: "ASIA",
  HK: "ASIA",
  TW: "ASIA",
  IN: "ASIA",
  DE: "EUROPE",
  UK: "EUROPE",
  FR: "EUROPE",
  NL: "EUROPE",
  BE: "EUROPE",
  IE: "EUROPE",
  CH: "EUROPE",
  AT: "EUROPE",
  IT: "EUROPE",
  ES: "EUROPE",
  SE: "EUROPE",
  FI: "EUROPE",
  DK: "EUROPE",
  HU: "EUROPE",
  PL: "EUROPE",
  NO: "EUROPE",
  EE: "EUROPE",
  US: "NORTH_AMERICA",
  CA: "NORTH_AMERICA",
  MX: "NORTH_AMERICA",
  AU: "OCEANIA",
  NZ: "OCEANIA",
  AE: "MIDDLE_EAST_AFRICA",
  TR: "MIDDLE_EAST_AFRICA",
  SA: "MIDDLE_EAST_AFRICA",
  ZA: "MIDDLE_EAST_AFRICA",
  BR: "SOUTH_AMERICA",
};

export type DisplayCurrency = "USD" | "VND";

export type BillingModel =
  | "per_credit"
  | "per_course"
  | "per_semester_block"
  | "flat_rate_band";

export type StudentStage = "incoming" | "current";

export const USD_TO_VND_RATE = 25_400;

export const REGION_LABELS: Record<RegionCode, string> = {
  VN: "Việt Nam",
  US: "United States",
  CA: "Canada",
  AU: "Australia",
  SG: "Singapore",
  DE: "Germany",
  JP: "Japan",
  KR: "South Korea",
  UK: "United Kingdom",
  FR: "France",
  NL: "Netherlands",
  BE: "Belgium",
  IE: "Ireland",
  CH: "Switzerland",
  AT: "Austria",
  IT: "Italy",
  ES: "Spain",
  SE: "Sweden",
  FI: "Finland",
  DK: "Denmark",
  HU: "Hungary",
  PL: "Poland",
  NO: "Norway",
  EE: "Estonia",
  CN: "China",
  HK: "Hong Kong",
  TW: "Taiwan",
  IN: "India",
  NZ: "New Zealand",
  AE: "UAE",
  TR: "Türkiye",
  SA: "Saudi Arabia",
  ZA: "South Africa / Africa",
  BR: "Brazil",
  MX: "Mexico",
};

export interface InstitutionBenchmark {
  id: string;
  name: string;
  shortName: string;
  region: RegionCode;
  cityOrProvince: string;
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
  bondWarning?: string;
  officialSourceUrl: string;
  sourceLabel: string;
  citationNote: string;
  billingBadge: string;
  billingModel?: BillingModel;
  creditsPerCourse?: number;
  costPerCourseUsd?: number;
  tuitionStepSchedule?: number[];
  escalationNote?: string;
  majors?: MajorField[];
}

export interface StudentHunterProfile {
  gpaScale4: number;
  ieltsScore: number;
  satScore?: number;
  studentStage?: StudentStage;
  hasResearchOrOlympiad: boolean;
  hasCommunityLeadership: boolean;
  needsFinancialAid: boolean;
}

export type ProfileUpgradeId = "gpa_plus" | "ielts_plus" | "research" | "leadership";

export interface ProfileUpgradeImpact {
  id: ProfileUpgradeId;
  targetValue?: string;
  patch: Partial<StudentHunterProfile>;
  baseEligibleCount: number;
  nextEligibleCount: number;
  unlockedCount: number;
  unlockedIds: string[];
}

export interface InstitutionScholarship {
  id: string;
  name: string;
  provider: "University" | "Government" | "Corporate";
  scholarshipType?: ScholarshipType;
  universityOrOrg?: string;
  continent?: ContinentCode;
  countryCode?: ScholarshipCountryCode;
  institutionIds: string[];
  regions: RegionCode[];
  /** True for nationwide/regional government schemes available across all universities in `regions`. */
  nationwide?: boolean;
  eligibleStage?: "incoming" | "current" | "both";
  tuitionPercentWaiver: number;
  annualFixedUsd: number;
  oneTimeUsd: number;
  maxSemesters: number;
  renewalGpa?: number;
  minGpa4: number;
  minIelts?: number;
  requiresEssayOrInterview: boolean;
  requiresPortfolioOrOlympiad?: boolean;
  requiresFinancialNeed: boolean;
  bondNote?: string;
  deadlineWindow: string;
  officialUrl: string;
  coverageSummary: string;
  huntingTips: string[];
  eligibleMajors?: MajorField[];
}

export interface ScholarshipMatchResult {
  scholarship: InstitutionScholarship;
  tier: "strong_match" | "stretch" | "gap";
  readinessScore: number;
  eligible: boolean;
  metCount?: number;
  totalCriteria?: number;
  blockingReasons: string[];
  gaps: string[];
  strengths: string[];
}

export interface HuntingRoadmapStage {
  phase: string;
  timeframe: string;
  goal: string;
  checklist: string[];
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
  cityOrProvince?: string;
  officialSourceUrl?: string;
  sourceLabel?: string;
  academicYear?: string;
  localCurrencyNote?: string;
  billingBadge?: string;
  billingModel?: BillingModel;
  creditsPerCourse?: number;
  costPerCourseUsd?: number;
  tuitionStepSchedule?: number[];
  escalationNote?: string;
  activeScholarshipId?: string;
  activeScholarshipName?: string;
  bondWarning?: string;
  totalDegreeCredits?: number;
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
  /** Whether to include estimated regional living costs in simulator totals (default true). */
  includeLivingCosts?: boolean;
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
  params?: Record<string, string | number>;
}

export interface SimulationResult {
  optionId: string;
  optionName: string;
  optionType: CollegeOption["type"];
  institutionId?: string;
  region?: RegionCode;
  cityOrProvince?: string;
  officialSourceUrl?: string;
  sourceLabel?: string;
  academicYear?: string;
  localCurrencyNote?: string;
  billingBadge?: string;
  billingModel?: BillingModel;
  creditsPerCourse?: number;
  costPerCourseUsd?: number;
  tuitionStepSchedule?: number[];
  escalationNote?: string;
  activeScholarshipId?: string;
  activeScholarshipName?: string;
  bondWarning?: string;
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
  params?: Record<string, string | number>;
}

export type DtiBand = "debt_free" | "safe" | "manageable" | "high_burden";

export interface DtiAffordabilityMetrics {
  optionId: string;
  optionName: string;
  monthlyLoanPaymentUsd: number;
  monthlyGrossIncomeUsd: number;
  dtiPercent: number;
  band: DtiBand;
  totalDebtAtGraduationUsd: number;
  totalLoanInterestUsd: number;
  breakEvenRoiYears: number;
}

export type ChatAction =
  | {
      type: "compare_schools";
      label: string;
      schoolIds: string[];
      targetPage?: "tuition" | "simulator";
    }
  | {
      type: "apply_filter";
      label: string;
      continent?: ContinentCode;
      region?: RegionCode;
      major?: MajorField;
    }
  | {
      type: "navigate";
      label: string;
      page: "tuition" | "scholarships" | "simulator";
    };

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

export interface AppliedKnapsackState {
  targetOptionId: string;
  targetOptionName: string;
  prevAnnualNeedGrant: number;
  addedAnnualUsd: number;
  totalWeeklyHours: number;
  itemCount: number;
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
