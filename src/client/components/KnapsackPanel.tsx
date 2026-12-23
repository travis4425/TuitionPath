import type { AidItem, OptimizationResult, SimulationResult } from "../../core/types";

interface KnapsackPanelProps {
  items: AidItem[];
  results: SimulationResult[];
  targetOptionId: string;
  targetGapUsd: number;
  maxWeeklyHours: number;
  optimization: OptimizationResult | null;
  loading: boolean;
  errorMsg?: string | null;
  onDismissError?: () => void;
  onTargetOptionChange: (optionId: string) => void;
  onMaxHoursChange: (hours: number) => void;
}

const CATEGORY_LABELS: Record<AidItem["category"], string> = {
  scholarship: "Scholarship",
  grant: "Grant",
  work_study: "Work-Study",
  assistantship: "Assistantship",
};

const CATEGORY_BADGE_CLASS: Record<AidItem["category"], string> = {
  scholarship: "badge-cobalt",
  grant: "badge-emerald",
  work_study: "badge-slate",
  assistantship: "badge-amber",
};

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function KnapsackPanel({
  items,
  results,
  targetOptionId,
  targetGapUsd,
  maxWeeklyHours,
  optimization,
  loading,
  errorMsg,
  onDismissError,
  onTargetOptionChange,
  onMaxHoursChange,
}: KnapsackPanelProps) {
  const selectedIds = new Set(optimization?.selectedItems.map((item) => item.id) ?? []);
  const coveredPct = Math.min(100, Math.max(0, optimization?.gapCoveredPercent ?? 0));

  const sortedItems = [...items].sort((a, b) => {
    const aSelected = selectedIds.has(a.id) ? 1 : 0;
    const bSelected = selectedIds.has(b.id) ? 1 : 0;
    if (aSelected !== bSelected) return bSelected - aSelected;
    return b.annualValueUsd - a.annualValueUsd;
  });

  return (
    <section className="panel" aria-label="Aid and work knapsack optimizer">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Aid &amp; Work Knapsack Optimizer</h2>
          <p className="panel-subtitle">
            0/1 dynamic programming picks the highest-value mix of grants, scholarships, and work within your weekly hour cap
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <label htmlFor="optimizer-target" style={{ fontSize: "0.78rem", fontWeight: 600, color: "#475569" }}>
            Target Gap:
          </label>
          <select
            id="optimizer-target"
            className="target-select"
            value={targetOptionId}
            onChange={(e) => onTargetOptionChange(e.target.value)}
          >
            {results.map((r) => (
              <option key={r.optionId} value={r.optionId}>
                {r.optionName} ({formatUsd(Math.round(r.totalDebtAtGraduation / 4))}/yr)
              </option>
            ))}
          </select>
          {loading && (
            <span className="loading-pill" aria-live="polite">
              <span className="spinner-dot" />
              Optimizing…
            </span>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="banner banner-error" role="alert" style={{ marginBottom: 14 }}>
          <span>{errorMsg}</span>
          {onDismissError && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onDismissError}
              aria-label="Dismiss optimizer error"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      <div className="knapsack-top-grid">
        <div className="knapsack-control-box">
          <div className="slider-label-row">
            <label htmlFor="slider-max-hours">Max Weekly Work Hours</label>
            <span className="slider-readout tabular is-override">{maxWeeklyHours} hrs/wk</span>
          </div>
          <input
            id="slider-max-hours"
            type="range"
            min={0}
            max={30}
            step={1}
            value={maxWeeklyHours}
            onChange={(e) => onMaxHoursChange(Number(e.target.value))}
          />
          <div className="slider-scale tabular">
            <span>0 hrs (Aid only)</span>
            <span>15 hrs</span>
            <span>30 hrs</span>
          </div>
        </div>

        <div className="knapsack-stats">
          <div className="stat-box accent-emerald">
            <span className="stat-label">Gap Covered</span>
            <span className="stat-value tabular">{coveredPct.toFixed(1)}%</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Selected Annual Aid</span>
            <span className="stat-value tabular">
              {formatUsd(optimization?.totalAnnualValueUsd ?? 0)}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Hours Used / Cap</span>
            <span className="stat-value tabular">
              {optimization?.totalWeeklyHours ?? 0} / {maxWeeklyHours} hrs
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Remaining Annual Gap</span>
            <span className="stat-value tabular">
              {formatUsd(optimization?.remainingGapUsd ?? targetGapUsd)}
            </span>
          </div>
        </div>
      </div>

      <div className="progress-wrap">
        <div className="progress-meta tabular">
          <span>
            Annual Gap Target: <strong>{formatUsd(targetGapUsd)}/yr</strong>
          </span>
          <span>
            {formatUsd(optimization?.totalAnnualValueUsd ?? 0)} covered ({coveredPct.toFixed(1)}%)
          </span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={Math.round(coveredPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Annual funding gap covered by optimizer"
        >
          <div className="progress-fill" style={{ width: `${coveredPct}%` }} />
        </div>
      </div>

      <div className="aid-grid">
        {sortedItems.map((item) => {
          const isSelected = selectedIds.has(item.id);
          const hourlyEq =
            item.weeklyHours > 0 ? Math.round(item.annualValueUsd / (item.weeklyHours * 30)) : null;

          return (
            <div
              key={item.id}
              className={`aid-item-card ${isSelected ? "selected" : "skipped"}`}
            >
              <div className="aid-item-main">
                <div className="aid-item-title-row">
                  <span className="aid-item-name">{item.name}</span>
                  <span className={`badge ${CATEGORY_BADGE_CLASS[item.category]}`}>
                    {CATEGORY_LABELS[item.category]}
                  </span>
                  <span className={`badge ${isSelected ? "badge-emerald" : "badge-slate"}`}>
                    {isSelected ? "Selected" : "Skipped"}
                  </span>
                </div>
                {item.notes && <span className="aid-item-notes">{item.notes}</span>}
              </div>

              <div className="aid-item-figures tabular">
                <span className="aid-value">{formatUsd(item.annualValueUsd)}/yr</span>
                <span className="aid-hours">
                  {item.weeklyHours === 0 ? "0 hrs/wk" : `${item.weeklyHours} hrs/wk`}
                </span>
                {hourlyEq !== null && (
                  <span className="aid-efficiency">~${hourlyEq}/hr eq.</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
