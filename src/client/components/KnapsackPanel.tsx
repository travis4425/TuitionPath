import type {
  AidItem,
  AppliedKnapsackState,
  DisplayCurrency,
  OptimizationResult,
  SimulationResult,
} from "../../core/types";
import { formatMoney } from "../format";
import { useI18nTheme } from "../i18n";

interface KnapsackPanelProps {
  items: AidItem[];
  results: SimulationResult[];
  targetOptionId: string;
  targetGapUsd: number;
  maxWeeklyHours: number;
  optimization: OptimizationResult | null;
  loading: boolean;
  currency: DisplayCurrency;
  errorMsg?: string | null;
  appliedPackage: AppliedKnapsackState | null;
  onDismissError?: () => void;
  onTargetOptionChange: (optionId: string) => void;
  onMaxHoursChange: (hours: number) => void;
  onApplyPackage: () => void;
  onUndoPackage: () => void;
}

const CATEGORY_BADGE_CLASS: Record<AidItem["category"], string> = {
  scholarship: "badge-cobalt",
  grant: "badge-emerald",
  work_study: "badge-slate",
  assistantship: "badge-amber",
};

export function KnapsackPanel({
  items,
  results,
  targetOptionId,
  targetGapUsd,
  maxWeeklyHours,
  optimization,
  loading,
  currency,
  errorMsg,
  appliedPackage,
  onDismissError,
  onTargetOptionChange,
  onMaxHoursChange,
  onApplyPackage,
  onUndoPackage,
}: KnapsackPanelProps) {
  const { language, localizeAidItem, t } = useI18nTheme();
  const formatUsd = (amount: number) => formatMoney(amount, currency, language);
  const selectedIds = new Set(optimization?.selectedItems.map((item) => item.id) ?? []);
  const coveredPct = Math.min(100, Math.max(0, optimization?.gapCoveredPercent ?? 0));

  const sortedItems = [...items].sort((a, b) => {
    const aSelected = selectedIds.has(a.id) ? 1 : 0;
    const bSelected = selectedIds.has(b.id) ? 1 : 0;
    if (aSelected !== bSelected) return bSelected - aSelected;
    return b.annualValueUsd - a.annualValueUsd;
  });

  return (
    <section className="knapsack-panel" aria-label={t("knap.aria")}>
      <div className="panel-header">
        <div>
          <h2 className="panel-title">{t("knap.title")}</h2>
          <p className="panel-subtitle">
            {t("knap.subtitle")}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <label htmlFor="optimizer-target" className="knapsack-target-label">
            {t("knap.targetGap")}
          </label>
          <select
            id="optimizer-target"
            className="target-select"
            value={targetOptionId}
            onChange={(e) => onTargetOptionChange(e.target.value)}
          >
            {results.map((r) => (
              <option key={r.optionId} value={r.optionId}>
                {r.optionName} ({t("unit.perYear", { v: formatUsd(Math.round(r.totalDebtAtGraduation / Math.max(1, r.calendarYearsToGraduate))) })})
              </option>
            ))}
          </select>
          {loading && (
            <span className="loading-pill" aria-live="polite">
              <span className="spinner-dot" />
              {t("knap.optimizing")}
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
              aria-label={t("knap.dismissAria")}
            >
              {t("knap.dismiss")}
            </button>
          )}
        </div>
      )}

      <div className="knapsack-top-grid">
        <div className="knapsack-control-box">
          <div className="slider-label-row">
            <label htmlFor="slider-max-hours">{t("knap.maxHours")}</label>
            <span className="slider-readout tabular is-override">{t("unit.hrsWk", { n: maxWeeklyHours })}</span>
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
            <span>{t("knap.aidOnly")}</span>
            <span>{t("unit.hrs", { n: 15 })}</span>
            <span>{t("unit.hrs", { n: 30 })}</span>
          </div>
        </div>

        <div className="knapsack-stats">
          <div className="stat-box accent-emerald">
            <span className="stat-label">{t("knap.gapCovered")}</span>
            <span className="stat-value tabular">{coveredPct.toFixed(1)}%</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">{t("knap.selectedAid")}</span>
            <span className="stat-value tabular">
              {formatUsd(optimization?.totalAnnualValueUsd ?? 0)}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">{t("knap.hoursUsed")}</span>
            <span className="stat-value tabular">
              {t("knap.hoursOf", { used: optimization?.totalWeeklyHours ?? 0, cap: maxWeeklyHours })}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">{t("knap.remaining")}</span>
            <span className="stat-value tabular">
              {formatUsd(optimization?.remainingGapUsd ?? targetGapUsd)}
            </span>
          </div>
        </div>
      </div>

      <div className="progress-wrap">
        <div className="progress-meta tabular">
          <span>
            {t("knap.gapTarget")} <strong>{t("unit.perYear", { v: formatUsd(targetGapUsd) })}</strong>
          </span>
          <span>
            {t("knap.covered", { v: formatUsd(optimization?.totalAnnualValueUsd ?? 0), pct: coveredPct.toFixed(1) })}
          </span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={Math.round(coveredPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t("knap.progressAria")}
        >
          <div className="progress-fill" style={{ width: `${coveredPct}%` }} />
        </div>
      </div>

      <div className="knap-apply-bar">
        <div className="knap-apply-actions">
          <button
            type="button"
            className="btn btn-apply-schol btn-sm"
            disabled={!optimization || optimization.totalAnnualValueUsd <= 0 || loading}
            title={
              !optimization || optimization.totalAnnualValueUsd <= 0
                ? t("knap.applyDisabledZero")
                : undefined
            }
            onClick={onApplyPackage}
          >
            {t("knap.applyBtn")}
          </button>
          {appliedPackage && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onUndoPackage}
            >
              {t("knap.undoBtn")}
            </button>
          )}
        </div>
        {appliedPackage && (
          <span className="knap-applied-status" role="status">
            {t("knap.appliedBanner", {
              amount: formatUsd(appliedPackage.addedAnnualUsd),
              count: appliedPackage.itemCount,
              hours: appliedPackage.totalWeeklyHours,
              school: appliedPackage.targetOptionName,
            })}
          </span>
        )}
      </div>

      <div className="aid-grid">
        {sortedItems.map((rawItem) => {
          const item = localizeAidItem(rawItem);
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
                    {t(`aidcat.${item.category}`)}
                  </span>
                  <span className={`badge ${isSelected ? "badge-emerald" : "badge-slate"}`}>
                    {isSelected ? t("knap.selected") : t("knap.skipped")}
                  </span>
                </div>
                {item.notes && <span className="aid-item-notes">{item.notes}</span>}
              </div>

              <div className="aid-item-figures tabular">
                <span className="aid-value">{t("unit.perYear", { v: formatUsd(item.annualValueUsd) })}</span>
                <span className="aid-hours">
                  {t("unit.hrsWk", { n: item.weeklyHours })}
                </span>
                {hourlyEq !== null && (
                  <span className="aid-efficiency">
                    {t("knap.hourlyEq", { v: formatUsd(hourlyEq) })}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
