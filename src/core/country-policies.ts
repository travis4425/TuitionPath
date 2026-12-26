import type { RegionCode } from "./types.js";

export type TermCapUnit =
  | "hours_per_week"
  | "fortnight_rolling"
  | "hours_per_month"
  | "annual_hours"
  | "annual_days_or_weekly"
  | "unlimited"
  | "prohibited"
  | "schedule_compatible";

export interface SubRegionalWageOverride {
  /** Case-insensitive substrings matched against cityOrProvince or institution name. */
  match: string[];
  label: string;
  hourlyLocal: number;
  hourlyUsd: number;
}

export interface StudentWorkLaw {
  visaName: string;
  /** Mandatory waiting period in months before off-campus/general part-time work is permitted (0 = immediate upon course start/permit). */
  waitingPeriodMonths: number;
  cannotWorkBeforeCourseStart: boolean;
  requiresPriorPermit: boolean;
  permitName?: string;
  /** True when work rights apply only to government-approved institutions (e.g. Singapore MOM list). */
  approvedInstitutionsOnly?: boolean;
  /** True when Year 1 employment is restricted strictly to on-campus roles (e.g. US F-1). */
  firstYearOnCampusOnly?: boolean;
  /** True when term-time work and full-time summer work are mutually exclusive (Netherlands TWV). */
  mutuallyExclusiveBreakOption?: boolean;
  allowedScopeSummary: string;
  prohibitedWork: string[];
  /** Statutory term-time weekly cap in hours (null = no statutory weekly cap; 0 = off-campus prohibited). */
  termMaxHoursPerWeek: number | null;
  termCapUnit: TermCapUnit;
  termCapDetail: string;
  /** Statutory break/holiday weekly cap in hours (null = unlimited/full-time; 0 = prohibited). */
  breakMaxHoursPerWeek: number | null;
  breakRuleNote: string;
  immigrationUrl: string;
}

export interface StatutoryMinWage {
  hasStatutoryMinWage: boolean;
  wageCurrency: string;
  statutoryHourlyMinLocal: number | null;
  statutoryHourlyMinUsd: number | null;
  wageEffectiveDate: string | null;
  wageSubRegionalNote: string;
  wageLawUrl: string;
  subRegionalOverrides?: SubRegionalWageOverride[];
}

export interface OfficialProofOfFunds {
  /** True for domestic VN scenarios where no foreign student visa PoF applies. */
  isDomesticNoVisaPof?: boolean;
  /** Official Year-1 living/maintenance requirement in local currency (null when institution/consulate sets case-by-case). */
  livingAmountLocal: number | null;
  localCurrency: string;
  livingAmountUsdApprox: number | null;
  /** Whether Year-1 net tuition must be proven in addition to `livingAmountUsdApprox`. */
  addYear1Tuition: boolean;
  /** Optional higher metro/capital PoF override (e.g. UK London, KR Seoul/metro). */
  metroOverride?: {
    match: string[];
    label: string;
    livingAmountLocal: number;
    livingAmountUsdApprox: number;
  };
  holdingRule: string;
  effectiveDate: string;
  pofSourceLabel: string;
  pofUrl: string;
}

export interface PostStudyWorkVisa {
  postStudyVisaName: string;
  postStudyDuration: string;
  postStudyMinMonths: number;
  postStudyMaxMonths: number;
  hasOpenPostStudyVisa: boolean;
  postStudySummary: string;
  postStudyUrl: string;
}

export interface CountryPolicy {
  region: RegionCode;
  countryName: string;
  verificationStatus: "verified";
  lastVerified: string;
  studentWorkLaw: StudentWorkLaw;
  statutoryMinWage: StatutoryMinWage;
  proofOfFunds: OfficialProofOfFunds;
  postStudyWork: PostStudyWorkVisa;
}

export const COUNTRY_POLICIES: Record<RegionCode, CountryPolicy> = {
  VN: {
    region: "VN",
    countryName: "Vietnam",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Domestic Student (Vietnam Labor Code 45/2019/QH14)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: false,
      allowedScopeSummary:
        "Domestic university students may work legally on- or off-campus from Day 1 (written contract required for roles >= 1 month). Standard labor code caps normal work at 8 hrs/day, 48 hrs/week; <=15–20 hrs/week recommended during term.",
      prohibitedWork: [
        "Working without a written labor contract for employment lasting 1 month or longer",
        "Exceeding Labor Code normal working time (8 hrs/day, 48 hrs/week)",
      ],
      termMaxHoursPerWeek: null,
      termCapUnit: "unlimited",
      termCapDetail:
        "No student-visa cap for domestic students (Vietnam Labor Code 45/2019/QH14: max 48 hrs/week standard; 15–20 hrs/week recommended to protect GPA).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Standard Labor Code limits apply during breaks (up to 48 hrs/week).",
      immigrationUrl: "https://chinhphu.vn",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "VND",
      statutoryHourlyMinLocal: 25_500,
      statutoryHourlyMinUsd: 1.0,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "Decree 293/2025/ND-CP (eff. Jan 1, 2026): Region I (Hanoi, HCMC, Hai Phong, Da Nang) 25,500 VND/hr (5,310,000 VND/mo); Region II (Can Tho, Hue) 22,700 VND/hr; Region III 20,000 VND/hr; Region IV 17,800 VND/hr.",
      wageLawUrl: "https://chinhphu.vn",
      subRegionalOverrides: [
        {
          match: ["cần thơ", "can tho", "huế", "hue"],
          label: "Vietnam Region II (Decree 293/2025/ND-CP)",
          hourlyLocal: 22_700,
          hourlyUsd: 0.89,
        },
      ],
    },
    proofOfFunds: {
      isDomesticNoVisaPof: true,
      livingAmountLocal: null,
      localCurrency: "VND",
      livingAmountUsdApprox: null,
      addYear1Tuition: false,
      holdingRule:
        "Domestic Vietnamese students do not require a foreign student visa proof-of-funds deposit. International students on DH visas provide university admission & sponsor support per Vietnamese immigration rules.",
      effectiveDate: "2026-01-01",
      pofSourceLabel: "Vietnam Government Portal (chinhphu.vn)",
      pofUrl: "https://chinhphu.vn",
    },
    postStudyWork: {
      postStudyVisaName: "None (Domestic citizens work freely; foreign grads need employer LĐ2 Work Permit)",
      postStudyDuration: "0 months open stay-back (foreign grads)",
      postStudyMinMonths: 0,
      postStudyMaxMonths: 0,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "Vietnamese citizens have unrestricted domestic work rights. Foreign graduates on DH visas have no automatic stay-back visa and must obtain an employer-sponsored LĐ2 Work Permit under Decree 219/2025/ND-CP (typically requiring degree + 1–2 years experience).",
      postStudyUrl: "https://chinhphu.vn",
    },
  },

  US: {
    region: "US",
    countryName: "United States",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "F-1 Academic Student Visa",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: true,
      permitName: "DSO Authorization (On-campus Year 1; CPT/OPT EAD for off-campus Year 2+)",
      firstYearOnCampusOnly: true,
      allowedScopeSummary:
        "Year 1: Strictly ON-CAMPUS only (up to 30 days before start with DSO sign-off). Off-campus work (CPT/OPT) is unlocked only after completing 1 full academic year and requires DSO I-20 / USCIS EAD authorization directly related to major.",
      prohibitedWork: [
        "Off-campus employment during Year 1 without USCIS economic hardship authorization",
        "Unauthorized freelancing, gig work, or self-employment",
        "Working off-campus without active CPT (I-20) or OPT (USCIS EAD)",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Max 20 hours/week total across all jobs during academic semesters (strictly on-campus in Year 1; >=12 months full-time CPT forfeits Post-Completion OPT).",
      breakMaxHoursPerWeek: 40,
      breakRuleNote: "Full-time (>20 hrs/wk) permitted during official school breaks if enrolled for the next term.",
      immigrationUrl:
        "https://www.uscis.gov/working-in-the-united-states/students-and-exchange-visitors/students-and-employment",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "USD",
      statutoryHourlyMinLocal: 7.25,
      statutoryHourlyMinUsd: 7.25,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "US Federal FLSA floor is $7.25/hr (applies in states like Indiana/Purdue & Texas). Higher state floors override federal: California $16.90/hr (eff. Jan 1, 2026), Washington $16.66/hr, New York $15.50–$16.50/hr, Massachusetts $15.00/hr.",
      wageLawUrl: "https://www.dol.gov/agencies/whd/minimum-wage",
      subRegionalOverrides: [
        {
          match: ["california", "berkeley", "los angeles", "san diego", "stanford", "cupertino", "irvine", "pasadena", "ca"],
          label: "California Statutory Min Wage (eff. 2026-01-01)",
          hourlyLocal: 16.9,
          hourlyUsd: 16.9,
        },
        {
          match: ["massachusetts", "cambridge", "boston", "ma"],
          label: "Massachusetts Statutory Min Wage",
          hourlyLocal: 15.0,
          hourlyUsd: 15.0,
        },
        {
          match: ["new york", "ithaca", "ny"],
          label: "New York State Statutory Min Wage",
          hourlyLocal: 16.0,
          hourlyUsd: 16.0,
        },
        {
          match: ["seattle", "washington", "wa"],
          label: "Washington State Statutory Min Wage",
          hourlyLocal: 16.66,
          hourlyUsd: 16.66,
        },
      ],
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "USD",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "No single federal flat sum; SEVP Form I-20 requires liquid proof of full Year-1 Cost of Attendance (net tuition + institution living estimate + health insurance + books) plus a credible multi-year funding plan. Projected F-1 part-time wages are excluded.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "DHS Study in the States / SEVP Form I-20 Financial Proof",
      pofUrl: "https://studyinthestates.dhs.gov",
    },
    postStudyWork: {
      postStudyVisaName: "Optional Practical Training (OPT) & 24-Month STEM OPT Extension (F-1)",
      postStudyDuration: "12 months (standard) / up to 36 months (STEM)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 36,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Up to 12 months post-completion OPT per degree level for work directly related to major (DSO I-20 + USCIS Form I-765). DHS-designated STEM graduates may add 24 months (paid >=20 hrs/wk, E-Verify employer, Form I-983).",
      postStudyUrl:
        "https://www.uscis.gov/working-in-the-united-states/students-and-exchange-visitors/optional-practical-training-opt-for-f-1-students",
    },
  },

  CA: {
    region: "CA",
    countryName: "Canada",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Canadian Study Permit (DLI Full-Time >= 6 Months)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Included on Study Permit + SIN (Co-op requires separate Co-op Work Permit)",
      allowedScopeSummary:
        "Full-time DLI students may work on-campus (unlimited) and off-campus up to 24 hrs/week during regular terms once classes officially begin (SIN required). Mandatory co-op placements require an IRCC Co-op Work Permit.",
      prohibitedWork: [
        "Working before the official program start date",
        "Exceeding 24 hours/week off-campus during regular academic terms",
        "Undertaking mandatory co-op/internships without a Co-op Work Permit",
      ],
      termMaxHoursPerWeek: 24,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Up to 24 hours/week off-campus during regular academic sessions (IRCC updated cap); on-campus hours are unlimited.",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Unlimited hours permitted during scheduled academic breaks (must be full-time before and after).",
      immigrationUrl:
        "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/work/work-off-campus.html",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "CAD",
      statutoryHourlyMinLocal: 17.95,
      statutoryHourlyMinUsd: 12.92,
      wageEffectiveDate: "2026-10-01",
      wageSubRegionalNote:
        "Provincial statutory minimums: Ontario CAD $17.60 (Oct 2025) -> CAD $17.95/hr (eff. Oct 1, 2026); British Columbia CAD $17.85 (Jun 2025) -> CAD $18.25/hr (eff. Jun 1, 2026); Federal sector CAD $18.15/hr (Apr 2026).",
      wageLawUrl:
        "https://www.canada.ca/en/services/jobs/workplace/federal-labour-standards/pay.html",
      subRegionalOverrides: [
        {
          match: ["vancouver", "british columbia", "bc", "ubc"],
          label: "British Columbia Min Wage (CAD $18.25/hr, eff. 2026-06-01)",
          hourlyLocal: 18.25,
          hourlyUsd: 13.14,
        },
        {
          match: ["toronto", "waterloo", "ontario", "ottawa", "on"],
          label: "Ontario Min Wage (CAD $17.95/hr, eff. 2026-10-01)",
          hourlyLocal: 17.95,
          hourlyUsd: 12.92,
        },
      ],
    },
    proofOfFunds: {
      livingAmountLocal: 23_448,
      localCurrency: "CAD",
      livingAmountUsdApprox: 16_883,
      addYear1Tuition: true,
      holdingRule:
        "IRCC financial proof outside Quebec: CAD $22,895/yr (Sep 2025–Aug 2026) rising to CAD $23,448/yr (eff. Sep 1, 2026) PLUS Year-1 tuition and return travel (GIC, Canadian bank account, 4–6 mo bank statements, or scholarship letter). Quebec uses separate MIFI/CAQ thresholds.",
      effectiveDate: "2026-09-01",
      pofSourceLabel: "IRCC Canada.ca Study Permit Financial Proof",
      pofUrl:
        "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financially-support.html",
    },
    postStudyWork: {
      postStudyVisaName: "Post-Graduation Work Permit (PGWP)",
      postStudyDuration: "8 months to 3 years (3 yrs for >=2-yr or Master's)",
      postStudyMinMonths: 8,
      postStudyMaxMonths: 36,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Open work permit matching program length (8 mo to <2 yrs) or 3 years for >=2-yr programs & Master's (>=8 mo). University degree grads are exempt from field-of-study restrictions; CLB/NCLC 7 language proof required for permits applied on/after Nov 1, 2024.",
      postStudyUrl:
        "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/work/after-graduation.html",
    },
  },

  UK: {
    region: "UK",
    countryName: "United Kingdom",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "UK Student Visa (Degree Level RQF 6+)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Included on Student Visa eVisa / BRP (National Insurance number required)",
      allowedScopeSummary:
        "Degree-level students may work as employees up to 20 hrs/week during term time (strict Monday-to-Sunday 7-day window; no averaging across weeks) and full-time during official holidays.",
      prohibitedWork: [
        "Self-employment, freelancing, or gig-economy independent contracting",
        "Starting or running a business",
        "Filling a permanent full-time vacancy",
        "Averaging hours across weeks (strict 20h Mon–Sun limit)",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Strict max 20 hours/week (Mon–Sun) during term for degree-level courses (10 hrs/wk below degree level).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Full-time work permitted during official university vacations and after course completion.",
      immigrationUrl: "https://www.gov.uk/student-visa",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "GBP",
      statutoryHourlyMinLocal: 12.71,
      statutoryHourlyMinUsd: 16.14,
      wageEffectiveDate: "2026-04-01",
      wageSubRegionalNote:
        "UK National Living/Minimum Wage effective Apr 1, 2026: age 21+ £12.71/hr (~$16.14); age 18–20 £10.85/hr (~$13.78); under 18 £8.00/hr. (Prior 2025–Mar 2026: £12.21 / £10.00 / £7.55).",
      wageLawUrl: "https://www.gov.uk/national-minimum-wage-rates",
    },
    proofOfFunds: {
      livingAmountLocal: 10_827,
      localCurrency: "GBP",
      livingAmountUsdApprox: 13_750,
      addYear1Tuition: true,
      metroOverride: {
        match: ["london"],
        label: "London Maintenance (£1,570/mo × 9 = £14,130)",
        livingAmountLocal: 14_130,
        livingAmountUsdApprox: 17_945,
      },
      holdingRule:
        "Effective Nov 30, 2026: London £1,570/mo × 9 = £14,130 (~$17,945); Outside London £1,203/mo × 9 = £10,827 (~$13,750) PLUS 1st-year CAS tuition (less deposits). Strict 28-day consecutive holding rule with zero single-day dip (statement <=31 days old).",
      effectiveDate: "2026-11-30",
      pofSourceLabel: "GOV.UK Student Visa Money Requirements",
      pofUrl: "https://www.gov.uk/student-visa/money",
    },
    postStudyWork: {
      postStudyVisaName: "UK Graduate Visa",
      postStudyDuration: "24 months (apps <= Dec 31, 2026) / 18 months (from Jan 1, 2027); 36 months PhD",
      postStudyMinMonths: 18,
      postStudyMaxMonths: 36,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Unsponsored open work visa for eligible UK HEI graduates: 2 years for Bachelor's/Master's applications submitted through Dec 31, 2026, reducing to 18 months from Jan 1, 2027; PhD remains 3 years.",
      postStudyUrl: "https://www.gov.uk/graduate-visa",
    },
  },

  AU: {
    region: "AU",
    countryName: "Australia",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Student Visa (Subclass 500, Condition 8105)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Included under Subclass 500 Condition 8105 (TFN required for payroll)",
      allowedScopeSummary:
        "Work is strictly prohibited before course commencement. Once classes start, students may work up to 48 hours per fortnight (any rolling 14-day period starting Monday) during term and unlimited hours during scheduled breaks. Master's by research & PhD have unlimited hours.",
      prohibitedWork: [
        "Any paid or unpaid work before the official course start date (Condition 8105 breach)",
        "Exceeding 48 hours in any rolling fortnight (Mon–Sun × 2) during academic sessions",
      ],
      termMaxHoursPerWeek: 24,
      termCapUnit: "fortnight_rolling",
      termCapDetail:
        "48 hours per fortnight (~24 hrs/week avg) across any rolling 14-day period starting Monday while course is in session.",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Unlimited hours during scheduled course breaks and for Master's by research / PhD students.",
      immigrationUrl:
        "https://immi.homeaffairs.gov.au/visas/already-have-a-visa/check-visa-details-and-conditions/see-your-visa-conditions",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "AUD",
      statutoryHourlyMinLocal: 26.44,
      statutoryHourlyMinUsd: 17.19,
      wageEffectiveDate: "2026-07-01",
      wageSubRegionalNote:
        "Fair Work National Minimum Wage: AUD $24.95/hr base ($31.19 casual +25%) Jul 2025–Jun 2026 -> AUD $26.44/hr base ($33.05 casual +25%) eff. Jul 1, 2026. Modern Awards often set higher sector floors.",
      wageLawUrl: "https://www.fairwork.gov.au/pay-and-wages/minimum-wages",
    },
    proofOfFunds: {
      livingAmountLocal: 29_710,
      localCurrency: "AUD",
      livingAmountUsdApprox: 19_312,
      addYear1Tuition: true,
      holdingRule:
        "Home Affairs Subclass 500 primary applicant living requirement: AUD $29,710/yr (~$19,312) PLUS 12-month course tuition (less prepaid CoE) and ~AUD $2,000 travel (alternative: verified sponsor annual income >= AUD $87,856).",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Australian Dept. of Home Affairs (Subclass 500 Financial Capacity)",
      pofUrl: "https://immi.homeaffairs.gov.au",
    },
    postStudyWork: {
      postStudyVisaName: "Temporary Graduate Visa (Subclass 485 — Post-Higher Education Work)",
      postStudyDuration: "24–36 months (up to 60 months HK/BNO)",
      postStudyMinMonths: 24,
      postStudyMaxMonths: 36,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Open work rights: 2 years for Bachelor's & Master's coursework; 3 years for Master's by research & PhD (age limit <=35 at application; <=50 for research/PhD/HK-BNO).",
      postStudyUrl:
        "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/temporary-graduate-485/post-higher-education-work",
    },
  },

  DE: {
    region: "DE",
    countryName: "Germany",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Residence Permit for Study (§16b AufenthG)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: false,
      permitName: "Included in §16b permit (Ausländerbehörde approval required for self-employment)",
      allowedScopeSummary:
        "Up to 140 full days (>4h) or 280 half days (<=4h) per calendar year, OR up to 20 hrs/week during lecture periods & full-time during semester breaks under the Werkstudent account. Academic HiWi roles at universities/research institutes generally do not count against the 140-day quota.",
      prohibitedWork: [
        "Self-employment or freelancing without separate Ausländerbehörde authorization",
        "Exceeding 140 full days / 280 half days (or 20h/wk lecture-period rule) without Federal Employment Agency consent",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "annual_days_or_weekly",
      termCapDetail:
        "140 full days or 280 half days/year, or up to 20 hours/week during lecture periods (Werkstudent / Minijob €603/mo cap in 2026).",
      breakMaxHoursPerWeek: 40,
      breakRuleNote: "Full-time work allowed during official semester breaks within the annual 140-day / student working account.",
      immigrationUrl:
        "https://www.make-it-in-germany.com/en/study-vocational-training/studies-in-germany/work",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: 13.9,
      statutoryHourlyMinUsd: 15.01,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "Uniform German federal Mindestlohn: €12.82 gross/hr (2025) -> €13.90 gross/hr effective Jan 1, 2026 (scheduled €14.60 in 2027). Applies to part-time, Werkstudent & Minijob roles (mandatory curricular internships exempt).",
      wageLawUrl: "https://www.bmas.de/EN/Labour/Minimum-Wage/minimum-wage.html",
    },
    proofOfFunds: {
      livingAmountLocal: 11_904,
      localCurrency: "EUR",
      livingAmountUsdApprox: 12_856,
      addYear1Tuition: true,
      holdingRule:
        "German Sperrkonto (Blocked Account) tied to BAföG max rate: €11,904/year (€992/month net of transfer fees) PLUS tuition if applicable (e.g. Baden-Württemberg €1,500/sem or TUM non-EU fees).",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Federal Foreign Office (Auswärtiges Amt — Sperrkonto)",
      pofUrl: "https://www.auswaertiges-amt.de",
    },
    postStudyWork: {
      postStudyVisaName: "Job-Seeker Residence Permit After Graduation (§20(1) No. 1 AufenthG)",
      postStudyDuration: "Up to 18 months",
      postStudyMinMonths: 18,
      postStudyMaxMonths: 18,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Non-EU graduates of German HEIs receive up to 18 months with unrestricted work rights to find qualified employment (requires livelihood & health insurance), unlocking fast-track permanent settlement after 2 years of qualified work.",
      postStudyUrl:
        "https://www.make-it-in-germany.com/en/study-training/studying-in-germany/prospects-after-graduation",
    },
  },

  FI: {
    region: "FI",
    countryName: "Finland",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Finnish Residence Permit for Studies (Migri)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: false,
      allowedScopeSummary:
        "Immediate unrestricted sector access on study residence permit up to an average of 30 hours/week across the calendar year (~1,560 hrs/yr). Degree-required internships and thesis work do not count toward the 30h cap.",
      prohibitedWork: [
        "Exceeding an annual average of 30 hours/week across the calendar year",
      ],
      termMaxHoursPerWeek: 30,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Average 30 hours/week calculated over the calendar year (~120 hrs/mo; max ~1,560 hrs/yr). Full-time summer work allowed if annual average stays <=30 hrs/wk.",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Full-time work allowed during summer/breaks provided annual average does not exceed 30 hrs/week.",
      immigrationUrl: "https://migri.fi/en/working-and-internships-during-studies",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: null,
      wageSubRegionalNote:
        "Finland has NO national statutory minimum wage. Minimum pay floors are legally binding by industry via Collective Agreements (TES / työehtosopimus); uncovered sectors must pay 'normal and reasonable' wages.",
      wageLawUrl: "https://www.tyosuojelu.fi/web/en/employment-relationship/pay",
    },
    proofOfFunds: {
      livingAmountLocal: 9_600,
      localCurrency: "EUR",
      livingAmountUsdApprox: 10_368,
      addYear1Tuition: true,
      holdingRule:
        "Migri student income requirement: €800/month (€9,600/year) in the applicant's own bank account PLUS proof of Year-1 tuition payment/funds for non-EU fee-paying students.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Finnish Immigration Service (Migri)",
      pofUrl: "https://migri.fi/en/income-requirement-for-students",
    },
    postStudyWork: {
      postStudyVisaName: "Residence Permit to Look for Work or Start a Business",
      postStudyDuration: "Up to 24 months",
      postStudyMinMonths: 24,
      postStudyMaxMonths: 24,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Up to 2 years (usable in up to 3 segments within 3 years) with unrestricted work rights in any field; requires €800/month subsistence proof (€19,200 for full 2 yrs).",
      postStudyUrl: "https://migri.fi/en/residence-permit-for-job-seeking-after-studies",
    },
  },

  NL: {
    region: "NL",
    countryName: "Netherlands",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Dutch Student Residence Permit (IND — Non-EU/EEA)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "Employer TWV Work Permit (Tewerkstellingsvergunning via UWV — free, mandatory before Day 1)",
      mutuallyExclusiveBreakOption: true,
      allowedScopeSummary:
        "Non-EU students MUST NOT work (not even a trial shift) until the employer obtains a TWV permit from UWV. Must choose EITHER max 16 hrs/week year-round OR full-time ONLY in June, July, and August (mutually exclusive — cannot combine both!). Curricular internships under tripartite agreement are TWV-exempt.",
      prohibitedWork: [
        "Working any shift (including trial shifts) before employer receives UWV TWV approval",
        "Combining 16 hrs/week term work with full-time summer (Jun–Aug) work in the same year",
        "Averaging hours across weeks (strict 16h/week cap)",
      ],
      termMaxHoursPerWeek: 16,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Strict max 16 hours/week year-round (NO weekly averaging) OR full-time June–August ONLY (cannot combine both).",
      breakMaxHoursPerWeek: 16,
      breakRuleNote:
        "Mutually exclusive rule: if working 16h/wk during term, you remain capped at 16h/wk in summer; full-time Jun–Aug requires 0 term hours.",
      immigrationUrl:
        "https://ind.nl/en/study/student-residence-permit-for-university-or-higher-professional-education",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: 14.99,
      statutoryHourlyMinUsd: 16.19,
      wageEffectiveDate: "2026-07-01",
      wageSubRegionalNote:
        "Dutch statutory gross hourly minimum (excl. 8% holiday allowance): age 21+ €14.71 (Jan 2026) -> €14.99/hr (eff. Jul 1, 2026). Youth scale (Jul 2026): age 20 €11.99 (80%), age 19 €8.99 (60%), age 18 €7.50 (50%).",
      wageLawUrl: "https://www.government.nl/topics/minimum-wage/amount-of-the-minimum-wage",
    },
    proofOfFunds: {
      livingAmountLocal: 13_569.24,
      localCurrency: "EUR",
      livingAmountUsdApprox: 14_655,
      addYear1Tuition: true,
      holdingRule:
        "IND 2026 monthly study norm: €1,130.77/mo (€13,569.24/yr; rising to €1,167.64/mo Jan 1, 2027) EXCLUDING tuition, visa fees, and insurance — typically deposited via host university before IND filing.",
      effectiveDate: "2026-01-01",
      pofSourceLabel: "Dutch Immigration and Naturalisation Service (IND)",
      pofUrl: "https://ind.nl/en/required-amounts-income-requirements",
    },
    postStudyWork: {
      postStudyVisaName: "Orientation Year for Highly Educated Persons (Zoekjaar)",
      postStudyDuration: "12 months",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 12,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "1-year non-renewable open work permit (no TWV required, no income proof at filing) usable within 3 years of graduating from an accredited Dutch degree or top-200 foreign Master's/PhD; unlocks reduced Highly Skilled Migrant salary threshold.",
      postStudyUrl:
        "https://ind.nl/en/residence-permits/work/orientation-year-highly-educated-persons",
    },
  },

  FR: {
    region: "FR",
    countryName: "France",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "VLS-TS Étudiant / Titre de séjour étudiant",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: false,
      permitName: "Employer pre-hiring declaration to Préfecture (VLS-TS must be validated online)",
      allowedScopeSummary:
        "Once VLS-TS is validated, non-EU students may work on- or off-campus up to 964 hours per residence year (60% of statutory annual full-time hours, ~18.5 hrs/week average) without a separate work permit (Algerian nationals require APT under 1968 treaty).",
      prohibitedWork: [
        "Exceeding 964 working hours per residence year",
        "Working before validating the VLS-TS student visa",
      ],
      termMaxHoursPerWeek: 18,
      termCapUnit: "annual_hours",
      termCapDetail:
        "964 hours per residence year (60% of standard annual work time; ~18.5 hrs/week average, flexible between term and breaks).",
      breakMaxHoursPerWeek: 35,
      breakRuleNote: "Higher weekly hours allowed during breaks provided total residence-year hours stay <=964 hours.",
      immigrationUrl: "https://www.campusfrance.org/en/student-jobs-in-france",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: 12.51,
      statutoryHourlyMinUsd: 13.51,
      wageEffectiveDate: "2026-12-01",
      wageSubRegionalNote:
        "French national SMIC gross hourly rate: €11.88 (2025) -> €12.31 (mid-2026) -> €12.51 gross/hr (eff. Dec 1, 2026; ~€9.90 net/hr after ~20–21% social contributions).",
      wageLawUrl: "https://www.service-public.fr/particuliers/vosdroits/F2300",
    },
    proofOfFunds: {
      livingAmountLocal: 10_530,
      localCurrency: "EUR",
      livingAmountUsdApprox: 11_372,
      addYear1Tuition: true,
      holdingRule:
        "Effective Aug 1, 2026 (Decree no. 2026-526): €877.50/month (€10,530/year, replacing legacy €615/mo) living proof for VLS-TS student visa plus applicable tuition fees.",
      effectiveDate: "2026-08-01",
      pofSourceLabel: "France-Visas & Campus France (Decree 2026-526)",
      pofUrl: "https://france-visas.gouv.fr",
    },
    postStudyWork: {
      postStudyVisaName: "RECE — Recherche d'emploi / Création d'entreprise",
      postStudyDuration: "12 months",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 12,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "12-month non-renewable permit for Master's/equivalent, licence professionnelle, Mastère Spécialisé, or CGE MSc graduates; allows up to 964 hrs/yr interim work and labor-market-test-exempt switch to salaried/Talent permit.",
      postStudyUrl:
        "https://www.campusfrance.org/en/job-seeker-business-creator-residence-permit",
    },
  },

  JP: {
    region: "JP",
    countryName: "Japan",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Student Status of Residence (Ryugaku / 留学)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: true,
      permitName: "ISA Permission to Engage in Activity Other Than Permitted (資格外活動許可 — Shikakugai)",
      allowedScopeSummary:
        "STRICTLY requires prior Shikakugai permission from ISA (can be requested at airport upon initial landing). Once stamped on Residence Card, allows up to 28 hrs/week across all arubaito jobs during term and up to 8 hrs/day (~40 hrs/wk) during official school long breaks.",
      prohibitedWork: [
        "Any paid work before obtaining Shikakugai-katsudo-kyoka stamp",
        "Adult entertainment, hostess bars, nightclubs, pachinko/gambling parlors (fuzoku eigyo) — even dishwashing or cleaning",
        "Exceeding 28 hours/week combined across all jobs during term",
      ],
      termMaxHoursPerWeek: 28,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Max 28 hours/week combined across all part-time jobs during academic terms (Shikakugai permission mandatory).",
      breakMaxHoursPerWeek: 40,
      breakRuleNote: "Up to 8 hours/day (~40 hrs/week) during official university long vacations.",
      immigrationUrl: "https://www.moj.go.jp/isa/applications/procedures/16-8.html",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "JPY",
      statutoryHourlyMinLocal: 1_177,
      statutoryHourlyMinUsd: 7.85,
      wageEffectiveDate: "2026-10-01",
      wageSubRegionalNote:
        "MHLW prefectural minimums (FY2026, effective Oct–Dec 2026): National weighted average ¥1,177/hr (~$7.85); Tokyo ¥1,280/hr (~$8.53); Osaka ¥1,231/hr (~$8.21); Kyoto ¥1,180/hr (~$7.87); lowest prefecture (Miyazaki) ¥1,085/hr.",
      wageLawUrl:
        "https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/roudoukijun/minimumichiran/",
      subRegionalOverrides: [
        {
          match: ["tokyo", "yokohama"],
          label: "Tokyo Prefectural Min Wage (¥1,280/hr, eff. 2026-10-01)",
          hourlyLocal: 1_280,
          hourlyUsd: 8.53,
        },
        {
          match: ["osaka"],
          label: "Osaka Prefectural Min Wage (¥1,231/hr, FY2026)",
          hourlyLocal: 1_231,
          hourlyUsd: 8.21,
        },
        {
          match: ["kyoto"],
          label: "Kyoto Prefectural Min Wage (¥1,180/hr, FY2026)",
          hourlyLocal: 1_180,
          hourlyUsd: 7.87,
        },
      ],
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "JPY",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "No single statutory flat yen balance in law; ISA & Japanese universities generally require ¥1.5M–¥2.0M+ (~$10k–$13.3k) in liquid bank savings plus sponsor income proof & 3–6 months transaction history for COE.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Study in Japan (JASSO) & MOFA Visa Guidelines",
      pofUrl: "https://www.studyinjapan.go.jp/en/work/parttime-jobs/",
    },
    postStudyWork: {
      postStudyVisaName: "Designated Activities (Job Hunting) / J-Find",
      postStudyDuration: "Up to 12 months (6+6 mo) / 24 months (J-Find top-100)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 24,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Japanese HEI graduates with university recommendation & job-hunting proof receive 6 mo + 6 mo renewal (28 hrs/wk part-time only with separate Shikakugai). Top-100 global university grads qualify for 2-yr J-Find visa.",
      postStudyUrl: "https://www.moj.go.jp/isa/applications/procedures/j-find_00001.html",
    },
  },

  KR: {
    region: "KR",
    countryName: "South Korea",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "D-2 Study Abroad Visa",
      waitingPeriodMonths: 6,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "Prior Part-Time Work Permit (체류자격 외 활동허가 via HiKorea + University International Office sign-off)",
      allowedScopeSummary:
        "Standard D-2 students must wait 6 months (1 semester), maintain prior-semester GPA >= 2.0 (C), AND secure prior HiKorea approval before working. Weekday cap depends on TOPIK level (20–25h/wk UG with TOPIK >=3/4 or English track; ~10h if below TOPIK 3; 30h grad). Weekends/holidays uncapped once permitted.",
      prohibitedWork: [
        "Any work during the first 6 months (Semester 1) or without prior HiKorea approval",
        "Private tutoring (strictly prohibited except narrow special permits)",
        "Manufacturing/factories, construction, courier/delivery riding, staffing/dispatch agencies, adult entertainment",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "After 6-month wait & GPA >=2.0: 20–25 hrs/week weekdays (TOPIK >=3 Y1–2 / TOPIK >=4 Y3–4 or accredited English track; ~10h if <TOPIK 3; 30h Master's/PhD).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Unlimited hours on weekends, public holidays, and official vacations once HiKorea permit is approved.",
      immigrationUrl: "https://www.hikorea.go.kr",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "KRW",
      statutoryHourlyMinLocal: 10_320,
      statutoryHourlyMinUsd: 7.48,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "Single national statutory minimum wage: ₩10,030/hr (2025) -> ₩10,320/hr (~$7.48) effective Jan 1, 2026, plus mandatory weekly holiday allowance (주휴수당) when working >=15 hrs/week with full attendance.",
      wageLawUrl: "https://www.minimumwage.go.kr/english/",
    },
    proofOfFunds: {
      livingAmountLocal: 16_000_000,
      localCurrency: "KRW",
      livingAmountUsdApprox: 11_594,
      addYear1Tuition: false,
      metroOverride: {
        match: ["seoul", "incheon", "gyeonggi", "yonsei", "korea university", "snu"],
        label: "Seoul / Metro Area D-2 Proof (KRW 20,000,000)",
        livingAmountLocal: 20_000_000,
        livingAmountUsdApprox: 14_493,
      },
      holdingRule:
        "MOJ D-2 financial benchmark covering Year-1 tuition + living: KRW 20,000,000 (~$14,493) for Seoul/metro universities; KRW 16,000,000 (~$11,594) for regional universities (e.g. KAIST Daejeon). Bank balance typically held 28–30 days.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Study in Korea (NIIED) & HiKorea MOJ Guidelines",
      pofUrl: "https://www.studyinkorea.go.kr",
    },
    postStudyWork: {
      postStudyVisaName: "D-10 Job Seeker Visa (D-10-1 / D-10-2)",
      postStudyDuration: "Up to 36 months (1-yr increments, eff. Oct 29, 2025)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 36,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "MOJ reform (eff. Oct 29, 2025) expanded D-10 stay up to 3 years in 1-year grants; Korean university grads switching from D-2 to first D-10-1 are exempt from points & financial proof.",
      postStudyUrl: "https://www.hikorea.go.kr/",
    },
  },

  SG: {
    region: "SG",
    countryName: "Singapore",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Singapore Student's Pass (ICA / MOM Exemption)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "MOM Work Pass Exemption (ONLY for students at MOM-approved institutions)",
      approvedInstitutionsOnly: true,
      allowedScopeSummary:
        "ONLY full-time Student's Pass holders at MOM-approved institutions (NUS, NTU, SMU, SUTD, SIT, SUSS, Polytechnics, ITE, LASALLE/NAFA) may work up to 16 hrs/week during term and unlimited during official vacations. Private non-listed schools & exchange students have ZERO work rights (0 hrs).",
      prohibitedWork: [
        "Any paid or unpaid work if enrolled at a private school NOT on MOM's approved institution list",
        "Exceeding 16 hours/week during academic term",
        "Working on a Student's Pass as an exchange student",
      ],
      termMaxHoursPerWeek: 16,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Max 16 hours/week during term strictly for full-time students at MOM-approved institutions (0 hrs for non-listed schools).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Unlimited hours during official school vacations for MOM-approved institution students (>=14 yrs).",
      immigrationUrl:
        "https://www.mom.gov.sg/passes-and-permits/work-pass-exemption-for-foreign-students",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "SGD",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: null,
      wageSubRegionalNote:
        "Singapore has NO universal statutory minimum wage. The Progressive Wage Model (PWM) applies only to Singapore citizens/PRs in specific sectors; international student wages are market-negotiated under the Employment Act.",
      wageLawUrl: "https://www.mom.gov.sg/practices-and-guidance/progressive-wage-model",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "SGD",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "ICA publishes no single statutory SGD sum for Autonomous University Student's Pass applicants; applicants prove Year-1 net tuition + living capacity via bank statements, scholarship award, or sponsor guarantee per IHL/ICA vetting.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Immigration & Checkpoints Authority (ICA Singapore)",
      pofUrl: "https://www.ica.gov.sg/reside/STP",
    },
    postStudyWork: {
      postStudyVisaName: "Long-Term Visit Pass (LTVP) for Approved IHL Graduates",
      postStudyDuration: "12 months (stay pass only — requires EP/S Pass to work)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 12,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "Graduates of approved Singapore IHLs may apply directly to ICA (no local sponsor) for a 1-year non-renewable job-search LTVP. Stay pass ONLY — no automatic work right; employer must secure MOM EP (salary + COMPASS) or S Pass.",
      postStudyUrl:
        "https://www.ica.gov.sg/information-and-services/long-term-visit-and-study/long-term-visit-pass/graduate-from-an-institute-of-higher-learning-seeking-employment-in-singapore",
    },
  },

  NZ: {
    region: "NZ",
    countryName: "New Zealand",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Fee Paying Student Visa (Immigration NZ)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Work conditions printed on eVisa + IRD number & written employment agreement",
      allowedScopeSummary:
        "Eligible tertiary students with work conditions on their eVisa may work as employees up to 25 hours/week during term (raised from 20h) and full-time during scheduled breaks (courses >=120 credits). PhD students have unlimited hours year-round.",
      prohibitedWork: [
        "Self-employment, independent contracting, or running a business",
        "Working without an explicit work condition on your eVisa",
        "Providing commercial sexual services",
      ],
      termMaxHoursPerWeek: 25,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Max 25 hours/week during academic term (upgraded from 20h; legacy visas stating 20h require a variation of conditions).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Full-time work allowed during scheduled holidays (full-time programs >=120 credits); PhD unlimited year-round.",
      immigrationUrl:
        "https://www.immigration.govt.nz/new-zealand-visas/preparing-a-visa-application/your-journey-before-you-get-there/study/working-on-a-student-visa",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "NZD",
      statutoryHourlyMinLocal: 23.95,
      statutoryHourlyMinUsd: 13.89,
      wageEffectiveDate: "2026-04-01",
      wageSubRegionalNote:
        "Uniform national adult minimum wage: NZD $23.50 (2025) -> NZD $23.95/hr (~$13.89) effective Apr 1, 2026. Starting-out / training rate (80%): NZD $19.16/hr.",
      wageLawUrl:
        "https://www.employment.govt.nz/pay-and-hours/pay-and-wages/minimum-wage/minimum-wage-rates-and-types",
    },
    proofOfFunds: {
      livingAmountLocal: 20_000,
      localCurrency: "NZD",
      livingAmountUsdApprox: 11_600,
      addYear1Tuition: true,
      holdingRule:
        "Immigration NZ requires NZD $20,000/year (~$11,600) in living funds for tertiary study (pro-rated for shorter courses) PLUS paid or accessible Year-1 tuition and onward travel.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Immigration New Zealand (Financial Evidence for Study)",
      pofUrl:
        "https://www.immigration.govt.nz/new-zealand-visas/preparing-a-visa-application/financial-evidence/funds-and-sponsorship-for-study",
    },
    postStudyWork: {
      postStudyVisaName: "Post Study Work Visa (PSWV)",
      postStudyDuration: "Up to 36 months (matches study length up to 3 yrs)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 36,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Open work rights for NZQCF Levels 7–10 graduates (>=30 weeks full-time NZ study): up to 3 years for Master's/PhD; matches study length up to 3 years for Bachelor's/Level 8.",
      postStudyUrl:
        "https://www.immigration.govt.nz/new-zealand-visas/options/work/visas/post-study-work-visa",
    },
  },

  IE: {
    region: "IE",
    countryName: "Ireland",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Stamp 2 Student Permission (ILEP Full-Time Course)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Included on registered Stamp 2 IRP (Stamp 2A has zero work rights)",
      allowedScopeSummary:
        "Casual dependent employment up to 20 hrs/week during term and 40 hrs/week strictly during fixed statutory windows (Jun 1–Sep 30 and Dec 15–Jan 15).",
      prohibitedWork: [
        "Self-employment or freelancing",
        "Engaging in any business or trade",
        "Working on Stamp 2A permission",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 20 hours/week outside the two fixed statutory holiday windows (Stamp 2 IRP required).",
      breakMaxHoursPerWeek: 40,
      breakRuleNote: "40 hrs/week strictly limited to 1 June–30 September and 15 December–15 January regardless of college calendar.",
      immigrationUrl: "https://www.irishimmigration.ie/coming-to-study-in-ireland/",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: 14.15,
      statutoryHourlyMinUsd: 15.42,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "National statutory adult rate (age 20+) under S.I. No. 472 of 2025: €14.15/hr (up from €13.50 in 2025). Youth rates: age 19 €12.74 (90%), age 18 €11.32 (80%), under 18 €9.91 (70%).",
      wageLawUrl: "https://www.gov.ie/en/campaigns/national-minimum-wage/",
    },
    proofOfFunds: {
      livingAmountLocal: 10_000,
      localCurrency: "EUR",
      livingAmountUsdApprox: 10_900,
      addYear1Tuition: true,
      holdingRule:
        "Immediate access to €10,000 for living costs (courses >8 months) PLUS proof of paid/accessible Year-1 tuition (min €6,000 paid upfront if course fee >= €6,000).",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Irish Immigration Service Delivery (ISD)",
      pofUrl: "https://www.irishimmigration.ie/coming-to-study-in-ireland/financial-requirements/",
    },
    postStudyWork: {
      postStudyVisaName: "Third Level Graduate Programme (Stamp 1G)",
      postStudyDuration: "12–24 months (12m Bachelor / 24m Master's & PhD)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 24,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "NFQ Level 8 (Honours Bachelor): 12 months; NFQ Level 9/10 (Master's/PhD): 12 months renewable to 24 months total. Full-time dependent work (40 hrs/wk) without employer permit.",
      postStudyUrl:
        "https://www.irishimmigration.ie/coming-to-study-in-ireland/third-level-graduate-programme/",
    },
  },

  CH: {
    region: "CH",
    countryName: "Switzerland",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Residence Permit B (Education — Non-EU/EFTA)",
      waitingPeriodMonths: 6,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "Cantonal Work Authorization (Art. 38 VZAE/OASA, filed by employer + university sign-off)",
      allowedScopeSummary:
        "Non-EU/EFTA students face a mandatory 6-month waiting period from study start; thereafter up to 15 hrs/week during semesters and full-time during official semester breaks with prior cantonal authorization.",
      prohibitedWork: [
        "Any gainful employment during the first 6 months of study (non-EU/EFTA)",
        "Self-employment, freelancing, or running a business",
        "Working without prior cantonal work authorization",
      ],
      termMaxHoursPerWeek: 15,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 15 hours/week during semester after the 6-month non-EU waiting period (Art. 38 VZAE).",
      breakMaxHoursPerWeek: 42,
      breakRuleNote: "Up to 100% full-time (~40–42 hrs/wk) during official university breaks with cantonal approval.",
      immigrationUrl:
        "https://www.sem.admin.ch/sem/en/home/themen/arbeit/nicht-eu_efta/studierende.html",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "CHF",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "No federal statutory minimum wage; 5 cantons set statutory floors (2026): Geneva CHF 24.59/hr, Basel-Stadt CHF 22.20, Jura CHF 21.40, Neuchâtel CHF 21.35, Ticino CHF 20.00–20.50; sectoral CLAs cover other cantons.",
      wageLawUrl: "https://www.seco.admin.ch/",
    },
    proofOfFunds: {
      livingAmountLocal: 21_000,
      localCurrency: "CHF",
      livingAmountUsdApprox: 23_730,
      addYear1Tuition: false,
      holdingRule:
        "Canton-specific benchmark (~CHF 21,000/yr Zurich; ~CHF 20,000/yr Geneva) in a FINMA-approved bank account, scholarship, or Swiss-domiciled guarantor. Future part-time work cannot be counted.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "SEM / Cantonal Migration Authorities",
      pofUrl: "https://www.sem.admin.ch/sem/en/home/themen/arbeit/nicht-eu_efta/studierende.html",
    },
    postStudyWork: {
      postStudyVisaName: "Short-Term Residence Permit L (Job Seeker)",
      postStudyDuration: "6 months (non-renewable)",
      postStudyMinMonths: 6,
      postStudyMaxMonths: 6,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Non-renewable 6-month L permit from graduation to seek employment of high academic/economic interest; up to 15 hrs/wk ancillary work with cantonal permit; transition exempt from EU/local priority test.",
      postStudyUrl: "https://www.sem.admin.ch/sem/en/home/themen/aufenthalt/jobsuche.html",
    },
  },

  BE: {
    region: "BE",
    countryName: "Belgium",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Residence Card A (Higher Education Student — Type D)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Work-permit exempt w/ Residence Card A (Professional Card required for self-employment)",
      allowedScopeSummary:
        "Exempt from work permit for up to 20 hrs/week during academic term and unlimited hours during official school holidays; 650 hrs/year reduced-SS student quota via Student@work.",
      prohibitedWork: [
        "Self-employment / freelancing without a regional Professional Card",
        "Working during scheduled classes or mandatory academic activities",
        "Working during the summer before starting the first academic year",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 20 hours/week during academic term; separate 650 hrs/year low social-security quota.",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Unlimited hours during official school holidays once enrolled.",
      immigrationUrl: "https://dofi.ibz.be/en/themes/third-country-nationals/study",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: 13.56,
      statutoryHourlyMinUsd: 14.78,
      wageEffectiveDate: "2026-07-01",
      wageSubRegionalNote:
        "National RMMMG/GGMMI (CNT CLA No. 43): €2,233.61/mo gross (~€13.56/hr on 38h/wk) eff. Jul 1, 2026 (age-scaled for <21 students: 20y 90%, 19y 85%, 18y 79%).",
      wageLawUrl: "https://employment.belgium.be/",
    },
    proofOfFunds: {
      livingAmountLocal: 12_744,
      localCurrency: "EUR",
      livingAmountUsdApprox: 13_891,
      addYear1Tuition: true,
      holdingRule:
        "€1,062 net/month × 12 = €12,744/year for 2026–2027 academic year via university blocked account, scholarship, or Annex 32 guarantor, plus Year-1 tuition.",
      effectiveDate: "2026-2027",
      pofSourceLabel: "Belgian Immigration Office (DOFI)",
      pofUrl:
        "https://dofi.ibz.be/en/themes/third-country-nationals/study/sufficient-means-of-subsistence",
    },
    postStudyWork: {
      postStudyVisaName: "Search Year / Orientation Year (Residence Card A)",
      postStudyDuration: "12 months",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 12,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "12-month stay-back for Belgian higher-ed graduates with unrestricted labor market access (no work permit needed) to seek employment or launch a business.",
      postStudyUrl:
        "https://dofi.ibz.be/en/themes/third-country-nationals/study/search-year-after-higher-studies",
    },
  },

  AT: {
    region: "AT",
    countryName: "Austria",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Residence Permit – Student (Aufenthaltsbewilligung – Student)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "AMS Employment Permit (Beschäftigungsbewilligung filed by employer; no LMT <=20h)",
      allowedScopeSummary:
        "Up to 20 hrs/week dependent employment with an employer-filed AMS Beschäftigungsbewilligung (exempt from labor market test up to 20h). Mandatory curriculum internships require AMS notification only.",
      prohibitedWork: [
        "Working without prior AMS Beschäftigungsbewilligung",
        "Exceeding 20 hrs/week without passing a strict AMS labor market test (Ersatzkraftverfahren)",
        "Self-employment without trade authorization or interfering with studies",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 20 hours/week without AMS labor market test (both Bachelor's and Master's).",
      breakMaxHoursPerWeek: 20,
      breakRuleNote: "No automatic holiday exemption: exceeding 20 hrs/week at any time triggers a full AMS labor market test.",
      immigrationUrl:
        "https://oead.at/en/to-austria/entry-and-residence/residence-permit-student-no-mobility-programme",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "No single statutory minimum wage; ~95–98% of workers are covered by legally binding sectoral Kollektivverträge (typically paid 14×/year).",
      wageLawUrl: "https://www.sozialministerium.gv.at/",
    },
    proofOfFunds: {
      livingAmountLocal: 15_700.68,
      localCurrency: "EUR",
      livingAmountUsdApprox: 17_114,
      addYear1Tuition: true,
      holdingRule:
        "2026 ASVG reference rates proven 12 months upfront: €1,308.39/mo (€15,700.68/yr) for age 24+; €722.58/mo (€8,670.96/yr, ~$9,451) for age <24, plus excess monthly rent >€386.43 and Year-1 tuition.",
      effectiveDate: "2026-01-01",
      pofSourceLabel: "OeAD / Austrian Settlement and Residence Act (NAG)",
      pofUrl:
        "https://oead.at/en/to-austria/entry-and-residence/residence-permit-student-no-mobility-programme",
    },
    postStudyWork: {
      postStudyVisaName: "12-Month Job-Seeker Extension (-> Red-White-Red Card for Graduates)",
      postStudyDuration: "12 months",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 12,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "One-time 12-month renewal of student permit to seek degree-level employment (20 hrs/wk via AMS during search); transitions to Red-White-Red Card for Graduates without standard points test.",
      postStudyUrl:
        "https://www.migration.gv.at/en/types-of-immigration/permanent-immigration/graduates-from-austrian-universities/",
    },
  },

  SE: {
    region: "SE",
    countryName: "Sweden",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Residence Permit for Higher Education Studies",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: false,
      allowedScopeSummary:
        "2026 REFORM: Bachelor's/Master's permits granted on/after June 11, 2026 are capped at 15 hrs/week during active semesters and unlimited in June–August (mandatory internships & university roles exempt).",
      prohibitedWork: [
        "Exceeding 15 hrs/week during active semesters for BA/MA permits granted on/after June 11, 2026",
      ],
      termMaxHoursPerWeek: 15,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 15 hours/week during active semesters (eff. June 11, 2026 reform for BA/MA permits).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Unlimited hours permitted during summer months (June, July, and August).",
      immigrationUrl:
        "https://www.migrationsverket.se/English/Private-individuals/Studying-and-researching-in-Sweden/Higher-education.html",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "SEK",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "No statutory minimum wage in Sweden; wages are governed by industry collective bargaining agreements (kollektivavtal).",
      wageLawUrl: "https://www.migrationsverket.se/English/Private-individuals/Working-in-Sweden.html",
    },
    proofOfFunds: {
      livingAmountLocal: 127_872,
      localCurrency: "SEK",
      livingAmountUsdApprox: 12_148,
      addYear1Tuition: true,
      holdingRule:
        "SEK 10,656/month in 2026 (12 months = SEK 127,872; 10-month academic year = SEK 106,560) PLUS first tuition installment paid before application.",
      effectiveDate: "2026-01-01",
      pofSourceLabel: "Swedish Migration Agency (Migrationsverket)",
      pofUrl:
        "https://www.migrationsverket.se/English/Private-individuals/Studying-and-researching-in-Sweden/Higher-education.html",
    },
    postStudyWork: {
      postStudyVisaName: "Residence Permit to Look for Work / Start a Business",
      postStudyDuration: "12 months (18 months PhD)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 18,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Graduates who completed >=2 semesters of higher education in Sweden may stay up to 12 months (18 months PhD) with work rights to find employment or explore self-employment.",
      postStudyUrl:
        "https://www.migrationsverket.se/English/Private-individuals/Studying-and-researching-in-Sweden/Looking-for-work-after-completed-studies.html",
    },
  },

  DK: {
    region: "DK",
    countryName: "Denmark",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Residence Permit for Higher Educational Programmes (SIRI)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: false,
      permitName: "Limited Work Permit (automatically attached to higher-ed residence permit)",
      allowedScopeSummary:
        "Allows up to 90 hours/month from September through May (~20.8 hrs/week average) and full-time in June, July, and August.",
      prohibitedWork: [
        "Self-employment, freelancing, or running an independent business",
        "Exceeding 90 hours/month during September–May (strictly enforced; permit revocation risk)",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_month",
      termCapDetail: "90 hours/month from September through May (~20.8 hrs/wk avg; conservative 20h/wk simulator cap).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Full-time work permitted without monthly cap during June, July, and August.",
      immigrationUrl:
        "https://www.nyidanmark.dk/en-GB/studying/higher-educational-programmes/work-rights-and-other-activities",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "DKK",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "No national statutory minimum wage; ~82% of workers are covered by collective agreements (overenskomster).",
      wageLawUrl: "https://www.workindenmark.dk/",
    },
    proofOfFunds: {
      livingAmountLocal: 89_112,
      localCurrency: "DKK",
      livingAmountUsdApprox: 13_010,
      addYear1Tuition: true,
      holdingRule:
        "DKK 7,426/month (2026 SU away-from-home rate) up to 12 months upfront (DKK 89,112) plus tuition compliance per program.",
      effectiveDate: "2026-01-01",
      pofSourceLabel: "SIRI / New to Denmark (nyidanmark.dk)",
      pofUrl: "https://www.nyidanmark.dk/en-GB/",
    },
    postStudyWork: {
      postStudyVisaName: "Job-Seeking Period (Jobsøgningsophold)",
      postStudyDuration: "12 months BA/MA (apps >= Oct 1, 2026) / 36 months PhD",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 36,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "2026 CHANGE: Study permit apps before Oct 1, 2026 get 36 months; apps on/after Oct 1, 2026 get 12 months for BA/MA and 36 months for PhD (90 hrs/mo work cap continues during job search).",
      postStudyUrl:
        "https://www.nyidanmark.dk/en-GB/studying/higher-educational-programmes/work-rights-and-other-activities",
    },
  },

  NO: {
    region: "NO",
    countryName: "Norway",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Study Permit (Studietillatelse — Higher Education)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: false,
      permitName: "Part-time work permit automatically granted with higher-ed study permit",
      allowedScopeSummary:
        "Automatic right to work up to 20 hrs/week during academic semesters and full-time during official academic holidays while maintaining study progress.",
      prohibitedWork: [
        "Self-employment or running an independent business",
        "Exceeding 20 hours/week during term time",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 20 hours/week during regular semester periods (included with study permit).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Full-time work allowed during official academic holidays (summer, Christmas, Easter).",
      immigrationUrl: "https://www.udi.no/en/want-to-apply/studies/studietillatelse/",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "NOK",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: "2026-11-06",
      wageSubRegionalNote:
        "No universal statutory minimum wage. Binding general-application CBAs (allmenngjøring) enforce minimums in 10 sectors (2026 adult floors: hospitality NOK 215.29/hr, cleaning NOK 247.29/hr, construction unskilled NOK 250.63/hr).",
      wageLawUrl: "https://www.arbeidstilsynet.no/en/working-conditions/pay/",
    },
    proofOfFunds: {
      livingAmountLocal: 170_368,
      localCurrency: "NOK",
      livingAmountUsdApprox: 15_844,
      addYear1Tuition: true,
      holdingRule:
        "NOK 170,368/year for 2026–2027 academic year (~NOK 15,488/mo, aligned with Lånekassen) deposited in a Norwegian bank/university account PLUS non-EU tuition fees.",
      effectiveDate: "2026-2027",
      pofSourceLabel: "Norwegian Directorate of Immigration (UDI)",
      pofUrl: "https://www.udi.no/en/want-to-apply/studies/studietillatelse/",
    },
    postStudyWork: {
      postStudyVisaName: "Job Seeker Residence Permit for Skilled Graduates",
      postStudyDuration: "12 months",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 12,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Up to 12-month residence permit for non-EU graduates of Norwegian higher education to seek relevant skilled employment (apply before study permit expires with subsistence proof).",
      postStudyUrl: "https://www.udi.no/en/want-to-apply/work-immigration/jobbsoker/",
    },
  },

  IT: {
    region: "IT",
    countryName: "Italy",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Permesso di soggiorno per motivi di studio (Type D)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      allowedScopeSummary:
        "Subordinate employment (lavoro subordinato) up to 20 hrs/week AND 1,040 hrs/year without a separate work permit (Art. 14(4) D.P.R. 394/1999). Quota-exempt conversion to work permit year-round since L. 50/2023.",
      prohibitedWork: [
        "Exceeding 20 hrs/week or 1,040 hrs/year without permit conversion",
        "Continuous self-employment (Partita IVA) without converting study permit",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 20 hours/week AND hard annual ceiling of 1,040 hours/year (Art. 14(4) D.P.R. 394/1999).",
      breakMaxHoursPerWeek: 20,
      breakRuleNote: "INL Note 1074/2022: both 20h/wk and 1,040h/yr caps apply jointly; no full-time summer exemption.",
      immigrationUrl:
        "https://www.integrazionemigranti.gov.it/it-it/Ricerca-News/Dettaglio-News/id/2790/E-possibile-lavorare-con-un-permesso-per-motivi-di-studio-E-svolgere-un-tirocinio",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: null,
      wageSubRegionalNote:
        "Italy has NO national statutory minimum wage. Pay floors are set sector-by-sector via National Collective Labour Agreements (CCNL) under Art. 36 of the Constitution.",
      wageLawUrl:
        "https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Minimum_wage_statistics",
    },
    proofOfFunds: {
      livingAmountLocal: 7_101.12,
      localCurrency: "EUR",
      livingAmountUsdApprox: 7_595,
      addYear1Tuition: true,
      holdingRule:
        "2026 INPS Assegno Sociale threshold: €546.24/mo × 13 = €7,101.12/yr (~$7,595) via personal/family bank statements or scholarship, plus tuition.",
      effectiveDate: "2026-01-01",
      pofSourceLabel: "MAECI Visto per Italia / INPS Circolare n. 153",
      pofUrl: "https://vistoperitalia.esteri.it",
    },
    postStudyWork: {
      postStudyVisaName: "Permesso per ricerca lavoro o imprenditorialità (Art. 39-bis.1 TUI)",
      postStudyDuration: "9–12 months",
      postStudyMinMonths: 9,
      postStudyMaxMonths: 12,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Graduates of Italian BA/MA/PhD/AFAM/ITS programs registering with Centro per l'Impiego obtain 9–12 months to seek employment or start a business, convertible quota-free to a work permit.",
      postStudyUrl:
        "https://www.integrazionemigranti.gov.it/it-it/Ricerca-News/Dettaglio-News/id/2965/Conversione-del-permesso-di-soggiorno-da-studio-a-lavoro-Cosa-e-cambiato-con-il-decreto-Cutro",
    },
  },

  ES: {
    region: "ES",
    countryName: "Spain",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Estancia de larga duración por estudios superiores (RD 1155/2024)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Automatic for higher education (separate permit required for non-higher-ed/language courses)",
      allowedScopeSummary:
        "Under RD 1155/2024 Art. 57 (eff. May 20, 2025), higher-education students are automatically authorized for subordinate or self-employed work up to 30 hrs/week year-round within their Autonomous Community/bordering regions.",
      prohibitedWork: [
        "Working before the official course start date",
        "Exceeding 30 hours/week (ground for extinction of stay authorization)",
        "Work conflicting with class attendance",
      ],
      termMaxHoursPerWeek: 30,
      termCapUnit: "hours_per_week",
      termCapDetail: "Hard cap of 30 hours/week year-round (subordinate or self-employed, Art. 57 RD 1155/2024).",
      breakMaxHoursPerWeek: 30,
      breakRuleNote: "No full-time summer exemption under RD 1155/2024; 30 hrs/week cap applies year-round.",
      immigrationUrl: "https://www.boe.es/buscar/act.php?id=BOE-A-2024-24099",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: 9.55,
      statutoryHourlyMinUsd: 10.21,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "2026 SMI (Real Decreto 126/2026): €1,221/mo × 14 (€17,094/yr); €9.55/hr statutory hourly rate (domestic/prorated leave & bonuses).",
      wageLawUrl: "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-3815",
    },
    proofOfFunds: {
      livingAmountLocal: 7_200,
      localCurrency: "EUR",
      livingAmountUsdApprox: 7_700,
      addYear1Tuition: true,
      holdingRule:
        "100% IPREM (€600/mo × 12 = €7,200/yr; 50% if accommodation is prepaid) PLUS Year-1 tuition.",
      effectiveDate: "2025-05-20",
      pofSourceLabel: "Ministerio de Inclusión, Seguridad Social y Migraciones (Hoja 1)",
      pofUrl:
        "https://inclusion.gob.es/web/migraciones/w/hoja-1-autorizacion-de-estancia-de-larga-duracion-para-la-realizacion-de-estudios-superiores-o-de-educacion-secundaria-postobligatoria.-familiares.-prorroga-de-la-autorizacion",
    },
    postStudyWork: {
      postStudyVisaName: "Residencia para búsqueda de empleo o emprender (DA 17ª Ley 14/2013)",
      postStudyDuration: "24 months (non-working search permit)",
      postStudyMinMonths: 24,
      postStudyMaxMonths: 24,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "Non-extendable 24-month residence permit for EQF Level 6+ grads to seek qualified employment or launch a business; must convert to work permit before starting employment.",
      postStudyUrl: "https://inclusion.gob.es/web/migraciones/hoja-20",
    },
  },

  PL: {
    region: "PL",
    countryName: "Poland",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "National Study Visa Type D (09) / Study TRP (Studia Stacjonarne)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Work-permit exempt for full-time degree students at public or MSWiA-approved private universities",
      allowedScopeSummary:
        "Full-time degree/PhD students at public or MSWiA-approved private universities may work full-time without a work permit or statutory hour cap (study TRP holders may also register a sole proprietorship).",
      prohibitedWork: [
        "Working without a work permit while enrolled in part-time/extramural (niestacjonarne) studies",
        "Working without a work permit at private universities lacking MSWiA approval (post-Jul 1, 2026)",
      ],
      termMaxHoursPerWeek: null,
      termCapUnit: "unlimited",
      termCapDetail: "No statutory weekly/annual hour cap for eligible full-time degree students (studia stacjonarne).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "No statutory cap; full-time work allowed year-round.",
      immigrationUrl: "https://www.biznes.gov.pl/en/portal/00332",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "PLN",
      statutoryHourlyMinLocal: 31.4,
      statutoryHourlyMinUsd: 7.59,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "Dz.U. 2025 poz. 1242 (eff. Jan 1, 2026): 31.40 PLN/hr gross minimum hourly (civil-law contracts) and 4,806 PLN/mo gross full-time (umowa o pracę).",
      wageLawUrl: "https://eli.gov.pl/DU/2025/1242",
    },
    proofOfFunds: {
      livingAmountLocal: 12_120,
      localCurrency: "PLN",
      livingAmountUsdApprox: 2_930,
      addYear1Tuition: true,
      holdingRule:
        "Minimum 1,010 PLN/mo net remaining AFTER actual rent & utilities (12m = 12,120 PLN; 1st TRP = 15m = 15,150 PLN + rent) PLUS return ticket (2,500 PLN non-EU) and unpaid tuition.",
      effectiveDate: "2025-01-01",
      pofSourceLabel: "Office for Foreigners (UdSC / MOS Portal)",
      pofUrl: "https://www.mos.cudzoziemcy.gov.pl",
    },
    postStudyWork: {
      postStudyVisaName: "Graduate Job-Seeker TRP (Pobyt czasowy dla absolwenta)",
      postStudyDuration: "9 months (full-time grads permanently work-permit exempt)",
      postStudyMinMonths: 9,
      postStudyMaxMonths: 9,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "One-time non-renewable 9-month stay-back permit; separately, graduates of full-time Polish universities are permanently exempt from Polish work permits.",
      postStudyUrl: "https://www.gov.pl/web/udsc/",
    },
  },

  HU: {
    region: "HU",
    countryName: "Hungary",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Residence Permit for the Purpose of Studies (Act XC of 2023)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      allowedScopeSummary:
        "Study TRP holders may work up to 30 hrs/week during academic terms and full-time up to 90 calendar days (66 working days)/year outside term without a separate work permit (Act XC of 2023 §54(8)).",
      prohibitedWork: [
        "Exceeding 30 hours/week during term time",
        "Exceeding 90 calendar days (66 working days)/year full-time outside term",
        "Independent commercial self-employment conflicting with student status",
      ],
      termMaxHoursPerWeek: 30,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 30 hours/week during the academic period (Act XC of 2023 §54(8)).",
      breakMaxHoursPerWeek: 40,
      breakRuleNote: "Full-time work allowed outside term up to 90 days (66 working days) per calendar year.",
      immigrationUrl: "https://oif.gov.hu/en/web/orv/residence-of-the-student-pupil",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "HUF",
      statutoryHourlyMinLocal: 1_856,
      statutoryHourlyMinUsd: 5.43,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "Gov. Decree 426/2025 (eff. Jan 1, 2026): General minimálbér 1,856 HUF/hr (~$5.43; 322,800 HUF/mo); Skilled garantált bérminimum 2,145 HUF/hr (~$6.28; 373,200 HUF/mo).",
      wageLawUrl: "https://njt.hu/jogszabaly/2025-426-20-22",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "HUF",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "OIF publishes no fixed statutory HUF floor; assessed case-by-case via 3-month bank statements, scholarship, or notarized family sponsorship covering living (~€600–€700/mo ref.), housing, healthcare, return travel & tuition.",
      effectiveDate: "2024-01-01",
      pofSourceLabel: "National Directorate-General for Aliens Policing (OIF)",
      pofUrl: "https://oif.gov.hu/en/web/orv/residence-of-the-student-pupil",
    },
    postStudyWork: {
      postStudyVisaName: "Residence Permit for Seeking a Job or Starting a Business (Act XC §55)",
      postStudyDuration: "9 months (non-extendable)",
      postStudyMinMonths: 9,
      postStudyMaxMonths: 9,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Non-extendable 9-month permit applied via Enter Hungary >=15 days before study permit expiry to secure degree-level employment or launch a business.",
      postStudyUrl:
        "https://oif.gov.hu/en/residence-permit-for-the-purpose-of-seeking-a-job-or-starting-a-business",
    },
  },

  EE: {
    region: "EE",
    countryName: "Estonia",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Temporary Residence Permit for Study (Aliens Act)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: false,
      requiresPriorPermit: false,
      permitName: "None on study TRP (D-visa requires employer short-term work registration)",
      allowedScopeSummary:
        "Study TRP holders may work without a separate work permit and with NO statutory weekly hour cap, provided employment does not hinder full-time academic progression.",
      prohibitedWork: [
        "Working in a way that prevents completing full-time curriculum credits (TRP revocation risk)",
        "Working on a D-visa without employer short-term employment registration",
      ],
      termMaxHoursPerWeek: null,
      termCapUnit: "unlimited",
      termCapDetail: "No statutory weekly or annual hour cap under the Aliens Act; must maintain full-time study progress.",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "No statutory hour cap; full-time work allowed year-round.",
      immigrationUrl: "https://www.politsei.ee/en/instructions/residence-permit-for-study",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "EUR",
      statutoryHourlyMinLocal: 5.67,
      statutoryHourlyMinUsd: 6.06,
      wageEffectiveDate: "2026-04-01",
      wageSubRegionalNote:
        "Gov. Reg. No. 36 (eff. Apr 1, 2026): €5.67/hr gross (€946/mo gross full-time); Jan–Mar 2026 used 2025 rate (€5.31/hr).",
      wageLawUrl: "https://www.riigiteataja.ee/akt/124032026002",
    },
    proofOfFunds: {
      livingAmountLocal: 10_560,
      localCurrency: "EUR",
      livingAmountUsdApprox: 11_294,
      addYear1Tuition: true,
      holdingRule:
        "4× Estonian monthly subsistence level (2026: €220 × 4 = €880/mo = €10,560/yr) proven over prior 6 months via bank statements, scholarship, or sponsor, plus Year-1 tuition.",
      effectiveDate: "2026-01-01",
      pofSourceLabel: "Estonian Police and Border Guard Board (PPA)",
      pofUrl: "https://www.politsei.ee/en/instructions/residence-permit-for-study",
    },
    postStudyWork: {
      postStudyVisaName: "Post-Graduation 270-Day Extended Stay Right",
      postStudyDuration: "9 months (270 days)",
      postStudyMinMonths: 9,
      postStudyMaxMonths: 9,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "270 days (~9 months) stay-back after study TRP expiry to seek work or start a business; graduates transitioning to a work TRP are exempt from salary threshold, labor market test, and quota.",
      postStudyUrl: "https://www.studyinestonia.ee/working",
    },
  },

  CN: {
    region: "CN",
    countryName: "China",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "X1 Visa / Study Residence Permit (Exit-Entry Regs Art. 22)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "Host University Approval + Local PSB Exit-Entry Residence Permit Annotation",
      allowedScopeSummary:
        "Off-campus work is strictly prohibited unless approved by the host university, backed by a work-study/internship contract, AND annotated (location & duration) on the Residence Permit by local PSB Exit-Entry Admin. Max 8 hrs/wk (40 hrs/mo) in term.",
      prohibitedWork: [
        "Any off-campus work without university approval and PSB Residence Permit annotation (fines CNY 5,000–20,000)",
        "Freelancing, self-employment, or unapproved tutoring",
        "Exceeding 8 hrs/week (40 hrs/month) during academic term",
      ],
      termMaxHoursPerWeek: 8,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 8 hours/week and 40 hours/month during term (PSB annotation required).",
      breakMaxHoursPerWeek: 16,
      breakRuleNote: "Max 16 hours/week and 80 hours/month during official holidays (with PSB annotation).",
      immigrationUrl: "https://en.nia.gov.cn",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "CNY",
      statutoryHourlyMinLocal: 25.0,
      statutoryHourlyMinUsd: 3.47,
      wageEffectiveDate: "2025-07-01",
      wageSubRegionalNote:
        "Decentralized by province/municipality (MOHRSS): Shanghai CNY 25.00/hr part-time / CNY 2,740/mo (eff. Jul 2025); Beijing CNY 27.70/hr part-time / CNY 2,540/mo (eff. Sep 2025).",
      wageLawUrl: "https://www.mohrss.gov.cn",
      subRegionalOverrides: [
        {
          match: ["beijing", "tsinghua", "peking"],
          label: "Beijing Part-Time Min Wage (CNY 27.70/hr, eff. 2025-09-01)",
          hourlyLocal: 27.7,
          hourlyUsd: 3.85,
        },
        {
          match: ["shanghai", "fudan", "sjtu"],
          label: "Shanghai Part-Time Min Wage (CNY 25.00/hr, eff. 2025-07-01)",
          hourlyLocal: 25.0,
          hourlyUsd: 3.47,
        },
      ],
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "CNY",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "No single statutory national bank balance; vetted via MOE Form JW201 (scholarship) or JW202 (self-funded). Embassies/CVASCs typically benchmark ~USD 2,500+/yr living + tuition or official scholarship letter.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Chinese Visa Application Service Center / MOE JW202",
      pofUrl: "https://www.visaforchina.cn",
    },
    postStudyWork: {
      postStudyVisaName: "No open PSW visa (Z Visa / Cat B Master's+ Fresh-Grad Waiver or Pilot Entrepreneurship Permit)",
      postStudyDuration: "0 months open stay-back (up to 24 mo pilot Entrepreneurship permit)",
      postStudyMinMonths: 0,
      postStudyMaxMonths: 0,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "No open post-study visa; standard Cat B Work Permit requires Bachelor's + 2 yrs experience, waived for Master's/PhD grads of Chinese or top global universities with >=80% grades applying within 1 yr (or pilot entrepreneurship permits in Beijing/Shanghai/Guangdong).",
      postStudyUrl: "https://en.nia.gov.cn",
    },
  },

  HK: {
    region: "HK",
    countryName: "Hong Kong",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Hong Kong Student Visa + ImmD No Objection Letter (NOL)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "ImmD No Objection Letter (NOL — issued with Student Visa for local degree programmes)",
      allowedScopeSummary:
        "Part-time work restrictions temporarily suspended for full-time non-local students in locally-accredited degree programmes (>=1 academic yr; eff. Nov 2023 PG & Nov 2024 UG). With updated ImmD NOL, no cap on hours or on-/off-campus location.",
      prohibitedWork: [
        "Working without an updated ImmD No Objection Letter (NOL)",
        "Working as a short-term exchange student (excluded from suspension)",
      ],
      termMaxHoursPerWeek: null,
      termCapUnit: "unlimited",
      termCapDetail: "No limit on working hours or location for full-time local degree students holding an updated ImmD NOL.",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Unlimited hours during term and breaks with valid NOL.",
      immigrationUrl: "https://www.immd.gov.hk/eng/services/visas/study.html",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "HKD",
      statutoryHourlyMinLocal: 43.1,
      statutoryHourlyMinUsd: 5.53,
      wageEffectiveDate: "2026-05-01",
      wageSubRegionalNote:
        "Statutory Minimum Wage: HK$42.10/hr (eff. May 1, 2025) -> HK$43.10/hr (~$5.53) effective May 1, 2026 under annual review.",
      wageLawUrl: "https://www.labour.gov.hk/eng/news/mwo.htm",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "HKD",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "Form ID 995A requires proof of adequate financial standing for Year-1 tuition, accommodation, living costs & return travel without public funds (typical university benchmark HK$250,000–450,000+ via 3–6 mo statements or scholarship).",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Hong Kong Immigration Department (ImmD)",
      pofUrl: "https://www.immd.gov.hk/eng/services/visas/study.html",
    },
    postStudyWork: {
      postStudyVisaName: "Immigration Arrangements for Non-local Graduates (IANG)",
      postStudyDuration: "24 months unconditional (renewable 3+3 yrs)",
      postStudyMinMonths: 24,
      postStudyMaxMonths: 24,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Full-time locally-accredited UG/PG grads applying within 6 months receive 24 months unconditional open stay with NO job offer required; counts toward 7-yr Right of Abode.",
      postStudyUrl: "https://www.immd.gov.hk/eng/services/visas/IANG.html",
    },
  },

  TW: {
    region: "TW",
    countryName: "Taiwan",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Resident Visa / ARC for Foreign Students + WDA Work Permit",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "WDA Student Work Permit (EZ Work Permit portal — mandatory prior to working, valid <=6 mo/cycle)",
      allowedScopeSummary:
        "Mandatory Student Work Permit via WDA EZ Work Permit portal prior to working (unauthorized work fined NT$30,000–150,000). Max 20 hrs/week during term; 20-hr cap lifted during official winter & summer breaks.",
      prohibitedWork: [
        "Working without an active WDA Student Work Permit (fines NT$30,000–150,000)",
        "Exceeding 20 hours/week during academic term",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 20 hours/week during academic term with valid WDA EZ Work Permit.",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "20-hr cap lifted during official winter and summer vacations (subject to Labor Standards Act).",
      immigrationUrl: "https://ezwp.wda.gov.tw",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "TWD",
      statutoryHourlyMinLocal: 196,
      statutoryHourlyMinUsd: 6.13,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "Ministry of Labor statutory minimum wage: NT$190/hr (NT$28,590/mo) in 2025 -> NT$196/hr (~$6.13; NT$29,500/mo) effective Jan 1, 2026.",
      wageLawUrl: "https://english.mol.gov.tw/2685/2688/2692/",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "TWD",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "BOCA Resident Visa requires 6-month bank transaction history/statements (or scholarship certificate) covering at least 6 consecutive months of tuition & living (TECO posts commonly benchmark ~USD 5,000+ equiv.).",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Bureau of Consular Affairs (BOCA Taiwan)",
      pofUrl: "https://www.boca.gov.tw/cp-158-4493-43c39-2.html",
    },
    postStudyWork: {
      postStudyVisaName: "Job-Seeking ARC Extension (NIA) + 70-Point WDA Work Permit",
      postStudyDuration: "Up to 24 months (work-permit exempt from Jan 1, 2026)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 24,
      hasOpenPostStudyVisa: true,
      postStudySummary:
        "Associate+ grads may extend ARC up to 2 years for job-seeking; eff. Jan 1, 2026 amended Foreign Professionals Act exempts job-seeking ARC holders from work permit requirements during the window.",
      postStudyUrl: "https://coa.immigration.gov.tw/coa-frontend/student/entry?lang=en",
    },
  },

  IN: {
    region: "IN",
    countryName: "India",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Indian Student Visa (S-1 / e-Student Visa)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "Employment PROHIBITED on Student Visa (e-FRRO Intern Visa required for curricular internships)",
      allowedScopeSummary:
        "Employment is STRICTLY PROHIBITED on Indian Student Visas (0 hrs/week). No paid jobs, commercial voluntary work, or business permitted. Curricular internships require specific FRRO approval/Intern Visa.",
      prohibitedWork: [
        "ALL paid or commercial part-time employment (on-campus or off-campus)",
        "Freelancing, business activity, or unauthorized internships",
      ],
      termMaxHoursPerWeek: 0,
      termCapUnit: "prohibited",
      termCapDetail: "0 hours/week — employment is strictly prohibited on Indian Student Visas (S-1 / e-Student).",
      breakMaxHoursPerWeek: 0,
      breakRuleNote: "Employment remains strictly prohibited during academic breaks (0 hours).",
      immigrationUrl: "https://indianvisaonline.gov.in",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "INR",
      statutoryHourlyMinLocal: 66.0,
      statutoryHourlyMinUsd: 0.78,
      wageEffectiveDate: "2026-04-01",
      wageSubRegionalNote:
        "Code on Wages (in force Nov 2025; Central Rules May 2026): Central Sphere CLC Area A Unskilled INR 528/day (~INR 66/hr) to INR 800+/day (eff. Apr 1, 2026). Note: International Student Visa holders are NOT permitted to work.",
      wageLawUrl: "https://clc.gov.in/clc/min-wages",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "INR",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "No fixed statutory INR sum; must prove assured financial standing for tuition & living without local employment (parent/guardian support + bank solvency certificate/3–6 mo statements or scholarship letter).",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Ministry of Home Affairs (Indian Visa Online)",
      pofUrl: "https://indianvisaonline.gov.in",
    },
    postStudyWork: {
      postStudyVisaName: "None (No Post-Study Work Visa)",
      postStudyDuration: "0 months",
      postStudyMinMonths: 0,
      postStudyMaxMonths: 0,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "No open post-study stay-back visa; student visas generally cannot convert to Employment Visas in-country (must apply abroad for an Employment Visa meeting skilled salary thresholds).",
      postStudyUrl: "https://indianfrro.gov.in/efrro/home",
    },
  },

  AE: {
    region: "AE",
    countryName: "United Arab Emirates",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "UAE Student Residence Visa",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "MOHRE Student Training & Employment Permit (15+) or Part-Time Work Permit (18+) + University NOC",
      allowedScopeSummary:
        "Student residence visa alone grants NO work rights. Employer must obtain a MOHRE Student Training/Part-Time Work Permit plus university NOC (typically capped at 15–20 hrs/week in term; minors 15–17 capped at 6 hrs/day).",
      prohibitedWork: [
        "Unauthorized off-campus or freelance work without a MOHRE permit",
        "Hazardous or night-shift work for juveniles (ages 15–17)",
        "Full-time work violating MOHRE permit and university NOC terms",
      ],
      termMaxHoursPerWeek: 15,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "MOHRE permit + university NOC required; university/free-zone NOCs typically cap adult term work at 15–20 hrs/week (minors 15–17 capped at 6h/day).",
      breakMaxHoursPerWeek: 40,
      breakRuleNote: "Up to 40 hrs/week during official breaks when authorized by MOHRE permit and university NOC.",
      immigrationUrl:
        "https://u.ae/en/information-and-services/jobs/working-in-the-private-sector/work-permits",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "AED",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: null,
      wageSubRegionalNote:
        "UAE Labour Law sets no statutory minimum wage for private-sector or student workers; wages are governed by the MOHRE-registered contract.",
      wageLawUrl:
        "https://u.ae/en/information-and-services/jobs/working-in-the-private-sector/payment-of-salaries-wages",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "AED",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "No universal federal ICP floor; sponsoring UAE universities set financial proof (typically 3–6 mo statements, scholarship letter, plus tuition deposit and visa/insurance fees).",
      effectiveDate: "2025-2026",
      pofSourceLabel: "U.AE — Residence Visa for Studying in the UAE",
      pofUrl:
        "https://u.ae/en/information-and-services/visa-and-emirates-id/residence-visa-for-studying-in-the-uae",
    },
    postStudyWork: {
      postStudyVisaName: "Job Exploration Visit Visa (60–120d) / Golden Visa (5–10 yrs for top GPA)",
      postStudyDuration: "2–4 months (Visit Visa) or 60–120 months (Golden Visa)",
      postStudyMinMonths: 2,
      postStudyMaxMonths: 4,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "No automatic universal PSW permit; eligible grads may apply for a 60/90/120-day Job Exploration Visit Visa, and outstanding high-GPA graduates may qualify for a 5- or 10-year self-sponsored Golden Visa.",
      postStudyUrl:
        "https://u.ae/en/information-and-services/visa-and-emirates-id/jobseeker-visit-visa",
    },
  },

  TR: {
    region: "TR",
    countryName: "Türkiye",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Student Residence Permit (Öğrenci İkamet İzni)",
      waitingPeriodMonths: 12,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "Employer-Sponsored ÇSGB Work Permit (Çalışma İzni via e-İzin)",
      allowedScopeSummary:
        "YEAR-1 BAN for associate & undergraduate students (12-month waiting period). From Year 2+, undergraduates may work part-time only (max 30 hrs/wk under Law 4857 2/3 cap; 24h often cited) with an employer-sponsored ÇSGB work permit. Master's/PhD exempt from Year-1 wait.",
      prohibitedWork: [
        "ALL work during Year 1 (including prep year) for associate and undergraduate students",
        "Working without an employer-sponsored ÇSGB e-İzin work permit",
        "Self-employment, freelancing, or full-time work for undergraduates",
        "Professions reserved for Turkish citizens (law, dentistry, pharmacy, notary, security)",
      ],
      termMaxHoursPerWeek: 30,
      termCapUnit: "hours_per_week",
      termCapDetail:
        "Year 1 = 0 hrs (strict ban for UG). Year 2+: part-time max 30 hrs/week (Law 4857 2/3 cap; 24h frequently cited administratively) with ÇSGB permit.",
      breakMaxHoursPerWeek: 30,
      breakRuleNote: "No automatic full-time vacation exemption; governed strictly by ÇSGB part-time permit.",
      immigrationUrl: "https://www.csgb.gov.tr/uigm/calisma-izni/",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "TRY",
      statutoryHourlyMinLocal: 146.8,
      statutoryHourlyMinUsd: 3.14,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "Single national statutory rate for 2026: TRY 33,030/mo gross (TRY 28,075.50 net; TRY 146.80/hr on 225h/mo; ~$3.14/hr).",
      wageLawUrl: "https://www.csgb.gov.tr",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "TRY",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "Law No. 6458 requires proof of sufficient & regular means (Turkish bank statements, scholarship, or notarized sponsor); provincial offices commonly benchmark near monthly net min wage (TRY 28,075.50/mo in 2026) plus tuition.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Presidency of Migration Management (Göç İdaresi)",
      pofUrl: "https://www.goc.gov.tr/residence-permit-types",
    },
    postStudyWork: {
      postStudyVisaName: "Post-Graduation Short-Term Residence Permit (Law 6458 Art. 31(1)(j))",
      postStudyDuration: "12 months (stay-back only — no work right)",
      postStudyMinMonths: 12,
      postStudyMaxMonths: 12,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "One-time 12-month Short-Term Residence Permit (apply within 6 months of graduation) to stay in Türkiye and job-search; grants NO work rights until an employer secures a ÇSGB Work Permit.",
      postStudyUrl: "https://www.goc.gov.tr/residence-permit-types",
    },
  },

  SA: {
    region: "SA",
    countryName: "Saudi Arabia",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Saudi Educational Visa / Student Iqama (Study in Saudi)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "Off-Campus Work PROHIBITED (only university-approved on-campus RA/TA/lab roles)",
      allowedScopeSummary:
        "Off-campus employment, freelancing, or private-sector work is STRICTLY PROHIBITED (0 hrs/wk) on a university-sponsored student Iqama. Only internal on-campus RA/TA/lab roles approved by the sponsoring university are allowed.",
      prohibitedWork: [
        "ALL off-campus employment in the Saudi private or public labor market",
        "Freelancing, self-employment, or running a business",
        "Working for any entity other than the sponsoring university without sponsorship transfer & HRSD permit",
      ],
      termMaxHoursPerWeek: 0,
      termCapUnit: "prohibited",
      termCapDetail: "0 hours/week off-campus (strictly prohibited under student Iqama).",
      breakMaxHoursPerWeek: 0,
      breakRuleNote: "Off-campus employment remains strictly prohibited during academic breaks (0 hours).",
      immigrationUrl: "https://studyinsaudi.moe.gov.sa",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: false,
      wageCurrency: "SAR",
      statutoryHourlyMinLocal: null,
      statutoryHourlyMinUsd: null,
      wageEffectiveDate: null,
      wageSubRegionalNote:
        "No statutory minimum wage for expatriate workers (SAR 4,000/mo Nitaqat floor applies to Saudi nationals only).",
      wageLawUrl: "https://www.hrsd.gov.sa",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "SAR",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "Most Study in Saudi international students enroll on full/partial government or university scholarships; self-funded applicants provide bank statements/sponsor guarantee covering institution tuition, living & health insurance.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Study in Saudi (Ministry of Education)",
      pofUrl: "https://studyinsaudi.moe.gov.sa",
    },
    postStudyWork: {
      postStudyVisaName: "None (Employer-Sponsored Work Visa or Premium Residency)",
      postStudyDuration: "0 months",
      postStudyMinMonths: 0,
      postStudyMaxMonths: 0,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "No dedicated post-study job-seeker visa; graduates must transition to an employer-sponsored HRSD/Qiwa work visa or qualify independently for Premium Residency (pr.gov.sa).",
      postStudyUrl: "https://pr.gov.sa",
    },
  },

  ZA: {
    region: "ZA",
    countryName: "South Africa",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Study Visa (Immigration Act Sec. 13 / Reg. 12(3))",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Included under Reg. 12(3) (separate DHA endorsement required for curricular internships)",
      allowedScopeSummary:
        "Higher-education Study Visa holders may work part-time up to 20 hrs/week during academic terms without a separate permit and full-time (<=45 hrs/wk BCEA) during official university vacations.",
      prohibitedWork: [
        "Exceeding 20 hours/week during academic terms",
        "Mandatory curricular internships without separate DHA endorsement via VFS",
        "Self-employment or conducting business outside Study Visa conditions",
      ],
      termMaxHoursPerWeek: 20,
      termCapUnit: "hours_per_week",
      termCapDetail: "Max 20 hours/week part-time during term for higher-ed Study Visa holders (Reg. 12(3)).",
      breakMaxHoursPerWeek: 45,
      breakRuleNote: "Full-time work allowed during official university vacations (BCEA 45 hrs/week max).",
      immigrationUrl: "https://www.dha.gov.za/index.php/immigration-services/types-of-visas",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "ZAR",
      statutoryHourlyMinLocal: 30.23,
      statutoryHourlyMinUsd: 1.8,
      wageEffectiveDate: "2026-03-01",
      wageSubRegionalNote:
        "Single national statutory minimum wage: ZAR 28.79 (2025) -> ZAR 30.23/hr (~$1.80) effective Mar 1, 2026.",
      wageLawUrl:
        "https://www.labour.gov.za/Minister-of-Employment-and-Labour-Meth-increases-the-statutory-National-Minimum-Wage-to-R30-23-per-hour",
    },
    proofOfFunds: {
      livingAmountLocal: 36_000,
      localCurrency: "ZAR",
      livingAmountUsdApprox: 2_143,
      addYear1Tuition: true,
      holdingRule:
        "Last 3 months original bank-stamped statements showing ~ZAR 3,000/mo (ZAR 36,000/yr) living subsistence PLUS tuition, accommodation, and SA-registered Medical Schemes Act cover.",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Department of Home Affairs (DHA South Africa)",
      pofUrl: "https://www.dha.gov.za/index.php/immigration-services/types-of-visas",
    },
    postStudyWork: {
      postStudyVisaName: "None (Critical Skills Work Visa Sec. 19(4) for shortage occupations)",
      postStudyDuration: "0 months general (12 mo job-search if on Critical Skills List)",
      postStudyMinMonths: 0,
      postStudyMaxMonths: 0,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "No automatic general PSW visa. Graduates whose qualification is on South Africa's Critical Skills List may apply for a Critical Skills Work Visa (12 mo job-search or up to 5 yrs with offer).",
      postStudyUrl: "https://www.dha.gov.za/index.php/notices",
    },
  },

  BR: {
    region: "BR",
    countryName: "Brazil",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Temporary Visa IV — Study (VITEM IV / Law 13,445/2017)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: false,
      permitName: "Included in VITEM IV / Study Residence (register CRNM w/ Polícia Federal within 90 days)",
      allowedScopeSummary:
        "VITEM IV / study residence allows paid employment compatible with the >=15 hrs/week course workload (no fixed statutory immigration hour cap). Curricular internships (estágios) are capped at 6h/day, 30h/week under Law 11,788/2008.",
      prohibitedWork: [
        "Employment conflicting with mandatory class attendance (>=15 hrs/week study load)",
        "Curricular internships (estágios) exceeding 6 hrs/day or 30 hrs/week",
      ],
      termMaxHoursPerWeek: null,
      termCapUnit: "schedule_compatible",
      termCapDetail: "No fixed immigration weekly hour cap (must stay compatible with >=15h/wk classes; internships max 30h/wk).",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "Standard Brazilian CLT labor limit (44 hrs/week) applies during breaks.",
      immigrationUrl:
        "https://www.gov.br/mre/pt-br/assuntos/consulares/vistos/informacoes-sobre-vistos-requisitos/visto-temporario-iv-visto-de-estudante",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "BRL",
      statutoryHourlyMinLocal: 7.37,
      statutoryHourlyMinUsd: 1.36,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "Federal statutory minimum (Decreto 12.797/2025, eff. Jan 1, 2026): BRL 1,621/mo = BRL 7.37/hr (~$1.36). Five states (SP, RS, SC, PR, RJ) set higher statutory regional floors.",
      wageLawUrl: "https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12797.htm",
    },
    proofOfFunds: {
      livingAmountLocal: null,
      localCurrency: "BRL",
      livingAmountUsdApprox: null,
      addYear1Tuition: true,
      holdingRule:
        "No single federal BRL floor; consulates vet 3-month bank statements, official scholarships (CAPES/CNPq/PEC-G), or notarized sponsor affidavits relative to local living costs (~BRL 2,000/mo ref.).",
      effectiveDate: "2025-2026",
      pofSourceLabel: "Ministry of Foreign Affairs (MRE — gov.br)",
      pofUrl:
        "https://www.gov.br/mre/pt-br/assuntos/consulares/vistos/informacoes-sobre-vistos-requisitos/visto-temporario-iv-visto-de-estudante",
    },
    postStudyWork: {
      postStudyVisaName: "None (In-Country Conversion to Work Residence Permit RN 02/2017)",
      postStudyDuration: "0 months open stay-back",
      postStudyMinMonths: 0,
      postStudyMaxMonths: 0,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "No standalone job-seeker visa; graduates with a formal Brazilian job offer may convert in-country via MJSP/Polícia Federal to a Work Residence Permit (up to 2 yrs renewable).",
      postStudyUrl:
        "https://www.gov.br/mre/pt-br/assuntos/consulares/vistos/informacoes-sobre-vistos-requisitos/visto-temporario-iv-visto-de-estudante",
    },
  },

  MX: {
    region: "MX",
    countryName: "Mexico",
    verificationStatus: "verified",
    lastVerified: "2026-Q4",
    studentWorkLaw: {
      visaName: "Temporary Resident Student Visa (Residente Temporal Estudiante)",
      waitingPeriodMonths: 0,
      cannotWorkBeforeCourseStart: true,
      requiresPriorPermit: true,
      permitName: "INM Work Permit (INM-03-005-A / INM795 — CIE employer offer in field of study + uni conformity letter)",
      allowedScopeSummary:
        "Student residency alone grants NO work rights. Higher-ed/grad/research students may apply for prior INM work authorization (INM-03-005-A) with a formal job offer from an INM-registered CIE employer strictly in their field of study plus university conformity letter.",
      prohibitedWork: [
        "Working without prior INM work authorization (INM-03-005-A)",
        "Self-employment, freelancing, or independent economic activity",
        "Jobs unrelated to the student's field of study",
        "Any paid employment by non-higher-education/language students",
      ],
      termMaxHoursPerWeek: null,
      termCapUnit: "schedule_compatible",
      termCapDetail:
        "No fixed migration weekly hour cap; bounded by university conformity letter & Federal Labor Law (max 48h/wk) strictly with authorized CIE employer.",
      breakMaxHoursPerWeek: null,
      breakRuleNote: "No separate immigration break cap; strictly limited to INM-authorized employer & field of study.",
      immigrationUrl:
        "https://www.gob.mx/tramites/ficha/permiso-a-extranjeros-residentes-temporales-y-temporales-estudiantes-para-trabajar-en-mexico/INM795",
    },
    statutoryMinWage: {
      hasStatutoryMinWage: true,
      wageCurrency: "MXN",
      statutoryHourlyMinLocal: 39.38,
      statutoryHourlyMinUsd: 2.19,
      wageEffectiveDate: "2026-01-01",
      wageSubRegionalNote:
        "CONASAMI 2026 statutory zones (eff. Jan 1, 2026): General Zone MXN 315.04/day (~MXN 39.38/hr, ~$2.19/hr); Northern Border Free Zone (ZLFN) MXN 440.87/day (~MXN 55.11/hr, ~$3.06/hr).",
      wageLawUrl: "https://www.gob.mx/conasami/articulos/incremento-a-los-salarios-minimos-para-2026",
    },
    proofOfFunds: {
      livingAmountLocal: 117_310,
      localCurrency: "MXN",
      livingAmountUsdApprox: 6_517,
      addYear1Tuition: false,
      holdingRule:
        "SRE consular solvency indexed to 2026 UMA (MXN 117.31/day eff. Feb 1, 2026): 1,000 days UMA avg bank balance (MXN 117,310; ~$6,517) OR 100 days UMA/mo income (MXN 11,731/mo) over last 3 months.",
      effectiveDate: "2026-02-01",
      pofSourceLabel: "SRE Consular Guidelines & INEGI 2026 UMA",
      pofUrl: "https://www.inegi.org.mx/temas/uma/",
    },
    postStudyWork: {
      postStudyVisaName: "None (In-Country Change to Temporary Resident by Job Offer — INM2214)",
      postStudyDuration: "0 months open stay-back",
      postStudyMinMonths: 0,
      postStudyMaxMonths: 0,
      hasOpenPostStudyVisa: false,
      postStudySummary:
        "No standalone job-seeker visa; valid student residents with a formal CIE employer job offer may convert in-country to Temporary Resident with Work Permission (1–3 yrs) via INM2214.",
      postStudyUrl:
        "https://www.gob.mx/tramites/ficha/cambio-de-residente-temporal-estudiante-a-residente-temporal/INM2214",
    },
  },
};

export const ALL_COUNTRY_POLICIES: readonly CountryPolicy[] = Object.values(COUNTRY_POLICIES);

export const UNLIMITED_SIMULATOR_HOUR_CAP = 40;

export function getCountryPolicy(region?: RegionCode): CountryPolicy {
  return COUNTRY_POLICIES[region ?? "VN"] ?? COUNTRY_POLICIES.VN;
}

/**
 * Returns the concrete weekly hour ceiling used by the simulator and sliders.
 * Unlimited / schedule-compatible jurisdictions cap safely at 40 hrs/week;
 * prohibited off-campus jurisdictions (SA, IN) return 0.
 */
export function getEffectiveTermHourCap(region?: RegionCode): number {
  const cap = getCountryPolicy(region).studentWorkLaw.termMaxHoursPerWeek;
  if (cap === null) return UNLIMITED_SIMULATOR_HOUR_CAP;
  return Math.max(0, Math.min(UNLIMITED_SIMULATOR_HOUR_CAP, cap));
}

/**
 * Returns how many initial study semesters produce $0 legal part-time work income
 * due to statutory waiting periods (e.g. KR 6m -> 1 sem, CH 6m -> 1 sem, TR 12m UG -> 2 sems).
 */
export function getEffectiveWaitingSemesters(region?: RegionCode): number {
  const months = getCountryPolicy(region).studentWorkLaw.waitingPeriodMonths;
  if (months >= 12) return 2;
  if (months >= 6) return 1;
  return 0;
}

export interface ResolvedStatutoryWage {
  hasStatutoryMinWage: boolean;
  currency: string;
  hourlyLocal: number | null;
  hourlyUsd: number | null;
  label: string;
  effectiveDate: string | null;
  wageLawUrl: string;
}

/**
 * Resolves the official statutory hourly minimum wage for a country and optional city/province
 * (e.g., California $16.90 vs US Federal $7.25, Tokyo ¥1,280 vs JP national avg ¥1,177, VN Region I vs II).
 */
export function resolveStatutoryMinWage(
  region?: RegionCode,
  cityOrProvince?: string,
): ResolvedStatutoryWage {
  const policy = getCountryPolicy(region);
  const w = policy.statutoryMinWage;
  if (!w.hasStatutoryMinWage || w.statutoryHourlyMinLocal === null || w.statutoryHourlyMinUsd === null) {
    return {
      hasStatutoryMinWage: false,
      currency: w.wageCurrency,
      hourlyLocal: null,
      hourlyUsd: null,
      label: `${policy.countryName} — No statutory minimum wage`,
      effectiveDate: w.wageEffectiveDate,
      wageLawUrl: w.wageLawUrl,
    };
  }

  const hay = (cityOrProvince ?? "").toLowerCase();
  if (hay && w.subRegionalOverrides) {
    for (const ov of w.subRegionalOverrides) {
      if (ov.match.some((m) => hay.includes(m.toLowerCase()))) {
        return {
          hasStatutoryMinWage: true,
          currency: w.wageCurrency,
          hourlyLocal: ov.hourlyLocal,
          hourlyUsd: ov.hourlyUsd,
          label: ov.label,
          effectiveDate: w.wageEffectiveDate,
          wageLawUrl: w.wageLawUrl,
        };
      }
    }
  }

  return {
    hasStatutoryMinWage: true,
    currency: w.wageCurrency,
    hourlyLocal: w.statutoryHourlyMinLocal,
    hourlyUsd: w.statutoryHourlyMinUsd,
    label: `${policy.countryName} statutory minimum wage`,
    effectiveDate: w.wageEffectiveDate,
    wageLawUrl: w.wageLawUrl,
  };
}
