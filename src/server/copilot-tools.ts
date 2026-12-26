import { buildMatrixAnalytics } from "../core/comparison-matrix.js";
import {
  getCountryPolicy,
  getEffectiveTermHourCap,
  resolveStatutoryMinWage,
} from "../core/country-policies.js";
import { compareOptions } from "../core/finance.js";
import { VERIFIED_INSTITUTIONS } from "../core/institutions.js";
import {
  computeProfileUpgradeImpacts,
  evaluateScholarshipReadiness,
  filterScholarshipsForInstitution,
} from "../core/scholarship-utils.js";
import {
  INSTITUTION_SCHOLARSHIPS,
  SCHOLARSHIP_HUNTING_PLAYBOOK,
} from "../core/scholarships.js";
import {
  MAJOR_FIELD_LABELS,
  REGION_TO_CONTINENT,
  USD_TO_VND_RATE,
  type ChatAction,
  type CollegeOption,
  type ContinentCode,
  type CopilotCard,
  type CopilotFollowUpChip,
  type DisplayCurrency,
  type InstitutionBenchmark,
  type MajorField,
  type RegionCode,
  type StudentHunterProfile,
  type StudentProfile,
  type WhatIfParams,
} from "../core/types.js";
import { CHAT_PHRASES, getServerRegionName, type ReplyLang } from "./chat-i18n.js";

export interface CopilotCitation {
  label: string;
  url: string;
}

export interface CopilotToolOutput {
  reply: string;
  cards: CopilotCard[];
  actions: ChatAction[];
  citations: CopilotCitation[];
  followUpChips: CopilotFollowUpChip[];
  factsJson: Record<string, unknown>;
}

const INST_BY_ID = new Map(VERIFIED_INSTITUTIONS.map((i) => [i.id, i]));

export function fmtCopilotMoney(
  usd: number,
  currency: DisplayCurrency,
  lang: ReplyLang,
): string {
  const safe = Number.isFinite(usd) ? Math.round(usd) : 0;
  if (currency === "VND") {
    const millions = Math.round((safe * USD_TO_VND_RATE) / 1_000_000);
    const unit = lang === "vi" ? "tr VND" : "M VND";
    return `${millions.toLocaleString("en-US")} ${unit}`;
  }
  return `$${safe.toLocaleString("en-US")}`;
}

export function addVerifiedCitation(
  citations: CopilotCitation[],
  seenUrls: Set<string>,
  label: string,
  url?: string,
): void {
  if (!url || !/^https:\/\//i.test(url) || seenUrls.has(url)) return;
  seenUrls.add(url);
  citations.push({ label, url });
}

export function institutionToOptionServer(inst: InstitutionBenchmark): CollegeOption {
  return {
    id: inst.id,
    name: inst.name,
    type: inst.type,
    institutionId: inst.id,
    region: inst.region,
    cityOrProvince: inst.cityOrProvince,
    officialSourceUrl: inst.officialSourceUrl,
    sourceLabel: inst.sourceLabel,
    academicYear: inst.academicYear,
    localCurrencyNote: inst.localCurrencyNote,
    billingBadge: inst.billingBadge,
    billingModel: inst.billingModel,
    creditsPerCourse: inst.creditsPerCourse,
    costPerCourseUsd: inst.costPerCourseUsd,
    tuitionStepSchedule: inst.tuitionStepSchedule ? [...inst.tuitionStepSchedule] : undefined,
    escalationNote: inst.escalationNote,
    bondWarning: inst.bondWarning,
    totalDegreeCredits: inst.totalDegreeCredits,
    annualTuitionYears1To2: inst.annualTuitionYears1To2,
    annualTuitionYears3To4: inst.annualTuitionYears3To4,
    annualLivingCost: inst.annualLivingCost,
    annualMeritScholarship: 0,
    annualNeedGrant: 0,
    tuitionInflationPercent: inst.tuitionInflationPercent,
    scholarshipRenewalGpa: inst.scholarshipRenewalGpa,
    flatRateMinCredits: inst.flatRateMinCredits,
    flatRateMaxCredits: inst.flatRateMaxCredits,
    perCreditOverloadUsd: inst.perCreditOverloadUsd,
    tuitionPercentScholarship: 0,
    oneTimeEntryGrantUsd: 0,
    maxScholarshipSemesters: inst.maxScholarshipSemesters,
    coopSemestersCount: inst.defaultCoopSemesters,
    coopNetEarningsPerTermUsd: inst.coopNetEarningsPerTermUsd,
  };
}

export function normalizeProfile(raw?: Partial<StudentProfile>): StudentProfile {
  return {
    name: typeof raw?.name === "string" && raw.name.trim() ? raw.name.trim() : "Student",
    division: "College/University",
    major:
      typeof raw?.major === "string" && raw.major.trim()
        ? raw.major.trim()
        : "Computer Science",
    region: raw?.region ?? "VN",
    expectedStartingSalary:
      typeof raw?.expectedStartingSalary === "number" &&
      Number.isFinite(raw.expectedStartingSalary) &&
      raw.expectedStartingSalary >= 1_000
        ? raw.expectedStartingSalary
        : 24_000,
    annualFamilyContribution:
      typeof raw?.annualFamilyContribution === "number" &&
      Number.isFinite(raw.annualFamilyContribution) &&
      raw.annualFamilyContribution >= 0
        ? raw.annualFamilyContribution
        : 6_000,
    workHoursPerWeek:
      typeof raw?.workHoursPerWeek === "number" && Number.isFinite(raw.workHoursPerWeek)
        ? Math.max(0, Math.min(40, raw.workHoursPerWeek))
        : 12,
    hourlyWage:
      typeof raw?.hourlyWage === "number" && Number.isFinite(raw.hourlyWage) && raw.hourlyWage >= 0
        ? raw.hourlyWage
        : 10,
    weeksPerYear:
      typeof raw?.weeksPerYear === "number" && Number.isFinite(raw.weeksPerYear)
        ? Math.max(1, Math.min(52, raw.weeksPerYear))
        : 36,
    totalDegreeCredits: raw?.totalDegreeCredits ?? 120,
    apOrTransferCredits: raw?.apOrTransferCredits ?? 0,
    creditsPerSemester: raw?.creditsPerSemester ?? 15,
    summerCreditsPerYear: raw?.summerCreditsPerYear ?? 0,
    failedOrRetakenCredits: raw?.failedOrRetakenCredits ?? 0,
  };
}

export function normalizeHunter(raw?: Partial<StudentHunterProfile>): StudentHunterProfile {
  return {
    gpaScale4:
      typeof raw?.gpaScale4 === "number" && Number.isFinite(raw.gpaScale4)
        ? Math.max(0, Math.min(4, raw.gpaScale4))
        : 3.5,
    ieltsScore:
      typeof raw?.ieltsScore === "number" && Number.isFinite(raw.ieltsScore)
        ? Math.max(0, Math.min(9, raw.ieltsScore))
        : 6.5,
    studentStage: raw?.studentStage === "current" ? "current" : "incoming",
    hasResearchOrOlympiad: Boolean(raw?.hasResearchOrOlympiad),
    hasCommunityLeadership: Boolean(raw?.hasCommunityLeadership),
    needsFinancialAid: Boolean(raw?.needsFinancialAid),
  };
}

export function inferMajorFieldFromProfile(majorStr?: string): MajorField | undefined {
  if (!majorStr) return undefined;
  const s = majorStr.toLowerCase();
  if (/(computer|software|ai|data|cs|cntt|máy tính|phần mềm|informatik|informatique)/.test(s)) {
    return "cs_ai";
  }
  if (/(engineer|robot|mechan|electr|kỹ thuật|bách khoa|civil|aerospace)/.test(s)) {
    return "engineering";
  }
  if (/(business|finance|econ|mba|kinh|tài chính|market|account)/.test(s)) {
    return "business_finance";
  }
  if (/(med|health|bio|pharm|nurs|y khoa|y dược)/.test(s)) {
    return "medicine_health";
  }
  if (/(math|physic|chem|science|toán|lý|hóa)/.test(s)) {
    return "natural_sciences";
  }
  if (/(design|arch|media|art|kiến trúc|thiết kế)/.test(s)) {
    return "design_architecture";
  }
  if (/(law|policy|politic|luật|chính sách)/.test(s)) {
    return "law_policy";
  }
  if (/(humanit|social|psych|hist|nhân văn)/.test(s)) {
    return "humanities_media";
  }
  return undefined;
}

export function resolveWorkingOptions(
  selectedInstitutionIds: string[] | undefined,
  clientOptions: CollegeOption[] | undefined,
  explicitInstitutions?: InstitutionBenchmark[],
  fallbackMajor?: MajorField,
): CollegeOption[] {
  if (explicitInstitutions && explicitInstitutions.length > 0) {
    return explicitInstitutions.slice(0, 5).map(institutionToOptionServer);
  }
  if (clientOptions && clientOptions.length > 0) {
    const valid = clientOptions
      .filter((o) => o && typeof o.id === "string" && typeof o.name === "string")
      .slice(0, 5);
    if (valid.length > 0) return valid;
  }
  if (selectedInstitutionIds && selectedInstitutionIds.length > 0) {
    const fromIds = selectedInstitutionIds
      .map((id) => INST_BY_ID.get(id))
      .filter((x): x is InstitutionBenchmark => Boolean(x))
      .slice(0, 5)
      .map(institutionToOptionServer);
    if (fromIds.length > 0) return fromIds;
  }
  // Fallback: pick 3 well-known diverse verified schools matching profile major
  const preferredIds = ["tum-munich", "aalto-fi", "hust-standard", "waterloo-coop", "nus-singapore"];
  const matched = VERIFIED_INSTITUTIONS.filter(
    (i) => !fallbackMajor || (i.majors && i.majors.includes(fallbackMajor)),
  );
  const picks: InstitutionBenchmark[] = [];
  for (const pid of preferredIds) {
    const found = matched.find((i) => i.id === pid);
    if (found && picks.length < 3) picks.push(found);
  }
  for (const inst of matched) {
    if (picks.length >= 3) break;
    if (!picks.some((p) => p.id === inst.id)) picks.push(inst);
  }
  return picks.map(institutionToOptionServer);
}

/**
 * TOOL 1: Balanced 5-School Portfolio Builder (1 Dream/Full-Ride + 2 Target + 2 Affordable/Safety)
 */
export function buildBalancedPortfolioTool(params: {
  major?: MajorField;
  regions?: RegionCode[];
  continents?: ContinentCode[];
  annualBudgetUsd: number;
  riskPreference?: "balanced" | "scholarship_max" | "low_cost";
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  currency: DisplayCurrency;
  lang: ReplyLang;
}): CopilotToolOutput {
  const { major, regions, continents, annualBudgetUsd, profile, hunter, currency, lang } = params;
  const p = CHAT_PHRASES[lang];
  const citations: CopilotCitation[] = [];
  const seenUrls = new Set<string>();

  let pool = VERIFIED_INSTITUTIONS.filter((inst) => {
    if (regions && regions.length > 0 && !regions.includes(inst.region)) return false;
    if (continents && continents.length > 0 && !continents.includes(REGION_TO_CONTINENT[inst.region])) {
      return false;
    }
    if (major && !(inst.majors && inst.majors.includes(major))) return false;
    return true;
  });

  // Relax major/region filter gracefully if pool has fewer than 5 schools
  if (pool.length < 5 && major) {
    const broader = VERIFIED_INSTITUTIONS.filter((inst) => {
      if (regions && regions.length > 0 && !regions.includes(inst.region)) return false;
      if (continents && continents.length > 0 && !continents.includes(REGION_TO_CONTINENT[inst.region])) {
        return false;
      }
      return true;
    });
    if (broader.length >= pool.length) pool = broader;
  }
  if (pool.length < 5) {
    pool = [...VERIFIED_INSTITUTIONS];
  }

  interface CandidateEval {
    inst: InstitutionBenchmark;
    totalPublishedTuitionUsd: number;
    potentialNetTuitionUsd: number;
    annualNetUsd: number;
    bestEligibleName?: string;
    bestEligibleId?: string;
    bestEligibleWaiver: number;
    maxCatalogWaiver: number;
    hasFullRideChance: boolean;
  }

  const evaluated: CandidateEval[] = pool.map((inst) => {
    const years = inst.totalDegreeCredits <= 96 ? 3 : 4;
    const studySems = years * 2;
    const totalPublishedTuitionUsd = Math.round(
      inst.annualTuitionYears1To2 * Math.min(2, years) +
        inst.annualTuitionYears3To4 * Math.max(0, years - 2),
    );
    const schols = filterScholarshipsForInstitution(
      INSTITUTION_SCHOLARSHIPS,
      inst.id,
      inst.region,
      VERIFIED_INSTITUTIONS,
    );
    const maxCatalogWaiver = Math.max(0, ...schols.map((s) => s.tuitionPercentWaiver));
    const eligible = schols
      .map((s) => ({ s, m: evaluateScholarshipReadiness(s, hunter) }))
      .filter((x) => x.m.eligible)
      .sort(
        (a, b) =>
          b.s.tuitionPercentWaiver - a.s.tuitionPercentWaiver ||
          b.s.annualFixedUsd - a.s.annualFixedUsd,
      );
    const best = eligible[0];
    let reduction = 0;
    if (best) {
      const coveredSems = Math.min(studySems, best.s.maxSemesters || studySems);
      const waiverPart = (totalPublishedTuitionUsd / studySems) * coveredSems * (best.s.tuitionPercentWaiver / 100);
      const fixedPart = (best.s.annualFixedUsd / 2) * coveredSems;
      reduction = Math.min(totalPublishedTuitionUsd, Math.round(waiverPart + fixedPart + best.s.oneTimeUsd));
    }
    const potentialNetTuitionUsd = Math.max(0, totalPublishedTuitionUsd - reduction);
    return {
      inst,
      totalPublishedTuitionUsd,
      potentialNetTuitionUsd,
      annualNetUsd: Math.round(potentialNetTuitionUsd / years),
      bestEligibleName: best?.s.name,
      bestEligibleId: best?.s.id,
      bestEligibleWaiver: best?.s.tuitionPercentWaiver ?? 0,
      maxCatalogWaiver,
      hasFullRideChance: maxCatalogWaiver >= 75,
    };
  });

  const pickedIds = new Set<string>();
  const picks: Array<{ tier: "dream" | "target" | "safety"; evalItem: CandidateEval }> = [];

  // 1. Dream / Full-Ride Stretch (high sticker/prestige with >=75% scholarship upside)
  const dreamCandidates = [...evaluated]
    .filter((c) => c.hasFullRideChance)
    .sort(
      (a, b) =>
        b.maxCatalogWaiver - a.maxCatalogWaiver ||
        b.totalPublishedTuitionUsd - a.totalPublishedTuitionUsd,
    );
  const dreamPick = dreamCandidates[0] ?? [...evaluated].sort((a, b) => b.totalPublishedTuitionUsd - a.totalPublishedTuitionUsd)[0];
  if (dreamPick) {
    pickedIds.add(dreamPick.inst.id);
    picks.push({ tier: "dream", evalItem: dreamPick });
  }

  // 2. Affordable / Safety (2 lowest potential net tuition schools, ideally <= annualBudgetUsd)
  const safetyCandidates = [...evaluated]
    .filter((c) => !pickedIds.has(c.inst.id))
    .sort(
      (a, b) =>
        a.potentialNetTuitionUsd - b.potentialNetTuitionUsd ||
        a.totalPublishedTuitionUsd - b.totalPublishedTuitionUsd,
    );
  for (const cand of safetyCandidates) {
    if (picks.filter((x) => x.tier === "safety").length >= 2) break;
    pickedIds.add(cand.inst.id);
    picks.push({ tier: "safety", evalItem: cand });
  }

  // 3. Target Matches (2 strong value schools near budget with best scholarship readiness)
  const targetCandidates = [...evaluated]
    .filter((c) => !pickedIds.has(c.inst.id))
    .sort((a, b) => {
      const aFit = a.annualNetUsd <= annualBudgetUsd * 1.25 ? 0 : 1;
      const bFit = b.annualNetUsd <= annualBudgetUsd * 1.25 ? 0 : 1;
      if (aFit !== bFit) return aFit - bFit;
      return (
        b.bestEligibleWaiver - a.bestEligibleWaiver ||
        Math.abs(a.annualNetUsd - annualBudgetUsd) - Math.abs(b.annualNetUsd - annualBudgetUsd)
      );
    });
  for (const cand of targetCandidates) {
    if (picks.filter((x) => x.tier === "target").length >= 2) break;
    pickedIds.add(cand.inst.id);
    picks.push({ tier: "target", evalItem: cand });
  }

  // Order nicely: Dream -> Target -> Safety
  const tierOrder = { dream: 0, target: 1, safety: 2 } as const;
  picks.sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier]);

  // Run real finance.ts compareOptions() on the final 5-school portfolio for verified degree totals
  const finalOptions = picks.map((x) => institutionToOptionServer(x.evalItem.inst));
  const sim = compareOptions(finalOptions, profile, { loseMeritAfterYear1: false });
  const simById = new Map(sim.results.map((r) => [r.optionId, r]));

  const cardTiers = picks.map(({ tier, evalItem }) => {
    const r = simById.get(evalItem.inst.id);
    const verifiedPublished = r
      ? Math.round(r.years.reduce((sum, y) => sum + y.tuition, 0))
      : evalItem.totalPublishedTuitionUsd;
    const potentialNet = Math.min(verifiedPublished, evalItem.potentialNetTuitionUsd);
    addVerifiedCitation(
      citations,
      seenUrls,
      `${evalItem.inst.shortName} (${evalItem.inst.sourceLabel})`,
      evalItem.inst.officialSourceUrl,
    );
    return {
      tier,
      institutionId: evalItem.inst.id,
      name: evalItem.inst.name,
      region: evalItem.inst.region,
      totalPublishedTuitionUsd: verifiedPublished,
      potentialNetTuitionUsd: potentialNet,
      ...(evalItem.bestEligibleName ? { bestScholarshipName: evalItem.bestEligibleName } : {}),
      ...(evalItem.bestEligibleWaiver > 0 ? { bestWaiverPercent: evalItem.bestEligibleWaiver } : {}),
      officialUrl: evalItem.inst.officialSourceUrl,
    };
  });

  const budgetText = fmtCopilotMoney(annualBudgetUsd, currency, lang);
  const majorLabel = major ? p.majors[major] : profile.major;
  const scopeLabel =
    regions && regions.length > 0
      ? regions.map((r) => getServerRegionName(lang, r)).join(", ")
      : continents && continents.length > 0
        ? continents.map((c) => p.continents[c]).join(", ")
        : lang === "vi"
          ? "Toàn cầu"
          : "Global";

  const title =
    lang === "vi"
      ? `Danh mục 5 trường cân bằng (${majorLabel} · ${scopeLabel})`
      : lang === "fr"
        ? `Portefeuille équilibré de 5 écoles (${majorLabel} · ${scopeLabel})`
        : `Balanced 5-School Portfolio (${majorLabel} · ${scopeLabel})`;

  const budgetNote =
    lang === "vi"
      ? `Ngân sách gia đình: ${budgetText}/năm · GPA ${hunter.gpaScale4.toFixed(2)} · IELTS ${hunter.ieltsScore.toFixed(1)}`
      : `Family budget: ${budgetText}/yr · GPA ${hunter.gpaScale4.toFixed(2)} · IELTS ${hunter.ieltsScore.toFixed(1)}`;

  const card: CopilotCard = {
    type: "portfolio_card",
    title,
    budgetNote,
    tiers: cardTiers,
  };

  const lines: string[] = [
    lang === "vi"
      ? `Đã xây dựng danh mục 5 trường cân bằng (1 Mơ ước/Toàn phần · 2 Mục tiêu · 2 An toàn) cho ngành ${majorLabel} (${scopeLabel}) với ngân sách ${budgetText}/năm:`
      : `Built a balanced 5-school portfolio (1 Dream/Full-Ride · 2 Target · 2 Safety) for ${majorLabel} (${scopeLabel}) targeting ${budgetText}/yr:`,
  ];
  for (const t of cardTiers) {
    const tierTag = t.tier === "dream" ? "Dream" : t.tier === "target" ? "Target" : "Safety";
    const scholPart = t.bestScholarshipName ? ` · ${t.bestScholarshipName}` : "";
    lines.push(
      `• [${tierTag}] ${t.name} (${getServerRegionName(lang, t.region)}): ${fmtCopilotMoney(t.totalPublishedTuitionUsd, currency, lang)} -> ${fmtCopilotMoney(t.potentialNetTuitionUsd, currency, lang)}${scholPart}`,
    );
  }

  const actions: ChatAction[] = [
    {
      type: "compare_schools",
      label:
        lang === "vi"
          ? `Nạp ${cardTiers.length} trường vào bảng so sánh`
          : `Load ${cardTiers.length} schools into workspace`,
      schoolIds: cardTiers.map((t) => t.institutionId),
      targetPage: "tuition",
      mode: "replace",
    },
  ];

  // Add 1-click apply_scholarship for the top eligible scholarship in the portfolio
  const bestWithSchol = picks.find((x) => x.evalItem.bestEligibleId);
  if (bestWithSchol?.evalItem.bestEligibleId) {
    actions.push({
      type: "apply_scholarship",
      label:
        lang === "vi"
          ? `Áp dụng ${bestWithSchol.evalItem.bestEligibleName}`
          : `Apply ${bestWithSchol.evalItem.bestEligibleName}`,
      institutionId: bestWithSchol.evalItem.inst.id,
      scholarshipId: bestWithSchol.evalItem.bestEligibleId,
    });
  }
  actions.push({
    type: "start_workflow",
    label: lang === "vi" ? "So sánh sâu Visa & Luật làm thêm" : "Deep Compare Visa & Work Laws",
    workflowId: "deep_compare",
  });

  const followUpChips: CopilotFollowUpChip[] = [
    {
      label: lang === "vi" ? "Tối ưu hồ sơ học bổng" : "Coach my scholarship gaps",
      message: lang === "vi" ? "Phân tích lộ trình nâng cấp hồ sơ học bổng" : "Run scholarship gap coach",
      workflowId: "gap_coach",
    },
    {
      label: lang === "vi" ? "Kiểm thử What-If rớt 2 môn" : "Stress-test failing 2 courses",
      message: lang === "vi" ? "Nếu rớt 2 môn thì chi phí tăng bao nhiêu?" : "What if I fail 2 courses?",
      workflowId: "what_if_runner",
    },
    {
      label: lang === "vi" ? "Xuất kế hoạch Markdown" : "Export Action Brief (.md)",
      message: lang === "vi" ? "Tạo checklist & xuất báo cáo Markdown" : "Generate checklist and export brief",
      workflowId: "checklist_brief",
    },
  ];

  return {
    reply: lines.join("\n"),
    cards: [card],
    actions,
    citations,
    followUpChips,
    factsJson: {
      workflow: "portfolio_builder",
      annualBudgetUsd,
      major: majorLabel,
      schools: cardTiers.map((t) => ({
        name: t.name,
        tier: t.tier,
        totalPublishedTuitionUsd: t.totalPublishedTuitionUsd,
        potentialNetTuitionUsd: t.potentialNetTuitionUsd,
        bestWaiverPercent: t.bestWaiverPercent ?? 0,
      })),
    },
  };
}

/**
 * TOOL 2: Scholarship Gap Coach (uses real computeProfileUpgradeImpacts())
 */
export function runGapCoachTool(params: {
  selectedInstitutionIds?: string[];
  hunter: StudentHunterProfile;
  currency: DisplayCurrency;
  lang: ReplyLang;
}): CopilotToolOutput {
  const { selectedInstitutionIds, hunter, lang } = params;
  const p = CHAT_PHRASES[lang];
  const citations: CopilotCitation[] = [];
  const seenUrls = new Set<string>();

  const scoped =
    selectedInstitutionIds && selectedInstitutionIds.length > 0
      ? Array.from(
          new Map(
            selectedInstitutionIds
              .flatMap((id) => {
                const inst = INST_BY_ID.get(id);
                return inst
                  ? filterScholarshipsForInstitution(
                      INSTITUTION_SCHOLARSHIPS,
                      inst.id,
                      inst.region,
                      VERIFIED_INSTITUTIONS,
                    )
                  : [];
              })
              .map((s) => [s.id, s]),
          ).values(),
        )
      : [...INSTITUTION_SCHOLARSHIPS];

  const pool = scoped.length > 0 ? scoped : [...INSTITUTION_SCHOLARSHIPS];
  const scholById = new Map(pool.map((s) => [s.id, s]));
  const impacts = computeProfileUpgradeImpacts(pool, hunter);
  const currentEligible = pool.filter((s) => evaluateScholarshipReadiness(s, hunter).eligible).length;

  const upgradeLabels: Record<string, (v?: string) => string> = {
    gpa_plus: (v) => (lang === "vi" ? `Nâng GPA lên ${v}` : `Raise GPA to ${v}`),
    ielts_plus: (v) => (lang === "vi" ? `Nâng IELTS lên ${v}` : `Boost IELTS to ${v}`),
    research: () =>
      lang === "vi"
        ? "Bổ sung Dự án / Olympic / NCKH"
        : "Add Olympiad / Research / Shipped Project",
    leadership: () =>
      lang === "vi"
        ? "Hoàn thiện Hồ sơ Lãnh đạo & Bài luận"
        : "Complete Leadership Story & Essays",
  };

  const upgrades = impacts.map((imp) => {
    const unlockedSchols = imp.unlockedIds
      .map((id) => scholById.get(id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    const maxWaiverUnlockedPct = Math.max(0, ...unlockedSchols.map((s) => s.tuitionPercentWaiver));
    for (const s of unlockedSchols.slice(0, 2)) {
      addVerifiedCitation(citations, seenUrls, s.name, s.officialUrl);
    }
    return {
      id: imp.id,
      label: upgradeLabels[imp.id]?.(imp.targetValue) ?? imp.id,
      ...(imp.targetValue ? { targetValue: imp.targetValue } : {}),
      unlockedCount: imp.unlockedCount,
      nextEligibleCount: imp.nextEligibleCount,
      maxWaiverUnlockedPct,
      patch: imp.patch,
    };
  });

  // Ensure at least 2 verified citations even if all scholarships already unlocked
  for (const s of pool.slice(0, 3)) {
    addVerifiedCitation(citations, seenUrls, s.name, s.officialUrl);
  }

  const roadmapSteps = SCHOLARSHIP_HUNTING_PLAYBOOK.slice(0, 4).map((stage) => ({
    phase: stage.phase,
    timeframe: stage.timeframe,
    action: stage.checklist[0] ?? stage.goal,
  }));

  const card: CopilotCard = {
    type: "gap_coach_card",
    title:
      lang === "vi"
        ? `Lộ trình Nâng cấp Hồ sơ Học bổng (${currentEligible}/${pool.length} đủ ĐK)`
        : `Scholarship Gap Coach (${currentEligible}/${pool.length} Eligible Now)`,
    currentEligible,
    totalEvaluated: pool.length,
    upgrades,
    roadmapSteps,
  };

  const topUpgrade = upgrades.find((u) => u.unlockedCount > 0) ?? upgrades[0];
  const lines: string[] = [
    lang === "vi"
      ? `Hồ sơ hiện tại (GPA ${hunter.gpaScale4.toFixed(2)}, IELTS ${hunter.ieltsScore.toFixed(1)}) đạt chuẩn ${currentEligible}/${pool.length} học bổng.`
      : `Your current profile (GPA ${hunter.gpaScale4.toFixed(2)}, IELTS ${hunter.ieltsScore.toFixed(1)}) qualifies for ${currentEligible}/${pool.length} scholarships.`,
  ];
  for (const u of upgrades) {
    lines.push(
      lang === "vi"
        ? `• ${u.label}: mở khóa thêm +${u.unlockedCount} học bổng (tổng ${u.nextEligibleCount}${u.maxWaiverUnlockedPct > 0 ? `, tối đa ${u.maxWaiverUnlockedPct}%` : ""})`
        : `• ${u.label}: unlocks +${u.unlockedCount} scholarship(s) (total ${u.nextEligibleCount}${u.maxWaiverUnlockedPct > 0 ? `, up to ${u.maxWaiverUnlockedPct}% waiver` : ""})`,
    );
  }

  const actions: ChatAction[] = [];
  if (topUpgrade && topUpgrade.unlockedCount > 0) {
    actions.push({
      type: "update_hunter",
      label: lang === "vi" ? `Thử ngay: ${topUpgrade.label}` : `Apply: ${topUpgrade.label}`,
      patch: topUpgrade.patch,
    });
  }
  actions.push({
    type: "navigate",
    label: p.actOpenScholarships,
    page: "scholarships",
  });
  actions.push({
    type: "start_workflow",
    label: lang === "vi" ? "Xuất kế hoạch hành động (.md)" : "Export Action Brief (.md)",
    workflowId: "checklist_brief",
  });

  const followUpChips: CopilotFollowUpChip[] = [
    {
      label: lang === "vi" ? "Xây danh mục 5 trường cân bằng" : "Build 5-school portfolio",
      message: lang === "vi" ? "Xây dựng danh mục 5 trường cân bằng cho tôi" : "Build a balanced 5-school portfolio",
      workflowId: "portfolio_builder",
    },
    {
      label: lang === "vi" ? "So sánh sâu các trường đang chọn" : "Deep compare selected schools",
      message: lang === "vi" ? "So sánh sâu các trường đang chọn" : "Deep compare my selected schools",
      workflowId: "deep_compare",
    },
  ];

  return {
    reply: lines.join("\n"),
    cards: [card],
    actions,
    citations,
    followUpChips,
    factsJson: {
      workflow: "gap_coach",
      gpa: hunter.gpaScale4,
      ielts: hunter.ieltsScore,
      currentEligible,
      totalEvaluated: pool.length,
      upgrades: upgrades.map((u) => ({
        id: u.id,
        unlockedCount: u.unlockedCount,
        nextEligibleCount: u.nextEligibleCount,
        maxWaiverUnlockedPct: u.maxWaiverUnlockedPct,
      })),
    },
  };
}

/**
 * TOOL 3: Deep Trade-Off Comparator (Net Tuition, Funding Gap, Visa PoF, Legal Work Cap, Post-Study Visa & Bonds)
 */
export function runDeepCompareTool(params: {
  options: CollegeOption[];
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  whatIf?: WhatIfParams;
  currency: DisplayCurrency;
  lang: ReplyLang;
}): CopilotToolOutput {
  const { options, profile, hunter, whatIf, currency, lang } = params;
  const p = CHAT_PHRASES[lang];
  const citations: CopilotCitation[] = [];
  const seenUrls = new Set<string>();

  const sim = compareOptions(options, profile, whatIf ?? { loseMeritAfterYear1: false });
  const matrix = buildMatrixAnalytics(
    options,
    sim.results,
    VERIFIED_INSTITUTIONS,
    INSTITUTION_SCHOLARSHIPS,
    hunter,
  );

  const rows = matrix.columns.map((col) => {
    const law = col.policy.studentWorkLaw;
    const psw = col.policy.postStudyWork;
    const pof = col.result.visaPof;
    const workCapLabel =
      law.termMaxHoursPerWeek === 0
        ? "0 hrs/wk (prohibited)"
        : law.termMaxHoursPerWeek === null
          ? "No visa cap"
          : `${col.effectiveWorkCapHrs} hrs/wk${law.waitingPeriodMonths > 0 ? ` (${law.waitingPeriodMonths}m wait)` : ""}`;
    const visaPofLabel =
      pof.status === "domestic_no_visa"
        ? `Domestic (${pof.year1CoveragePercent}% Y1)`
        : pof.status === "meets_requirement"
          ? `Meets Y1 PoF (${fmtCopilotMoney(pof.totalRequiredYear1Usd, currency, lang)})`
          : `Shortfall -${fmtCopilotMoney(pof.shortfallUsd, currency, lang)}`;

    addVerifiedCitation(
      citations,
      seenUrls,
      `${col.institution?.shortName ?? col.option.name} (${col.result.sourceLabel ?? "Official"})`,
      col.result.officialSourceUrl,
    );
    addVerifiedCitation(
      citations,
      seenUrls,
      `${getServerRegionName(lang, col.region)} (.gov work/visa)`,
      law.immigrationUrl,
    );

    return {
      institutionId: col.option.institutionId ?? col.option.id,
      name: col.option.name,
      region: col.region,
      netTuitionUsd: col.potentialNetTuitionUsd,
      fundingGapUsd: col.result.totalFundingGapUsd,
      visaPofStatus: pof.status,
      visaPofLabel,
      legalWorkCapLabel: workCapLabel,
      postStudyLabel: psw.postStudyDuration,
      ...(col.bondNotes[0] ? { bondWarning: col.bondNotes[0] } : {}),
      officialUrl: col.result.officialSourceUrl ?? law.immigrationUrl,
      policyUrl: psw.postStudyUrl,
    };
  });

  const prosCons = matrix.columns.map((col) => {
    const proParts: string[] = [];
    if (matrix.verdict.lowestNetTuition?.option.id === col.option.id) {
      proParts.push(lang === "vi" ? "Học phí ròng thấp nhất" : "Lowest potential net tuition");
    }
    if (col.bestEligible) {
      proParts.push(`${col.bestEligible.scholarship.name}`);
    }
    if (col.policy.postStudyWork.postStudyMaxMonths >= 24) {
      proParts.push(`${col.policy.postStudyWork.postStudyDuration} stay-back`);
    }
    if (proParts.length === 0) {
      proParts.push(`${col.result.calendarYearsToGraduate.toFixed(1)} yrs · ${col.effectiveWorkCapHrs}h/wk legal cap`);
    }

    const conParts: string[] = [];
    if (col.result.visaPof.status === "shortfall") {
      conParts.push(
        lang === "vi"
          ? `Thiếu CMTC Visa Năm 1 (${fmtCopilotMoney(col.result.visaPof.shortfallUsd, currency, lang)})`
          : `Y1 Visa PoF shortfall (${fmtCopilotMoney(col.result.visaPof.shortfallUsd, currency, lang)})`,
      );
    }
    if (col.bondNotes[0]) {
      conParts.push(col.bondNotes[0]);
    }
    if (col.policy.studentWorkLaw.waitingPeriodMonths > 0) {
      conParts.push(
        lang === "vi"
          ? `Chờ ${col.policy.studentWorkLaw.waitingPeriodMonths} tháng mới được làm thêm`
          : `${col.policy.studentWorkLaw.waitingPeriodMonths}-month work waiting period`,
      );
    }
    if (conParts.length === 0 && col.result.totalFundingGapUsd > 0) {
      conParts.push(
        `${lang === "vi" ? "Khoảng thiếu" : "Funding gap"}: ${fmtCopilotMoney(col.result.totalFundingGapUsd, currency, lang)}`,
      );
    }
    if (conParts.length === 0) {
      conParts.push(lang === "vi" ? "Không phát hiện rủi ro lớn" : "No major legal or funding blockers");
    }

    return {
      school: col.institution?.shortName ?? col.option.name,
      pro: proParts.slice(0, 2).join(" · "),
      con: conParts.slice(0, 2).join(" · "),
    };
  });

  const card: CopilotCard = {
    type: "comparison_table_card",
    title:
      lang === "vi"
        ? `So sánh sâu ${rows.length} trường (Chi phí ròng · CMTC Visa · Luật .gov)`
        : `Deep Trade-Off Comparison (${rows.length} Schools · Net Cost, Visa PoF & .gov Laws)`,
    rows,
    prosCons,
  };

  const lines: string[] = [
    lang === "vi"
      ? `So sánh đa chiều ${rows.length} trường với ngân sách gia đình ${fmtCopilotMoney(profile.annualFamilyContribution, currency, lang)}/năm:`
      : `Deep comparison of ${rows.length} school(s) using your ${fmtCopilotMoney(profile.annualFamilyContribution, currency, lang)}/yr family budget:`,
  ];
  for (const r of rows) {
    lines.push(
      `• ${r.name} (${getServerRegionName(lang, r.region)}): Net ${fmtCopilotMoney(r.netTuitionUsd, currency, lang)} · Gap ${fmtCopilotMoney(r.fundingGapUsd, currency, lang)} · ${r.visaPofLabel} · ${r.legalWorkCapLabel} · Post-study: ${r.postStudyLabel}`,
    );
  }

  const actions: ChatAction[] = [
    {
      type: "compare_schools",
      label: p.actCompareInSim,
      schoolIds: rows.map((r) => r.institutionId),
      targetPage: "simulator",
      mode: "merge",
    },
    {
      type: "start_workflow",
      label: lang === "vi" ? "Kiểm thử What-If trên các trường này" : "Run What-If Stress Test",
      workflowId: "what_if_runner",
    },
    {
      type: "start_workflow",
      label: lang === "vi" ? "Xuất báo cáo tổng hợp (.md)" : "Export Brief (.md)",
      workflowId: "checklist_brief",
    },
  ];

  const followUpChips: CopilotFollowUpChip[] = [
    {
      label: lang === "vi" ? "Nếu rớt 2 môn thì sao?" : "What if I fail 2 courses?",
      message: lang === "vi" ? "Nếu rớt 2 môn thì sao?" : "What if I fail 2 courses?",
      workflowId: "what_if_runner",
    },
    {
      label: lang === "vi" ? "Nếu mất học bổng sau Năm 1?" : "What if I lose merit after Year 1?",
      message: lang === "vi" ? "Nếu mất học bổng sau năm 1?" : "What if I lose merit after Year 1?",
      workflowId: "what_if_runner",
    },
  ];

  return {
    reply: lines.join("\n"),
    cards: [card],
    actions,
    citations,
    followUpChips,
    factsJson: {
      workflow: "deep_compare",
      annualFamilyContribution: profile.annualFamilyContribution,
      rows: rows.map((r) => ({
        name: r.name,
        netTuitionUsd: r.netTuitionUsd,
        fundingGapUsd: r.fundingGapUsd,
        visaPofStatus: r.visaPofStatus,
      })),
    },
  };
}

/**
 * TOOL 4: Conversational What-If Scenario Runner (live compareOptions() baseline vs proposed)
 */
export function runWhatIfTool(params: {
  options: CollegeOption[];
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  baselineWhatIf: WhatIfParams;
  whatIfPatch: Partial<WhatIfParams>;
  hunterPatch?: Partial<StudentHunterProfile>;
  scenarioLabel: string;
  currency: DisplayCurrency;
  lang: ReplyLang;
}): CopilotToolOutput {
  const {
    options,
    profile,
    hunter,
    baselineWhatIf,
    whatIfPatch,
    hunterPatch,
    scenarioLabel,
    currency,
    lang,
  } = params;
  const citations: CopilotCitation[] = [];
  const seenUrls = new Set<string>();

  const proposedWhatIf: WhatIfParams = { ...baselineWhatIf, ...whatIfPatch };
  const baselineSummary = compareOptions(options, profile, baselineWhatIf);
  const proposedSummary = compareOptions(options, profile, proposedWhatIf);

  const items = baselineSummary.results.map((baseRes) => {
    const propRes =
      proposedSummary.results.find((r) => r.optionId === baseRes.optionId) ?? baseRes;
    const baseCodes = new Set(baseRes.alerts.map((a) => a.code));
    const newAlerts = propRes.alerts
      .filter((a) => !baseCodes.has(a.code))
      .map((a) => a.code);
    addVerifiedCitation(
      citations,
      seenUrls,
      `${baseRes.optionName} (${baseRes.sourceLabel ?? "Official"})`,
      baseRes.officialSourceUrl,
    );
    if (baseRes.region) {
      const pol = getCountryPolicy(baseRes.region);
      addVerifiedCitation(
        citations,
        seenUrls,
        `${getServerRegionName(lang, baseRes.region)} (.gov)`,
        pol.studentWorkLaw.immigrationUrl,
      );
    }
    return {
      optionId: baseRes.optionId,
      name: baseRes.optionName,
      baselineGapUsd: baseRes.totalFundingGapUsd,
      proposedGapUsd: propRes.totalFundingGapUsd,
      gapDeltaUsd: propRes.totalFundingGapUsd - baseRes.totalFundingGapUsd,
      baselineYears: baseRes.calendarYearsToGraduate,
      proposedYears: propRes.calendarYearsToGraduate,
      newAlerts,
    };
  });

  // If hunterPatch is also included (e.g. IELTS/GPA boost), compute newly unlocked scholarships!
  let unlockedNote = "";
  if (hunterPatch && Object.keys(hunterPatch).length > 0) {
    const nextHunter: StudentHunterProfile = { ...hunter, ...hunterPatch };
    const beforeCount = INSTITUTION_SCHOLARSHIPS.filter(
      (s) => evaluateScholarshipReadiness(s, hunter).eligible,
    ).length;
    const afterCount = INSTITUTION_SCHOLARSHIPS.filter(
      (s) => evaluateScholarshipReadiness(s, nextHunter).eligible,
    ).length;
    const deltaSchol = afterCount - beforeCount;
    unlockedNote =
      lang === "vi"
        ? ` · Mở khóa ${deltaSchol >= 0 ? `+${deltaSchol}` : deltaSchol} học bổng (${beforeCount} -> ${afterCount})`
        : ` · Scholarships eligible: ${beforeCount} -> ${afterCount} (${deltaSchol >= 0 ? `+${deltaSchol}` : deltaSchol})`;
  }

  const card: CopilotCard = {
    type: "what_if_delta_card",
    title:
      lang === "vi"
        ? `Kết quả kiểm thử What-If: ${scenarioLabel}`
        : `What-If Simulation: ${scenarioLabel}`,
    scenarioSummary: `${scenarioLabel}${unlockedNote}`,
    items,
    ...(Object.keys(whatIfPatch).length > 0 ? { appliedPatch: whatIfPatch } : {}),
    ...(hunterPatch && Object.keys(hunterPatch).length > 0 ? { hunterPatch } : {}),
  };

  const lines: string[] = [
    lang === "vi"
      ? `Mô phỏng trực tiếp kịch bản "${scenarioLabel}"${unlockedNote}:`
      : `Live What-If stress test for "${scenarioLabel}"${unlockedNote}:`,
  ];
  for (const it of items) {
    const sign = it.gapDeltaUsd > 0 ? "+" : it.gapDeltaUsd < 0 ? "-" : "";
    const deltaStr = `${sign}${fmtCopilotMoney(Math.abs(it.gapDeltaUsd), currency, lang)}`;
    const yrDelta =
      Math.abs(it.proposedYears - it.baselineYears) > 0.05
        ? ` · ${it.baselineYears.toFixed(1)}y -> ${it.proposedYears.toFixed(1)}y`
        : "";
    lines.push(
      `• ${it.name}: Gap ${fmtCopilotMoney(it.baselineGapUsd, currency, lang)} -> ${fmtCopilotMoney(it.proposedGapUsd, currency, lang)} (${deltaStr})${yrDelta}`,
    );
  }

  const actions: ChatAction[] = [];
  if (Object.keys(whatIfPatch).length > 0) {
    actions.push({
      type: "apply_what_if",
      label: lang === "vi" ? "Áp dụng What-If vào Mô phỏng" : "Apply What-If to Simulator",
      patch: whatIfPatch,
    });
  }
  if (hunterPatch && Object.keys(hunterPatch).length > 0) {
    actions.push({
      type: "update_hunter",
      label: lang === "vi" ? "Cập nhật hồ sơ GPA/IELTS" : "Apply GPA/IELTS Upgrade",
      patch: hunterPatch,
    });
  }
  actions.push({
    type: "navigate",
    label: lang === "vi" ? "Mở trang Mô phỏng & Luật làm thêm" : "Open Simulator",
    page: "simulator",
  });

  const followUpChips: CopilotFollowUpChip[] = [
    {
      label: lang === "vi" ? "Thử làm thêm 20 giờ/tuần" : "Test 20 hrs/wk part-time work",
      message: lang === "vi" ? "Nếu làm thêm 20 giờ/tuần thì giảm thiếu hụt bao nhiêu?" : "What if I work 20 hours per week?",
      workflowId: "what_if_runner",
    },
    {
      label: lang === "vi" ? "Tắt sinh hoạt phí (chỉ học phí)" : "Exclude living costs",
      message: lang === "vi" ? "So sánh không tính sinh hoạt phí" : "Compare without living costs",
      workflowId: "what_if_runner",
    },
  ];

  return {
    reply: lines.join("\n"),
    cards: [card],
    actions,
    citations,
    followUpChips,
    factsJson: {
      workflow: "what_if_runner",
      scenarioLabel,
      items: items.map((i) => ({
        name: i.name,
        baselineGapUsd: i.baselineGapUsd,
        proposedGapUsd: i.proposedGapUsd,
        gapDeltaUsd: i.gapDeltaUsd,
      })),
    },
  };
}

/**
 * TOOL 5: Personalized Checklist & Exportable Action Brief (.md)
 */
export function buildChecklistBriefTool(params: {
  options: CollegeOption[];
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  whatIf: WhatIfParams;
  currency: DisplayCurrency;
  lang: ReplyLang;
}): CopilotToolOutput {
  const { options, profile, hunter, whatIf, currency, lang } = params;
  const citations: CopilotCitation[] = [];
  const seenUrls = new Set<string>();

  const sim = compareOptions(options, profile, whatIf);
  const matrix = buildMatrixAnalytics(
    options,
    sim.results,
    VERIFIED_INSTITUTIONS,
    INSTITUTION_SCHOLARSHIPS,
    hunter,
  );
  const upgrades = computeProfileUpgradeImpacts(INSTITUTION_SCHOLARSHIPS, hunter).slice(0, 3);

  const filename = "uniatlas-action-brief.md";
  const mdLines: string[] = [
    `# UniAtlas Personalized Study-Abroad Action Brief`,
    ``,
    `> 100% Independent Planner — Verified tuition schedules, scholarships, and .gov work/visa rules. Zero assumed bank loans.`,
    ``,
    `## 1. Student Profile`,
    `- **Major:** ${profile.major}`,
    `- **Family Budget:** ${fmtCopilotMoney(profile.annualFamilyContribution, currency, lang)}/yr`,
    `- **Expected Starting Salary:** ${fmtCopilotMoney(profile.expectedStartingSalary, currency, lang)}/yr`,
    `- **Academic & Language:** GPA ${hunter.gpaScale4.toFixed(2)}/4.0 · IELTS ${hunter.ieltsScore.toFixed(1)} · Stage: ${hunter.studentStage ?? "incoming"}`,
    ``,
    `## 2. Shortlisted Universities & Legal / Visa Summary`,
    `| University | Country | Published Tuition | Potential Net Tuition | Funding Gap | Y1 Visa PoF | Legal Work Cap | Post-Study Visa |`,
    `| --- | --- | --- | --- | --- | --- | --- | --- |`,
  ];

  const visaItems: string[] = [];
  const scholarshipItems: string[] = [];

  for (const col of matrix.columns) {
    const law = col.policy.studentWorkLaw;
    const psw = col.policy.postStudyWork;
    const wage = resolveStatutoryMinWage(col.region, col.result.cityOrProvince);
    const workText =
      law.termMaxHoursPerWeek === 0
        ? "0h/wk (prohibited)"
        : law.termMaxHoursPerWeek === null
          ? "No visa cap"
          : `${getEffectiveTermHourCap(col.region)}h/wk`;
    const pofText =
      col.result.visaPof.status === "domestic_no_visa"
        ? "Domestic (No foreign PoF)"
        : `${fmtCopilotMoney(col.result.visaPof.totalRequiredYear1Usd, currency, lang)} (${col.result.visaPof.status})`;

    mdLines.push(
      `| ${col.option.name} | ${col.policy.countryName} | ${fmtCopilotMoney(col.totalPublishedTuitionUsd, currency, lang)} | ${fmtCopilotMoney(col.potentialNetTuitionUsd, currency, lang)} | ${fmtCopilotMoney(col.result.totalFundingGapUsd, currency, lang)} | ${pofText} | ${workText} | ${psw.postStudyDuration} |`,
    );

    addVerifiedCitation(
      citations,
      seenUrls,
      `${col.institution?.shortName ?? col.option.name}`,
      col.result.officialSourceUrl,
    );
    addVerifiedCitation(
      citations,
      seenUrls,
      `${col.policy.countryName} (.gov PoF)`,
      col.policy.proofOfFunds.pofUrl,
    );

    visaItems.push(
      `${col.option.name} (${col.policy.countryName}): ${pofText}; Work cap ${workText}${law.waitingPeriodMonths > 0 ? ` (${law.waitingPeriodMonths}m wait)` : ""}; Min wage ${wage.hasStatutoryMinWage && wage.hourlyLocal ? `${wage.currency} ${wage.hourlyLocal}/hr` : "None statutory"}.`,
    );
    if (col.bestEligible) {
      const s = col.bestEligible.scholarship;
      scholarshipItems.push(
        `[Eligible] ${col.option.name} — ${s.name} (${s.tuitionPercentWaiver > 0 ? `${s.tuitionPercentWaiver}%` : fmtCopilotMoney(s.annualFixedUsd, currency, lang)}) · Deadline: ${s.deadlineWindow}`,
      );
      addVerifiedCitation(citations, seenUrls, s.name, s.officialUrl);
    } else if (col.closestStretch) {
      const s = col.closestStretch.scholarship;
      scholarshipItems.push(
        `[Stretch] ${col.option.name} — ${s.name}: ${col.closestStretch.blockingReasons[0] ?? "Check requirements"} · Deadline: ${s.deadlineWindow}`,
      );
      addVerifiedCitation(citations, seenUrls, s.name, s.officialUrl);
    }
  }

  const upgradeItems = upgrades.map(
    (u) =>
      `${u.id === "gpa_plus" ? `Raise GPA -> ${u.targetValue}` : u.id === "ielts_plus" ? `Boost IELTS -> ${u.targetValue}` : u.id === "research" ? "Add Olympiad / Research project" : "Build Leadership & Essays"} (+${u.unlockedCount} scholarships unlocked)`,
  );

  mdLines.push(
    ``,
    `## 3. Scholarship Deadlines & Targets`,
    ...(scholarshipItems.length > 0 ? scholarshipItems.map((x) => `- [ ] ${x}`) : [`- [ ] Explore verified scholarships in UniAtlas Scholarship Hub`]),
    ``,
    `## 4. Highest-ROI Profile Upgrades`,
    ...(upgradeItems.length > 0 ? upgradeItems.map((x) => `- [ ] ${x}`) : [`- [ ] Profile clears all single-step upgrade cutoffs`]),
    ``,
    `## 5. Official Visa PoF & Work-Law Checklist (.gov)`,
    ...visaItems.map((x) => `- [ ] ${x}`),
    ``,
    `## 6. Official Sources`,
    ...citations.map((c) => `- [${c.label}](${c.url})`),
  );

  const markdownContent = mdLines.join("\n");

  const sections = [
    {
      heading: lang === "vi" ? "Học bổng & Hạn nộp" : "Scholarship Targets & Deadlines",
      items: scholarshipItems.slice(0, 4),
    },
    {
      heading: lang === "vi" ? "CMTC Visa & Luật làm thêm (.gov)" : "Visa Proof-of-Funds & Work Laws (.gov)",
      items: visaItems.slice(0, 4),
    },
    {
      heading: lang === "vi" ? "Ưu tiên nâng cấp hồ sơ" : "Top Profile Upgrade Actions",
      items: upgradeItems.slice(0, 3),
    },
  ].filter((sec) => sec.items.length > 0);

  const card: CopilotCard = {
    type: "checklist_export_card",
    title:
      lang === "vi"
        ? `Checklist Tuyển sinh, Học bổng & Visa (${matrix.columns.length} trường)`
        : `Personalized Admissions, Scholarship & Visa Brief (${matrix.columns.length} Schools)`,
    filename,
    markdownContent,
    sections,
  };

  const reply =
    lang === "vi"
      ? `Đã tổng hợp Checklist cá nhân hóa cho ${matrix.columns.length} trường (ngành ${profile.major}, ngân sách ${fmtCopilotMoney(profile.annualFamilyContribution, currency, lang)}/năm) kèm nguồn .gov chính thức. Bạn có thể tải ngay file Markdown bên dưới.`
      : `Compiled your personalized action brief for ${matrix.columns.length} school(s) (${profile.major}, ${fmtCopilotMoney(profile.annualFamilyContribution, currency, lang)}/yr budget) with verified .gov citations. Download the full Markdown checklist below.`;

  const actions: ChatAction[] = [
    {
      type: "export_markdown",
      label: lang === "vi" ? "Tải báo cáo Markdown (.md)" : "Download Action Brief (.md)",
      filename,
      content: markdownContent,
    },
    {
      type: "navigate",
      label: lang === "vi" ? "Mở trung tâm Học bổng" : "Open Scholarship Hub",
      page: "scholarships",
    },
  ];

  const followUpChips: CopilotFollowUpChip[] = [
    {
      label: lang === "vi" ? "Chạy kiểm thử What-If" : "Run What-If stress test",
      message: lang === "vi" ? "Nếu rớt 2 môn thì chi phí tăng bao nhiêu?" : "What if I fail 2 courses?",
      workflowId: "what_if_runner",
    },
  ];

  return {
    reply,
    cards: [card],
    actions,
    citations,
    followUpChips,
    factsJson: {
      workflow: "checklist_brief",
      schoolCount: matrix.columns.length,
      major: profile.major,
      filename,
      majorLabels: MAJOR_FIELD_LABELS,
    },
  };
}
