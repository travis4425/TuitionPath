import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  applyScholarshipToOptionWithBase,
  clearScholarshipFromOptionWithBase,
  filterScholarshipsForInstitution,
  getScholarshipType,
} from "../core/scholarship-utils";
import {
  CONTINENT_CODES,
  MAJOR_FIELD_CODES,
  REGION_LABELS,
  REGION_TO_CONTINENT,
  type AidItem,
  type AppliedKnapsackState,
  type ChatAction,
  type CollegeOption,
  type ComparisonSummary,
  type ContinentCode,
  type DisplayCurrency,
  type HuntingRoadmapStage,
  type InstitutionBenchmark,
  type InstitutionScholarship,
  type MajorField,
  type OptimizationResult,
  type RegionCode,
  type SavedPlan,
  type SimulationResult,
  type StudentHunterProfile,
  type StudentPreset,
  type StudentProfile,
  type WhatIfParams,
} from "../core/types";
import { formatLocalizedAlert } from "./alert-format";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LanguagePicker } from "./components/LanguagePicker";
import { GUIDE_DISMISSED_STORAGE_KEY, OnboardingBanner } from "./components/OnboardingBanner";
import { PrintExecutiveBrief } from "./components/PrintExecutiveBrief";
import { UniAtlasLogo } from "./components/UniAtlasLogo";
import { formatMoney } from "./format";
import { useI18nTheme, type TKey } from "./i18n";
import {
  buildShareUrl,
  loadWorkspaceFromStorage,
  parseHashState,
  saveWorkspaceToStorage,
  type AppPage,
} from "./workspace-state";

const AssistantChatbox = lazy(() =>
  import("./components/AssistantChatbox").then((m) => ({ default: m.AssistantChatbox })),
);
const ComparisonChart = lazy(() =>
  import("./components/ComparisonChart").then((m) => ({ default: m.ComparisonChart })),
);
const DegreeTimelineRibbon = lazy(() =>
  import("./components/DegreeTimelineRibbon").then((m) => ({ default: m.DegreeTimelineRibbon })),
);
const FundingGapReadinessPanel = lazy(() =>
  import("./components/FundingGapReadinessPanel").then((m) => ({
    default: m.FundingGapReadinessPanel,
  })),
);
const GradBuddySyncStrip = lazy(() =>
  import("./components/GradBuddySyncStrip").then((m) => ({ default: m.GradBuddySyncStrip })),
);
const KnapsackPanel = lazy(() =>
  import("./components/KnapsackPanel").then((m) => ({ default: m.KnapsackPanel })),
);
const LegalWorkTimelineCard = lazy(() =>
  import("./components/LegalWorkTimelineCard").then((m) => ({
    default: m.LegalWorkTimelineCard,
  })),
);
const PlaybookPanel = lazy(() =>
  import("./components/PlaybookPanel").then((m) => ({ default: m.PlaybookPanel })),
);
const ProfileEditorBar = lazy(() =>
  import("./components/ProfileEditorBar").then((m) => ({ default: m.ProfileEditorBar })),
);
const ScholarshipHubPanel = lazy(() =>
  import("./components/ScholarshipHubPanel").then((m) => ({ default: m.ScholarshipHubPanel })),
);
const WhatIfPanel = lazy(() =>
  import("./components/WhatIfPanel").then((m) => ({ default: m.WhatIfPanel })),
);

const SERIES_COLORS = ["#059669", "#1d4ed8", "#d97706", "#7c3aed", "#0f766e", "#be123c"];
const DEFAULT_MAX_WEEKLY_HOURS = 14;
const SESSION_STORAGE_KEY = "uniatlas_session_id";

function getClientSessionId(): string {
  if (typeof window === "undefined") return "server-render-session";
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) return existing;
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    const generated =
      "sess_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    window.localStorage.setItem(SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return "ephemeral_session_01";
  }
}

function planSessionHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    "X-UniAtlas-Session": getClientSessionId(),
    ...extra,
  };
}
const MAX_COMPARE_SCHOOLS = 5;
const VN_CITIES = ["ALL", "Hà Nội", "TP.HCM", "Đà Nẵng", "Huế", "Cần Thơ"] as const;

function readPageFromHash(): AppPage {
  if (typeof window === "undefined") return "tuition";
  return parseHashState(window.location.hash).page;
}

const DEFAULT_PROFILE: StudentProfile = {
  name: "Student",
  division: "College/University",
  major: "Computer Science",
  region: "VN",
  expectedStartingSalary: 12_000,
  annualFamilyContribution: 2_000,
  workHoursPerWeek: 10,
  hourlyWage: 1.0,
  weeksPerYear: 36,
  totalDegreeCredits: 128,
  apOrTransferCredits: 0,
  creditsPerSemester: 16,
  summerCreditsPerYear: 0,
  failedOrRetakenCredits: 0,
};

const DEFAULT_HUNTER: StudentHunterProfile = {
  gpaScale4: 3.5,
  ieltsScore: 6.5,
  studentStage: "incoming",
  hasResearchOrOlympiad: false,
  hasCommunityLeadership: false,
  needsFinancialAid: false,
};

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function institutionToOption(inst: InstitutionBenchmark): CollegeOption {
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

export function App() {
  const { language, localizePreset, theme, toggleTheme, currency, setCurrency, t } = useI18nTheme();
  const [page, setPage] = useState<AppPage>(() => readPageFromHash());
  const [presets, setPresets] = useState<StudentPreset[]>([]);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [viewingSharedLink, setViewingSharedLink] = useState(false);
  const [institutions, setInstitutions] = useState<InstitutionBenchmark[]>([]);
  const [scholarships, setScholarships] = useState<InstitutionScholarship[]>([]);
  const [huntingPlaybook, setHuntingPlaybook] = useState<HuntingRoadmapStage[]>([]);
  const [inlineContinent, setInlineContinent] = useState<"ALL" | ContinentCode>("ALL");
  const [inlineRegion, setInlineRegion] = useState<"ALL" | RegionCode>("ALL");
  const [inlineMajor, setInlineMajor] = useState<"ALL" | MajorField>("ALL");
  const [inlineVnCity, setInlineVnCity] = useState<(typeof VN_CITIES)[number]>("ALL");
  const [inlineQuery, setInlineQuery] = useState("");
  const [guideOpen, setGuideOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(GUIDE_DISMISSED_STORAGE_KEY) !== "1";
    } catch {
      return true;
    }
  });

  const [profile, setProfile] = useState<StudentProfile>(DEFAULT_PROFILE);
  const [hunter, setHunter] = useState<StudentHunterProfile>(DEFAULT_HUNTER);
  const [profileEditorOpen, setProfileEditorOpen] = useState(true);

  // Start with ZERO default schools — user freely chooses 1 to 5 universities.
  const [options, setOptions] = useState<CollegeOption[]>([]);
  const [customAidItems, setCustomAidItems] = useState<AidItem[]>([]);
  const [whatIf, setWhatIf] = useState<WhatIfParams>({ loseMeritAfterYear1: false });

  const [summary, setSummary] = useState<ComparisonSummary | null>(null);
  const [markdownExport, setMarkdownExport] = useState<string>("");
  const [csvExport, setCsvExport] = useState<string>("");

  const [maxWeeklyHours, setMaxWeeklyHours] = useState<number>(DEFAULT_MAX_WEEKLY_HOURS);
  const [targetOptionId, setTargetOptionId] = useState<string>("");
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);
  const [appliedKnapsack, setAppliedKnapsack] = useState<AppliedKnapsackState | null>(null);
  const [focusedScholOptionId, setFocusedScholOptionId] = useState<string | null>(null);
  const [financeMod, setFinanceMod] = useState<typeof import("../core/finance") | null>(null);

  useEffect(() => {
    if (page !== "simulator" || financeMod) return;
    let active = true;
    void import("../core/finance").then((mod) => {
      if (active) setFinanceMod(mod);
    });
    return () => {
      active = false;
    };
  }, [page, financeMod]);

  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [planTitle, setPlanTitle] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  const [loadingInit, setLoadingInit] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [optError, setOptError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const simSeqRef = useRef(0);
  const optSeqRef = useRef(0);
  const simAbortRef = useRef<AbortController | null>(null);
  const optAbortRef = useRef<AbortController | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const languageRef = useRef(language);
  languageRef.current = language;
  const tRef = useRef(t);
  tRef.current = t;
  const institutionsRef = useRef<InstitutionBenchmark[]>([]);
  institutionsRef.current = institutions;
  const optionsRef = useRef<CollegeOption[]>([]);
  optionsRef.current = options;

  const money = useCallback((v: number) => formatMoney(v, currency, language), [currency, language]);

  const navigateTo = useCallback(
    (next: AppPage, preserveShared = viewingSharedLink) => {
      setPage(next);
      if (typeof window !== "undefined") {
        const nextHash =
          preserveShared && options.length > 0
            ? buildShareUrl("", next, options)
            : `#${next}`;
        if (window.location.hash !== nextHash) {
          window.history.pushState(null, "", nextHash);
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [viewingSharedLink, options],
  );

  const exitSharedMode = useCallback(
    (targetPage: AppPage = page) => {
      if (!viewingSharedLink) return;
      setViewingSharedLink(false);
      if (typeof window !== "undefined" && window.location.hash.includes("?schools=")) {
        window.history.replaceState(null, "", `#${targetPage}`);
      }
    },
    [viewingSharedLink, page],
  );

  const showNotice = useCallback((msg: string) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onNavSync = () => {
      const parsed = parseHashState(window.location.hash);
      setPage(parsed.page);
      if (parsed.schoolIds.length > 0 && institutionsRef.current.length > 0) {
        const instById = new Map(institutionsRef.current.map((inst) => [inst.id, inst]));
        const sharedOptions = parsed.schoolIds
          .map((id) => instById.get(id))
          .filter((inst): inst is InstitutionBenchmark => Boolean(inst))
          .slice(0, MAX_COMPARE_SCHOOLS)
          .map((inst) => institutionToOption(inst));
        if (sharedOptions.length > 0) {
          setOptions(sharedOptions);
          setActivePresetId(null);
          setViewingSharedLink(true);
          showNotice(tRef.current("notice.sharedLoaded", { n: sharedOptions.length }));
        }
      }
    };
    window.addEventListener("hashchange", onNavSync);
    window.addEventListener("popstate", onNavSync);
    return () => {
      window.removeEventListener("hashchange", onNavSync);
      window.removeEventListener("popstate", onNavSync);
    };
  }, [showNotice]);

  const selectedInstitutionIds = useMemo(
    () => new Set(options.map((o) => o.institutionId ?? o.id)),
    [options],
  );

  const instContinentCounts = useMemo(() => {
    const counts: Record<ContinentCode, number> = {
      ASIA: 0,
      EUROPE: 0,
      NORTH_AMERICA: 0,
      OCEANIA: 0,
      MIDDLE_EAST_AFRICA: 0,
      SOUTH_AMERICA: 0,
    };
    for (const inst of institutions) {
      const c = REGION_TO_CONTINENT[inst.region];
      if (c) counts[c] += 1;
    }
    return counts;
  }, [institutions]);

  const availableInstRegions = useMemo(() => {
    const set = new Set<RegionCode>();
    for (const inst of institutions) {
      if (inlineContinent !== "ALL" && REGION_TO_CONTINENT[inst.region] !== inlineContinent) {
        continue;
      }
      set.add(inst.region);
    }
    return Array.from(set);
  }, [institutions, inlineContinent]);

  const filteredInlineInstitutions = useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    return institutions.filter((inst) => {
      if (inlineContinent !== "ALL" && REGION_TO_CONTINENT[inst.region] !== inlineContinent) {
        return false;
      }
      if (inlineRegion !== "ALL" && inst.region !== inlineRegion) return false;
      if (inlineMajor !== "ALL" && !(inst.majors && inst.majors.includes(inlineMajor))) {
        return false;
      }
      if (inlineRegion === "VN" && inlineVnCity !== "ALL" && inst.cityOrProvince !== inlineVnCity) {
        return false;
      }
      if (!q) return true;
      const cont = REGION_TO_CONTINENT[inst.region];
      return (
        inst.name.toLowerCase().includes(q) ||
        inst.cityOrProvince.toLowerCase().includes(q) ||
        REGION_LABELS[inst.region].toLowerCase().includes(q) ||
        t(`region.${inst.region}` as TKey).toLowerCase().includes(q) ||
        (cont ? t(`continent.${cont}` as TKey).toLowerCase().includes(q) : false) ||
        (inst.majors ?? []).some((m) => t(`major.${m}` as TKey).toLowerCase().includes(q))
      );
    });
  }, [institutions, inlineContinent, inlineRegion, inlineMajor, inlineVnCity, inlineQuery, t]);

  const colorByOptionId = useMemo(() => {
    const map: Record<string, string> = {};
    options.forEach((opt, idx) => {
      map[opt.id] = SERIES_COLORS[idx % SERIES_COLORS.length];
    });
    return map;
  }, [options]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      simAbortRef.current?.abort();
      optAbortRef.current?.abort();
    };
  }, []);

  const runSimulation = useCallback(
    async (
      nextProfile: StudentProfile,
      nextOptions: CollegeOption[],
      nextWhatIf: WhatIfParams,
      nextCurrency: DisplayCurrency,
    ) => {
      simAbortRef.current?.abort();
      const seq = ++simSeqRef.current;
      if (nextOptions.length === 0) {
        simAbortRef.current = null;
        setSummary(null);
        setMarkdownExport("");
        setCsvExport("");
        setSimError(null);
        setSimulating(false);
        return;
      }
      const controller = new AbortController();
      simAbortRef.current = controller;
      setSimulating(true);
      try {
        const res = await fetch("/api/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            profile: nextProfile,
            options: nextOptions,
            whatIf: nextWhatIf,
            currency: nextCurrency,
          }),
        });
        const data = (await res.json()) as {
          summary?: ComparisonSummary;
          markdown?: string;
          csv?: string;
          error?: string;
        };
        if (seq !== simSeqRef.current || controller.signal.aborted) return;
        if (!res.ok || !data.summary) {
          throw new Error(data.error ?? "Simulation failed.");
        }
        setSummary(data.summary);
        setMarkdownExport(data.markdown ?? "");
        setCsvExport(data.csv ?? "");
        setSimError(null);
      } catch (err) {
        if (
          seq !== simSeqRef.current ||
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setSimError(err instanceof Error ? err.message : "Could not calculate scenarios.");
      } finally {
        if (seq === simSeqRef.current) setSimulating(false);
      }
    },
    [],
  );

  const runOptimize = useCallback(
    async (items: AidItem[], hours: number, targetGapUsd: number) => {
      optAbortRef.current?.abort();
      const seq = ++optSeqRef.current;
      if (items.length === 0) {
        optAbortRef.current = null;
        setOptimization(null);
        setOptError(null);
        setOptimizing(false);
        return;
      }
      const controller = new AbortController();
      optAbortRef.current = controller;
      setOptimizing(true);
      try {
        const res = await fetch("/api/optimize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ items, maxWeeklyHours: hours, targetGapUsd }),
        });
        const data = (await res.json()) as OptimizationResult & { error?: string };
        if (seq !== optSeqRef.current || controller.signal.aborted) return;
        if (!res.ok) {
          throw new Error(data.error ?? "Optimization failed.");
        }
        setOptimization(data);
        setOptError(null);
      } catch (err) {
        if (
          seq !== optSeqRef.current ||
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setOptError(err instanceof Error ? err.message : "Could not run knapsack optimizer.");
      } finally {
        if (seq === optSeqRef.current) setOptimizing(false);
      }
    },
    [],
  );

  const refreshSavedPlans = useCallback(async () => {
    try {
      const res = await fetch("/api/plans", { headers: planSessionHeaders() });
      if (!res.ok) return;
      const data = (await res.json()) as { plans: SavedPlan[] };
      setSavedPlans(data.plans ?? []);
    } catch {
      // Keep UI usable
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const [presetsRes, instRes, scholRes, plansRes] = await Promise.all([
          fetch("/api/presets"),
          fetch("/api/institutions"),
          fetch("/api/scholarships"),
          fetch("/api/plans", { headers: planSessionHeaders() }),
        ]);
        const presetsData = presetsRes.ok
          ? ((await presetsRes.json()) as { presets: StudentPreset[] })
          : { presets: [] };
        const instData = instRes.ok
          ? ((await instRes.json()) as { institutions: InstitutionBenchmark[] })
          : { institutions: [] };
        const scholData = scholRes.ok
          ? ((await scholRes.json()) as {
              scholarships: InstitutionScholarship[];
              huntingPlaybook: HuntingRoadmapStage[];
            })
          : { scholarships: [], huntingPlaybook: [] };
        const plansData = plansRes.ok
          ? ((await plansRes.json()) as { plans: SavedPlan[] })
          : { plans: [] };

        if (!active) return;
        setPresets(presetsData.presets);
        setInstitutions(instData.institutions);
        setScholarships(scholData.scholarships);
        setHuntingPlaybook(scholData.huntingPlaybook);
        setSavedPlans(plansData.plans);

        const hashState =
          typeof window !== "undefined"
            ? parseHashState(window.location.hash)
            : { page: "tuition" as AppPage, schoolIds: [] };

        if (hashState.schoolIds.length > 0) {
          const instById = new Map(instData.institutions.map((inst) => [inst.id, inst]));
          const sharedOptions = hashState.schoolIds
            .map((id) => instById.get(id))
            .filter((inst): inst is InstitutionBenchmark => Boolean(inst))
            .slice(0, MAX_COMPARE_SCHOOLS)
            .map((inst) => institutionToOption(inst));

          if (sharedOptions.length > 0) {
            setOptions(sharedOptions);
            setActivePresetId(null);
            setViewingSharedLink(true);
            showNotice(tRef.current("notice.sharedLoaded", { n: sharedOptions.length }));
            return;
          }
        }

        const restored = loadWorkspaceFromStorage({
          profile: DEFAULT_PROFILE,
          hunter: DEFAULT_HUNTER,
        });
        if (restored) {
          setProfile(restored.profile);
          setHunter(restored.hunter);
          setOptions(restored.options);
          setWhatIf(restored.whatIf);
          setActivePresetId(restored.activePresetId ?? null);
          setAppliedKnapsack(restored.appliedKnapsack ?? null);
          if (restored.aidCatalog && restored.aidCatalog.length > 0) {
            setCustomAidItems(
              restored.aidCatalog.filter((item) => item.sourceKind === "user_custom"),
            );
          }
        }
      } catch (err) {
        if (!active) return;
        setActionError(err instanceof Error ? err.message : "Failed to initialize dashboard.");
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, [showNotice]);

  useEffect(() => {
    if (appliedKnapsack && !options.some((o) => o.id === appliedKnapsack.targetOptionId)) {
      setAppliedKnapsack(null);
    }
  }, [appliedKnapsack, options]);

  useEffect(() => {
    if (loadingInit || viewingSharedLink) return;
    const timer = window.setTimeout(() => {
      saveWorkspaceToStorage({
        profile,
        hunter,
        options,
        whatIf,
        aidCatalog: customAidItems,
        activePresetId,
        appliedKnapsack,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    loadingInit,
    viewingSharedLink,
    profile,
    hunter,
    options,
    whatIf,
    customAidItems,
    activePresetId,
    appliedKnapsack,
  ]);

  useEffect(() => {
    if (options.length === 0) {
      simAbortRef.current?.abort();
      simSeqRef.current += 1;
      setSummary(null);
      setMarkdownExport("");
      setCsvExport("");
      setSimError(null);
      setSimulating(false);
      return;
    }
    const timer = window.setTimeout(() => {
      runSimulation(profile, options, whatIf, currency);
    }, 180);
    return () => {
      window.clearTimeout(timer);
      simAbortRef.current?.abort();
    };
  }, [profile, options, whatIf, currency, runSimulation]);

  const activeTargetResult: SimulationResult | undefined = useMemo(() => {
    if (!summary) return undefined;
    return (
      summary.results.find((r) => r.optionId === targetOptionId) ??
      summary.results.find((r) => r.optionId === summary.lowestDebtOptionId) ??
      summary.results[0]
    );
  }, [summary, targetOptionId]);

  const hasSummary = summary !== null;
  const activeTargetGapUsd = useMemo(() => {
    if (!activeTargetResult) return 0;
    return Math.round(activeTargetResult.annualFundingGapUsd);
  }, [activeTargetResult]);

  const effectiveAidCatalog = useMemo(() => {
    const targetId = activeTargetResult?.optionId ?? targetOptionId;
    const targetOpt = options.find((o) => o.id === targetId) ?? options[0];
    if (!targetOpt || !financeMod) return customAidItems;
    const verified = financeMod.buildVerifiedAidCatalog(targetOpt, scholarships, profile);
    return [...verified, ...customAidItems];
  }, [activeTargetResult, targetOptionId, options, scholarships, profile, customAidItems, financeMod]);

  useEffect(() => {
    if (!hasSummary) {
      optAbortRef.current?.abort();
      setOptimization(null);
      return;
    }
    const timer = window.setTimeout(() => {
      runOptimize(effectiveAidCatalog, maxWeeklyHours, activeTargetGapUsd);
    }, 180);
    return () => {
      window.clearTimeout(timer);
      optAbortRef.current?.abort();
    };
  }, [hasSummary, effectiveAidCatalog, maxWeeklyHours, activeTargetGapUsd, runOptimize]);

  const baselineInflationPercent = useMemo(() => {
    if (options.length === 0) return 3.0;
    const avg = options.reduce((acc, o) => acc + o.tuitionInflationPercent, 0) / options.length;
    return Math.round(avg * 2) / 2;
  }, [options]);

  const hasActiveOverrides = useMemo(() => {
    return (
      Boolean(whatIf.loseMeritAfterYear1) ||
      whatIf.includeLivingCosts === false ||
      whatIf.workHoursPerWeekOverride !== undefined ||
      whatIf.tuitionInflationPercentOverride !== undefined ||
      whatIf.creditsPerSemesterOverride !== undefined ||
      whatIf.apOrTransferCreditsOverride !== undefined ||
      whatIf.summerCreditsPerYearOverride !== undefined ||
      whatIf.failedOrRetakenCreditsOverride !== undefined
    );
  }, [whatIf]);

  const tuitionStats = useMemo(() => {
    if (!summary || summary.results.length === 0) return null;
    const totals = summary.results.map((r) => ({
      res: r,
      totalTuition: r.years.reduce((sum, y) => sum + y.tuition, 0),
    }));
    const sorted = [...totals].sort((a, b) => a.totalTuition - b.totalTuition);
    return {
      lowest: sorted[0],
      highest: sorted[sorted.length - 1],
    };
  }, [summary]);

  const lowestDebtResult = summary?.results.find((r) => r.optionId === summary.lowestDebtOptionId);
  const bestEconomicResult = summary?.results.find((r) => r.optionId === summary.bestEconomicOptionId);
  const fastestGradResult = summary?.results.find((r) => r.optionId === summary.fastestGradOptionId);

  const handleSaveSharedToWorkspace = () => {
    setViewingSharedLink(false);
    saveWorkspaceToStorage({
      profile,
      hunter,
      options,
      whatIf,
      aidCatalog: customAidItems,
      activePresetId,
      appliedKnapsack,
    });
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${page}`);
    }
    showNotice(t("notice.sharedSaved"));
  };

  const handleRestoreSavedWorkspace = () => {
    const restored = loadWorkspaceFromStorage({
      profile: DEFAULT_PROFILE,
      hunter: DEFAULT_HUNTER,
    });
    if (restored) {
      setProfile(restored.profile);
      setHunter(restored.hunter);
      setOptions(restored.options);
      setWhatIf(restored.whatIf);
      setActivePresetId(restored.activePresetId ?? null);
      setAppliedKnapsack(restored.appliedKnapsack ?? null);
      if (restored.aidCatalog && restored.aidCatalog.length > 0) {
        setCustomAidItems(restored.aidCatalog.filter((i) => i.sourceKind === "user_custom"));
      }
    } else {
      setProfile(DEFAULT_PROFILE);
      setHunter(DEFAULT_HUNTER);
      setOptions([]);
      setWhatIf({ loseMeritAfterYear1: false });
      setActivePresetId(null);
      setAppliedKnapsack(null);
    }
    setViewingSharedLink(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${page}`);
    }
    showNotice(t("notice.workspaceRestored"));
  };

  const handleLoadPreset = (preset: StudentPreset) => {
    const localized = localizePreset(preset);
    simSeqRef.current += 1;
    optSeqRef.current += 1;
    setProfile(structuredClone(preset.profile));
    setOptions(structuredClone(preset.options.slice(0, MAX_COMPARE_SCHOOLS)));
    setCustomAidItems([]);
    setWhatIf({ loseMeritAfterYear1: false });
    setActivePresetId(preset.id);
    setAppliedKnapsack(null);
    setFocusedScholOptionId(null);
    setTargetOptionId("");
    exitSharedMode();
    setSimError(null);
    setOptError(null);
    setActionError(null);
    showNotice(t("notice.presetLoaded", { name: localized.label }));
  };

  const handleShareLink = async () => {
    if (typeof window === "undefined" || options.length === 0) return;
    const shareUrl = buildShareUrl(window.location.href, page, options);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement("textarea");
        ta.value = shareUrl;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showNotice(t("notice.linkCopied"));
    } catch {
      window.history.replaceState(null, "", shareUrl);
      showNotice(t("notice.linkCopied"));
    }
  };

  const handleToggleInstitution = (inst: InstitutionBenchmark) => {
    const existing = options.find((o) => (o.institutionId ?? o.id) === inst.id);
    if (existing) {
      setOptions((prev) => prev.filter((o) => (o.institutionId ?? o.id) !== inst.id));
      if (appliedKnapsack?.targetOptionId === existing.id) {
        setAppliedKnapsack(null);
      }
      setActivePresetId(null);
      exitSharedMode();
      showNotice(t("notice.removedCompare", { school: inst.shortName }));
      return;
    }
    if (options.length >= MAX_COMPARE_SCHOOLS) {
      showNotice(t("notice.maxCompare"));
      return;
    }
    setOptions((prev) => [...prev, institutionToOption(inst)]);
    setActivePresetId(null);
    exitSharedMode();
    showNotice(t("notice.addedCompare", { school: inst.shortName, n: options.length + 1 }));
  };

  const handleRemoveOption = (optionId: string, name: string) => {
    setOptions((prev) => prev.filter((o) => o.id !== optionId));
    if (appliedKnapsack?.targetOptionId === optionId) {
      setAppliedKnapsack(null);
    }
    setActivePresetId(null);
    exitSharedMode();
    showNotice(t("notice.removedCompare", { school: name }));
  };

  const handleClearAllCompare = () => {
    setOptions([]);
    setActivePresetId(null);
    setAppliedKnapsack(null);
    setFocusedScholOptionId(null);
    exitSharedMode();
    showNotice(t("notice.clearedCompare"));
  };

  const findBaseInstitution = useCallback(
    (institutionId?: string) =>
      institutionId ? institutions.find((i) => i.id === institutionId) : undefined,
    [institutions],
  );

  const handleApplyScholarship = (optionId: string, scholarship: InstitutionScholarship) => {
    setOptions((prev) =>
      prev.map((opt) =>
        opt.id === optionId
          ? applyScholarshipToOptionWithBase(opt, scholarship, findBaseInstitution(opt.institutionId))
          : opt,
      ),
    );
    exitSharedMode();
    showNotice(t("notice.applied", { name: scholarship.name }));
  };

  const handleClearScholarship = (optionId: string) => {
    setOptions((prev) =>
      prev.map((opt) =>
        opt.id === optionId
          ? clearScholarshipFromOptionWithBase(opt, findBaseInstitution(opt.institutionId))
          : opt,
      ),
    );
    exitSharedMode();
    showNotice(t("notice.cleared"));
  };

  const handleAddOrApplyScholarship = (
    slotIndex: number,
    institution: InstitutionBenchmark,
    scholarship: InstitutionScholarship,
  ) => {
    exitSharedMode();
    const existingIdx = options.findIndex((o) => (o.institutionId ?? o.id) === institution.id);
    if (existingIdx >= 0) {
      setOptions((prev) =>
        prev.map((opt, idx) =>
          idx === existingIdx
            ? applyScholarshipToOptionWithBase(opt, scholarship, institution)
            : opt,
        ),
      );
      showNotice(t("notice.applied", { name: scholarship.name }));
      return;
    }
    if (options.length < MAX_COMPARE_SCHOOLS) {
      const nextOpt = applyScholarshipToOptionWithBase(
        institutionToOption(institution),
        scholarship,
        institution,
      );
      setOptions((prev) => [...prev, nextOpt]);
      showNotice(
        t("notice.loadedWith", {
          school: institution.shortName,
          schol: scholarship.name,
          n: options.length + 1,
        }),
      );
      return;
    }
    const safeSlot = Math.max(0, Math.min(options.length - 1, slotIndex));
    setOptions((prev) =>
      prev.map((opt, idx) =>
        idx === safeSlot
          ? applyScholarshipToOptionWithBase(
              institutionToOption(institution),
              scholarship,
              institution,
            )
          : opt,
      ),
    );
    showNotice(
      t("notice.loadedWith", {
        school: institution.shortName,
        schol: scholarship.name,
        n: safeSlot + 1,
      }),
    );
  };

  const handleJumpToScholarships = (optionId: string) => {
    setFocusedScholOptionId(optionId);
    navigateTo("scholarships");
  };

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (options.length === 0) return;
    const trimmed = planTitle.trim();
    if (!trimmed) {
      setActionError(t("error.titleRequired"));
      return;
    }
    setSavingPlan(true);
    setActionError(null);
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: planSessionHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ title: trimmed, profile, options, whatIf }),
      });
      const data = (await res.json()) as { plan?: SavedPlan; error?: string };
      if (!res.ok || !data.plan) {
        throw new Error(data.error ?? t("error.save"));
      }
      setSavedPlans((prev) => [data.plan!, ...prev]);
      setPlanTitle("");
      setShowSaveForm(false);
      showNotice(t("notice.saved", { title: data.plan.title }));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("error.save"));
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = async (plan: SavedPlan) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/plans/${encodeURIComponent(plan.id)}`, {
        method: "DELETE",
        headers: planSessionHeaders(),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? t("error.delete"));
      }
      setSavedPlans((prev) => prev.filter((p) => p.id !== plan.id));
      showNotice(t("notice.deleted", { title: plan.title }));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t("error.delete"));
    }
  };

  const handleLoadPlan = (plan: SavedPlan) => {
    simSeqRef.current += 1;
    optSeqRef.current += 1;
    setProfile(structuredClone(plan.profile));
    setOptions(structuredClone(plan.options.slice(0, MAX_COMPARE_SCHOOLS)));
    setWhatIf(structuredClone(plan.whatIf ?? { loseMeritAfterYear1: false }));
    setActivePresetId(null);
    setAppliedKnapsack(null);
    exitSharedMode();
    setSummary(plan.summary);
    setOptimization(null);
    setMarkdownExport("");
    setCsvExport("");
    setTargetOptionId("");
    setSimulating(false);
    setOptimizing(false);
    setSimError(null);
    setOptError(null);
    setActionError(null);
    showNotice(t("notice.loaded", { title: plan.title }));
  };

  const handleApplyKnapsack = () => {
    if (!optimization || !activeTargetResult || !financeMod) return;
    const res = financeMod.applyKnapsackPackageToOptions(
      options,
      activeTargetResult.optionId,
      optimization,
      appliedKnapsack,
      whatIf.workHoursPerWeekOverride,
    );
    if (!res) return;
    setOptions(res.options);
    if (res.syncedWorkHours !== undefined) {
      setWhatIf((prev) => ({ ...prev, workHoursPerWeekOverride: res.syncedWorkHours }));
    }
    setAppliedKnapsack(res.applied);
    exitSharedMode();
    showNotice(
      t("notice.knapApplied", {
        amount: money(res.applied.addedAnnualUsd),
        school: res.applied.targetOptionName,
      }),
    );
  };

  const handleUndoKnapsack = () => {
    if (!appliedKnapsack) return;
    const school = appliedKnapsack.targetOptionName;
    const prevWork = appliedKnapsack.prevWorkHoursOverride;
    const hadSyncedWork = appliedKnapsack.syncedWorkHours !== undefined;
    if (financeMod) {
      setOptions((prev) => financeMod.undoKnapsackPackageFromOptions(prev, appliedKnapsack));
    } else {
      setOptions((prev) =>
        prev.map((opt) =>
          opt.id === appliedKnapsack.targetOptionId
            ? { ...opt, annualNeedGrant: appliedKnapsack.prevAnnualNeedGrant }
            : opt,
        ),
      );
    }
    if (hadSyncedWork) {
      setWhatIf((prev) => {
        const next = { ...prev };
        if (prevWork === undefined) {
          delete next.workHoursPerWeekOverride;
        } else {
          next.workHoursPerWeekOverride = prevWork;
        }
        return next;
      });
    }
    setAppliedKnapsack(null);
    exitSharedMode();
    showNotice(t("notice.knapUndone", { school }));
  };

  const handleChatAction = useCallback(
    (action: ChatAction) => {
      if (action.type === "compare_schools") {
        const instById = new Map(institutions.map((i) => [i.id, i]));
        const existingById = new Map(
          optionsRef.current.map((o) => [o.institutionId ?? o.id, o]),
        );
        const resolved = action.schoolIds
          .map((id) => {
            const existing = existingById.get(id);
            if (existing) return existing;
            const inst = instById.get(id);
            return inst ? institutionToOption(inst) : null;
          })
          .filter((opt): opt is CollegeOption => Boolean(opt))
          .slice(0, MAX_COMPARE_SCHOOLS);
        if (resolved.length === 0) return;
        const nextPage = action.targetPage ?? "tuition";
        setOptions(resolved);
        setActivePresetId(null);
        exitSharedMode(nextPage);
        navigateTo(nextPage, false);
        showNotice(t("notice.chatCompared", { n: resolved.length }));
        return;
      }
      if (action.type === "apply_filter") {
        setInlineContinent(action.continent ?? "ALL");
        setInlineRegion(action.region ?? "ALL");
        setInlineMajor(action.major ?? "ALL");
        setInlineVnCity("ALL");
        setInlineQuery("");
        navigateTo("tuition");
        showNotice(t("notice.chatFiltered"));
        return;
      }
      navigateTo(action.page);
    },
    [institutions, exitSharedMode, navigateTo, showNotice, t],
  );

  const handleDismissGuide = useCallback(() => {
    setGuideOpen(false);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(GUIDE_DISMISSED_STORAGE_KEY, "1");
      } catch {
        // Ignore storage errors in private mode
      }
    }
  }, []);

  return (
    <div className="app-shell">
      <header className="hero-header">
        <div className="hero-inner">
          <div className="hero-top-row">
            <div className="brand-lockup">
              <div className="brand-mark" aria-hidden="true">
                <UniAtlasLogo size={44} className="brand-logo-svg" />
              </div>
              <div>
                <h1 className="brand-title">UniAtlas</h1>
                <p className="brand-subtitle">
                  {t("brand.subtitle", { schools: institutions.length || 111 })}
                </p>
              </div>
            </div>

            <div className="hero-controls">
              <div className="hero-actions">
                <div className="currency-toggle" role="group" aria-label={t("header.currencyAria")}>
                  <button
                    type="button"
                    aria-pressed={currency === "USD"}
                    className={`curr-btn ${currency === "USD" ? "active" : ""}`}
                    onClick={() => setCurrency("USD")}
                  >
                    USD $
                  </button>
                  <button
                    type="button"
                    aria-pressed={currency === "VND"}
                    className={`curr-btn ${currency === "VND" ? "active" : ""}`}
                    onClick={() => setCurrency("VND")}
                  >
                    VND ₫
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-hero-primary"
                  disabled={options.length === 0}
                  onClick={() => {
                    setActionError(null);
                    setShowSaveForm((open) => !open);
                  }}
                >
                  {t("action.savePlan")}
                </button>
                <button
                  type="button"
                  className="btn btn-hero-ghost"
                  disabled={options.length === 0}
                  onClick={handleShareLink}
                >
                  {t("action.shareLink")}
                </button>
                <button
                  type="button"
                  className="btn btn-hero-ghost"
                  disabled={!markdownExport}
                  onClick={() => {
                    triggerDownload(
                      "uniatlas-comparison.md",
                      markdownExport,
                      "text/markdown;charset=utf-8",
                    );
                    showNotice(t("notice.downloaded", { file: "uniatlas-comparison.md" }));
                  }}
                >
                  {t("action.markdown")}
                </button>
                <button
                  type="button"
                  className="btn btn-hero-ghost"
                  disabled={!csvExport}
                  onClick={() => {
                    triggerDownload(
                      "uniatlas-comparison.csv",
                      csvExport,
                      "text/csv;charset=utf-8",
                    );
                    showNotice(t("notice.downloaded", { file: "uniatlas-comparison.csv" }));
                  }}
                >
                  {t("action.csv")}
                </button>
                <button
                  type="button"
                  className="btn btn-hero-ghost"
                  disabled={options.length === 0 || !summary}
                  onClick={() => window.print()}
                >
                  {t("action.printPdf")}
                </button>
              </div>

              <div className="hero-far-right">
                <LanguagePicker />

                <button
                  type="button"
                  className={`hero-guide-btn ${guideOpen ? "active" : ""}`}
                  aria-pressed={guideOpen}
                  aria-label={t("guide.toggle")}
                  title={t("guide.toggle")}
                  onClick={() => setGuideOpen((prev) => !prev)}
                >
                  <span className="guide-q-icon" aria-hidden="true">?</span>
                  <span className="theme-toggle-label">{t("guide.toggle")}</span>
                </button>

                <button
                  type="button"
                  className="theme-toggle-btn"
                  aria-pressed={theme === "dark"}
                  aria-label={theme === "dark" ? t("header.themeToLight") : t("header.themeToDark")}
                  title={theme === "dark" ? t("header.themeToLight") : t("header.themeToDark")}
                  onClick={toggleTheme}
                >
                  {theme === "dark" ? (
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                  )}
                  <span className="theme-toggle-label">
                    {theme === "dark" ? t("theme.light") : t("theme.dark")}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <nav className="page-nav-bar" aria-label={t("nav.aria")}>
            <button
              type="button"
              className={`page-nav-btn ${page === "tuition" ? "active" : ""}`}
              aria-current={page === "tuition" ? "page" : undefined}
              onClick={() => navigateTo("tuition")}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 10L12 4l9 6-9 6-9-6z" />
                <path d="M5 12v6c0 1.2 3.1 2.5 7 2.5s7-1.3 7-2.5v-6" />
              </svg>
              <span>{t("nav.tuition")}</span>
              {options.length > 0 && (
                <span className="nav-count-badge">{options.length}</span>
              )}
            </button>
            <button
              type="button"
              className={`page-nav-btn ${page === "scholarships" ? "active" : ""}`}
              aria-current={page === "scholarships" ? "page" : undefined}
              onClick={() => navigateTo("scholarships")}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="5" />
                <path d="M8.5 12.5L7 21l5-2.5L17 21l-1.5-8.5" />
              </svg>
              <span>{t("nav.scholarships")}</span>
              {options.filter((o) => Boolean(o.activeScholarshipId)).length > 0 && (
                <span className="nav-count-badge">
                  {options.filter((o) => Boolean(o.activeScholarshipId)).length}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`page-nav-btn ${page === "simulator" ? "active" : ""}`}
              aria-current={page === "simulator" ? "page" : undefined}
              onClick={() => navigateTo("simulator")}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="4" y1="6" x2="20" y2="6" />
                <circle cx="9" cy="6" r="2" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <circle cx="15" cy="12" r="2" />
                <line x1="4" y1="18" x2="20" y2="18" />
                <circle cx="11" cy="18" r="2" />
              </svg>
              <span>{t("nav.simulator")}</span>
              {hasActiveOverrides && <span className="nav-dot" aria-hidden="true" />}
            </button>
          </nav>

          {showSaveForm && options.length > 0 && (
            <form className="save-inline-bar" onSubmit={handleSavePlan}>
              <label htmlFor="save-plan-title" className="save-inline-label">
                {t("save.label")}
              </label>
              <input
                id="save-plan-title"
                type="text"
                maxLength={120}
                placeholder={t("save.placeholder")}
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                autoFocus
              />
              <button type="submit" className="btn btn-hero-primary" disabled={savingPlan}>
                {savingPlan ? t("save.saving") : t("save.confirm")}
              </button>
              <button
                type="button"
                className="btn btn-hero-ghost"
                onClick={() => setShowSaveForm(false)}
              >
                {t("common.cancel")}
              </button>
            </form>
          )}

          {summary && options.length > 0 && page !== "simulator" && tuitionStats && (
            <div className="hero-kpi-strip" aria-label={t("kpi.aria")}>
              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.lowestTuition")}</div>
                <div className="hero-kpi-value mono kpi-emerald">
                  {money(tuitionStats.lowest.totalTuition)}
                </div>
                <div className="hero-kpi-sub">{tuitionStats.lowest.res.optionName}</div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.highestTuition")}</div>
                <div className="hero-kpi-value mono">
                  {money(tuitionStats.highest.totalTuition)}
                </div>
                <div className="hero-kpi-sub">{tuitionStats.highest.res.optionName}</div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.fastest")}</div>
                <div className="hero-kpi-value mono kpi-gold">
                  {t("unit.yrs", { n: (fastestGradResult?.calendarYearsToGraduate ?? 4).toFixed(1) })}
                </div>
                <div className="hero-kpi-sub">
                  {fastestGradResult?.optionName} ·{" "}
                  {t("kpi.studyTerms", { n: fastestGradResult?.studySemestersCount ?? 8 })}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.selectedCount")}</div>
                <div className="hero-kpi-value mono">
                  {options.length} / {MAX_COMPARE_SCHOOLS}
                </div>
                <div className="hero-kpi-sub">
                  {t("kpi.selectedSub", { n: options.length })}
                </div>
              </div>
            </div>
          )}

          {summary && options.length > 0 && page === "simulator" && (
            <div className="hero-kpi-strip" aria-label={t("kpi.aria")}>
              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.lowestDebt")}</div>
                <div className="hero-kpi-value mono kpi-emerald">
                  {money(lowestDebtResult?.totalFundingGapUsd ?? 0)}
                </div>
                <div className="hero-kpi-sub">
                  {lowestDebtResult?.optionName} ·{" "}
                  {t("unit.perYear", { v: money(lowestDebtResult?.annualFundingGapUsd ?? 0) })}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.bestEcon")}</div>
                <div className="hero-kpi-value mono">
                  {money(bestEconomicResult?.trueNetEconomicCostUsd ?? 0)}
                </div>
                <div className="hero-kpi-sub">{bestEconomicResult?.optionName}</div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.fastest")}</div>
                <div className="hero-kpi-value mono kpi-gold">
                  {t("unit.yrs", { n: (fastestGradResult?.calendarYearsToGraduate ?? 4).toFixed(1) })}
                </div>
                <div className="hero-kpi-sub">
                  {t("kpi.studyTerms", { n: fastestGradResult?.studySemestersCount ?? 8 })}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.maxSavings")}</div>
                <div className="hero-kpi-value mono">
                  {money(summary.maxDebtSavingsUsd)}
                </div>
                <div className="hero-kpi-sub">{t("kpi.maxSavingsSub")}</div>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="main-container">
        {(actionError || simError) && (
          <div className="banner banner-error" role="alert">
            <span>{actionError ?? simError}</span>
            <button
              type="button"
              className="banner-close"
              onClick={() => {
                setActionError(null);
                setSimError(null);
              }}
              aria-label={t("error.dismiss")}
            >
              ×
            </button>
          </div>
        )}

        {notice && (
          <div className="banner banner-success" role="status">
            {notice}
          </div>
        )}

        {viewingSharedLink && (
          <div className="banner banner-shared" role="status">
            <span>{t("shared.banner", { n: options.length })}</span>
            <div className="banner-shared-actions">
              <button
                type="button"
                className="btn btn-apply-schol btn-sm"
                onClick={handleSaveSharedToWorkspace}
              >
                {t("shared.saveToMine")}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleRestoreSavedWorkspace}
              >
                {t("shared.restoreMine")}
              </button>
            </div>
          </div>
        )}

        {loadingInit ? (
          <div className="panel loading-panel">{t("loading.init")}</div>
        ) : (
          <>
            {page === "tuition" && (
              <>
                <OnboardingBanner
                  visible={guideOpen}
                  onDismiss={handleDismissGuide}
                  onSelectStep={navigateTo}
                />

                <div className="static-data-note" role="note">
                  {t("tuition.staticNote")}
                </div>

                {presets.length > 0 && (
                  <section className="preset-section" aria-labelledby="presets-heading">
                    <div className="preset-bar-header">
                      <div>
                        <h2 id="presets-heading" className="section-heading">
                          {t("presets.heading")}
                        </h2>
                        <p className="panel-subtitle">{t("presets.subtitle")}</p>
                      </div>
                    </div>

                    <div className="preset-grid">
                      {presets.map((preset) => {
                        const localized = localizePreset(preset);
                        const isActive = activePresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={isActive}
                            className={`preset-card ${isActive ? "active" : ""}`}
                            onClick={() => handleLoadPreset(preset)}
                          >
                            <div className="preset-card-top">
                              <span className="preset-card-title">{localized.label}</span>
                              <span
                                className={`preset-region-tag region-${preset.region === "VN" ? "vn" : "us"}`}
                              >
                                {t(`region.${preset.region}` as TKey)}
                              </span>
                            </div>
                            <p className="preset-card-desc">{localized.tagline}</p>
                            <div className="preset-card-meta">
                              <span className="preset-school-count mono">
                                {t("presets.schoolsCount", { n: preset.options.length })}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section className="preset-section" aria-labelledby="picker-heading">
                  <div className="preset-bar-header">
                    <div>
                      <h2 id="picker-heading" className="section-heading">
                        {t("picker.heading", { n: options.length })}
                      </h2>
                      <p className="panel-subtitle">
                        {t("picker.subtitle", { total: institutions.length })}
                      </p>
                    </div>
                    {options.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleClearAllCompare}
                      >
                        {t("picker.clearAll")}
                      </button>
                    )}
                  </div>

                  <div className="directory-inline-panel">
                    <div className="region-pills modal-pills" role="group" aria-label={t("hub.continentAria")}>
                      <button
                        type="button"
                        aria-pressed={inlineContinent === "ALL"}
                        className={`region-pill ${inlineContinent === "ALL" ? "active" : ""}`}
                        onClick={() => {
                          setInlineContinent("ALL");
                          setInlineRegion("ALL");
                          setInlineVnCity("ALL");
                        }}
                      >
                        {t("continent.ALL")} ({institutions.length})
                      </button>
                      {CONTINENT_CODES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-pressed={inlineContinent === c}
                          className={`region-pill ${inlineContinent === c ? "active" : ""}`}
                          onClick={() => {
                            setInlineContinent(c);
                            setInlineRegion("ALL");
                            setInlineVnCity("ALL");
                          }}
                        >
                          {t(`continent.${c}` as TKey)} ({instContinentCounts[c]})
                        </button>
                      ))}
                    </div>

                    <div className="filter-toolbar">
                      <input
                        type="search"
                        className="toolbar-input"
                        aria-label={t("explorer.searchPlaceholder")}
                        placeholder={t("explorer.searchPlaceholder")}
                        value={inlineQuery}
                        onChange={(e) => setInlineQuery(e.target.value)}
                      />

                      <select
                        aria-label={t("filter.countryAria")}
                        className="toolbar-select"
                        value={inlineRegion}
                        onChange={(e) => {
                          const next = e.target.value as "ALL" | RegionCode;
                          setInlineRegion(next);
                          setInlineVnCity("ALL");
                        }}
                      >
                        <option value="ALL">
                          {t("filter.allCountries", { n: availableInstRegions.length })}
                        </option>
                        {CONTINENT_CODES.filter(
                          (c) => inlineContinent === "ALL" || inlineContinent === c,
                        ).map((c) => {
                          const regs = availableInstRegions
                            .filter((r) => REGION_TO_CONTINENT[r] === c)
                            .sort((a, b) =>
                              t(`region.${a}` as TKey).localeCompare(t(`region.${b}` as TKey)),
                            );
                          if (regs.length === 0) return null;
                          return (
                            <optgroup key={c} label={t(`continent.${c}` as TKey)}>
                              {regs.map((r) => {
                                const count = institutions.filter((i) => i.region === r).length;
                                return (
                                  <option key={r} value={r}>
                                    {t(`region.${r}` as TKey)} ({count})
                                  </option>
                                );
                              })}
                            </optgroup>
                          );
                        })}
                      </select>

                      <select
                        aria-label={t("filter.majorAria")}
                        className="toolbar-select toolbar-select-sm"
                        value={inlineMajor}
                        onChange={(e) => setInlineMajor(e.target.value as "ALL" | MajorField)}
                      >
                        <option value="ALL">
                          {t("filter.allMajors", { n: MAJOR_FIELD_CODES.length })}
                        </option>
                        {MAJOR_FIELD_CODES.map((m) => (
                          <option key={m} value={m}>
                            {t(`major.${m}` as TKey)}
                          </option>
                        ))}
                      </select>

                      {inlineRegion === "VN" && (
                        <select
                          aria-label={t("explorer.vnCitiesAria")}
                          className="toolbar-select toolbar-select-sm"
                          value={inlineVnCity}
                          onChange={(e) =>
                            setInlineVnCity(e.target.value as (typeof VN_CITIES)[number])
                          }
                        >
                          {VN_CITIES.map((city) => {
                            const count =
                              city === "ALL"
                                ? institutions.filter((i) => i.region === "VN").length
                                : institutions.filter(
                                    (i) => i.region === "VN" && i.cityOrProvince === city,
                                  ).length;
                            return (
                              <option key={city} value={city}>
                                {city === "ALL"
                                  ? t("explorer.allVn", { n: count })
                                  : `${city} (${count})`}
                              </option>
                            );
                          })}
                        </select>
                      )}

                      {(inlineContinent !== "ALL" ||
                        inlineRegion !== "ALL" ||
                        inlineMajor !== "ALL" ||
                        inlineQuery.trim().length > 0) && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm toolbar-reset-btn"
                          onClick={() => {
                            setInlineContinent("ALL");
                            setInlineRegion("ALL");
                            setInlineMajor("ALL");
                            setInlineVnCity("ALL");
                            setInlineQuery("");
                          }}
                        >
                          {t("filter.reset")}
                        </button>
                      )}
                    </div>

                    <div className="catalog-grid">
                      {filteredInlineInstitutions.map((inst) => {
                        const instSchols = filterScholarshipsForInstitution(
                          scholarships,
                          inst.id,
                          inst.region,
                          institutions,
                        );
                        const scholTypes = Array.from(
                          new Set(instSchols.map((s) => t(`stype.${getScholarshipType(s)}` as TKey))),
                        );
                        const waivers = instSchols
                          .map((s) => s.tuitionPercentWaiver)
                          .filter((w) => w > 0);
                        const waiverRange =
                          waivers.length > 0
                            ? Math.min(...waivers) === Math.max(...waivers)
                              ? `${Math.max(...waivers)}%`
                              : `${Math.min(...waivers)}%–${Math.max(...waivers)}%`
                            : "";
                        const isSelected = selectedInstitutionIds.has(inst.id);
                        const atMax = !isSelected && options.length >= MAX_COMPARE_SCHOOLS;
                        const orderedMajors = inst.majors
                          ? inlineMajor !== "ALL" && inst.majors.includes(inlineMajor)
                            ? [inlineMajor, ...inst.majors.filter((m) => m !== inlineMajor)]
                            : inst.majors
                          : [];
                        const visibleMajors = orderedMajors.slice(0, 3);
                        const extraMajorsCount = Math.max(0, orderedMajors.length - 3);
                        return (
                          <div
                            key={inst.id}
                            className={`catalog-item catalog-item-static ${isSelected ? "is-selected" : ""}`}
                          >
                            <div className="catalog-item-top">
                              <span className="catalog-name">{inst.name}</span>
                              <span className={`preset-region-tag region-${inst.region === "VN" ? "vn" : "us"}`}>
                                {t(`region.${inst.region}` as TKey)} · {inst.cityOrProvince}
                              </span>
                            </div>
                            <div className="catalog-numbers mono">
                              {t("catalog.tuitionOnly", {
                                tuition: money(inst.annualTuitionYears1To2),
                              })}
                            </div>
                            <div className="catalog-meta-row">
                              <span>
                                {inst.totalDegreeCredits <= 96 ? t("catalog.deg3") : t("catalog.deg4")}
                                {inst.billingModel ? ` · ${t(`billing.${inst.billingModel}` as TKey)}` : ""}
                              </span>
                              <a
                                href={inst.officialSourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="citation-link"
                              >
                                {inst.sourceLabel} ↗
                              </a>
                            </div>
                            {visibleMajors.length > 0 && (
                              <div className="catalog-majors-row" aria-label={t("catalog.majorsLabel")}>
                                {visibleMajors.map((m) => (
                                  <span
                                    key={m}
                                    className={`major-pill ${inlineMajor === m ? "is-highlighted" : ""}`}
                                  >
                                    {t(`major.${m}` as TKey)}
                                  </span>
                                ))}
                                {extraMajorsCount > 0 && (
                                  <span className="major-pill major-pill-more">
                                    +{extraMajorsCount}
                                  </span>
                                )}
                              </div>
                            )}
                            {scholTypes.length > 0 && (
                              <div className="picker-schol-types">
                                <span>
                                  {t("picker.scholTypes")} {scholTypes.join(" · ")}
                                  {waiverRange ? ` (${waiverRange})` : ""}
                                </span>
                              </div>
                            )}
                            <div className="picker-card-actions">
                              <button
                                type="button"
                                className={`btn btn-sm ${isSelected ? "btn-secondary" : "btn-apply-schol"}`}
                                disabled={atMax}
                                aria-pressed={isSelected}
                                onClick={() => handleToggleInstitution(inst)}
                              >
                                {isSelected
                                  ? t("picker.added")
                                  : atMax
                                    ? t("picker.maxReached")
                                    : t("picker.add")}
                              </button>
                              <span className="picker-schol-hint">
                                {instSchols.length === 1
                                  ? t("catalog.scholCountOne")
                                  : t("catalog.scholCount", { n: instSchols.length })}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                      {filteredInlineInstitutions.length === 0 && (
                        <p className="empty-state">{t("catalog.empty")}</p>
                      )}
                    </div>
                  </div>
                </section>

                <section className="scenarios-section" aria-labelledby="scenarios-heading">
                  <div className="preset-bar-header">
                    <div>
                      <h2 id="scenarios-heading" className="section-heading">
                        {t("scenarios.heading")} ({options.length}/{MAX_COMPARE_SCHOOLS})
                      </h2>
                      <p className="panel-subtitle">
                        {t("scenarios.subtitle", { n: institutions.length })}
                      </p>
                    </div>
                    {simulating && (
                      <span className="sync-indicator mono" role="status">
                        {t("scenarios.recalc")}
                      </span>
                    )}
                  </div>

                  {options.length === 0 ? (
                    <div className="panel empty-compare-box">
                      <h3>{t("picker.emptyTitle")}</h3>
                      <p>{t("picker.emptyDesc")}</p>
                    </div>
                  ) : (
                    summary && (
                      <div className={`scenario-grid count-${Math.min(options.length, 5)}`}>
                        {options.map((opt) => {
                          const res = summary.results.find((r) => r.optionId === opt.id);
                          if (!res) return null;
                          const totalTuition = res.years.reduce((sum, y) => sum + y.tuition, 0);
                          const year1Tuition = res.years[0]?.tuition ?? opt.annualTuitionYears1To2;
                          const avgAnnualTuition =
                            res.calendarYearsToGraduate > 0
                              ? totalTuition / res.calendarYearsToGraduate
                              : year1Tuition;
                          const netTuitionAfterAid = Math.max(0, totalTuition - res.totalAid);
                          const isLowestTuition =
                            tuitionStats?.lowest.res.optionId === res.optionId && options.length > 1;
                          const isFastest =
                            res.optionId === summary.fastestGradOptionId &&
                            res.calendarYearsToGraduate < 4;
                          const tuitionAlerts = res.alerts.filter(
                            (a) =>
                              a.code !== "FUNDING_GAP_UNCOVERED" &&
                              a.code !== "VISA_POF_SHORTFALL" &&
                              a.code !== "WORK_HOURS_CLAMPED_TO_LEGAL_CAP" &&
                              a.code !== "WORK_WAITING_PERIOD_ZERO_INCOME" &&
                              a.code !== "WORK_PERMIT_PREREQUISITE",
                          );

                          return (
                            <article
                              key={opt.id}
                              className={`scenario-card ${isLowestTuition ? "is-winner" : ""}`}
                            >
                              <div className="scenario-head">
                                <div className="scenario-title-row">
                                  <span
                                    className="series-dot"
                                    style={{ backgroundColor: colorByOptionId[opt.id] }}
                                  />
                                  <h3 className="scenario-name">{opt.name}</h3>
                                </div>
                                <button
                                  type="button"
                                  className="btn-swap"
                                  onClick={() => handleRemoveOption(opt.id, opt.name)}
                                >
                                  × {t("picker.remove")}
                                </button>
                              </div>

                              <div className="citation-strip">
                                {res.cityOrProvince && (
                                  <span className="citation-chip">{res.cityOrProvince}</span>
                                )}
                                {res.billingModel && (
                                  <span className="citation-chip chip-billing">
                                    {t(`billing.${res.billingModel}` as TKey)}
                                  </span>
                                )}
                                {res.officialSourceUrl && (
                                  <a
                                    href={res.officialSourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="citation-link"
                                  >
                                    {res.sourceLabel ?? t("scenario.officialSource")} ↗
                                  </a>
                                )}
                              </div>

                              {(() => {
                                const perSemUsd = Math.round(year1Tuition / 2);
                                const isZeroBaseTuition =
                                  Boolean(
                                    res.localCurrencyNote &&
                                      /(?:€0|R\$0|\$0\s*tuition|miễn\s*học\s*phí)/i.test(
                                        res.localCurrencyNote,
                                      ),
                                  ) || opt.annualTuitionYears1To2 <= 900;
                                const yrsStr = res.calendarYearsToGraduate.toFixed(1);
                                const termsCount = res.studySemestersCount;
                                const inflPct = opt.tuitionInflationPercent;

                                return (
                                  <div className="scenario-policy-block">
                                    <p className="local-currency-note">
                                      {isZeroBaseTuition
                                        ? t("scenario.tuitionFreeNote", {
                                            perSem: money(perSemUsd),
                                            perYear: money(year1Tuition),
                                            yrs: yrsStr,
                                            terms: termsCount,
                                          })
                                        : t("scenario.tuitionPublishedNote", {
                                            perSem: money(perSemUsd),
                                            perYear: money(year1Tuition),
                                            yrs: yrsStr,
                                            terms: termsCount,
                                          })}
                                    </p>
                                    <div className="escalation-note">
                                      <span>
                                        {inflPct > 0
                                          ? t("scenario.inflationRise", {
                                              pct: inflPct.toFixed(1),
                                            })
                                          : t("scenario.inflationFixed")}
                                      </span>
                                      {res.years.length > 1 && (
                                        <span className="escalation-steps mono">
                                          {t("scenario.feeSchedule")}{" "}
                                          {res.years
                                            .slice(0, 4)
                                            .map(
                                              (y) =>
                                                `${t("scenario.yearShort", { n: y.year })}: ${money(y.tuition)}`,
                                            )
                                            .join(" → ")}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}

                              {res.activeScholarshipName && (
                                <div className="active-schol-pill">
                                  <span>🎓 {res.activeScholarshipName}</span>
                                  <button
                                    type="button"
                                    aria-label={t("scenario.removeSchol", {
                                      schol: res.activeScholarshipName,
                                      school: res.optionName,
                                    })}
                                    onClick={() => handleClearScholarship(opt.id)}
                                  >
                                    ×
                                  </button>
                                </div>
                              )}

                              {res.bondWarning && (
                                <div className="schol-bond">⚠ {res.bondWarning}</div>
                              )}

                              {(isLowestTuition || isFastest) && (
                                <div className="badge-row">
                                  {isLowestTuition && (
                                    <span className="status-badge badge-emerald">
                                      {t("kpi.lowestTuition")}
                                    </span>
                                  )}
                                  {isFastest && (
                                    <span className="status-badge badge-gold">
                                      {t("badge.fast", { n: res.calendarYearsToGraduate.toFixed(1) })}
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="debt-hero-box">
                                <div>
                                  <div className="debt-hero-label">{t("scenario.totalTuition")}</div>
                                  <div className="debt-hero-value mono">{money(totalTuition)}</div>
                                </div>
                                <div className="debt-hero-right">
                                  <div className="debt-hero-label">{t("metric.year1Tuition")}</div>
                                  <div className="debt-hero-econ mono">{money(year1Tuition)}</div>
                                </div>
                              </div>

                              <dl className="metric-grid">
                                <div>
                                  <dt>{t("metric.avgAnnualTuition")}</dt>
                                  <dd className="mono">
                                    {t("unit.perYear", { v: money(avgAnnualTuition) })}
                                  </dd>
                                </div>
                                <div>
                                  <dt>{t("metric.duration")}</dt>
                                  <dd className="mono">
                                    {t("unit.yrs", { n: res.calendarYearsToGraduate.toFixed(1) })} ·{" "}
                                    {t("kpi.studyTerms", { n: res.studySemestersCount })}
                                  </dd>
                                </div>
                                {res.totalAid > 0 && (
                                  <>
                                    <div>
                                      <dt>{t("metric.aid")}</dt>
                                      <dd className="mono text-emerald">-{money(res.totalAid)}</dd>
                                    </div>
                                    <div>
                                      <dt>{t("metric.afterScholarship")}</dt>
                                      <dd className="mono text-emerald">
                                        {money(netTuitionAfterAid)}
                                      </dd>
                                    </div>
                                  </>
                                )}
                              </dl>

                              {tuitionAlerts.length > 0 && (
                                <div className="alert-stack">
                                  {tuitionAlerts.map((alert, aIdx) => (
                                    <div
                                      key={`${alert.code}-${alert.year ?? aIdx}`}
                                      className={`alert-item alert-${alert.severity}`}
                                    >
                                      <span className="alert-title">
                                        {t(`alert.${alert.code}` as TKey)}
                                        {alert.year ? t("alert.yearSuffix", { n: alert.year }) : ""}
                                      </span>
                                      <span className="alert-text">
                                        {formatLocalizedAlert(alert, currency, language, t)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <div className="scenario-footer">
                                <button
                                  type="button"
                                  className="btn-link"
                                  onClick={() => handleJumpToScholarships(opt.id)}
                                >
                                  {t("scenario.scholarships")} →
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )
                  )}
                </section>
              </>
            )}

            {page === "scholarships" && (
              <ErrorBoundary resetKey={page}>
                <Suspense fallback={<div className="panel loading-panel">{t("loading.init")}</div>}>
                <OnboardingBanner
                  visible={guideOpen}
                  onDismiss={handleDismissGuide}
                  onSelectStep={navigateTo}
                />

                <ProfileEditorBar
                  profile={profile}
                  hunter={hunter}
                  currency={currency}
                  open={profileEditorOpen}
                  onToggleOpen={() => setProfileEditorOpen((o) => !o)}
                  onProfileChange={(next) => {
                    exitSharedMode();
                    setProfile(next);
                  }}
                  onHunterChange={(next) => {
                    exitSharedMode();
                    setHunter(next);
                  }}
                />

                <ScholarshipHubPanel
                  options={options}
                  institutions={institutions}
                  scholarships={scholarships}
                  huntingPlaybook={huntingPlaybook}
                  hunter={hunter}
                  currency={currency}
                  focusedOptionId={focusedScholOptionId}
                  onApplyScholarship={handleApplyScholarship}
                  onClearScholarship={handleClearScholarship}
                  onSwapAndApply={handleAddOrApplyScholarship}
                  onApplyHunterPatch={(patch) => {
                    exitSharedMode();
                    setHunter((prev) => ({ ...prev, ...patch }));
                  }}
                  onGoToTuition={() => navigateTo("tuition")}
                />
                </Suspense>
              </ErrorBoundary>
            )}

            {page === "simulator" && (
              <ErrorBoundary resetKey={page}>
                <Suspense fallback={<div className="panel loading-panel">{t("loading.init")}</div>}>
                <OnboardingBanner
                  visible={guideOpen}
                  onDismiss={handleDismissGuide}
                  onSelectStep={navigateTo}
                />

                <ProfileEditorBar
                  profile={profile}
                  hunter={hunter}
                  currency={currency}
                  open={profileEditorOpen}
                  onToggleOpen={() => setProfileEditorOpen((o) => !o)}
                  onProfileChange={(next) => {
                    exitSharedMode();
                    setProfile(next);
                  }}
                  onHunterChange={(next) => {
                    exitSharedMode();
                    setHunter(next);
                  }}
                />

                {options.length === 0 || !summary ? (
                  <div className="panel empty-compare-box">
                    <h3>{t("picker.emptyTitle")}</h3>
                    <p>{t("picker.simEmpty")}</p>
                    <button
                      type="button"
                      className="btn btn-apply-schol"
                      onClick={() => navigateTo("tuition")}
                    >
                      {t("picker.goTuition")}
                    </button>
                  </div>
                ) : (
                  <>
                    <LegalWorkTimelineCard
                      options={options}
                      currency={currency}
                      currentHourlyWageUsd={profile.hourlyWage}
                      onApplyMinWageUsd={(hourlyUsd, label) => {
                        exitSharedMode();
                        setProfile((prev) => ({ ...prev, hourlyWage: hourlyUsd }));
                        showNotice(t("worklaw.appliedNotice", { label }));
                      }}
                    />

                    <DegreeTimelineRibbon
                      results={summary.results}
                      expectedStartingSalary={profile.expectedStartingSalary}
                      currency={currency}
                    />

                    <div className="analysis-split">
                      <WhatIfPanel
                        profile={profile}
                        options={options}
                        whatIf={whatIf}
                        baselineInflationPercent={baselineInflationPercent}
                        hasActiveOverrides={hasActiveOverrides}
                        onChange={(next) => {
                          exitSharedMode();
                          setWhatIf(next);
                        }}
                        onReset={() => {
                          exitSharedMode();
                          setWhatIf({ loseMeritAfterYear1: false });
                        }}
                      />
                      <ComparisonChart results={summary.results} currency={currency} />
                    </div>

                    <FundingGapReadinessPanel
                      results={summary.results}
                      expectedStartingSalary={profile.expectedStartingSalary}
                      currency={currency}
                      colorByOptionId={colorByOptionId}
                    />

                    <PlaybookPanel actions={summary.playbook} currency={currency} />

                    <KnapsackPanel
                      items={effectiveAidCatalog}
                      results={summary.results}
                      targetOptionId={activeTargetResult?.optionId ?? ""}
                      targetGapUsd={activeTargetGapUsd}
                      maxWeeklyHours={maxWeeklyHours}
                      weeksPerYear={profile.weeksPerYear}
                      optimization={optimization}
                      loading={optimizing}
                      currency={currency}
                      errorMsg={optError}
                      appliedPackage={appliedKnapsack}
                      onDismissError={() => setOptError(null)}
                      onTargetOptionChange={setTargetOptionId}
                      onMaxHoursChange={setMaxWeeklyHours}
                      onApplyPackage={handleApplyKnapsack}
                      onUndoPackage={handleUndoKnapsack}
                      onAddCustomItem={(item) => {
                        exitSharedMode();
                        setCustomAidItems((prev) => [...prev, item]);
                      }}
                      onRemoveCustomItem={(id) => {
                        exitSharedMode();
                        setCustomAidItems((prev) => prev.filter((item) => item.id !== id));
                      }}
                    />

                    <GradBuddySyncStrip
                      profile={profile}
                      options={options}
                      whatIf={whatIf}
                      currency={currency}
                      onExportJson={(filename, jsonText) => {
                        triggerDownload(filename, jsonText, "application/json;charset=utf-8");
                        showNotice(t("notice.jsonExported", { file: filename }));
                      }}
                    />
                  </>
                )}

                <section className="panel saved-panel" aria-labelledby="saved-heading">
                  <div className="panel-head-row">
                    <div>
                      <h2 id="saved-heading" className="panel-title">
                        {t("saved.heading")}
                      </h2>
                      <p className="panel-subtitle">
                        {t("saved.subtitleBefore")} <code>data/plans.json</code>{" "}
                        {t("saved.subtitleAfter")}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={refreshSavedPlans}
                    >
                      {t("saved.refresh")}
                    </button>
                  </div>

                  {savedPlans.length === 0 ? (
                    <p className="empty-state">{t("saved.empty")}</p>
                  ) : (
                    <ul className="saved-list">
                      {savedPlans.map((plan) => {
                        const winner = plan.summary.results.find(
                          (r) => r.optionId === plan.summary.lowestDebtOptionId,
                        );
                        return (
                          <li key={plan.id} className="saved-row">
                            <div className="saved-info">
                              <span className="saved-title">{plan.title}</span>
                              <span className="saved-meta mono">
                                {t("saved.meta", {
                                  major: plan.profile.major,
                                  school: winner?.optionName ?? "—",
                                  debt: money(winner?.totalDebtAtGraduation ?? 0),
                                })}
                                {plan.whatIf?.loseMeritAfterYear1 ? t("saved.meritLoss") : ""}
                              </span>
                            </div>
                            <div className="saved-actions">
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                aria-label={t("saved.loadAria", { title: plan.title })}
                                onClick={() => handleLoadPlan(plan)}
                              >
                                {t("saved.load")}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm"
                                aria-label={t("saved.deleteAria", { title: plan.title })}
                                onClick={() => handleDeletePlan(plan)}
                              >
                                {t("saved.delete")}
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
                </Suspense>
              </ErrorBoundary>
            )}
          </>
        )}
      </main>

      <footer className="app-footer">
        <p>
          <strong>UniAtlas</strong> ·{" "}
          {t("footer.text", { schools: institutions.length, scholarships: scholarships.length })}
        </p>
      </footer>

      {summary && options.length > 0 && (
        <PrintExecutiveBrief
          profile={profile}
          hunter={hunter}
          summary={summary}
          currency={currency}
        />
      )}

      <ErrorBoundary silent>
        <Suspense fallback={null}>
          <AssistantChatbox
            language={language}
            currency={currency}
            profile={profile}
            hunter={hunter}
            selectedInstitutionIds={Array.from(selectedInstitutionIds)}
            onExecuteAction={handleChatAction}
          />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
