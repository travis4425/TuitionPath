import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  applyScholarshipToOption,
  clearScholarshipFromOption,
  getScholarshipsForInstitution,
} from "../core/scholarships";
import {
  REGION_LABELS,
  type AidItem,
  type CollegeOption,
  type ComparisonSummary,
  type HuntingRoadmapStage,
  type InstitutionBenchmark,
  type InstitutionScholarship,
  type OptimizationResult,
  type RegionCode,
  type SavedPlan,
  type SimulationResult,
  type StudentHunterProfile,
  type StudentPreset,
  type StudentProfile,
  type WhatIfParams,
} from "../core/types";
import { ComparisonChart } from "./components/ComparisonChart";
import { DegreeTimelineRibbon } from "./components/DegreeTimelineRibbon";
import { KnapsackPanel } from "./components/KnapsackPanel";
import { PlaybookPanel } from "./components/PlaybookPanel";
import { ProfileEditorBar } from "./components/ProfileEditorBar";
import { ScholarshipHubPanel } from "./components/ScholarshipHubPanel";
import { WhatIfPanel } from "./components/WhatIfPanel";
import { formatMoney } from "./format";
import {
  LOCALE_LABELS,
  LOCALES,
  PRESET_COPY_I18N,
  useI18nTheme,
  type TKey,
} from "./i18n";

const SERIES_COLORS = ["#059669", "#1d4ed8", "#d97706", "#7c3aed", "#0f766e", "#be123c"];
const DEFAULT_MAX_WEEKLY_HOURS = 16;
const MAX_DOLLAR_INPUT = 1_000_000;
const MIN_INFLATION_INPUT = 0;
const MAX_INFLATION_INPUT = 20;
const VN_CITIES = ["ALL", "Hà Nội", "TP.HCM", "Đà Nẵng", "Huế", "Cần Thơ"] as const;
const ALL_REGIONS: Array<"ALL" | RegionCode> = ["ALL", "VN", "US", "SG", "KR", "JP", "AU", "CA", "DE"];

type AppPage = "tuition" | "scholarships" | "simulator";

function readPageFromHash(): AppPage {
  if (typeof window === "undefined") return "tuition";
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "scholarships" || hash === "simulator" || hash === "tuition") {
    return hash;
  }
  return "tuition";
}

const DEFAULT_HUNTER: StudentHunterProfile = {
  gpaScale4: 3.5,
  ieltsScore: 6.5,
  studentStage: "incoming",
  hasResearchOrOlympiad: false,
  hasCommunityLeadership: false,
  needsFinancialAid: false,
};

function clampNumber(raw: string, min: number, max: number): { value: number; clamped: boolean } {
  const num = Number(raw);
  if (!Number.isFinite(num)) return { value: min, clamped: false };
  if (num < min) return { value: min, clamped: true };
  if (num > max) return { value: max, clamped: true };
  return { value: num, clamped: false };
}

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

function institutionToSwapPatch(
  inst: InstitutionBenchmark,
  keepId: string,
): CollegeOption {
  return {
    id: keepId,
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
  const { locale, setLocale, theme, toggleTheme, currency, setCurrency, t } = useI18nTheme();
  const [page, setPage] = useState<AppPage>(() => readPageFromHash());
  const [presets, setPresets] = useState<StudentPreset[]>([]);
  const [institutions, setInstitutions] = useState<InstitutionBenchmark[]>([]);
  const [scholarships, setScholarships] = useState<InstitutionScholarship[]>([]);
  const [huntingPlaybook, setHuntingPlaybook] = useState<HuntingRoadmapStage[]>([]);
  const [presetRegionFilter, setPresetRegionFilter] = useState<"ALL" | "VN" | "GLOBAL">("ALL");
  const [explorerMode, setExplorerMode] = useState<"combos" | "directory">("combos");
  const [inlineRegion, setInlineRegion] = useState<"ALL" | RegionCode>("ALL");
  const [inlineVnCity, setInlineVnCity] = useState<(typeof VN_CITIES)[number]>("ALL");
  const [inlineQuery, setInlineQuery] = useState("");

  const [activePresetId, setActivePresetId] = useState<string>("");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [hunter, setHunter] = useState<StudentHunterProfile>(DEFAULT_HUNTER);
  const [profileEditorOpen, setProfileEditorOpen] = useState(true);

  const navigateTo = useCallback((next: AppPage) => {
    setPage(next);
    if (typeof window !== "undefined") {
      if (window.location.hash !== `#${next}`) {
        window.history.replaceState(null, "", `#${next}`);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onHashChange = () => setPage(readPageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const [options, setOptions] = useState<CollegeOption[]>([]);
  const [aidCatalog, setAidCatalog] = useState<AidItem[]>([]);
  const [whatIf, setWhatIf] = useState<WhatIfParams>({ loseMeritAfterYear1: false });

  const [summary, setSummary] = useState<ComparisonSummary | null>(null);
  const [markdownExport, setMarkdownExport] = useState<string>("");
  const [csvExport, setCsvExport] = useState<string>("");

  const [maxWeeklyHours, setMaxWeeklyHours] = useState<number>(DEFAULT_MAX_WEEKLY_HOURS);
  const [targetOptionId, setTargetOptionId] = useState<string>("");
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);
  const [focusedScholOptionId, setFocusedScholOptionId] = useState<string | null>(null);

  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [planTitle, setPlanTitle] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  const [swapSlotIndex, setSwapSlotIndex] = useState<number | null>(null);
  const [swapRegionFilter, setSwapRegionFilter] = useState<"ALL" | RegionCode>("ALL");
  const [swapVnCityFilter, setSwapVnCityFilter] = useState<(typeof VN_CITIES)[number]>("ALL");
  const [swapQuery, setSwapQuery] = useState("");

  const [expandedEditors, setExpandedEditors] = useState<Record<string, boolean>>({});
  const [editorNotices, setEditorNotices] = useState<Record<string, string>>({});
  const [loadingInit, setLoadingInit] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [optError, setOptError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const simSeqRef = useRef(0);
  const optSeqRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);

  const money = useCallback((v: number) => formatMoney(v, currency), [currency]);

  const filteredPresets = useMemo(() => {
    if (presetRegionFilter === "ALL") return presets;
    if (presetRegionFilter === "VN") return presets.filter((p) => p.region === "VN");
    return presets.filter((p) => p.region !== "VN");
  }, [presets, presetRegionFilter]);

  const filteredInlineInstitutions = useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    return institutions.filter((inst) => {
      if (inlineRegion !== "ALL" && inst.region !== inlineRegion) return false;
      if (inlineRegion === "VN" && inlineVnCity !== "ALL" && inst.cityOrProvince !== inlineVnCity) {
        return false;
      }
      if (!q) return true;
      return (
        inst.name.toLowerCase().includes(q) ||
        inst.cityOrProvince.toLowerCase().includes(q) ||
        REGION_LABELS[inst.region].toLowerCase().includes(q) ||
        t(`region.${inst.region}` as TKey).toLowerCase().includes(q)
      );
    });
  }, [institutions, inlineRegion, inlineVnCity, inlineQuery, t]);

  const filteredSwapInstitutions = useMemo(() => {
    const q = swapQuery.trim().toLowerCase();
    return institutions.filter((inst) => {
      if (swapRegionFilter !== "ALL" && inst.region !== swapRegionFilter) return false;
      if (swapRegionFilter === "VN" && swapVnCityFilter !== "ALL" && inst.cityOrProvince !== swapVnCityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inst.name.toLowerCase().includes(q) ||
        inst.cityOrProvince.toLowerCase().includes(q) ||
        REGION_LABELS[inst.region].toLowerCase().includes(q) ||
        t(`region.${inst.region}` as TKey).toLowerCase().includes(q)
      );
    });
  }, [institutions, swapRegionFilter, swapVnCityFilter, swapQuery, t]);

  const colorByOptionId = useMemo(() => {
    const map: Record<string, string> = {};
    options.forEach((opt, idx) => {
      map[opt.id] = SERIES_COLORS[idx % SERIES_COLORS.length];
    });
    return map;
  }, [options]);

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
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const runSimulation = useCallback(
    async (nextProfile: StudentProfile, nextOptions: CollegeOption[], nextWhatIf: WhatIfParams) => {
      if (nextOptions.length === 0) return;
      const seq = ++simSeqRef.current;
      setSimulating(true);
      try {
        const res = await fetch("/api/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profile: nextProfile,
            options: nextOptions,
            whatIf: nextWhatIf,
          }),
        });
        const data = (await res.json()) as {
          summary?: ComparisonSummary;
          markdown?: string;
          csv?: string;
          error?: string;
        };
        if (seq !== simSeqRef.current) return;
        if (!res.ok || !data.summary) {
          throw new Error(data.error ?? "Simulation failed.");
        }
        setSummary(data.summary);
        setMarkdownExport(data.markdown ?? "");
        setCsvExport(data.csv ?? "");
        setSimError(null);
      } catch (err) {
        if (seq !== simSeqRef.current) return;
        setSimError(err instanceof Error ? err.message : "Could not calculate scenarios.");
      } finally {
        if (seq === simSeqRef.current) setSimulating(false);
      }
    },
    [],
  );

  const runOptimize = useCallback(
    async (items: AidItem[], hours: number, targetGapUsd: number) => {
      const seq = ++optSeqRef.current;
      if (items.length === 0) {
        setOptimization(null);
        setOptError(null);
        setOptimizing(false);
        return;
      }
      setOptimizing(true);
      try {
        const res = await fetch("/api/optimize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items, maxWeeklyHours: hours, targetGapUsd }),
        });
        const data = (await res.json()) as OptimizationResult & { error?: string };
        if (seq !== optSeqRef.current) return;
        if (!res.ok) {
          throw new Error(data.error ?? "Optimization failed.");
        }
        setOptimization(data);
        setOptError(null);
      } catch (err) {
        if (seq !== optSeqRef.current) return;
        setOptError(err instanceof Error ? err.message : "Could not run knapsack optimizer.");
      } finally {
        if (seq === optSeqRef.current) setOptimizing(false);
      }
    },
    [],
  );

  const refreshSavedPlans = useCallback(async () => {
    try {
      const res = await fetch("/api/plans");
      if (!res.ok) return;
      const data = (await res.json()) as { plans: SavedPlan[] };
      setSavedPlans(data.plans ?? []);
    } catch {
      // Keep UI usable
    }
  }, []);

  const applyPreset = useCallback((preset: StudentPreset) => {
    simSeqRef.current += 1;
    optSeqRef.current += 1;
    setActivePresetId(preset.id);
    setProfile(structuredClone(preset.profile));
    setOptions(structuredClone(preset.options));
    setAidCatalog(structuredClone(preset.aidCatalog));
    setWhatIf({ loseMeritAfterYear1: false });
    setSummary(null);
    setOptimization(null);
    setMarkdownExport("");
    setCsvExport("");
    setTargetOptionId("");
    setFocusedScholOptionId(null);
    setExpandedEditors({});
    setEditorNotices({});
    setSwapSlotIndex(null);
    setMaxWeeklyHours(preset.region === "VN" ? 14 : DEFAULT_MAX_WEEKLY_HOURS);
    setSimulating(false);
    setOptimizing(false);
    setSimError(null);
    setOptError(null);
    setActionError(null);
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const [presetsRes, instRes, scholRes, plansRes] = await Promise.all([
          fetch("/api/presets"),
          fetch("/api/institutions"),
          fetch("/api/scholarships"),
          fetch("/api/plans"),
        ]);
        if (!presetsRes.ok) {
          throw new Error("Could not load verified student presets from the API.");
        }
        const presetsData = (await presetsRes.json()) as { presets: StudentPreset[] };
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
        if (presetsData.presets.length > 0) {
          applyPreset(presetsData.presets[0]);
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
  }, [applyPreset]);

  useEffect(() => {
    if (!profile || options.length === 0) return;
    const timer = window.setTimeout(() => {
      runSimulation(profile, options, whatIf);
    }, 110);
    return () => window.clearTimeout(timer);
  }, [profile, options, whatIf, runSimulation]);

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
    const denom = Math.max(1, activeTargetResult.calendarYearsToGraduate);
    return Math.round(activeTargetResult.totalDebtAtGraduation / denom);
  }, [activeTargetResult]);

  useEffect(() => {
    if (!hasSummary) return;
    const timer = window.setTimeout(() => {
      runOptimize(aidCatalog, maxWeeklyHours, activeTargetGapUsd);
    }, 90);
    return () => window.clearTimeout(timer);
  }, [hasSummary, aidCatalog, maxWeeklyHours, activeTargetGapUsd, runOptimize]);

  const baselineInflationPercent = useMemo(() => {
    if (options.length === 0) return 3.0;
    const avg = options.reduce((acc, o) => acc + o.tuitionInflationPercent, 0) / options.length;
    return Math.round(avg * 2) / 2;
  }, [options]);

  const hasActiveOverrides = useMemo(() => {
    return (
      Boolean(whatIf.loseMeritAfterYear1) ||
      whatIf.loanAprPercentOverride !== undefined ||
      whatIf.workHoursPerWeekOverride !== undefined ||
      whatIf.tuitionInflationPercentOverride !== undefined ||
      whatIf.creditsPerSemesterOverride !== undefined ||
      whatIf.apOrTransferCreditsOverride !== undefined ||
      whatIf.summerCreditsPerYearOverride !== undefined ||
      whatIf.failedOrRetakenCreditsOverride !== undefined
    );
  }, [whatIf]);

  const lowestDebtResult = summary?.results.find((r) => r.optionId === summary.lowestDebtOptionId);
  const bestEconomicResult = summary?.results.find((r) => r.optionId === summary.bestEconomicOptionId);
  const fastestGradResult = summary?.results.find((r) => r.optionId === summary.fastestGradOptionId);

  const updateOptionField = (
    optionId: string,
    field:
      | "annualTuitionYears1To2"
      | "annualTuitionYears3To4"
      | "annualLivingCost"
      | "annualMeritScholarship"
      | "annualNeedGrant"
      | "tuitionPercentScholarship"
      | "oneTimeEntryGrantUsd"
      | "tuitionInflationPercent",
    rawValue: string,
  ) => {
    const isInflation = field === "tuitionInflationPercent";
    const isPercent = field === "tuitionPercentScholarship";
    const min = isInflation ? MIN_INFLATION_INPUT : 0;
    const max = isInflation ? MAX_INFLATION_INPUT : isPercent ? 100 : MAX_DOLLAR_INPUT;
    const { value, clamped } = clampNumber(rawValue, min, max);
    const label = isInflation
      ? t("clamp.inflation", { min, max })
      : isPercent
        ? t("clamp.waiver")
        : t("clamp.amount", { max: max.toLocaleString("en-US") });

    setEditorNotices((prev) => {
      if (clamped) return { ...prev, [optionId]: label };
      if (!(optionId in prev)) return prev;
      const next = { ...prev };
      delete next[optionId];
      return next;
    });
    setOptions((prev) =>
      prev.map((opt) => (opt.id === optionId ? { ...opt, [field]: value } : opt)),
    );
  };

  const handleSwapInstitution = (inst: InstitutionBenchmark) => {
    if (swapSlotIndex === null) return;
    setOptions((prev) =>
      prev.map((opt, idx) =>
        idx === swapSlotIndex ? institutionToSwapPatch(inst, opt.id) : opt,
      ),
    );
    setSwapSlotIndex(null);
    setSwapQuery("");
    showNotice(t("notice.swapped", { n: swapSlotIndex + 1, name: inst.name }));
  };

  const handleApplyScholarship = (optionId: string, scholarship: InstitutionScholarship) => {
    setOptions((prev) =>
      prev.map((opt) => (opt.id === optionId ? applyScholarshipToOption(opt, scholarship) : opt)),
    );
    showNotice(t("notice.applied", { name: scholarship.name }));
  };

  const handleClearScholarship = (optionId: string) => {
    setOptions((prev) =>
      prev.map((opt) => (opt.id === optionId ? clearScholarshipFromOption(opt) : opt)),
    );
    showNotice(t("notice.cleared"));
  };

  const handleSwapAndApply = (
    slotIndex: number,
    institution: InstitutionBenchmark,
    scholarship: InstitutionScholarship,
  ) => {
    setOptions((prev) =>
      prev.map((opt, idx) =>
        idx === slotIndex
          ? applyScholarshipToOption(institutionToSwapPatch(institution, opt.id), scholarship)
          : opt,
      ),
    );
    showNotice(
      t("notice.loadedWith", {
        school: institution.shortName,
        schol: scholarship.name,
        n: slotIndex + 1,
      }),
    );
    window.scrollTo({ top: 320, behavior: "smooth" });
  };

  const handleJumpToScholarships = (optionId: string) => {
    setFocusedScholOptionId(optionId);
    navigateTo("scholarships");
  };

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || options.length === 0) return;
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
        headers: { "Content-Type": "application/json" },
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
    const matchedPreset = presets.find((p) =>
      p.options.some((po) => plan.options.some((lo) => lo.id === po.id)),
    );
    setActivePresetId(matchedPreset?.id ?? "");
    setProfile(structuredClone(plan.profile));
    setOptions(structuredClone(plan.options));
    setWhatIf(structuredClone(plan.whatIf ?? { loseMeritAfterYear1: false }));
    setSummary(plan.summary);
    setOptimization(null);
    setMarkdownExport("");
    setCsvExport("");
    setTargetOptionId("");
    setEditorNotices({});
    setSimulating(false);
    setOptimizing(false);
    setSimError(null);
    setOptError(null);
    setActionError(null);
    if (matchedPreset) {
      setAidCatalog(structuredClone(matchedPreset.aidCatalog));
    }
    showNotice(t("notice.loaded", { title: plan.title }));
  };

  return (
    <div className="app-shell">
      <header className="hero-header">
        <div className="hero-inner">
          <div className="hero-top-row">
            <div className="brand-lockup">
              <div className="brand-mark" aria-hidden="true">
                <svg viewBox="0 0 28 28" width="22" height="22" fill="none">
                  <path
                    d="M4 21L10.5 14.5L15.5 18L24 8"
                    stroke="#F59E0B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="24" cy="8" r="2.6" fill="#10B981" />
                </svg>
              </div>
              <div>
                <h1 className="brand-title">TuitionPath</h1>
                <p className="brand-subtitle">
                  {t("brand.subtitle", { schools: institutions.length || 28 })}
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
                  disabled={!markdownExport}
                  onClick={() => {
                    triggerDownload(
                      "tuitionpath-comparison.md",
                      markdownExport,
                      "text/markdown;charset=utf-8",
                    );
                    showNotice(t("notice.downloaded", { file: "tuitionpath-comparison.md" }));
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
                      "tuitionpath-comparison.csv",
                      csvExport,
                      "text/csv;charset=utf-8",
                    );
                    showNotice(t("notice.downloaded", { file: "tuitionpath-comparison.csv" }));
                  }}
                >
                  {t("action.csv")}
                </button>
              </div>

              <div className="hero-far-right">
                <div className="lang-toggle" role="group" aria-label={t("header.languageAria")}>
                  {LOCALES.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      aria-pressed={locale === loc}
                      title={LOCALE_LABELS[loc].name}
                      className={`lang-btn ${locale === loc ? "active" : ""}`}
                      onClick={() => setLocale(loc)}
                    >
                      {LOCALE_LABELS[loc].short}
                    </button>
                  ))}
                </div>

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
              <span>{t("nav.tuition")}</span>
            </button>
            <button
              type="button"
              className={`page-nav-btn ${page === "scholarships" ? "active" : ""}`}
              aria-current={page === "scholarships" ? "page" : undefined}
              onClick={() => navigateTo("scholarships")}
            >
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
              <span>{t("nav.simulator")}</span>
              {hasActiveOverrides && <span className="nav-dot" aria-hidden="true" />}
            </button>
            {profile && (
              <span className="hero-profile-note mono">
                {t("hero.profileNote", {
                  name: profile.name,
                  major: profile.major,
                  salary: money(profile.expectedStartingSalary),
                })}
              </span>
            )}
          </nav>

          {showSaveForm && (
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

          {summary && (
            <div className="hero-kpi-strip" aria-label={t("kpi.aria")}>
              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.lowestDebt")}</div>
                <div className="hero-kpi-value mono kpi-emerald">
                  {money(lowestDebtResult?.totalDebtAtGraduation ?? 0)}
                </div>
                <div className="hero-kpi-sub">
                  {lowestDebtResult?.optionName} ·{" "}
                  {t("unit.perMonth", { v: money(lowestDebtResult?.monthlyLoanPayment ?? 0) })}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.bestEcon")}</div>
                <div className="hero-kpi-value mono">
                  {money(bestEconomicResult?.trueNetEconomicCostUsd ?? 0)}
                </div>
                <div className="hero-kpi-sub">
                  {bestEconomicResult?.optionName}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.fastest")}</div>
                <div className="hero-kpi-value mono kpi-gold">
                  {t("unit.yrs", { n: (fastestGradResult?.calendarYearsToGraduate ?? 4).toFixed(1) })}
                </div>
                <div className="hero-kpi-sub">
                  {t("kpi.studyTerms", { n: fastestGradResult?.studySemestersCount ?? 8 })}
                  {fastestGradResult && fastestGradResult.coopSemestersCount > 0
                    ? t("kpi.coopSuffix", { n: fastestGradResult.coopSemestersCount })
                    : ""}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">{t("kpi.maxSavings")}</div>
                <div className="hero-kpi-value mono">
                  {money(summary.maxDebtSavingsUsd)}
                </div>
                <div className="hero-kpi-sub">
                  {t("kpi.maxSavingsSub")}
                </div>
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

        {page === "tuition" && (
          <>
            <div className="static-data-note" role="note">
              {t("tuition.staticNote")}
            </div>

            <section className="preset-section" aria-labelledby="presets-heading">
          <div className="preset-bar-header">
            <h2 id="presets-heading" className="section-heading">
              {explorerMode === "combos"
                ? t("explorer.combosHeading", { n: presets.length })
                : t("explorer.directoryHeading", { n: institutions.length })}
            </h2>
            <div className="explorer-mode-tabs" role="tablist" aria-label={t("explorer.tabsAria")}>
              <button
                type="button"
                role="tab"
                aria-selected={explorerMode === "combos"}
                className={`hub-tab ${explorerMode === "combos" ? "active" : ""}`}
                onClick={() => setExplorerMode("combos")}
              >
                {t("explorer.tabCombos", { n: presets.length })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={explorerMode === "directory"}
                className={`hub-tab ${explorerMode === "directory" ? "active" : ""}`}
                onClick={() => setExplorerMode("directory")}
              >
                {t("explorer.tabDirectory", { n: institutions.length })}
              </button>
            </div>
          </div>

          {explorerMode === "combos" ? (
            <>
              <div className="region-pills explorer-subfilter" role="group" aria-label={t("explorer.scopeAria")}>
                {(["ALL", "VN", "GLOBAL"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={presetRegionFilter === r}
                    className={`region-pill ${presetRegionFilter === r ? "active" : ""}`}
                    onClick={() => setPresetRegionFilter(r)}
                  >
                    {r === "ALL"
                      ? t("explorer.allCombos", { n: presets.length })
                      : r === "VN"
                        ? t("explorer.vnCombos", { n: presets.filter((p) => p.region === "VN").length })
                        : t("explorer.globalCombos", { n: presets.filter((p) => p.region !== "VN").length })}
                  </button>
                ))}
                <button
                  type="button"
                  className="region-pill region-pill-cta"
                  onClick={() => setExplorerMode("directory")}
                >
                  {t("explorer.seeAll", { n: institutions.length })}
                </button>
              </div>

              <div className="preset-grid">
                {filteredPresets.map((preset) => {
                  const isActive = preset.id === activePresetId;
                  const copy = PRESET_COPY_I18N[locale][preset.id];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isActive}
                      className={`preset-card ${isActive ? "active" : ""}`}
                      onClick={() => applyPreset(preset)}
                    >
                      <div className="preset-card-top">
                        <span className="preset-card-title">{copy?.label ?? preset.label}</span>
                        <span className={`preset-region-tag region-${preset.region === "VN" ? "vn" : "us"}`}>
                          {preset.region}
                        </span>
                      </div>
                      <span className="preset-card-desc">{copy?.tagline ?? preset.tagline}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="panel directory-inline-panel">
              <div className="modal-search-row">
                <input
                  type="search"
                  className="modal-search-input"
                  placeholder={t("explorer.searchPlaceholder")}
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                />
              </div>

              <div className="region-pills modal-pills">
                {ALL_REGIONS.map((r) => {
                  const count =
                    r === "ALL"
                      ? institutions.length
                      : institutions.filter((i) => i.region === r).length;
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={inlineRegion === r}
                      className={`region-pill ${inlineRegion === r ? "active" : ""}`}
                      onClick={() => {
                        setInlineRegion(r);
                        setInlineVnCity("ALL");
                      }}
                    >
                      {r === "ALL"
                        ? t("explorer.allCount", { n: count })
                        : `${t(`region.${r}` as TKey)} (${count})`}
                    </button>
                  );
                })}
              </div>

              {inlineRegion === "VN" && (
                <div className="region-pills modal-sub-pills" aria-label={t("explorer.vnCitiesAria")}>
                  {VN_CITIES.map((city) => {
                    const count =
                      city === "ALL"
                        ? institutions.filter((i) => i.region === "VN").length
                        : institutions.filter((i) => i.region === "VN" && i.cityOrProvince === city).length;
                    return (
                      <button
                        key={city}
                        type="button"
                        aria-pressed={inlineVnCity === city}
                        className={`region-pill ${inlineVnCity === city ? "active" : ""}`}
                        onClick={() => setInlineVnCity(city)}
                      >
                        {city === "ALL" ? t("explorer.allVn", { n: count }) : `${city} (${count})`}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="catalog-grid">
                {filteredInlineInstitutions.map((inst) => {
                  const scholCount = getScholarshipsForInstitution(inst.id, inst.region).length;
                  return (
                    <div key={inst.id} className="catalog-item catalog-item-static">
                      <div className="catalog-item-top">
                        <span className="catalog-name">{inst.name}</span>
                        <span className={`preset-region-tag region-${inst.region === "VN" ? "vn" : "us"}`}>
                          {inst.cityOrProvince}
                        </span>
                      </div>
                      <div className="catalog-numbers mono">
                        {t("catalog.tuitionLiving", {
                          tuition: money(inst.annualTuitionYears1To2),
                          living: money(inst.annualLivingCost),
                        })}
                      </div>
                      <div className="catalog-meta-row">
                        <span>{inst.totalDegreeCredits === 90 ? t("catalog.deg3") : t("catalog.deg4")}</span>
                        <span>🎓 {t("catalog.scholCount", { n: scholCount })}</span>
                      </div>
                      <div className="inline-slot-actions">
                        {options.map((opt, idx) => (
                          <button
                            key={opt.id}
                            type="button"
                            className="btn-swap-slot"
                            onClick={() => {
                              setOptions((prev) =>
                                prev.map((o, oIdx) =>
                                  oIdx === idx ? institutionToSwapPatch(inst, o.id) : o,
                                ),
                              );
                              showNotice(t("notice.sentToCard", { school: inst.shortName, n: idx + 1 }));
                            }}
                          >
                            {t("catalog.toCard", { n: idx + 1 })}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {filteredInlineInstitutions.length === 0 && (
                  <p className="empty-state">{t("catalog.empty")}</p>
                )}
              </div>
            </div>
          )}
        </section>
          </>
        )}

        {loadingInit ? (
          <div className="panel loading-panel">
            {t("loading.init")}
          </div>
        ) : (
          summary &&
          profile && (
            <>
              {page === "tuition" && (
                <>
                  <DegreeTimelineRibbon
                    results={summary.results}
                    expectedStartingSalary={profile.expectedStartingSalary}
                    currency={currency}
                  />

                  <section className="scenarios-section" aria-labelledby="scenarios-heading">
                <div className="preset-bar-header">
                  <div>
                    <h2 id="scenarios-heading" className="section-heading">
                      {t("scenarios.heading")}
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

                <div className="scenario-grid">
                  {options.map((opt, idx) => {
                    const res = summary.results.find((r) => r.optionId === opt.id);
                    if (!res) return null;
                    const isLowest = res.optionId === summary.lowestDebtOptionId;
                    const isBestEcon = res.optionId === summary.bestEconomicOptionId;
                    const isFastest = res.optionId === summary.fastestGradOptionId;
                    const isTarget = activeTargetResult?.optionId === opt.id;
                    const editorOpen = Boolean(expandedEditors[opt.id]);

                    return (
                      <article
                        key={opt.id}
                        className={`scenario-card risk-border-${res.riskLevel} ${isLowest ? "is-winner" : ""}`}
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
                            onClick={() => {
                              setSwapSlotIndex(idx);
                              setSwapRegionFilter("ALL");
                              setSwapVnCityFilter("ALL");
                              setSwapQuery("");
                            }}
                          >
                            {t("scenario.swap")}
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

                        {res.localCurrencyNote && (
                          <div className="local-currency-note mono">{res.localCurrencyNote}</div>
                        )}

                        {res.escalationNote && (
                          <div className="escalation-note">
                            <span>{res.escalationNote}</span>
                            {res.years.length > 1 && (
                              <span className="escalation-steps mono">
                                {t("scenario.feeSchedule")}{" "}
                                {res.years
                                  .slice(0, 4)
                                  .map((y) => `Y${y.year}: ${money(y.tuition)}`)
                                  .join(" → ")}
                              </span>
                            )}
                          </div>
                        )}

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

                        <div className="badge-row">
                          {isLowest && <span className="status-badge badge-emerald">{t("badge.lowestDebt")}</span>}
                          {isBestEcon && (
                            <span className="status-badge badge-cobalt">{t("badge.bestCost")}</span>
                          )}
                          {isFastest && res.calendarYearsToGraduate < 4 && (
                            <span className="status-badge badge-gold">
                              {t("badge.fast", { n: res.calendarYearsToGraduate.toFixed(1) })}
                            </span>
                          )}
                          <span className={`status-badge badge-risk-${res.riskLevel}`}>
                            {t(`risk.${res.riskLevel}` as TKey)}
                          </span>
                        </div>

                        <div className="debt-hero-box">
                          <div>
                            <div className="debt-hero-label">{t("scenario.gradDebt")}</div>
                            <div className="debt-hero-value mono">
                              {money(res.totalDebtAtGraduation)}
                            </div>
                          </div>
                          <div className="debt-hero-right">
                            <div className="debt-hero-label">{t("scenario.trueCost")}</div>
                            <div className="debt-hero-econ mono">
                              {money(res.trueNetEconomicCostUsd)}
                            </div>
                          </div>
                        </div>

                        <dl className="metric-grid">
                          <div>
                            <dt>{t("metric.gross", { n: res.calendarYearsToGraduate.toFixed(1) })}</dt>
                            <dd className="mono">{money(res.totalGrossCost)}</dd>
                          </div>
                          <div>
                            <dt>{t("metric.aid")}</dt>
                            <dd className="mono text-emerald">{money(res.totalAid)}</dd>
                          </div>
                          <div>
                            <dt>{t("metric.monthly", { n: profile.loanTermYears })}</dt>
                            <dd className="mono">{t("unit.perMonth", { v: money(res.monthlyLoanPayment) })}</dd>
                          </div>
                          <div>
                            <dt>{t("metric.interest")}</dt>
                            <dd className="mono">{money(res.totalLoanInterest)}</dd>
                          </div>
                          <div>
                            <dt>{t("metric.breakEven")}</dt>
                            <dd className="mono">{t("unit.yrs", { n: res.breakEvenRoiYears.toFixed(1) })}</dd>
                          </div>
                          <div>
                            <dt>{t("metric.salaryTiming")}</dt>
                            <dd
                              className={`mono ${
                                res.earlyOrDelayedSalaryImpactUsd > 0
                                  ? "text-emerald"
                                  : res.earlyOrDelayedSalaryImpactUsd < 0
                                    ? "text-crimson"
                                    : ""
                              }`}
                            >
                              {res.earlyOrDelayedSalaryImpactUsd > 0 ? "+" : ""}
                              {money(res.earlyOrDelayedSalaryImpactUsd)}
                            </dd>
                          </div>
                        </dl>

                        {res.alerts.length > 0 && (
                          <div className="alert-stack">
                            {res.alerts.map((alert, aIdx) => (
                              <div
                                key={`${alert.code}-${alert.year ?? aIdx}`}
                                className={`alert-item alert-${alert.severity}`}
                              >
                                <span className="alert-title">
                                  {t(`alert.${alert.code}` as TKey)}
                                  {alert.year ? t("alert.yearSuffix", { n: alert.year }) : ""}
                                </span>
                                <span className="alert-text">{alert.message}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="scenario-footer">
                          <div className="footer-left-links">
                            <button
                              type="button"
                              className="btn-link"
                              aria-expanded={editorOpen}
                              onClick={() =>
                                setExpandedEditors((prev) => ({
                                  ...prev,
                                  [opt.id]: !prev[opt.id],
                                }))
                              }
                            >
                              {editorOpen ? t("scenario.hideEdit") : t("scenario.edit")}
                            </button>
                            <button
                              type="button"
                              className="btn-link"
                              onClick={() => handleJumpToScholarships(opt.id)}
                            >
                              {t("scenario.scholarships")}
                            </button>
                          </div>

                          <button
                            type="button"
                            className={`btn-target ${isTarget ? "active" : ""}`}
                            aria-pressed={isTarget}
                            onClick={() => setTargetOptionId(opt.id)}
                          >
                            {isTarget ? t("scenario.target") : t("scenario.setTarget")}
                          </button>
                        </div>

                        {editorOpen && (
                          <div className="inline-editor">
                            {editorNotices[opt.id] && (
                              <div className="editor-clamp-note" role="status">
                                {editorNotices[opt.id]}
                              </div>
                            )}
                            <label>
                              <span>{t("editor.tuition12")}</span>
                              <input
                                type="number"
                                min={0}
                                max={MAX_DOLLAR_INPUT}
                                step={100}
                                value={opt.annualTuitionYears1To2}
                                onChange={(e) =>
                                  updateOptionField(opt.id, "annualTuitionYears1To2", e.target.value)
                                }
                              />
                            </label>
                            <label>
                              <span>{t("editor.tuition34")}</span>
                              <input
                                type="number"
                                min={0}
                                max={MAX_DOLLAR_INPUT}
                                step={100}
                                value={opt.annualTuitionYears3To4}
                                onChange={(e) =>
                                  updateOptionField(opt.id, "annualTuitionYears3To4", e.target.value)
                                }
                              />
                            </label>
                            <label>
                              <span>{t("editor.living")}</span>
                              <input
                                type="number"
                                min={0}
                                max={MAX_DOLLAR_INPUT}
                                step={100}
                                value={opt.annualLivingCost}
                                onChange={(e) =>
                                  updateOptionField(opt.id, "annualLivingCost", e.target.value)
                                }
                              />
                            </label>
                            <label>
                              <span>{t("editor.meritPct")}</span>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step={5}
                                value={opt.tuitionPercentScholarship ?? 0}
                                onChange={(e) =>
                                  updateOptionField(
                                    opt.id,
                                    "tuitionPercentScholarship",
                                    e.target.value,
                                  )
                                }
                              />
                            </label>
                            <label>
                              <span>{t("editor.meritFixed")}</span>
                              <input
                                type="number"
                                min={0}
                                max={MAX_DOLLAR_INPUT}
                                step={100}
                                value={opt.annualMeritScholarship}
                                onChange={(e) =>
                                  updateOptionField(opt.id, "annualMeritScholarship", e.target.value)
                                }
                              />
                            </label>
                            <label>
                              <span>{t("editor.need")}</span>
                              <input
                                type="number"
                                min={0}
                                max={MAX_DOLLAR_INPUT}
                                step={100}
                                value={opt.annualNeedGrant}
                                onChange={(e) =>
                                  updateOptionField(opt.id, "annualNeedGrant", e.target.value)
                                }
                              />
                            </label>
                            <label>
                              <span>{t("editor.yr1")}</span>
                              <input
                                type="number"
                                min={0}
                                max={MAX_DOLLAR_INPUT}
                                step={100}
                                value={opt.oneTimeEntryGrantUsd ?? 0}
                                onChange={(e) =>
                                  updateOptionField(opt.id, "oneTimeEntryGrantUsd", e.target.value)
                                }
                              />
                            </label>
                            <label>
                              <span>{t("editor.inflation")}</span>
                              <input
                                type="number"
                                min={MIN_INFLATION_INPUT}
                                max={MAX_INFLATION_INPUT}
                                step={0.5}
                                value={opt.tuitionInflationPercent}
                                onChange={(e) =>
                                  updateOptionField(
                                    opt.id,
                                    "tuitionInflationPercent",
                                    e.target.value,
                                  )
                                }
                              />
                            </label>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>

              <ComparisonChart results={summary.results} currency={currency} />

              <PlaybookPanel actions={summary.playbook} currency={currency} />
                </>
              )}

              {page === "scholarships" && (
                <>
                  <ProfileEditorBar
                    profile={profile}
                    hunter={hunter}
                    currency={currency}
                    open={profileEditorOpen}
                    onToggleOpen={() => setProfileEditorOpen((o) => !o)}
                    onProfileChange={setProfile}
                    onHunterChange={setHunter}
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
                    onSwapAndApply={handleSwapAndApply}
                    onGoToTuition={() => navigateTo("tuition")}
                  />
                </>
              )}

              {page === "simulator" && (
                <>
                  <ProfileEditorBar
                    profile={profile}
                    hunter={hunter}
                    currency={currency}
                    open={profileEditorOpen}
                    onToggleOpen={() => setProfileEditorOpen((o) => !o)}
                    onProfileChange={setProfile}
                    onHunterChange={setHunter}
                  />

                  <div className="analysis-split">
                    <WhatIfPanel
                      profile={profile}
                      whatIf={whatIf}
                      baselineInflationPercent={baselineInflationPercent}
                      hasActiveOverrides={hasActiveOverrides}
                      onChange={setWhatIf}
                      onReset={() => setWhatIf({ loseMeritAfterYear1: false })}
                    />
                    <ComparisonChart results={summary.results} currency={currency} />
                  </div>

                  <KnapsackPanel
                    items={aidCatalog}
                    results={summary.results}
                    targetOptionId={activeTargetResult?.optionId ?? ""}
                    targetGapUsd={activeTargetGapUsd}
                    maxWeeklyHours={maxWeeklyHours}
                    optimization={optimization}
                    loading={optimizing}
                    currency={currency}
                    errorMsg={optError}
                    onDismissError={() => setOptError(null)}
                    onTargetOptionChange={setTargetOptionId}
                    onMaxHoursChange={setMaxWeeklyHours}
                  />

                  <section className="panel saved-panel" aria-labelledby="saved-heading">
                <div className="panel-head-row">
                  <div>
                    <h2 id="saved-heading" className="panel-title">
                      {t("saved.heading")}
                    </h2>
                    <p className="panel-subtitle">
                      {t("saved.subtitleBefore")} <code>data/plans.json</code> {t("saved.subtitleAfter")}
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
                  <p className="empty-state">
                    {t("saved.empty")}
                  </p>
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
                </>
              )}
            </>
          )
        )}
      </main>

      {swapSlotIndex !== null && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="swap-modal-title"
          onClick={() => setSwapSlotIndex(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2 id="swap-modal-title" className="panel-title">
                  {t("swap.title", { n: swapSlotIndex + 1 })}
                </h2>
                <p className="panel-subtitle">
                  {t("swap.subtitle", { n: institutions.length })}
                </p>
              </div>
              <button
                type="button"
                className="banner-close"
                aria-label={t("swap.close")}
                onClick={() => setSwapSlotIndex(null)}
              >
                ×
              </button>
            </div>

            <div className="modal-search-row">
              <input
                type="search"
                className="modal-search-input"
                placeholder={t("swap.searchPlaceholder")}
                value={swapQuery}
                onChange={(e) => setSwapQuery(e.target.value)}
              />
            </div>

            <div className="region-pills modal-pills">
              {ALL_REGIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={swapRegionFilter === r}
                  className={`region-pill ${swapRegionFilter === r ? "active" : ""}`}
                  onClick={() => {
                    setSwapRegionFilter(r);
                    setSwapVnCityFilter("ALL");
                  }}
                >
                  {r === "ALL"
                    ? t("explorer.allCount", { n: institutions.length })
                    : t(`region.${r}` as TKey)}
                </button>
              ))}
            </div>

            {swapRegionFilter === "VN" && (
              <div className="region-pills modal-sub-pills" aria-label={t("explorer.vnCitiesAria")}>
                {VN_CITIES.map((city) => (
                  <button
                    key={city}
                    type="button"
                    aria-pressed={swapVnCityFilter === city}
                    className={`region-pill ${swapVnCityFilter === city ? "active" : ""}`}
                    onClick={() => setSwapVnCityFilter(city)}
                  >
                    {city === "ALL" ? t("swap.allCities") : city}
                  </button>
                ))}
              </div>
            )}

            <div className="catalog-grid">
              {filteredSwapInstitutions.map((inst) => {
                const scholCount = getScholarshipsForInstitution(inst.id, inst.region).length;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    className="catalog-item"
                    onClick={() => handleSwapInstitution(inst)}
                  >
                    <div className="catalog-item-top">
                      <span className="catalog-name">{inst.name}</span>
                      <span className={`preset-region-tag region-${inst.region === "VN" ? "vn" : "us"}`}>
                        {inst.cityOrProvince}
                      </span>
                    </div>
                    <div className="catalog-numbers mono">
                      {t("catalog.tuitionLiving", {
                        tuition: money(inst.annualTuitionYears1To2),
                        living: money(inst.annualLivingCost),
                      })}
                    </div>
                    <div className="catalog-meta-row">
                      <span>{inst.totalDegreeCredits === 90 ? t("catalog.deg3") : t("catalog.deg4")}</span>
                      <span>🎓 {t("catalog.scholCount", { n: scholCount })}</span>
                    </div>
                    <div className="catalog-citation">{inst.citationNote}</div>
                  </button>
                );
              })}
              {filteredSwapInstitutions.length === 0 && (
                <p className="empty-state">{t("catalog.empty")}</p>
              )}
            </div>
          </div>
        </div>
      )}

      <footer className="app-footer">
        <p>
          <strong>TuitionPath</strong> ·{" "}
          {t("footer.text", { schools: institutions.length, scholarships: scholarships.length })}
        </p>
      </footer>
    </div>
  );
}
