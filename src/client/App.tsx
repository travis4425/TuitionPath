import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type {
  AidItem,
  CashflowAlert,
  CollegeOption,
  ComparisonSummary,
  OptimizationResult,
  SavedPlan,
  SimulationResult,
  StudentPreset,
  StudentProfile,
  WhatIfParams,
} from "../core/types";
import { ComparisonChart, SERIES_COLORS } from "./components/ComparisonChart";
import { KnapsackPanel } from "./components/KnapsackPanel";
import { WhatIfPanel } from "./components/WhatIfPanel";

interface SimulateResponse {
  summary: ComparisonSummary;
  markdown: string;
  csv: string;
}

const DEFAULT_MAX_HOURS = 16;
const MAX_ANNUAL_DOLLAR_INPUT = 1_000_000;
const MIN_INFLATION_INPUT = 0;
const MAX_INFLATION_INPUT = 20;

const ALERT_LABELS: Record<CashflowAlert["code"], string> = {
  ANNUAL_LOAN_SPIKE: "Annual Loan Spike",
  HIGH_DEBT_TO_INCOME: "High Debt-to-Income",
  SCHOLARSHIP_LOSS: "Scholarship Loss",
};

const RISK_BADGE_MAP: Record<SimulationResult["riskLevel"], { label: string; className: string }> =
  {
    low: { label: "Low Risk", className: "badge-emerald" },
    moderate: { label: "Moderate Risk", className: "badge-amber" },
    high: { label: "High Risk", className: "badge-crimson" },
  };

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function clampNumber(
  raw: string,
  min: number,
  max: number,
): { value: number; clamped: boolean } {
  if (raw.trim() === "") {
    return { value: min, clamped: false };
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return { value: min, clamped: true };
  }
  if (parsed < min) {
    return { value: min, clamped: true };
  }
  if (parsed > max) {
    return { value: max, clamped: true };
  }
  return { value: parsed, clamped: false };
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
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === "string" && data.error.trim().length > 0) {
      return data.error;
    }
  } catch {
    // Fallback to HTTP status text below.
  }
  return `Request failed (${response.status} ${response.statusText || "Error"})`;
}

export function App() {
  const [presets, setPresets] = useState<StudentPreset[]>([]);
  const [activePresetId, setActivePresetId] = useState<string>("");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [options, setOptions] = useState<CollegeOption[]>([]);
  const [whatIf, setWhatIf] = useState<WhatIfParams>({});
  const [aidCatalog, setAidCatalog] = useState<AidItem[]>([]);

  const [summary, setSummary] = useState<ComparisonSummary | null>(null);
  const [markdownExport, setMarkdownExport] = useState<string>("");
  const [csvExport, setCsvExport] = useState<string>("");

  const [maxWeeklyHours, setMaxWeeklyHours] = useState<number>(DEFAULT_MAX_HOURS);
  const [optimizerOptionId, setOptimizerOptionId] = useState<string>("");
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);

  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [expandedEditors, setExpandedEditors] = useState<Record<string, boolean>>({});
  const [editorNotices, setEditorNotices] = useState<Record<string, string>>({});

  const [saveBarOpen, setSaveBarOpen] = useState<boolean>(false);
  const [saveTitle, setSaveTitle] = useState<string>("");
  const [saveValidationError, setSaveValidationError] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState<boolean>(false);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);

  const [bootLoading, setBootLoading] = useState<boolean>(true);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [optimizing, setOptimizing] = useState<boolean>(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [optError, setOptError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const simSeqRef = useRef(0);
  const optSeqRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);
  const saveInputRef = useRef<HTMLInputElement>(null);
  const presetsRef = useRef<StudentPreset[]>([]);

  useEffect(() => {
    presetsRef.current = presets;
  }, [presets]);

  useEffect(() => {
    if (saveBarOpen) {
      saveInputRef.current?.focus();
    }
  }, [saveBarOpen]);

  const showNotice = useCallback((msg: string) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setStatusMsg(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusMsg((current) => (current === msg ? null : current));
      noticeTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, []);

  const runSimulation = useCallback(
    async (
      nextProfile: StudentProfile,
      nextOptions: CollegeOption[],
      nextWhatIf: WhatIfParams,
    ): Promise<ComparisonSummary | null> => {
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
        if (!res.ok) {
          throw new Error(await readErrorMessage(res));
        }
        const data = (await res.json()) as SimulateResponse;
        if (seq !== simSeqRef.current) return null;
        setSummary(data.summary);
        setMarkdownExport(data.markdown);
        setCsvExport(data.csv);
        setSimError(null);
        return data.summary;
      } catch (err) {
        if (seq === simSeqRef.current) {
          setSimError(err instanceof Error ? err.message : "Failed to run simulation.");
        }
        return null;
      } finally {
        if (seq === simSeqRef.current) {
          setSimulating(false);
        }
      }
    },
    [],
  );

  const runOptimize = useCallback(
    async (items: AidItem[], maxHours: number, targetGapUsd: number) => {
      if (items.length === 0) {
        optSeqRef.current += 1;
        setOptimization(null);
        setOptError(null);
        setOptimizing(false);
        return;
      }
      const seq = ++optSeqRef.current;
      setOptimizing(true);
      try {
        const res = await fetch("/api/optimize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items,
            maxWeeklyHours: maxHours,
            targetGapUsd: Math.max(0, Math.round(targetGapUsd)),
          }),
        });
        if (!res.ok) {
          throw new Error(await readErrorMessage(res));
        }
        const data = (await res.json()) as OptimizationResult;
        if (seq !== optSeqRef.current) return;
        setOptimization(data);
        setOptError(null);
      } catch (err) {
        if (seq === optSeqRef.current) {
          setOptError(err instanceof Error ? err.message : "Failed to optimize aid package.");
        }
      } finally {
        if (seq === optSeqRef.current) {
          setOptimizing(false);
        }
      }
    },
    [],
  );

  const fetchPlans = useCallback(async () => {
    const res = await fetch("/api/plans");
    if (!res.ok) {
      throw new Error(await readErrorMessage(res));
    }
    const data = (await res.json()) as { plans: SavedPlan[] };
    setSavedPlans(data.plans);
  }, []);

  const applyPreset = useCallback((preset: StudentPreset) => {
    simSeqRef.current += 1;
    optSeqRef.current += 1;

    const clonedProfile: StudentProfile = { ...preset.profile };
    const clonedOptions: CollegeOption[] = preset.options.map((o) => ({ ...o }));
    const clonedCatalog: AidItem[] = preset.aidCatalog.map((i) => ({ ...i }));

    setSummary(null);
    setOptimization(null);
    setMarkdownExport("");
    setCsvExport("");
    setSimulating(false);
    setOptimizing(false);
    setSimError(null);
    setOptError(null);
    setEditorNotices({});

    setActivePresetId(preset.id);
    setProfile(clonedProfile);
    setOptions(clonedOptions);
    setWhatIf({});
    setAidCatalog(clonedCatalog);
    setOptimizerOptionId("");
    setExpandedEditors({});
    setMaxWeeklyHours(DEFAULT_MAX_HOURS);
  }, []);

  // Initial load: fetch presets and saved plans.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [presetsRes, plansRes] = await Promise.all([
          fetch("/api/presets"),
          fetch("/api/plans"),
        ]);
        if (!presetsRes.ok) {
          throw new Error(await readErrorMessage(presetsRes));
        }
        if (!plansRes.ok) {
          throw new Error(await readErrorMessage(plansRes));
        }
        const presetsData = (await presetsRes.json()) as { presets: StudentPreset[] };
        const plansData = (await plansRes.json()) as { plans: SavedPlan[] };
        if (!active) return;

        setPresets(presetsData.presets);
        setSavedPlans(plansData.plans);

        if (presetsData.presets.length > 0) {
          applyPreset(presetsData.presets[0]);
        }
      } catch (err) {
        if (active) {
          setSimError(
            err instanceof Error ? err.message : "Could not connect to TuitionPath API server.",
          );
        }
      } finally {
        if (active) {
          setBootLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [applyPreset]);

  // Debounced simulation when profile, options, or whatIf change.
  useEffect(() => {
    if (!profile || options.length === 0) return;
    const timer = window.setTimeout(() => {
      void runSimulation(profile, options, whatIf);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [profile, options, whatIf, runSimulation]);

  // Determine active optimizer target option & annual gap.
  const targetResult = useMemo(() => {
    if (!summary || summary.results.length === 0) return null;
    const matched = summary.results.find((r) => r.optionId === optimizerOptionId);
    if (matched) return matched;
    return (
      summary.results.find((r) => r.optionId === summary.lowestDebtOptionId) ?? summary.results[0]
    );
  }, [summary, optimizerOptionId]);

  const hasSummary = Boolean(summary && summary.results.length > 0);
  const targetGapUsd = targetResult ? Math.round(targetResult.totalDebtAtGraduation / 4) : 0;

  // Debounced optimization when catalog, max hours, or target annual gap changes.
  useEffect(() => {
    if (aidCatalog.length === 0 || !hasSummary) return;
    const timer = window.setTimeout(() => {
      void runOptimize(aidCatalog, maxWeeklyHours, targetGapUsd);
    }, 90);
    return () => window.clearTimeout(timer);
  }, [aidCatalog, maxWeeklyHours, targetGapUsd, hasSummary, runOptimize]);

  const baselineInflation = useMemo(() => {
    if (options.length === 0) return 4;
    const avg =
      options.reduce((sum, option) => sum + option.tuitionInflationPercent, 0) / options.length;
    return Math.round(avg * 2) / 2;
  }, [options]);

  const colorByOptionId = useMemo(() => {
    const map: Record<string, string> = {};
    options.forEach((opt, idx) => {
      map[opt.id] = SERIES_COLORS[idx % SERIES_COLORS.length];
    });
    return map;
  }, [options]);

  const lowestDebtResult = summary?.results.find((r) => r.optionId === summary.lowestDebtOptionId);
  const fastestRoiResult = summary?.results.find((r) => r.optionId === summary.fastestRoiOptionId);
  const highestDebtAmount = summary
    ? summary.results.reduce((max, r) => Math.max(max, r.totalDebtAtGraduation), 0)
    : 0;

  const updateOptionField = <K extends keyof CollegeOption>(
    optionId: string,
    field: K,
    value: CollegeOption[K],
  ) => {
    setOptions((prev) =>
      prev.map((option) => (option.id === optionId ? { ...option, [field]: value } : option)),
    );
  };

  const updateNumericField = (
    optionId: string,
    field:
      | "annualTuitionYears1To2"
      | "annualTuitionYears3To4"
      | "annualLivingCost"
      | "annualMeritScholarship"
      | "annualNeedGrant"
      | "tuitionInflationPercent",
    raw: string,
    min: number,
    max: number,
    label: string,
    unitFormatter: (v: number) => string,
  ) => {
    const { value, clamped } = clampNumber(raw, min, max);
    updateOptionField(optionId, field, value);
    setEditorNotices((prev) => {
      if (clamped) {
        return {
          ...prev,
          [optionId]: `${label} clamped to valid range (${unitFormatter(min)}–${unitFormatter(max)}).`,
        };
      }
      if (!(optionId in prev)) return prev;
      const next = { ...prev };
      delete next[optionId];
      return next;
    });
  };

  const toggleEditor = (optionId: string) => {
    setExpandedEditors((prev) => ({ ...prev, [optionId]: !prev[optionId] }));
  };

  const handleOpenSaveBar = () => {
    if (!profile) return;
    setSaveValidationError(null);
    if (!saveBarOpen) {
      const defaultTitle = `${profile.major} — ${whatIf.loseMeritAfterYear1 ? "Merit Loss Stress Test" : "Baseline Plan"}`;
      setSaveTitle(defaultTitle);
    }
    setSaveBarOpen((prev) => !prev);
  };

  const handleSavePlan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!profile || options.length === 0) return;

    const trimmed = saveTitle.trim();
    if (trimmed.length === 0) {
      setSaveValidationError("Please enter a title for your plan.");
      return;
    }

    setSavingPlan(true);
    setSaveValidationError(null);
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmed,
          profile,
          options,
          whatIf,
        }),
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res));
      }
      const data = (await res.json()) as { plan: SavedPlan };
      setSavedPlans((prev) => [data.plan, ...prev]);
      setSaveTitle("");
      setSaveBarOpen(false);
      setActionError(null);
      showNotice(`Saved "${data.plan.title}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save plan.");
    } finally {
      setSavingPlan(false);
    }
  };

  const handleLoadPlan = (plan: SavedPlan) => {
    simSeqRef.current += 1;
    optSeqRef.current += 1;

    setProfile({ ...plan.profile });
    setOptions(plan.options.map((o) => ({ ...o })));
    setWhatIf({ ...plan.whatIf });
    setSummary(plan.summary);
    setOptimization(null);
    setMarkdownExport("");
    setCsvExport("");
    setSimulating(false);
    setOptimizing(false);
    setSimError(null);
    setOptError(null);
    setEditorNotices({});
    setOptimizerOptionId("");
    setExpandedEditors({});

    const planIds = new Set(plan.options.map((o) => o.id));
    const matchedPreset = presetsRef.current.find((preset) =>
      preset.options.every((opt) => planIds.has(opt.id)),
    );
    if (matchedPreset) {
      setActivePresetId(matchedPreset.id);
      setAidCatalog(matchedPreset.aidCatalog.map((i) => ({ ...i })));
    } else {
      setActivePresetId("");
    }
    showNotice(`Loaded "${plan.title}".`);
  };

  const handleDeletePlan = async (plan: SavedPlan) => {
    setDeletingPlanId(plan.id);
    try {
      const res = await fetch(`/api/plans/${encodeURIComponent(plan.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res));
      }
      setSavedPlans((prev) => prev.filter((item) => item.id !== plan.id));
      setActionError(null);
      showNotice(`Deleted "${plan.title}".`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete plan.");
      void fetchPlans().catch(() => {
        // Keep current error banner visible.
      });
    } finally {
      setDeletingPlanId(null);
    }
  };

  const handleExportMarkdown = () => {
    if (!markdownExport) return;
    triggerDownload("tuitionpath-comparison.md", markdownExport, "text/markdown;charset=utf-8");
    showNotice("Downloaded tuitionpath-comparison.md");
  };

  const handleExportCsv = () => {
    if (!csvExport) return;
    triggerDownload("tuitionpath-comparison.csv", csvExport, "text/csv;charset=utf-8");
    showNotice("Downloaded tuitionpath-comparison.csv");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3 17l5-5 4 4 8-9"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M15 7h5v5"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <div className="brand-title-row">
                <h1 className="brand-title">TuitionPath</h1>
                <span className="event-badge">Cosmo Hacks 2026 · College/University</span>
              </div>
              <p className="brand-subtitle">4-Year College Finance &amp; Aid Optimizer</p>
            </div>
          </div>

          <div className="topbar-actions">
            {simulating && (
              <span className="loading-pill" aria-live="polite">
                <span className="spinner-dot" />
                Updating…
              </span>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={!profile || options.length === 0}
              onClick={handleOpenSaveBar}
              aria-expanded={saveBarOpen}
            >
              Save Plan
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!markdownExport}
              onClick={handleExportMarkdown}
            >
              Export Markdown
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!csvExport}
              onClick={handleExportCsv}
            >
              Export CSV
            </button>
          </div>
        </div>

        {saveBarOpen && (
          <form className="save-bar" onSubmit={handleSavePlan}>
            <div className="save-bar-inner">
              <label htmlFor="save-plan-title">Plan Title</label>
              <input
                ref={saveInputRef}
                id="save-plan-title"
                type="text"
                maxLength={120}
                value={saveTitle}
                placeholder="e.g., CS Transfer vs Private Merit (2026)"
                onChange={(e) => {
                  setSaveTitle(e.target.value);
                  if (saveValidationError) setSaveValidationError(null);
                }}
              />
              <button type="submit" className="btn btn-primary" disabled={savingPlan}>
                {savingPlan ? "Saving…" : "Confirm Save"}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setSaveBarOpen(false);
                  setSaveValidationError(null);
                }}
              >
                Cancel
              </button>
              {saveValidationError && (
                <span className="save-bar-error" role="alert">
                  {saveValidationError}
                </span>
              )}
            </div>
          </form>
        )}
      </header>

      <main className="main-container">
        {simError && (
          <div className="banner banner-error" role="alert">
            <span>{simError}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSimError(null)}
              aria-label="Dismiss simulation error"
            >
              Dismiss
            </button>
          </div>
        )}

        {actionError && (
          <div className="banner banner-error" role="alert">
            <span>{actionError}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActionError(null)}
              aria-label="Dismiss plan error"
            >
              Dismiss
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="banner banner-success" role="status" aria-live="polite">
            <span>{statusMsg}</span>
          </div>
        )}

        {/* One-Click Preset Bar */}
        <section className="preset-section" aria-label="Student scenario presets">
          <div className="preset-header-row">
            <span className="preset-label">One-Click Student Presets</span>
            {profile && (
              <div className="profile-chip tabular">
                <strong>{profile.name}</strong>
                <span className="dot">•</span>
                <span>{profile.major}</span>
                <span className="dot">•</span>
                <span>{formatUsd(profile.expectedStartingSalary)}/yr est. salary</span>
                <span className="dot">•</span>
                <span>{formatUsd(profile.annualFamilyContribution)}/yr family</span>
              </div>
            )}
          </div>

          <div className="preset-grid">
            {presets.map((preset) => {
              const isActive = preset.id === activePresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="preset-card"
                  aria-pressed={isActive}
                  onClick={() => applyPreset(preset)}
                >
                  <div className="preset-card-top">
                    <span className="preset-name">{preset.label}</span>
                    {isActive && <span className="preset-active-pill">Active</span>}
                  </div>
                  <span className="preset-tagline">{preset.tagline}</span>
                </button>
              );
            })}
          </div>
        </section>

        {bootLoading && (
          <div className="panel" style={{ textAlign: "center", padding: "40px 20px" }}>
            <span className="loading-pill">
              <span className="spinner-dot" />
              Loading TuitionPath financial engine…
            </span>
          </div>
        )}

        {/* Executive Winner Banner */}
        {summary && lowestDebtResult && fastestRoiResult && (
          <section className="kpi-banner" aria-label="Executive comparison highlights">
            <div className="kpi-tile emerald">
              <span className="kpi-eyebrow">Lowest Debt Path</span>
              <span className="kpi-value tabular">
                {formatUsd(lowestDebtResult.totalDebtAtGraduation)}
              </span>
              <span className="kpi-detail">
                <strong>{lowestDebtResult.optionName}</strong> ·{" "}
                <span className="tabular">{formatUsd(lowestDebtResult.monthlyLoanPayment)}/mo</span>{" "}
                over {profile?.loanTermYears ?? 10} yrs
              </span>
            </div>

            <div className="kpi-tile cobalt">
              <span className="kpi-eyebrow">Fastest ROI Path</span>
              <span className="kpi-value tabular">
                {fastestRoiResult.breakEvenRoiYears.toFixed(1)} yrs
              </span>
              <span className="kpi-detail">
                <strong>{fastestRoiResult.optionName}</strong> break-even payback period
              </span>
            </div>

            <div className="kpi-tile slate">
              <span className="kpi-eyebrow">Max Debt Savings</span>
              <span className="kpi-value tabular">{formatUsd(summary.maxDebtSavingsUsd)}</span>
              <span className="kpi-detail">
                Saved vs highest-debt path (
                <span className="tabular">{formatUsd(highestDebtAmount)}</span>)
              </span>
            </div>
          </section>
        )}

        {/* Side-by-Side Scenario Comparison Grid */}
        {summary && profile && (
          <section aria-label="College option comparison cards">
            <div className="scenario-grid">
              {summary.results.map((result) => {
                const option = options.find((o) => o.id === result.optionId);
                const isLowestDebt = result.optionId === summary.lowestDebtOptionId;
                const isFastestRoi = result.optionId === summary.fastestRoiOptionId;
                const isEditorOpen = Boolean(expandedEditors[result.optionId]);
                const isOptimizerTarget = targetResult?.optionId === result.optionId;
                const riskInfo = RISK_BADGE_MAP[result.riskLevel];
                const seriesColor = colorByOptionId[result.optionId] ?? SERIES_COLORS[0];

                return (
                  <article
                    key={result.optionId}
                    className={`scenario-card ${isLowestDebt ? "is-winner" : ""} ${
                      result.riskLevel === "high" ? "is-high-risk" : ""
                    }`}
                  >
                    <div className="scenario-card-header">
                      <div className="scenario-name-row">
                        <span
                          className="scenario-color-dot"
                          style={{ backgroundColor: seriesColor }}
                          aria-hidden="true"
                        />
                        <h2 className="scenario-name">{result.optionName}</h2>
                      </div>
                      <div className="badge-row">
                        {isLowestDebt && <span className="badge badge-emerald">Lowest Debt</span>}
                        {isFastestRoi && <span className="badge badge-cobalt">Fastest ROI</span>}
                        <span className={`badge ${riskInfo.className}`}>{riskInfo.label}</span>
                      </div>
                    </div>

                    <div className="debt-hero">
                      <span className="debt-hero-label">Total Debt</span>
                      <span className="debt-hero-value tabular">
                        {formatUsd(result.totalDebtAtGraduation)}
                      </span>
                    </div>

                    <div className="metrics-grid tabular">
                      <div className="metric-item">
                        <span className="metric-label">Gross 4-Yr Cost</span>
                        <span className="metric-value">{formatUsd(result.totalGrossCost)}</span>
                      </div>
                      <div className="metric-item">
                        <span className="metric-label">Total Aid</span>
                        <span className="metric-value positive">{formatUsd(result.totalAid)}</span>
                      </div>
                      <div className="metric-item">
                        <span className="metric-label">
                          Monthly Payment ({profile.loanTermYears}-yr)
                        </span>
                        <span className="metric-value">
                          {formatUsd(result.monthlyLoanPayment)}/mo
                        </span>
                      </div>
                      <div className="metric-item">
                        <span className="metric-label">Total Interest</span>
                        <span className="metric-value">{formatUsd(result.totalLoanInterest)}</span>
                      </div>
                      <div className="metric-item">
                        <span className="metric-label">Break-Even ROI</span>
                        <span className="metric-value">
                          {result.breakEvenRoiYears.toFixed(1)} yrs
                        </span>
                      </div>
                      <div className="metric-item">
                        <span className="metric-label">Family + Work Paid</span>
                        <span className="metric-value">
                          {formatUsd(result.totalFamilyPaid + result.totalWorkIncome)}
                        </span>
                      </div>
                    </div>

                    {result.alerts.length > 0 && (
                      <div className="alerts-stack" aria-label={`Alerts for ${result.optionName}`}>
                        {result.alerts.map((alert, idx) => (
                          <div
                            key={`${alert.code}-${alert.year ?? "all"}-${idx}`}
                            className={`alert-item ${alert.severity}`}
                            role="note"
                          >
                            <span className="alert-code">
                              {ALERT_LABELS[alert.code]}
                              {alert.year ? ` · Year ${alert.year}` : ""}
                            </span>
                            <span>{alert.message}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="card-footer-actions">
                      <button
                        type="button"
                        className="editor-toggle"
                        aria-expanded={isEditorOpen}
                        onClick={() => toggleEditor(result.optionId)}
                      >
                        {isEditorOpen ? "▾ Hide assumptions" : "▸ Edit assumptions"}
                      </button>

                      <button
                        type="button"
                        className="target-chip-btn"
                        aria-pressed={isOptimizerTarget}
                        onClick={() => setOptimizerOptionId(result.optionId)}
                      >
                        {isOptimizerTarget ? "Optimizer Target" : "Target in Optimizer"}
                      </button>
                    </div>

                    {isEditorOpen && option && (
                      <div className="inline-editor">
                        <div className="field">
                          <label htmlFor={`${option.id}-t12`}>Tuition Y1–Y2 ($)</label>
                          <input
                            id={`${option.id}-t12`}
                            type="number"
                            min={0}
                            max={MAX_ANNUAL_DOLLAR_INPUT}
                            step={500}
                            value={option.annualTuitionYears1To2}
                            onChange={(e) =>
                              updateNumericField(
                                option.id,
                                "annualTuitionYears1To2",
                                e.target.value,
                                0,
                                MAX_ANNUAL_DOLLAR_INPUT,
                                "Tuition Y1–Y2",
                                formatUsd,
                              )
                            }
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`${option.id}-t34`}>Tuition Y3–Y4 ($)</label>
                          <input
                            id={`${option.id}-t34`}
                            type="number"
                            min={0}
                            max={MAX_ANNUAL_DOLLAR_INPUT}
                            step={500}
                            value={option.annualTuitionYears3To4}
                            onChange={(e) =>
                              updateNumericField(
                                option.id,
                                "annualTuitionYears3To4",
                                e.target.value,
                                0,
                                MAX_ANNUAL_DOLLAR_INPUT,
                                "Tuition Y3–Y4",
                                formatUsd,
                              )
                            }
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`${option.id}-living`}>Living Cost / yr ($)</label>
                          <input
                            id={`${option.id}-living`}
                            type="number"
                            min={0}
                            max={MAX_ANNUAL_DOLLAR_INPUT}
                            step={250}
                            value={option.annualLivingCost}
                            onChange={(e) =>
                              updateNumericField(
                                option.id,
                                "annualLivingCost",
                                e.target.value,
                                0,
                                MAX_ANNUAL_DOLLAR_INPUT,
                                "Living Cost",
                                formatUsd,
                              )
                            }
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`${option.id}-merit`}>Merit Scholarship ($)</label>
                          <input
                            id={`${option.id}-merit`}
                            type="number"
                            min={0}
                            max={MAX_ANNUAL_DOLLAR_INPUT}
                            step={500}
                            value={option.annualMeritScholarship}
                            onChange={(e) =>
                              updateNumericField(
                                option.id,
                                "annualMeritScholarship",
                                e.target.value,
                                0,
                                MAX_ANNUAL_DOLLAR_INPUT,
                                "Merit Scholarship",
                                formatUsd,
                              )
                            }
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`${option.id}-need`}>Need Grant / yr ($)</label>
                          <input
                            id={`${option.id}-need`}
                            type="number"
                            min={0}
                            max={MAX_ANNUAL_DOLLAR_INPUT}
                            step={250}
                            value={option.annualNeedGrant}
                            onChange={(e) =>
                              updateNumericField(
                                option.id,
                                "annualNeedGrant",
                                e.target.value,
                                0,
                                MAX_ANNUAL_DOLLAR_INPUT,
                                "Need Grant",
                                formatUsd,
                              )
                            }
                          />
                        </div>
                        <div className="field">
                          <label htmlFor={`${option.id}-infl`}>Inflation (%)</label>
                          <input
                            id={`${option.id}-infl`}
                            type="number"
                            min={MIN_INFLATION_INPUT}
                            max={MAX_INFLATION_INPUT}
                            step={0.5}
                            value={option.tuitionInflationPercent}
                            onChange={(e) =>
                              updateNumericField(
                                option.id,
                                "tuitionInflationPercent",
                                e.target.value,
                                MIN_INFLATION_INPUT,
                                MAX_INFLATION_INPUT,
                                "Inflation %",
                                (v) => `${v}%`,
                              )
                            }
                          />
                        </div>
                        {editorNotices[option.id] && (
                          <p className="field-hint save-bar-error" role="status">
                            {editorNotices[option.id]}
                          </p>
                        )}
                        {whatIf.tuitionInflationPercentOverride !== undefined && (
                          <p className="field-hint">
                            Note: What-If Inflation override ({whatIf.tuitionInflationPercentOverride}
                            %) is currently active across all schools.
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* What-If Stress Tester + SVG Comparison Charts */}
        {summary && profile && (
          <div className="analytics-grid">
            <WhatIfPanel
              profile={profile}
              whatIf={whatIf}
              baselineInflation={baselineInflation}
              onChange={setWhatIf}
              onReset={() => setWhatIf({})}
            />
            <ComparisonChart summary={summary} colorByOptionId={colorByOptionId} />
          </div>
        )}

        {/* Aid & Work Knapsack Optimizer */}
        {summary && aidCatalog.length > 0 && targetResult && (
          <KnapsackPanel
            items={aidCatalog}
            results={summary.results}
            targetOptionId={targetResult.optionId}
            targetGapUsd={targetGapUsd}
            maxWeeklyHours={maxWeeklyHours}
            optimization={optimization}
            loading={optimizing}
            errorMsg={optError}
            onDismissError={() => setOptError(null)}
            onTargetOptionChange={setOptimizerOptionId}
            onMaxHoursChange={setMaxWeeklyHours}
          />
        )}

        {/* Saved Plans Drawer / Section */}
        <section className="panel" aria-label="Saved plans">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Saved Plans</h2>
              <p className="panel-subtitle">
                Persist snapshots locally in JSON to compare tradeoffs across advising sessions
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!profile || options.length === 0}
              onClick={handleOpenSaveBar}
            >
              + Save Current Plan
            </button>
          </div>

          {savedPlans.length === 0 ? (
            <div className="empty-state">
              No saved plans yet. Click <strong>Save Plan</strong> above to snapshot this comparison.
            </div>
          ) : (
            <div className="plans-list">
              {savedPlans.map((plan) => {
                const winner = plan.summary.results.find(
                  (r) => r.optionId === plan.summary.lowestDebtOptionId,
                );
                return (
                  <div className="plan-row" key={plan.id}>
                    <div className="plan-info">
                      <span className="plan-title">{plan.title}</span>
                      <span className="plan-meta tabular">
                        {formatDate(plan.createdAt)} · {plan.profile.major} · Lowest Debt:{" "}
                        <strong>
                          {winner ? `${winner.optionName} (${formatUsd(winner.totalDebtAtGraduation)})` : "N/A"}
                        </strong>
                        {plan.whatIf.loseMeritAfterYear1 ? " · Merit Loss Stress Test" : ""}
                      </span>
                    </div>
                    <div className="plan-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        aria-label={`Load plan: ${plan.title}`}
                        onClick={() => handleLoadPlan(plan)}
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        aria-label={`Delete plan: ${plan.title}`}
                        disabled={deletingPlanId === plan.id}
                        onClick={() => void handleDeletePlan(plan)}
                      >
                        {deletingPlanId === plan.id ? "Deleting…" : "Delete"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <span>TuitionPath · 100% local simulation ($0 runtime cost, zero external API keys)</span>
        <span>Built for Cosmo Hacks 2026 · College/University Division</span>
      </footer>
    </div>
  );
}
