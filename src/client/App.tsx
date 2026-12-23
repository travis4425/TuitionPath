import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type {
  AidItem,
  AlertCode,
  CollegeOption,
  ComparisonSummary,
  InstitutionBenchmark,
  OptimizationResult,
  RegionCode,
  SavedPlan,
  SimulationResult,
  StudentPreset,
  StudentProfile,
  WhatIfParams,
} from "../core/types";
import { ComparisonChart } from "./components/ComparisonChart";
import { DegreeTimelineRibbon } from "./components/DegreeTimelineRibbon";
import { KnapsackPanel } from "./components/KnapsackPanel";
import { PlaybookPanel } from "./components/PlaybookPanel";
import { WhatIfPanel } from "./components/WhatIfPanel";

const SERIES_COLORS = ["#059669", "#1d4ed8", "#d97706", "#7c3aed", "#0f766e", "#be123c"];
const DEFAULT_MAX_WEEKLY_HOURS = 16;
const MAX_DOLLAR_INPUT = 1_000_000;
const MIN_INFLATION_INPUT = 0;
const MAX_INFLATION_INPUT = 20;

const ALERT_LABELS: Record<AlertCode, string> = {
  ANNUAL_LOAN_SPIKE: "Annual loan spike",
  HIGH_DEBT_TO_INCOME: "High debt-to-income",
  SCHOLARSHIP_LOSS: "Scholarship loss",
  SCHOLARSHIP_EXPIRED_EXTRA_TERM: "Aid expired (Sem 9+)",
  GPA_RETENTION_RISK: "GPA renewal risk",
  FRONTLOADED_AID_DROP: "Year-1 bait grant",
  OVERLOAD_SURCHARGE: "Overload / summer fee",
};

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function formatUsd(value: number): string {
  return usdFormatter.format(value);
}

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
    officialSourceUrl: inst.officialSourceUrl,
    sourceLabel: inst.sourceLabel,
    academicYear: inst.academicYear,
    localCurrencyNote: inst.localCurrencyNote,
    billingBadge: inst.billingBadge,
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
  const [presets, setPresets] = useState<StudentPreset[]>([]);
  const [institutions, setInstitutions] = useState<InstitutionBenchmark[]>([]);
  const [regionFilter, setRegionFilter] = useState<"ALL" | RegionCode>("ALL");
  const [activePresetId, setActivePresetId] = useState<string>("");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [options, setOptions] = useState<CollegeOption[]>([]);
  const [aidCatalog, setAidCatalog] = useState<AidItem[]>([]);
  const [whatIf, setWhatIf] = useState<WhatIfParams>({ loseMeritAfterYear1: false });

  const [summary, setSummary] = useState<ComparisonSummary | null>(null);
  const [markdownExport, setMarkdownExport] = useState<string>("");
  const [csvExport, setCsvExport] = useState<string>("");

  const [maxWeeklyHours, setMaxWeeklyHours] = useState<number>(DEFAULT_MAX_WEEKLY_HOURS);
  const [targetOptionId, setTargetOptionId] = useState<string>("");
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);

  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [planTitle, setPlanTitle] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  const [swapSlotIndex, setSwapSlotIndex] = useState<number | null>(null);
  const [swapRegionFilter, setSwapRegionFilter] = useState<"ALL" | RegionCode>("ALL");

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

  const filteredPresets = useMemo(
    () =>
      regionFilter === "ALL"
        ? presets
        : presets.filter((p) => p.region === regionFilter),
    [presets, regionFilter],
  );

  const filteredSwapInstitutions = useMemo(
    () =>
      swapRegionFilter === "ALL"
        ? institutions
        : institutions.filter((i) => i.region === swapRegionFilter),
    [institutions, swapRegionFilter],
  );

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
          body: JSON.stringify({
            items,
            maxWeeklyHours: hours,
            targetGapUsd,
          }),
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
      // Keep UI usable if saved plans cannot be reached on boot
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
        const [presetsRes, instRes, plansRes] = await Promise.all([
          fetch("/api/presets"),
          fetch("/api/institutions"),
          fetch("/api/plans"),
        ]);
        if (!presetsRes.ok) {
          throw new Error("Could not load verified student presets from the API.");
        }
        const presetsData = (await presetsRes.json()) as { presets: StudentPreset[] };
        const instData = instRes.ok
          ? ((await instRes.json()) as { institutions: InstitutionBenchmark[] })
          : { institutions: [] };
        const plansData = plansRes.ok
          ? ((await plansRes.json()) as { plans: SavedPlan[] })
          : { plans: [] };

        if (!active) return;
        setPresets(presetsData.presets);
        setInstitutions(instData.institutions);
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
    showNotice(`Swapped slot ${swapSlotIndex + 1} to ${inst.name}.`);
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
                  Verified US &amp; Vietnam degree blueprint — credits, aid cliffs, co-ops, and 10-year ROI
                </p>
              </div>
            </div>

            <div className="hero-actions">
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
              {institutions.length || 13} real cited universities (.edu &amp; .edu.vn)
            </span>
            {profile && (
              <span className="hero-profile-note mono">
                {profile.name} · {profile.major} · {formatUsd(profile.expectedStartingSalary)}/yr est. salary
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
                placeholder="e.g., De Anza 2+2 vs USC Merit Fall 2026"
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
                  {formatUsd(lowestDebtResult?.totalDebtAtGraduation ?? 0)}
                </div>
                <div className="hero-kpi-sub">
                  {lowestDebtResult?.optionName} · {formatUsd(lowestDebtResult?.monthlyLoanPayment ?? 0)}/mo
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-label">Best true economic cost</div>
                <div className="hero-kpi-value mono">
                  {formatUsd(bestEconomicResult?.trueNetEconomicCostUsd ?? 0)}
                </div>
                <div className="hero-kpi-sub">
                  {bestEconomicResult?.optionName} (incl. salary timing)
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
                  {formatUsd(summary.maxDebtSavingsUsd)}
                </div>
                <div className="hero-kpi-sub">
                  Spread between best &amp; highest-debt path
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

        <section className="preset-section" aria-labelledby="presets-heading">
          <div className="preset-bar-header">
            <h2 id="presets-heading" className="section-heading">
              Start from a verified pathway preset
            </h2>
            <div className="region-pills" role="group" aria-label="Filter presets by region">
              {(["ALL", "US", "VN"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={regionFilter === r}
                  className={`region-pill ${regionFilter === r ? "active" : ""}`}
                  onClick={() => setRegionFilter(r)}
                >
                  {r === "ALL" ? "All regions" : r === "US" ? "US (.edu)" : "Vietnam (.edu.vn)"}
                </button>
              ))}
            </div>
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
                    <span className={`preset-region-tag region-${preset.region.toLowerCase()}`}>
                      {preset.region}
                    </span>
                  </div>
                  <span className="preset-card-desc">{preset.tagline}</span>
                </button>
              );
            })}
          </div>
        </section>

        {loadingInit ? (
          <div className="panel loading-panel">Loading verified university tuition schedules...</div>
        ) : (
          summary &&
          profile && (
            <>
              <DegreeTimelineRibbon
                results={summary.results}
                expectedStartingSalary={profile.expectedStartingSalary}
              />

              <section className="scenarios-section" aria-labelledby="scenarios-heading">
                <div className="preset-bar-header">
                  <div>
                    <h2 id="scenarios-heading" className="section-heading">
                      Side-by-side university comparison
                    </h2>
                    <p className="panel-subtitle">
                      Click any school’s source link to verify published tuition, or swap any card with another benchmark from our 13-school catalog.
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
                            }}
                          >
                            Swap school
                          </button>
                        </div>

                        <div className="citation-strip">
                          {res.billingBadge && (
                            <span className="citation-chip">{res.billingBadge}</span>
                          )}
                          {res.academicYear && (
                            <span className="citation-chip chip-muted">{res.academicYear}</span>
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
                              {formatUsd(res.totalDebtAtGraduation)}
                            </div>
                          </div>
                          <div className="debt-hero-right">
                            <div className="debt-hero-label">True economic cost</div>
                            <div className="debt-hero-econ mono">
                              {formatUsd(res.trueNetEconomicCostUsd)}
                            </div>
                          </div>
                        </div>

                        <dl className="metric-grid">
                          <div>
                            <dt>Gross cost ({res.calendarYearsToGraduate.toFixed(1)}y)</dt>
                            <dd className="mono">{formatUsd(res.totalGrossCost)}</dd>
                          </div>
                          <div>
                            <dt>Total aid &amp; waivers</dt>
                            <dd className="mono text-emerald">{formatUsd(res.totalAid)}</dd>
                          </div>
                          <div>
                            <dt>Monthly ({profile.loanTermYears}y loan)</dt>
                            <dd className="mono">{formatUsd(res.monthlyLoanPayment)}/mo</dd>
                          </div>
                          <div>
                            <dt>Total interest</dt>
                            <dd className="mono">{formatUsd(res.totalLoanInterest)}</dd>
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
                              {formatUsd(res.earlyOrDelayedSalaryImpactUsd)}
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
                            {editorOpen ? "Hide assumptions" : "Edit assumptions"}
                          </button>

                          <button
                            type="button"
                            className={`btn-target ${isTarget ? "active" : ""}`}
                            aria-pressed={isTarget}
                            onClick={() => setTargetOptionId(opt.id)}
                          >
                            {isTarget ? "Optimizer target" : "Set optimizer target"}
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

              <PlaybookPanel actions={summary.playbook} />

              <div className="analysis-split">
                <WhatIfPanel
                  profile={profile}
                  whatIf={whatIf}
                  baselineInflationPercent={baselineInflationPercent}
                  hasActiveOverrides={hasActiveOverrides}
                  onChange={setWhatIf}
                  onReset={() => setWhatIf({ loseMeritAfterYear1: false })}
                />
                <ComparisonChart results={summary.results} />
              </div>

              <KnapsackPanel
                items={aidCatalog}
                results={summary.results}
                targetOptionId={activeTargetResult?.optionId ?? ""}
                targetGapUsd={activeTargetGapUsd}
                maxWeeklyHours={maxWeeklyHours}
                optimization={optimization}
                loading={optimizing}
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
                              {formatUsd(winner?.totalDebtAtGraduation ?? 0)})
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
                  Published 2025–2026 &amp; 2026–2027 undergraduate tuition and billing rules.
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

            <div className="region-pills modal-pills">
              {(["ALL", "US", "VN"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={swapRegionFilter === r}
                  className={`region-pill ${swapRegionFilter === r ? "active" : ""}`}
                  onClick={() => setSwapRegionFilter(r)}
                >
                  {r === "ALL" ? `All (${institutions.length})` : r === "US" ? "US (.edu)" : "Vietnam (.edu.vn)"}
                </button>
              ))}
            </div>

            <div className="catalog-grid">
              {filteredSwapInstitutions.map((inst) => (
                <button
                  key={inst.id}
                  type="button"
                  className="catalog-item"
                  onClick={() => handleSwapInstitution(inst)}
                >
                  <div className="catalog-item-top">
                    <span className="catalog-name">{inst.name}</span>
                    <span className={`preset-region-tag region-${inst.region.toLowerCase()}`}>
                      {inst.region}
                    </span>
                  </div>
                  <div className="catalog-numbers mono">
                    Tuition: {formatUsd(inst.annualTuitionYears1To2)}/yr · Living: {formatUsd(inst.annualLivingCost)}/yr
                  </div>
                  <div className="catalog-citation">{inst.citationNote}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <footer className="app-footer">
        <p>
          <strong>TuitionPath</strong> · Cosmo Hacks 2026 (College/University division) · Verified benchmark data from official <code>.edu</code> &amp; <code>.edu.vn</code> schedules (1 USD ≈ 25,400 VND for Vietnam equivalents) · Zero runtime API keys required.
        </p>
      </footer>
    </div>
  );
}
