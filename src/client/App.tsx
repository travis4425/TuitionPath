import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  applyScholarshipToOption,
  clearScholarshipFromOption,
  getScholarshipsForInstitution,
} from "../core/scholarships";
import {
  REGION_LABELS,
  type AidItem,
  type AlertCode,
  type CollegeOption,
  type ComparisonSummary,
  type DisplayCurrency,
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

const SERIES_COLORS = ["#059669", "#1d4ed8", "#d97706", "#7c3aed", "#0f766e", "#be123c"];
const DEFAULT_MAX_WEEKLY_HOURS = 16;
const MAX_DOLLAR_INPUT = 1_000_000;
const MIN_INFLATION_INPUT = 0;
const MAX_INFLATION_INPUT = 20;
const VN_CITIES = ["ALL", "Hà Nội", "TP.HCM", "Đà Nẵng", "Huế", "Cần Thơ"] as const;
const ALL_REGIONS: Array<"ALL" | RegionCode> = ["ALL", "VN", "US", "SG", "KR", "JP", "AU", "CA", "DE"];

const ALERT_LABELS: Record<AlertCode, string> = {
  ANNUAL_LOAN_SPIKE: "Annual loan spike",
  HIGH_DEBT_TO_INCOME: "High debt-to-income",
  SCHOLARSHIP_LOSS: "Scholarship loss",
  SCHOLARSHIP_EXPIRED_EXTRA_TERM: "Aid expired (Sem 9+)",
  GPA_RETENTION_RISK: "GPA renewal risk",
  FRONTLOADED_AID_DROP: "Year-1 bait grant",
  OVERLOAD_SURCHARGE: "Overload / summer fee",
};

const DEFAULT_HUNTER: StudentHunterProfile = {
  gpaScale4: 3.6,
  ieltsScore: 7.0,
  hasResearchOrOlympiad: true,
  hasCommunityLeadership: true,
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
    bondWarning: inst.bondWarning,
    totalDegreeCredits: inst.totalDegreeCredits,
    annualTuitionYears1To2: inst.annualTuitionYears1To2,
    annualTuitionYears3To4: inst.annualTuitionYears3To4,
    annualLivingCost: inst.annualLivingCost,
    annualMeritScholarship: inst.defaultMeritScholarship ?? 0,
    annualNeedGrant: inst.defaultNeedGrant ?? 0,
    tuitionInflationPercent: inst.tuitionInflationPercent,
    scholarshipRenewalGpa: inst.scholarshipRenewalGpa,
    flatRateMinCredits: inst.flatRateMinCredits,
    flatRateMaxCredits: inst.flatRateMaxCredits,
    perCreditOverloadUsd: inst.perCreditOverloadUsd,
    tuitionPercentScholarship: inst.defaultTuitionPercentScholarship ?? 0,
    oneTimeEntryGrantUsd: 0,
    maxScholarshipSemesters: inst.maxScholarshipSemesters,
    coopSemestersCount: inst.defaultCoopSemesters,
    coopNetEarningsPerTermUsd: inst.coopNetEarningsPerTermUsd,
  };
}

export function App() {
  const [currency, setCurrency] = useState<DisplayCurrency>("USD");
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
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);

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
        REGION_LABELS[inst.region].toLowerCase().includes(q)
      );
    });
  }, [institutions, inlineRegion, inlineVnCity, inlineQuery]);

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
        REGION_LABELS[inst.region].toLowerCase().includes(q)
      );
    });
  }, [institutions, swapRegionFilter, swapVnCityFilter, swapQuery]);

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
    setCurrency(preset.region === "VN" ? "VND" : "USD");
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
      ? `Inflation adjusted to ${min}–${max}%.`
      : isPercent
        ? `Waiver adjusted to 0–100%.`
        : `Amount adjusted to $0–$${max.toLocaleString("en-US")}.`;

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
    showNotice(`Swapped Card #${swapSlotIndex + 1} to ${inst.name}.`);
  };

  const handleApplyScholarship = (optionId: string, scholarship: InstitutionScholarship) => {
    setOptions((prev) =>
      prev.map((opt) => (opt.id === optionId ? applyScholarshipToOption(opt, scholarship) : opt)),
    );
    showNotice(`Applied "${scholarship.name}".`);
  };

  const handleClearScholarship = (optionId: string) => {
    setOptions((prev) =>
      prev.map((opt) => (opt.id === optionId ? clearScholarshipFromOption(opt) : opt)),
    );
    showNotice("Cleared scholarship — showing sticker price.");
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
    showNotice(`Loaded ${institution.shortName} with "${scholarship.name}" into Card #${slotIndex + 1}.`);
    window.scrollTo({ top: 320, behavior: "smooth" });
  };

  const handleJumpToScholarships = (optionId: string) => {
    setFocusedScholOptionId(optionId);
    const el = document.getElementById("scholarship-hub");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || options.length === 0) return;
    const trimmed = planTitle.trim();
    if (!trimmed) {
      setActionError("Enter a short title before saving this plan.");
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
        throw new Error(data.error ?? "Failed to save plan.");
      }
      setSavedPlans((prev) => [data.plan!, ...prev]);
      setPlanTitle("");
      setShowSaveForm(false);
      showNotice(`Saved "${data.plan.title}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save plan.");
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
        throw new Error(data.error ?? "Failed to delete plan.");
      }
      setSavedPlans((prev) => prev.filter((p) => p.id !== plan.id));
      showNotice(`Deleted "${plan.title}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete plan.");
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
    showNotice(`Loaded "${plan.title}".`);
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
                  28 verified universities across 5 Vietnamese cities &amp; 7 countries — scholarships, credits, co-ops, and 10-year ROI
                </p>
              </div>
            </div>

            <div className="hero-actions">
              <div className="currency-toggle" role="group" aria-label="Display currency">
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
                Save plan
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
                  showNotice("Downloaded tuitionpath-comparison.md");
                }}
              >
                Markdown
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
                  showNotice("Downloaded tuitionpath-comparison.csv");
                }}
              >
                CSV
              </button>
            </div>
          </div>

          <div className="hero-meta-row">
            <span className="hero-badge">Cosmo Hacks 2026 — College/University</span>
            <span className="hero-badge badge-gold">
              {institutions.length} verified universities · {scholarships.length} scholarships &amp; hunting tactics
            </span>
            {profile && (
              <span className="hero-profile-note mono">
                {profile.name} · {profile.major} · {money(profile.expectedStartingSalary)}/yr est. salary
              </span>
            )}
          </div>

          {showSaveForm && (
            <form className="save-inline-bar" onSubmit={handleSavePlan}>
              <label htmlFor="save-plan-title" className="save-inline-label">
                Plan snapshot name
              </label>
              <input
                id="save-plan-title"
                type="text"
                maxLength={120}
                placeholder="e.g., HUST vs DUT vs HCMUT 2026"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                autoFocus
              />
              <button type="submit" className="btn btn-hero-primary" disabled={savingPlan}>
                {savingPlan ? "Saving..." : "Confirm save"}
              </button>
              <button
                type="button"
                className="btn btn-hero-ghost"
                onClick={() => setShowSaveForm(false)}
              >
                Cancel
              </button>
            </form>
          )}

          {summary && (
            <div className="hero-kpi-strip" aria-label="Executive recommendation summary">
              <div className="hero-kpi">
                <div className="hero-kpi-label">Lowest graduation debt</div>
                <div className="hero-kpi-value mono kpi-emerald">
                  {money(lowestDebtResult?.totalDebtAtGraduation ?? 0)}
                </div>
                <div className="hero-kpi-sub">
                  {lowestDebtResult?.optionName} · {money(lowestDebtResult?.monthlyLoanPayment ?? 0)}/mo
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">Best true economic cost</div>
                <div className="hero-kpi-value mono">
                  {money(bestEconomicResult?.trueNetEconomicCostUsd ?? 0)}
                </div>
                <div className="hero-kpi-sub">
                  {bestEconomicResult?.optionName}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">Fastest graduation</div>
                <div className="hero-kpi-value mono kpi-gold">
                  {(fastestGradResult?.calendarYearsToGraduate ?? 4).toFixed(1)} yrs
                </div>
                <div className="hero-kpi-sub">
                  {fastestGradResult?.studySemestersCount} study terms
                  {fastestGradResult && fastestGradResult.coopSemestersCount > 0
                    ? ` + ${fastestGradResult.coopSemestersCount} co-op`
                    : ""}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">Max debt savings</div>
                <div className="hero-kpi-value mono">
                  {money(summary.maxDebtSavingsUsd)}
                </div>
                <div className="hero-kpi-sub">
                  Best vs highest-debt pathway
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
              aria-label="Dismiss error"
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

        {profile && (
          <ProfileEditorBar
            profile={profile}
            hunter={hunter}
            currency={currency}
            open={profileEditorOpen}
            onToggleOpen={() => setProfileEditorOpen((o) => !o)}
            onProfileChange={setProfile}
            onHunterChange={setHunter}
          />
        )}

        <section className="preset-section" aria-labelledby="presets-heading">
          <div className="preset-bar-header">
            <h2 id="presets-heading" className="section-heading">
              {explorerMode === "combos"
                ? `Pre-built 3-school combos (${presets.length} mẫu)`
                : `Browse all ${institutions.length} verified universities`}
            </h2>
            <div className="explorer-mode-tabs" role="tablist" aria-label="Choose explorer view">
              <button
                type="button"
                role="tab"
                aria-selected={explorerMode === "combos"}
                className={`hub-tab ${explorerMode === "combos" ? "active" : ""}`}
                onClick={() => setExplorerMode("combos")}
              >
                {presets.length} Bộ mẫu
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={explorerMode === "directory"}
                className={`hub-tab ${explorerMode === "directory" ? "active" : ""}`}
                onClick={() => setExplorerMode("directory")}
              >
                All {institutions.length} Schools (5 VN cities &amp; 7 countries)
              </button>
            </div>
          </div>

          {explorerMode === "combos" ? (
            <>
              <div className="region-pills explorer-subfilter" role="group" aria-label="Filter combos by scope">
                {(["ALL", "VN", "GLOBAL"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={presetRegionFilter === r}
                    className={`region-pill ${presetRegionFilter === r ? "active" : ""}`}
                    onClick={() => setPresetRegionFilter(r)}
                  >
                    {r === "ALL"
                      ? `All ${presets.length} combos`
                      : r === "VN"
                        ? `Việt Nam (${presets.filter((p) => p.region === "VN").length})`
                        : `Global (${presets.filter((p) => p.region !== "VN").length})`}
                  </button>
                ))}
                <button
                  type="button"
                  className="region-pill region-pill-cta"
                  onClick={() => setExplorerMode("directory")}
                >
                  + Xem đủ {institutions.length} trường
                </button>
              </div>

              <div className="preset-grid">
                {filteredPresets.map((preset) => {
                  const isActive = preset.id === activePresetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isActive}
                      className={`preset-card ${isActive ? "active" : ""}`}
                      onClick={() => applyPreset(preset)}
                    >
                      <div className="preset-card-top">
                        <span className="preset-card-title">{preset.label}</span>
                        <span className={`preset-region-tag region-${preset.region === "VN" ? "vn" : "us"}`}>
                          {preset.region}
                        </span>
                      </div>
                      <span className="preset-card-desc">{preset.tagline}</span>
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
                  placeholder="Tìm trường hoặc tỉnh/thành (Hà Nội, TP.HCM, Đà Nẵng, Huế, Cần Thơ, Tokyo, Munich...)"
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
                      {r === "ALL" ? `All (${count})` : `${REGION_LABELS[r]} (${count})`}
                    </button>
                  );
                })}
              </div>

              {inlineRegion === "VN" && (
                <div className="region-pills modal-sub-pills" aria-label="Filter Vietnam provinces/cities">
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
                        {city === "ALL" ? `Tất cả VN (${count})` : `${city} (${count})`}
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
                        Tuition: {money(inst.annualTuitionYears1To2)}/yr · Living: {money(inst.annualLivingCost)}/yr
                      </div>
                      <div className="catalog-meta-row">
                        <span>{inst.totalDegreeCredits === 90 ? "3-Yr Degree" : "4-Yr Degree"}</span>
                        <span>🎓 {scholCount} học bổng</span>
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
                              showNotice(`Đã đưa ${inst.shortName} vào Card #${idx + 1}.`);
                            }}
                          >
                            → Card #{idx + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {filteredInlineInstitutions.length === 0 && (
                  <p className="empty-state">Không tìm thấy trường phù hợp.</p>
                )}
              </div>
            </div>
          )}
        </section>

        {loadingInit ? (
          <div className="panel loading-panel">
            Loading 28 verified universities &amp; scholarship intelligence...
          </div>
        ) : (
          summary &&
          profile && (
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
                      Side-by-side university comparison
                    </h2>
                    <p className="panel-subtitle">
                      Click any school’s source link to verify published tuition, apply scholarships, or swap with any of the {institutions.length} verified universities.
                    </p>
                  </div>
                  {simulating && (
                    <span className="sync-indicator mono" role="status">
                      Recalculating...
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
                            Swap school
                          </button>
                        </div>

                        <div className="citation-strip">
                          {res.cityOrProvince && (
                            <span className="citation-chip">{res.cityOrProvince}</span>
                          )}
                          {res.billingBadge && (
                            <span className="citation-chip chip-muted">{res.billingBadge}</span>
                          )}
                          {res.officialSourceUrl && (
                            <a
                              href={res.officialSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="citation-link"
                            >
                              {res.sourceLabel ?? "Official source"} ↗
                            </a>
                          )}
                        </div>

                        {res.localCurrencyNote && (
                          <div className="local-currency-note mono">{res.localCurrencyNote}</div>
                        )}

                        {res.activeScholarshipName && (
                          <div className="active-schol-pill">
                            <span>🎓 {res.activeScholarshipName}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${res.activeScholarshipName} from ${res.optionName}`}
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
                          {isLowest && <span className="status-badge badge-emerald">Lowest debt</span>}
                          {isBestEcon && (
                            <span className="status-badge badge-cobalt">Best true cost</span>
                          )}
                          {isFastest && res.calendarYearsToGraduate < 4 && (
                            <span className="status-badge badge-gold">
                              Fast ({res.calendarYearsToGraduate.toFixed(1)} yrs)
                            </span>
                          )}
                          <span className={`status-badge badge-risk-${res.riskLevel}`}>
                            {res.riskLevel === "low"
                              ? "Low risk"
                              : res.riskLevel === "moderate"
                                ? "Moderate risk"
                                : "High risk"}
                          </span>
                        </div>

                        <div className="debt-hero-box">
                          <div>
                            <div className="debt-hero-label">Graduation debt</div>
                            <div className="debt-hero-value mono">
                              {money(res.totalDebtAtGraduation)}
                            </div>
                          </div>
                          <div className="debt-hero-right">
                            <div className="debt-hero-label">True economic cost</div>
                            <div className="debt-hero-econ mono">
                              {money(res.trueNetEconomicCostUsd)}
                            </div>
                          </div>
                        </div>

                        <dl className="metric-grid">
                          <div>
                            <dt>Gross cost ({res.calendarYearsToGraduate.toFixed(1)}y)</dt>
                            <dd className="mono">{money(res.totalGrossCost)}</dd>
                          </div>
                          <div>
                            <dt>Total aid &amp; waivers</dt>
                            <dd className="mono text-emerald">{money(res.totalAid)}</dd>
                          </div>
                          <div>
                            <dt>Monthly ({profile.loanTermYears}y loan)</dt>
                            <dd className="mono">{money(res.monthlyLoanPayment)}/mo</dd>
                          </div>
                          <div>
                            <dt>Total interest</dt>
                            <dd className="mono">{money(res.totalLoanInterest)}</dd>
                          </div>
                          <div>
                            <dt>Break-even ROI</dt>
                            <dd className="mono">{res.breakEvenRoiYears.toFixed(1)} yrs</dd>
                          </div>
                          <div>
                            <dt>Salary timing</dt>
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
                                  {ALERT_LABELS[alert.code]}
                                  {alert.year ? ` · Year ${alert.year}` : ""}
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
                              {editorOpen ? "Hide edit" : "Edit"}
                            </button>
                            <button
                              type="button"
                              className="btn-link"
                              onClick={() => handleJumpToScholarships(opt.id)}
                            >
                              Scholarships
                            </button>
                          </div>

                          <button
                            type="button"
                            className={`btn-target ${isTarget ? "active" : ""}`}
                            aria-pressed={isTarget}
                            onClick={() => setTargetOptionId(opt.id)}
                          >
                            {isTarget ? "Optimizer target" : "Set target"}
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
                              <span>Tuition Y1–Y2 ($)</span>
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
                              <span>Tuition Y3+ ($)</span>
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
                              <span>Living / yr ($)</span>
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
                              <span>Merit waiver (%)</span>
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
                              <span>Fixed merit / yr ($)</span>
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
                              <span>Need grant / yr ($)</span>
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
                              <span>Yr-1 only grant ($)</span>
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
                              <span>Inflation (%)</span>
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
              />

              <PlaybookPanel actions={summary.playbook} currency={currency} />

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
                      Saved plans
                    </h2>
                    <p className="panel-subtitle">
                      Stored atomically on disk in <code>data/plans.json</code> with path-traversal protection and backup recovery.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={refreshSavedPlans}
                  >
                    Refresh
                  </button>
                </div>

                {savedPlans.length === 0 ? (
                  <p className="empty-state">
                    No saved plans yet. Click <strong>Save plan</strong> in the header to snapshot this comparison.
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
                              {plan.profile.major} · Lowest debt:{" "}
                              {winner?.optionName ?? "—"} (
                              {money(winner?.totalDebtAtGraduation ?? 0)})
                              {plan.whatIf?.loseMeritAfterYear1 ? " · Merit-loss test" : ""}
                            </span>
                          </div>
                          <div className="saved-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              aria-label={`Load saved plan ${plan.title}`}
                              onClick={() => handleLoadPlan(plan)}
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              aria-label={`Delete saved plan ${plan.title}`}
                              onClick={() => handleDeletePlan(plan)}
                            >
                              Delete
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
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
                  Swap card #{swapSlotIndex + 1} with a verified university
                </h2>
                <p className="panel-subtitle">
                  {institutions.length} published schedules across 5 Vietnamese cities and 7 international destinations.
                </p>
              </div>
              <button
                type="button"
                className="banner-close"
                aria-label="Close catalog picker"
                onClick={() => setSwapSlotIndex(null)}
              >
                ×
              </button>
            </div>

            <div className="modal-search-row">
              <input
                type="search"
                className="modal-search-input"
                placeholder="Search by school name, province/city (Hà Nội, Đà Nẵng, Huế, Cần Thơ, Munich, Tokyo...)"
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
                  {r === "ALL" ? `All (${institutions.length})` : REGION_LABELS[r]}
                </button>
              ))}
            </div>

            {swapRegionFilter === "VN" && (
              <div className="region-pills modal-sub-pills" aria-label="Filter Vietnam provinces/cities">
                {VN_CITIES.map((city) => (
                  <button
                    key={city}
                    type="button"
                    aria-pressed={swapVnCityFilter === city}
                    className={`region-pill ${swapVnCityFilter === city ? "active" : ""}`}
                    onClick={() => setSwapVnCityFilter(city)}
                  >
                    {city === "ALL" ? "Tất cả tỉnh/thành" : city}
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
                      Tuition: {money(inst.annualTuitionYears1To2)}/yr · Living: {money(inst.annualLivingCost)}/yr
                    </div>
                    <div className="catalog-meta-row">
                      <span>{inst.totalDegreeCredits === 90 ? "3-Yr Degree" : "4-Yr Degree"}</span>
                      <span>🎓 {scholCount} scholarship{scholCount === 1 ? "" : "s"}</span>
                    </div>
                    <div className="catalog-citation">{inst.citationNote}</div>
                  </button>
                );
              })}
              {filteredSwapInstitutions.length === 0 && (
                <p className="empty-state">No universities matched your search.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <footer className="app-footer">
        <p>
          <strong>TuitionPath</strong> · Cosmo Hacks 2026 (College/University division) · {institutions.length} verified schools &amp; {scholarships.length} scholarships (1 USD ≈ 25,400 VND) · Zero runtime API keys required.
        </p>
      </footer>
    </div>
  );
}
