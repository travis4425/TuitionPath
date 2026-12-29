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
  | "fixed_annual"
  | "fixed_semester"
  | "per_credit"
  | "per_course"
  | "per_semester_block"
  | "flat_rate_band";

export type VerificationStatus =
  | "verified"
  | "verified_range"
  | "estimated"
  | "unverified"
  | "needs_review"
  | "outdated";

export const DATASET_VERSION = "2026-12-29.v7";

export type DegreeLevel = "bachelor" | "master" | "both";

export type StudentCategory =
  | "international_non_eu"
  | "international_all"
  | "domestic_resident"
  | "all_nationalities";

export type EligibilityStatus =
  | "ELIGIBLE"
  | "INELIGIBLE"
  | "INSUFFICIENT_INFORMATION"
  | "MANUAL_REVIEW_REQUIRED";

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
  /** True ONLY when an official bursar policy bills part-time loads (< flatRateMinCredits) per-credit instead of the flat semester/annual fee. */
  allowUnderloadProration?: boolean;
  /** Mandatory one-time enrollment/admission fee billed in Semester 1 (e.g., UTokyo ¥282,000 ≈ $1,880). */
  oneTimeAdmissionFeeUsd?: number;
  /** Mandatory recurring annual student-union / semester / ancillary fees separate from tuition (e.g., TUM ~€340/yr, NUS MMF ~S$320/yr, LMU €200/yr). */
  mandatoryAnnualFeesUsd?: number;
  /** Claim-level provenance (BUG-010 / BUG-012): native currency amount & optional published range from official source. */
  nativeTuitionAmount?: number;
  nativeTuitionRange?: { min: number; max: number };
  nativeTuitionCurrency?: string;
  nativeBillingPeriod?: "year" | "semester" | "credit" | "course";
  fxRateToUsd?: number;
  fxAsOf?: string;
  degreeLevel?: DegreeLevel;
  entryCohort?: string;
  studentCategory?: StudentCategory;
  verificationStatus?: VerificationStatus;
  verifiedAt?: string;
  evidenceExcerpt?: string;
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
  degreeLevel?: "bachelor" | "master";
  studentStage?: StudentStage;
  hasAdmissionOffer?: boolean;
  nationality?: RegionCode;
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
  /** Degree level scope (defaults to "bachelor"; "master" blocks undergraduate false positives). */
  degreeLevel?: DegreeLevel;
  eligibleStage?: "incoming" | "current" | "both";
  tuitionPercentWaiver: number;
  annualFixedUsd: number;
  oneTimeUsd: number;
  maxSemesters: number;
  renewalGpa?: number;
  /** Native GPA scale for renewalGpa (defaults to 4.0; e.g. 4.3 for KAIST >2.7/4.3). */
  renewalGpaScale?: number;
  minGpa4: number;
  /** False when the source does NOT publish a mandatory numeric GPA cutoff (competitive benchmark only). */
  minGpaIsOfficialCutoff?: boolean;
  /** Competitive reference GPA when no official hard floor exists. */
  advisoryGpaBenchmark?: number;
  minIelts?: number;
  /** Standardized exams required by the scholarship call (e.g. ["SAT"], ["GRE General Test"], ["TOLC"]). */
  requiredExams?: string[];
  /** Explicit flag when scholarship requires a separate university admission offer prior to or concurrent with award consideration. */
  requiresAdmissionOffer?: boolean;
  /** Mandatory eligibility checks not collected in the numeric profile (e.g. admission offer, nationality quota, embassy nomination, ISEE). */
  requiredExternalChecks?: string[];
  verificationStatus?: VerificationStatus;
  verifiedAt?: string;
  evidenceExcerpt?: string;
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
  /** 4-state evidence-based status: never returns ELIGIBLE when required exams or unverified gates are missing. */
  status: EligibilityStatus;
  tier: "strong_match" | "stretch" | "gap";
  readinessScore: number;
  /** True ONLY when status === "ELIGIBLE" (zero blocking reasons AND zero missing required exams/external gates). */
  eligible: boolean;
  /** True when user satisfies all collected numeric/profile rules and may run a hypothetical financial scenario (even if external admission/review is still required). */
  canSimulateHypothetical: boolean;
  metCount?: number;
  totalCriteria?: number;
  blockingReasons: string[];
  unverifiedRequirements: string[];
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
  /** @deprecated Legacy optional field tolerated only for API backwards compatibility; UniAtlas does not model bank loans. */
  defaultLoanAprPercent?: number;
  /** @deprecated Legacy optional field tolerated only for API backwards compatibility; UniAtlas does not model bank loans. */
  loanTermYears?: number;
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
  allowUnderloadProration?: boolean;
  oneTimeAdmissionFeeUsd?: number;
  mandatoryAnnualFeesUsd?: number;
  nativeTuitionAmount?: number;
  nativeTuitionRange?: { min: number; max: number };
  nativeTuitionCurrency?: string;
  nativeBillingPeriod?: "year" | "semester" | "credit" | "course";
  entryCohort?: string;
  degreeLevel?: DegreeLevel;
  studentCategory?: StudentCategory;
  verificationStatus?: VerificationStatus;
  verifiedAt?: string;
  evidenceExcerpt?: string;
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
  /** Pure tuition fees ONLY (excludes admission fee, mandatory student fees, and living costs). */
  tuition: number;
  /** Mandatory one-time enrollment/admission fee billed in this term (e.g., UTokyo ¥282,000 in Sem 1). */
  admissionFeeUsd: number;
  /** Mandatory semester student-union / ancillary fees billed in this term (separate from tuition). */
  mandatoryFeesUsd: number;
  livingCost: number;
  /** Total Cost of Attendance for this term = tuition + admissionFeeUsd + mandatoryFeesUsd + livingCost. */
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
  /** Unfunded gap needing additional savings/scholarships (zero bank loan assumed). */
  fundingGapUsd: number;
  cumulativeFundingGapUsd: number;
  /** Compatibility alias of fundingGapUsd (zero bank loan assumed). */
  loanNeeded: number;
  /** Compatibility alias of cumulativeFundingGapUsd (zero bank loan assumed). */
  cumulativeDebt: number;
  meritActive: boolean;
  scholarshipExpiredCliff: boolean;
  /** True when statutory waiting period (e.g. KR 6m, CH 6m, TR 12m) zeroes work income in this semester. */
  workWaitingZeroIncome?: boolean;
  /** True when host-country visa restricts work strictly to on-campus roles in this semester (e.g. US F-1 Year 1). */
  workOnCampusOnly?: boolean;
}

export interface YearBreakdown {
  year: number;
  /** Pure tuition fees ONLY for this academic year. */
  tuition: number;
  /** One-time admission/enrollment fee in this academic year (0 in Years 2+). */
  admissionFeeUsd: number;
  /** Mandatory student-union / ancillary semester fees in this academic year. */
  mandatoryFeesUsd: number;
  livingCost: number;
  grossCost: number;
  meritScholarship: number;
  needGrant: number;
  workIncome: number;
  familyContribution: number;
  outOfPocketNet: number;
  annualFundingGapUsd: number;
  cumulativeFundingGapUsd: number;
  /** Compatibility alias of annualFundingGapUsd (zero bank loan assumed). */
  annualLoanNeeded: number;
  /** Compatibility alias of cumulativeFundingGapUsd (zero bank loan assumed). */
  cumulativeDebt: number;
  meritActive: boolean;
}

export type AlertCode =
  | "FUNDING_GAP_UNCOVERED"
  | "VISA_POF_SHORTFALL"
  | "WORK_HOURS_CLAMPED_TO_LEGAL_CAP"
  | "WORK_WAITING_PERIOD_ZERO_INCOME"
  | "WORK_PERMIT_PREREQUISITE"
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

export type VisaPofStatus = "domestic_no_visa" | "meets_requirement" | "shortfall";

export interface VisaPofEvaluation {
  region: RegionCode;
  status: VisaPofStatus;
  year1NetTuitionUsd: number;
  officialLivingPofUsd: number;
  officialLivingPofLocal: number | null;
  localCurrency: string;
  totalRequiredYear1Usd: number;
  /** Upfront family liquid cash in Year 1 (strictly EXCLUDES future part-time wages). */
  upfrontLiquidFundsUsd: number;
  shortfallUsd: number;
  /** Year-1 cashflow coverage % (primary readiness metric for domestic VN scenarios). */
  year1CoveragePercent: number;
  holdingRule: string;
  pofSourceLabel: string;
  pofUrl: string;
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
  oneTimeAdmissionFeeUsd?: number;
  mandatoryAnnualFeesUsd?: number;
  nativeTuitionAmount?: number;
  nativeTuitionRange?: { min: number; max: number };
  nativeTuitionCurrency?: string;
  nativeBillingPeriod?: "year" | "semester" | "credit" | "course";
  entryCohort?: string;
  degreeLevel?: DegreeLevel;
  studentCategory?: StudentCategory;
  verificationStatus?: VerificationStatus;
  verifiedAt?: string;
  evidenceExcerpt?: string;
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
  /** Total regular semesters to graduate (study + co-op terms; excludes optional summer terms). */
  semestersToGraduate?: number;
  calendarYearsToGraduate: number;
  /** Standard catalog program duration in years (e.g., 3.0 for 90–96 cr, 3.5 for 105 cr, 4.0 for 120–132 cr). */
  standardDurationYears?: number;
  /** Standard catalog study semesters (`Math.round(standardDurationYears * 2)`). */
  standardSemesters?: number;
  /** Standard credits/semester needed to finish on standard schedule (`totalDegreeCredits / standardSemesters`, rounded to 1 decimal, e.g., 16.5 for 132-cr 4-yr HUST). */
  standardCreditsPerSemester?: number;
  /** Effective credits/semester applied in this simulation (e.g., 15). */
  simulatedCreditsPerSemester?: number;
  /** Exact Year-1 published/audited annual tuition (`option.annualTuitionYears1To2`). */
  publishedAnnualTuitionY1Usd?: number;
  /** Actual Year-1 simulated tuition (`years[0]?.tuition ?? 0`), reflecting credit pacing & billing model. */
  simulatedAnnualTuitionY1Usd?: number;
  totalCreditsRequiredOnCampus: number;
  overloadAndRetakeExtraTuitionUsd: number;
  totalCoopEarningsUsd: number;
  earlyOrDelayedSalaryImpactUsd: number;
  trueNetEconomicCostUsd: number;
  /** 5-part transparent cost breakdown (BUG-014): totalGrossCost = tuition + admission + mandatoryFees + living. */
  totalTuitionFeesUsd: number;
  totalAdmissionFeesUsd: number;
  totalMandatoryFeesUsd: number;
  totalLivingCostUsd: number;
  totalGrossCost: number;
  totalAid: number;
  /** Exact scholarship & grant aid consumed against term gross costs (capped at grossCost per term; BUG-034). */
  totalAidAppliedUsd?: number;
  totalWorkIncome: number;
  totalFamilyPaid: number;
  /** Total self-funding capacity across the degree (family contributions + work + co-op earnings available; BUG-034). */
  availableSelfFundingUsd?: number;
  /** Exact self-funding actually consumed to cover net costs after aid (`totalAidAppliedUsd + appliedSelfFundingUsd + totalFundingGapUsd === totalGrossCost`; BUG-034). */
  appliedSelfFundingUsd?: number;
  /** Unused self-funding budget capacity (`Math.max(0, availableSelfFundingUsd - appliedSelfFundingUsd)`; never spent on college costs; BUG-034). */
  surplusFundingUsd?: number;
  /** Primary honest metric: total unfunded gap across the degree (zero bank loan assumed). */
  totalFundingGapUsd: number;
  /** Average annual unfunded gap across the degree duration. */
  annualFundingGapUsd: number;
  /** Total outlay (family + work + unfunded gap) divided by expected gross starting salary (no $12k floor distortion). */
  costToSalaryMultiple: number;
  /** Distinguishes guaranteed baseline costs from hypothetical scenarios containing unconfirmed scholarships (BUG-016). */
  fundingCertainty?: "guaranteed" | "conditional" | "hypothetical";
  /** Baseline unfunded gap WITHOUT any unconfirmed/hypothetical scholarship applied (BUG-019). */
  baselineFundingGapUsd?: number;
  /** Baseline total net cost WITHOUT any unconfirmed/hypothetical scholarship applied (BUG-019). */
  baselineTotalNetCostUsd?: number;
  /** Baseline true net economic cost WITHOUT any unconfirmed/hypothetical scholarship applied (ISSUE-028). */
  baselineTrueNetEconomicCostUsd?: number;
  /** Official Year-1 Visa Proof-of-Funds readiness check (excludes future part-time wages). */
  visaPof: VisaPofEvaluation;
  /** Actual weekly work hours applied after host-country legal cap clamping. */
  effectiveWorkHoursPerWeek: number;
  /** Host-country legal weekly work hour ceiling applied to this school. */
  legalWorkHourCap: number;
  /** Set when requested work hours exceeded host-country legal cap and were clamped. */
  workHoursClampedFrom?: number;
  /** Compatibility alias equal to totalFundingGapUsd (zero bank loan assumed). */
  totalDebtAtGraduation: number;
  /** Always 0: UniAtlas does not provide, broker, or model bank loans. */
  monthlyLoanPayment: number;
  /** Always 0: UniAtlas does not provide, broker, or model bank loans. */
  totalLoanInterest: number;
  /** Equal to totalFundingGapUsd (zero loan interest). */
  totalRepayment: number;
  /** Equal to costToSalaryMultiple (years of gross starting salary equivalent). */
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
  certainty?: "confirmed" | "hypothetical";
  params?: Record<string, string | number>;
}

export type CopilotWorkflowId =
  | "portfolio_builder"
  | "gap_coach"
  | "deep_compare"
  | "what_if_runner"
  | "checklist_brief";

export type CopilotMode = "verified_offline" | "hybrid_llm";

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export interface CopilotWorkflowSlots {
  major?: MajorField;
  regions?: RegionCode[];
  continents?: ContinentCode[];
  annualBudgetUsd?: number;
  riskPreference?: "balanced" | "scholarship_max" | "low_cost";
  targetSchoolIds?: string[];
}

export interface CopilotWorkflowState {
  workflowId: CopilotWorkflowId;
  step: number;
  slots: CopilotWorkflowSlots;
}

export interface CopilotFollowUpChip {
  label: string;
  message: string;
  workflowId?: CopilotWorkflowId;
}

export type CopilotCard =
  | {
      type: "portfolio_card";
      title: string;
      budgetNote: string;
      tiers: Array<{
        tier: "dream" | "target" | "safety";
        institutionId: string;
        name: string;
        region: RegionCode;
        totalPublishedTuitionUsd: number;
        potentialNetTuitionUsd: number;
        bestScholarshipName?: string;
        bestWaiverPercent?: number;
        officialUrl: string;
      }>;
    }
  | {
      type: "gap_coach_card";
      title: string;
      currentEligible: number;
      totalEvaluated: number;
      upgrades: Array<{
        id: ProfileUpgradeId;
        label: string;
        targetValue?: string;
        unlockedCount: number;
        nextEligibleCount: number;
        maxWaiverUnlockedPct: number;
        patch: Partial<StudentHunterProfile>;
      }>;
      roadmapSteps: Array<{
        phase: string;
        timeframe: string;
        action: string;
      }>;
    }
  | {
      type: "comparison_table_card";
      title: string;
      rows: Array<{
        institutionId: string;
        name: string;
        region: RegionCode;
        netTuitionUsd: number;
        fundingGapUsd: number;
        visaPofStatus: VisaPofStatus;
        visaPofLabel: string;
        legalWorkCapLabel: string;
        postStudyLabel: string;
        bondWarning?: string;
        officialUrl: string;
        policyUrl: string;
      }>;
      prosCons: Array<{
        school: string;
        pro: string;
        con: string;
      }>;
    }
  | {
      type: "what_if_delta_card";
      title: string;
      scenarioSummary: string;
      items: Array<{
        optionId: string;
        name: string;
        baselineGapUsd: number;
        proposedGapUsd: number;
        gapDeltaUsd: number;
        baselineYears: number;
        proposedYears: number;
        newAlerts: string[];
      }>;
      appliedPatch?: Partial<WhatIfParams>;
      hunterPatch?: Partial<StudentHunterProfile>;
    }
  | {
      type: "checklist_export_card";
      title: string;
      filename: string;
      markdownContent: string;
      sections: Array<{
        heading: string;
        items: string[];
      }>;
    }
  | {
      type: "slot_picker_card";
      title: string;
      step: number;
      totalSteps: number;
      prompt: string;
      capturedSlots: Array<{ label: string; value: string }>;
      options: Array<{ label: string; message: string }>;
    };

export type ChatAction =
  | {
      type: "compare_schools";
      label: string;
      schoolIds: string[];
      targetPage?: "tuition" | "simulator";
      mode?: "merge" | "replace";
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
    }
  | {
      type: "apply_scholarship";
      label: string;
      institutionId: string;
      scholarshipId: string;
    }
  | {
      type: "apply_what_if";
      label: string;
      patch: Partial<WhatIfParams>;
    }
  | {
      type: "update_hunter";
      label: string;
      patch: Partial<StudentHunterProfile>;
    }
  | {
      type: "update_profile";
      label: string;
      patch: Partial<StudentProfile>;
    }
  | {
      type: "export_markdown";
      label: string;
      filename: string;
      content: string;
    }
  | {
      type: "start_workflow";
      label: string;
      workflowId: CopilotWorkflowId;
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
  sourceKind?: "verified_scholarship" | "legal_work_scenario" | "user_custom";
  officialUrl?: string;
  /** Items sharing an exclusiveGroup (e.g. "primary_tuition_award") are mutually exclusive — at most 1 may be selected (BUG-015). */
  exclusiveGroup?: string;
  /** Percentage of annual tuition covered (0–100); combined selected tuition coverage is capped at 100% (BUG-015). */
  tuitionWaiverPercent?: number;
  /** Certainty tier of this funding source (BUG-016). */
  certainty?: "guaranteed" | "conditional" | "hypothetical";
}

export interface OptimizationResult {
  selectedItems: AidItem[];
  totalAnnualValueUsd: number;
  totalWeeklyHours: number;
  maxWeeklyHours: number;
  targetGapUsd: number;
  remainingGapUsd: number;
  gapCoveredPercent: number;
  /** Number of mutually exclusive or >100%-tuition-overlap items excluded to prevent double-counting (BUG-015). */
  excludedConflictsCount?: number;
  /** Stopping reason explaining optimizer goal termination (BUG-018). */
  stopReason?: "already_funded" | "gap_closed_min_hours" | "max_valid_funding";
  /** Solver guarantee tier: exact branch-and-bound, exact multi-sum DP, or bounded heuristic (BUG-027). */
  solverMode?: "exact_bnb" | "exact_dp" | "bounded_heuristic";
  exclusivityNote?: string;
}

export interface AppliedKnapsackState {
  targetOptionId: string;
  targetOptionName: string;
  prevAnnualNeedGrant: number;
  prevAnnualMeritScholarship?: number;
  prevTuitionPercentScholarship?: number;
  prevOneTimeEntryGrantUsd?: number;
  prevActiveScholarshipId?: string;
  prevActiveScholarshipName?: string;
  replacedConflictingAwardName?: string;
  addedAnnualUsd: number;
  totalWeeklyHours: number;
  itemCount: number;
  syncedWorkHours?: number;
  prevWorkHoursOverride?: number;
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
