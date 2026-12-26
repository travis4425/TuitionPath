import { VERIFIED_INSTITUTIONS } from "../core/institutions.js";
import type {
  ChatAction,
  CollegeOption,
  ContinentCode,
  CopilotCard,
  CopilotFollowUpChip,
  CopilotWorkflowId,
  CopilotWorkflowSlots,
  CopilotWorkflowState,
  DisplayCurrency,
  InstitutionBenchmark,
  MajorField,
  RegionCode,
  StudentHunterProfile,
  StudentProfile,
  WhatIfParams,
} from "../core/types.js";
import { CHAT_PHRASES, getServerRegionName, type ReplyLang } from "./chat-i18n.js";
import {
  buildBalancedPortfolioTool,
  buildChecklistBriefTool,
  fmtCopilotMoney,
  inferMajorFieldFromProfile,
  resolveWorkingOptions,
  runDeepCompareTool,
  runGapCoachTool,
  runWhatIfTool,
  type CopilotCitation,
} from "./copilot-tools.js";

export interface WorkflowTurnInput {
  message: string;
  workflowId?: CopilotWorkflowId;
  workflowState?: CopilotWorkflowState;
  detectedCountries: RegionCode[];
  detectedContinents: ContinentCode[];
  detectedMajor: MajorField | null;
  detectedBudgetUsd: number | null;
  mentionedInstitutions: InstitutionBenchmark[];
  selectedInstitutionIds?: string[];
  clientOptions?: CollegeOption[];
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  whatIf: WhatIfParams;
  currency: DisplayCurrency;
  lang: ReplyLang;
}

export interface WorkflowTurnResult {
  handled: boolean;
  reply: string;
  cards: CopilotCard[];
  actions: ChatAction[];
  citations: CopilotCitation[];
  followUpChips: CopilotFollowUpChip[];
  workflowState: CopilotWorkflowState | null;
  factsJson: Record<string, unknown>;
}

const NOT_HANDLED: WorkflowTurnResult = {
  handled: false,
  reply: "",
  cards: [],
  actions: [],
  citations: [],
  followUpChips: [],
  workflowState: null,
  factsJson: {},
};

export function detectWorkflowIntentFromMessage(message: string): CopilotWorkflowId | null {
  const lower = message.toLowerCase();

  // Portfolio builder cues
  if (
    /(?:portfolio|shortlist|5[- ]?school|dream.*target.*safety|danh mục 5 trường|xây.*danh mục|gợi ý.*5 trường|build.*list|recommend.*5.*schools|chọn giúp.*trường)/i.test(
      lower,
    )
  ) {
    return "portfolio_builder";
  }

  // What-if runner cues
  if (
    /(?:what[- ]?if|nếu.*(?:rớt|trượt|học lại|mất học bổng|làm thêm|tăng ielts|tăng gpa|không tính sinh hoạt|bỏ sinh hoạt|ap credit|chuyển tín chỉ)|if i (?:fail|retake|lose merit|work|boost|raise|get ielts|bring ap)|stress[- ]?test|kiểm thử|without living cost|exclude living cost|không tính sinh hoạt phí)/i.test(
      lower,
    )
  ) {
    return "what_if_runner";
  }

  // Gap coach cues
  if (
    /(?:gap coach|upgrade.*profile|nâng cấp hồ sơ|cải thiện hồ sơ học bổng|lộ trình.*học bổng|unlock.*scholarship|mở khóa.*học bổng|boost.*gpa|boost.*ielts.*scholarship|roi.*upgrade)/i.test(
      lower,
    )
  ) {
    return "gap_coach";
  }

  // Checklist / export brief cues
  if (
    /(?:checklist|action brief|export.*brief|export.*markdown|xuất.*báo cáo|xuất.*markdown|tải.*kế hoạch|kế hoạch hành động|roadmap.*\.md|download.*brief)/i.test(
      lower,
    )
  ) {
    return "checklist_brief";
  }

  // Deep compare cues (explicit deep compare or visa/work-law trade-off compare)
  if (
    /(?:deep compare|so sánh sâu|trade[- ]?off|visa.*work.*compare|so sánh.*(?:visa|làm thêm|bond|ràng buộc))/i.test(
      lower,
    )
  ) {
    return "deep_compare";
  }

  return null;
}

interface ParsedWhatIfRequest {
  whatIfPatch: Partial<WhatIfParams>;
  hunterPatch: Partial<StudentHunterProfile>;
  label: string;
  hasAnyDelta: boolean;
}

export function parseWhatIfFromMessage(
  message: string,
  hunter: StudentHunterProfile,
  lang: ReplyLang,
): ParsedWhatIfRequest {
  const lower = message.toLowerCase();
  const whatIfPatch: Partial<WhatIfParams> = {};
  const hunterPatch: Partial<StudentHunterProfile> = {};
  const labelParts: string[] = [];

  // 1. Failed / retaken courses or credits
  const failCourses = lower.match(/(?:fail|retake|rớt|trượt|học lại)\s*(\d+)\s*(?:course|class|môn)/i);
  const failCredits = lower.match(/(?:fail|retake|rớt|trượt|học lại)\s*(\d+)\s*(?:cr|credit|tín chỉ)/i);
  if (failCredits) {
    const cr = Math.max(1, Math.min(30, Number(failCredits[1])));
    whatIfPatch.failedOrRetakenCreditsOverride = cr;
    labelParts.push(lang === "vi" ? `Học lại ${cr} tín chỉ` : `Retake ${cr} credits`);
  } else if (failCourses) {
    const courses = Math.max(1, Math.min(10, Number(failCourses[1])));
    const cr = courses * 3;
    whatIfPatch.failedOrRetakenCreditsOverride = cr;
    labelParts.push(
      lang === "vi" ? `Rớt ${courses} môn (+${cr} TC)` : `Fail ${courses} courses (+${cr} cr)`,
    );
  } else if (/(?:fail|retake|rớt môn|học lại)/i.test(lower)) {
    whatIfPatch.failedOrRetakenCreditsOverride = 6;
    labelParts.push(lang === "vi" ? "Rớt 2 môn (+6 TC)" : "Fail 2 courses (+6 cr)");
  }

  // 2. Lose merit after Year 1
  if (/(?:lose merit|mất học bổng|drop scholarship|mất merit)/i.test(lower)) {
    whatIfPatch.loseMeritAfterYear1 = true;
    labelParts.push(lang === "vi" ? "Mất học bổng sau Năm 1" : "Lose merit after Year 1");
  }

  // 3. Exclude / include living costs
  if (/(?:without living|exclude living|tuition only|không tính sinh hoạt|bỏ sinh hoạt|chỉ tính học phí)/i.test(lower)) {
    whatIfPatch.includeLivingCosts = false;
    labelParts.push(lang === "vi" ? "Chỉ tính học phí (tắt sinh hoạt phí)" : "Tuition only (exclude living costs)");
  } else if (/(?:include living|with living|tính cả sinh hoạt|bật sinh hoạt)/i.test(lower)) {
    whatIfPatch.includeLivingCosts = true;
    labelParts.push(lang === "vi" ? "Tính cả sinh hoạt phí" : "Include living costs");
  }

  // 4. Work hours override
  const workHrs = lower.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours|giờ)\s*(?:\/|\s*per\s*|\s*mỗi\s*)?(?:w|wk|week|tuần)/i);
  if (workHrs) {
    const hrs = Math.max(0, Math.min(40, Math.round(Number(workHrs[1]))));
    whatIfPatch.workHoursPerWeekOverride = hrs;
    labelParts.push(
      lang === "vi" ? `Làm thêm ${hrs} giờ/tuần (kẹp theo luật)` : `Work ${hrs} hrs/wk (legal cap checked)`,
    );
  }

  // 5. AP / Transfer credits
  const apMatch = lower.match(/(\d+)\s*(?:ap|ib|transfer)\s*(?:cr|credit|credits|tín chỉ)?/i);
  if (apMatch) {
    const cr = Math.max(0, Math.min(60, Number(apMatch[1])));
    whatIfPatch.apOrTransferCreditsOverride = cr;
    labelParts.push(lang === "vi" ? `Chuyển ${cr} tín chỉ AP/IB` : `Transfer ${cr} AP/IB credits`);
  }

  // 6. IELTS boost
  const ieltsMatch = lower.match(/ielts\s*(?:to|->|=|lên)?\s*(\d(?:\.\d)?)/i);
  if (ieltsMatch) {
    const target = Math.max(4, Math.min(9, Number(ieltsMatch[1])));
    hunterPatch.ieltsScore = target;
    labelParts.push(`IELTS -> ${target.toFixed(1)}`);
  } else if (/(?:boost|raise|tăng)\s*ielts/i.test(lower)) {
    const target = Math.min(9, Math.round((hunter.ieltsScore + 0.5) * 10) / 10);
    hunterPatch.ieltsScore = target;
    labelParts.push(`IELTS -> ${target.toFixed(1)}`);
  }

  // 7. GPA boost
  const gpaMatch = lower.match(/gpa\s*(?:to|->|=|lên)?\s*(\d(?:\.\d{1,2})?)/i);
  if (gpaMatch) {
    const target = Math.max(0, Math.min(4, Number(gpaMatch[1])));
    hunterPatch.gpaScale4 = target;
    labelParts.push(`GPA -> ${target.toFixed(2)}`);
  } else if (/(?:boost|raise|tăng)\s*gpa/i.test(lower)) {
    const target = Math.min(4, Math.round((hunter.gpaScale4 + 0.2) * 100) / 100);
    hunterPatch.gpaScale4 = target;
    labelParts.push(`GPA -> ${target.toFixed(2)}`);
  }

  const hasAnyDelta =
    Object.keys(whatIfPatch).length > 0 || Object.keys(hunterPatch).length > 0;
  return {
    whatIfPatch,
    hunterPatch,
    label: labelParts.join(" + "),
    hasAnyDelta,
  };
}

function parseRiskPreference(message: string): CopilotWorkflowSlots["riskPreference"] | undefined {
  const lower = message.toLowerCase();
  if (/(?:full[- ]?ride|max.*schol|học bổng cao|săn học bổng|scholarship)/i.test(lower)) {
    return "scholarship_max";
  }
  if (/(?:lowest cost|cheapest|an toàn|chi phí thấp|rẻ nhất|low cost|safety)/i.test(lower)) {
    return "low_cost";
  }
  if (/(?:balanced|cân bằng|standard|confirm|xác nhận|use my profile|dùng hồ sơ|build now|tạo ngay)/i.test(lower)) {
    return "balanced";
  }
  return undefined;
}

function handlePortfolioBuilderTurn(input: WorkflowTurnInput): WorkflowTurnResult {
  const {
    message,
    workflowState,
    detectedCountries,
    detectedContinents,
    detectedMajor,
    detectedBudgetUsd,
    profile,
    hunter,
    currency,
    lang,
  } = input;
  const p = CHAT_PHRASES[lang];
  const prevSlots: CopilotWorkflowSlots =
    workflowState?.workflowId === "portfolio_builder" ? { ...workflowState.slots } : {};

  // Merge newly extracted slots from user message
  const slots: CopilotWorkflowSlots = { ...prevSlots };
  if (detectedMajor) slots.major = detectedMajor;
  if (detectedCountries.length > 0) slots.regions = detectedCountries;
  if (detectedContinents.length > 0) slots.continents = detectedContinents;
  if (detectedBudgetUsd !== null) slots.annualBudgetUsd = detectedBudgetUsd;
  const risk = parseRiskPreference(message);
  if (risk) slots.riskPreference = risk;

  // Check if user said "use profile budget" or "global / all regions"
  if (/(?:use.*profile|dùng ngân sách hồ sơ|my budget|ngân sách của tôi)/i.test(message)) {
    slots.annualBudgetUsd = profile.annualFamilyContribution;
  }
  if (/(?:global|any region|toàn cầu|mọi quốc gia)/i.test(message) && !slots.regions && !slots.continents) {
    slots.continents = [];
  }

  const prevStep = workflowState?.workflowId === "portfolio_builder" ? workflowState.step : 0;
  const isOneShotRichPrompt =
    prevStep === 0 &&
    Boolean(slots.major) &&
    (slots.annualBudgetUsd !== undefined ||
      (slots.regions && slots.regions.length > 0) ||
      (slots.continents && slots.continents.length > 0));

  const capturedList: Array<{ label: string; value: string }> = [];
  if (slots.major) capturedList.push({ label: lang === "vi" ? "Ngành" : "Major", value: p.majors[slots.major] });
  if (slots.regions && slots.regions.length > 0) {
    capturedList.push({
      label: lang === "vi" ? "Quốc gia" : "Region",
      value: slots.regions.map((r) => getServerRegionName(lang, r)).join(", "),
    });
  } else if (slots.continents && slots.continents.length > 0) {
    capturedList.push({
      label: lang === "vi" ? "Châu lục" : "Continent",
      value: slots.continents.map((c) => p.continents[c]).join(", "),
    });
  }
  if (slots.annualBudgetUsd !== undefined) {
    capturedList.push({
      label: lang === "vi" ? "Ngân sách/năm" : "Budget/yr",
      value: fmtCopilotMoney(slots.annualBudgetUsd, currency, lang),
    });
  }

  // STEP 1: Ask for Major & Target Region (if starting fresh without major)
  if (prevStep === 0 && !isOneShotRichPrompt && !slots.major) {
    const profileMajorField = inferMajorFieldFromProfile(profile.major);
    const nextState: CopilotWorkflowState = {
      workflowId: "portfolio_builder",
      step: 1,
      slots,
    };
    const card: CopilotCard = {
      type: "slot_picker_card",
      title: lang === "vi" ? "Xây danh mục 5 trường (Bước 1/3)" : "5-School Portfolio Builder (Step 1/3)",
      step: 1,
      totalSteps: 3,
      prompt:
        lang === "vi"
          ? "Bạn muốn chọn chuyên ngành & khu vực nào? (Chọn nhanh hoặc gõ tự do)"
          : "Which major & target region would you like to focus on? (Pick a chip or type freely)",
      capturedSlots: capturedList,
      options: [
        {
          label: `${p.majors.cs_ai} · ${p.continents.EUROPE}`,
          message: `Computer Science in Europe`,
        },
        {
          label: `${p.majors.engineering} · ${p.continents.ASIA}`,
          message: `Engineering in Asia`,
        },
        {
          label: `${p.majors.business_finance} · ${p.continents.NORTH_AMERICA}`,
          message: `Business in North America`,
        },
        {
          label: profileMajorField
            ? `${p.majors[profileMajorField]} · Global`
            : `${p.majors.cs_ai} · Global`,
          message: `${profileMajorField ? p.majors[profileMajorField] : "Computer Science"} Global`,
        },
      ],
    };
    return {
      handled: true,
      reply:
        lang === "vi"
          ? "Bước 1/3: Chọn chuyên ngành & khu vực mục tiêu để tôi lập danh mục 5 trường (1 Mơ ước · 2 Mục tiêu · 2 An toàn)."
          : "Step 1/3: Choose your major & target region so I can build a balanced 5-school portfolio (1 Dream · 2 Target · 2 Safety).",
      cards: [card],
      actions: [],
      citations: [],
      followUpChips: card.options.map((o) => ({
        label: o.label,
        message: o.message,
        workflowId: "portfolio_builder",
      })),
      workflowState: nextState,
      factsJson: { workflow: "portfolio_builder", step: 1 },
    };
  }

  // STEP 2: Ask for Annual Out-of-Pocket Budget (pre-filled from profile.annualFamilyContribution!)
  if (slots.annualBudgetUsd === undefined && prevStep < 2) {
    const profileBudgetStr = fmtCopilotMoney(profile.annualFamilyContribution, currency, lang);
    const nextState: CopilotWorkflowState = {
      workflowId: "portfolio_builder",
      step: 2,
      slots,
    };
    const card: CopilotCard = {
      type: "slot_picker_card",
      title: lang === "vi" ? "Xây danh mục 5 trường (Bước 2/3)" : "5-School Portfolio Builder (Step 2/3)",
      step: 2,
      totalSteps: 3,
      prompt:
        lang === "vi"
          ? `Ngân sách tự chi trả tối đa mỗi năm là bao nhiêu? (Hồ sơ hiện tại: ${profileBudgetStr}/năm)`
          : `What is your annual out-of-pocket family budget? (Your profile currently sets ${profileBudgetStr}/yr)`,
      capturedSlots: capturedList,
      options: [
        {
          label:
            lang === "vi"
              ? `Dùng ngân sách hồ sơ (${profileBudgetStr}/năm)`
              : `Use my profile budget (${profileBudgetStr}/yr)`,
          message: "Use my profile budget",
        },
        { label: `≤ ${fmtCopilotMoney(5_000, currency, lang)}/yr`, message: "under $5k/yr" },
        { label: `≤ ${fmtCopilotMoney(15_000, currency, lang)}/yr`, message: "under $15k/yr" },
        { label: `≤ ${fmtCopilotMoney(30_000, currency, lang)}/yr`, message: "under $30k/yr" },
      ],
    };
    return {
      handled: true,
      reply:
        lang === "vi"
          ? `Bước 2/3: Xác nhận ngân sách tự chi trả/năm (hồ sơ của bạn đang đặt ${profileBudgetStr}/năm).`
          : `Step 2/3: Confirm your annual family budget (your profile is set to ${profileBudgetStr}/yr).`,
      cards: [card],
      actions: [],
      citations: [],
      followUpChips: card.options.map((o) => ({
        label: o.label,
        message: o.message,
        workflowId: "portfolio_builder",
      })),
      workflowState: nextState,
      factsJson: { workflow: "portfolio_builder", step: 2, profileBudgetUsd: profile.annualFamilyContribution },
    };
  }

  // STEP 3: Generate Final Balanced 5-School Portfolio!
  const finalBudget = slots.annualBudgetUsd ?? profile.annualFamilyContribution;
  const finalMajor = slots.major ?? inferMajorFieldFromProfile(profile.major);
  const out = buildBalancedPortfolioTool({
    major: finalMajor,
    regions: slots.regions,
    continents: slots.continents,
    annualBudgetUsd: finalBudget,
    riskPreference: slots.riskPreference ?? "balanced",
    profile,
    hunter,
    currency,
    lang,
  });

  return {
    handled: true,
    ...out,
    workflowState: null, // Completed 3-step workflow
  };
}

export function runCopilotWorkflowTurn(input: WorkflowTurnInput): WorkflowTurnResult {
  const {
    message,
    workflowId: explicitWf,
    workflowState,
    mentionedInstitutions,
    selectedInstitutionIds,
    clientOptions,
    profile,
    hunter,
    whatIf,
    currency,
    lang,
  } = input;

  const detectedWf = detectWorkflowIntentFromMessage(message);
  // Explicit quick-bar trigger > newly detected workflow > active multi-turn workflow continuation
  const activeWf: CopilotWorkflowId | null =
    explicitWf ?? detectedWf ?? workflowState?.workflowId ?? null;

  if (!activeWf) return NOT_HANDLED;

  const fallbackMajor = input.detectedMajor ?? inferMajorFieldFromProfile(profile.major);

  // 1. Portfolio Builder (3-step guided)
  if (activeWf === "portfolio_builder") {
    return handlePortfolioBuilderTurn(input);
  }

  // 2. Scholarship Gap Coach
  if (activeWf === "gap_coach") {
    const out = runGapCoachTool({
      selectedInstitutionIds,
      hunter,
      currency,
      lang,
    });
    return {
      handled: true,
      ...out,
      workflowState: null,
    };
  }

  // 3. Deep Trade-Off Comparator
  if (activeWf === "deep_compare") {
    const workingOptions = resolveWorkingOptions(
      selectedInstitutionIds,
      clientOptions,
      mentionedInstitutions.length >= 2 ? mentionedInstitutions : undefined,
      fallbackMajor,
    );
    const out = runDeepCompareTool({
      options: workingOptions,
      profile,
      hunter,
      whatIf,
      currency,
      lang,
    });
    return {
      handled: true,
      ...out,
      workflowState: null,
    };
  }

  // 4. Conversational What-If Runner
  if (activeWf === "what_if_runner") {
    const parsed = parseWhatIfFromMessage(message, hunter, lang);
    const workingOptions = resolveWorkingOptions(
      selectedInstitutionIds,
      clientOptions,
      mentionedInstitutions.length >= 1 ? mentionedInstitutions : undefined,
      fallbackMajor,
    );

    if (!parsed.hasAnyDelta) {
      // User clicked What-If button without typing a specific override -> show quick scenario picker AND run default 2-course retake preview!
      const preview = runWhatIfTool({
        options: workingOptions,
        profile,
        hunter,
        baselineWhatIf: whatIf,
        whatIfPatch: { failedOrRetakenCreditsOverride: 6 },
        scenarioLabel: lang === "vi" ? "Rớt 2 môn (+6 TC)" : "Fail 2 courses (+6 cr)",
        currency,
        lang,
      });

      const pickerCard: CopilotCard = {
        type: "slot_picker_card",
        title: lang === "vi" ? "Chọn kịch bản kiểm thử What-If" : "Pick a What-If Stress Test",
        step: 1,
        totalSteps: 1,
        prompt:
          lang === "vi"
            ? "Chọn 1 kịch bản bên dưới (hoặc gõ tự do: 'Nếu rớt 2 môn', 'Nếu làm thêm 20h/tuần', 'Nếu IELTS lên 7.5'):"
            : "Pick a stress test below (or type freely: 'fail 2 courses', 'work 20 hrs/wk', 'boost IELTS to 7.5'):",
        capturedSlots: [],
        options: [
          {
            label: lang === "vi" ? "Rớt 2 môn (+6 tín chỉ)" : "Fail 2 courses (+6 cr)",
            message: "What if I fail 2 courses?",
          },
          {
            label: lang === "vi" ? "Mất học bổng sau Năm 1" : "Lose merit after Year 1",
            message: "What if I lose merit after Year 1?",
          },
          {
            label: lang === "vi" ? "Làm thêm 20 giờ/tuần (kẹp luật)" : "Work 20 hrs/wk (legal cap)",
            message: "What if I work 20 hours per week?",
          },
          {
            label: lang === "vi" ? "Tăng IELTS lên 7.5" : "Boost IELTS to 7.5",
            message: "What if I boost IELTS to 7.5?",
          },
        ],
      };

      return {
        handled: true,
        reply: preview.reply,
        cards: [pickerCard, ...preview.cards],
        actions: preview.actions,
        citations: preview.citations,
        followUpChips: pickerCard.options.map((o) => ({
          label: o.label,
          message: o.message,
          workflowId: "what_if_runner",
        })),
        workflowState: {
          workflowId: "what_if_runner",
          step: 1,
          slots: {},
        },
        factsJson: preview.factsJson,
      };
    }

    const out = runWhatIfTool({
      options: workingOptions,
      profile,
      hunter,
      baselineWhatIf: whatIf,
      whatIfPatch: parsed.whatIfPatch,
      hunterPatch: parsed.hunterPatch,
      scenarioLabel: parsed.label,
      currency,
      lang,
    });
    return {
      handled: true,
      ...out,
      workflowState: null,
    };
  }

  // 5. Personalized Checklist & Exportable Brief
  if (activeWf === "checklist_brief") {
    const workingOptions = resolveWorkingOptions(
      selectedInstitutionIds,
      clientOptions,
      mentionedInstitutions.length >= 1 ? mentionedInstitutions : undefined,
      fallbackMajor,
    );
    const out = buildChecklistBriefTool({
      options: workingOptions,
      profile,
      hunter,
      whatIf,
      currency,
      lang,
    });
    return {
      handled: true,
      ...out,
      workflowState: null,
    };
  }

  return NOT_HANDLED;
}

export const WORKFLOW_IDS: readonly CopilotWorkflowId[] = [
  "portfolio_builder",
  "gap_coach",
  "deep_compare",
  "what_if_runner",
  "checklist_brief",
] as const;

export function isValidWorkflowId(v: unknown): v is CopilotWorkflowId {
  return typeof v === "string" && (WORKFLOW_IDS as readonly string[]).includes(v);
}

export function getVerifiedInstitutionCount(): number {
  return VERIFIED_INSTITUTIONS.length;
}
