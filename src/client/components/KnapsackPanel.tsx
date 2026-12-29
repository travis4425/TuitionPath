import { useState, type FormEvent } from "react";
import { getEffectiveTermHourCap } from "../../core/country-policies";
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
  baselineAnnualGapUsd?: number;
  hypotheticalAnnualGapUsd?: number;
  hasHypotheticalAid?: boolean;
  includeHypotheticalAid?: boolean;
  onToggleIncludeHypotheticalAid?: (include: boolean) => void;
  maxWeeklyHours: number;
  weeksPerYear: number;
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
  onAddCustomItem: (item: AidItem) => void;
  onRemoveCustomItem: (id: string) => void;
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
  baselineAnnualGapUsd,
  hypotheticalAnnualGapUsd,
  hasHypotheticalAid = false,
  includeHypotheticalAid = false,
  onToggleIncludeHypotheticalAid,
  maxWeeklyHours,
  weeksPerYear,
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
  onAddCustomItem,
  onRemoveCustomItem,
}: KnapsackPanelProps) {
  const { language, t } = useI18nTheme();
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState<AidItem["category"]>("scholarship");
  const [customAnnualUsd, setCustomAnnualUsd] = useState("2000");
  const [customHours, setCustomHours] = useState("0");

  const formatUsd = (amount: number) => formatMoney(amount, currency, language);
  const selectedIds = new Set(optimization?.selectedItems.map((item) => item.id) ?? []);
  const coveredPct = Math.min(100, Math.max(0, optimization?.gapCoveredPercent ?? 0));

  const targetRes = results.find((r) => r.optionId === targetOptionId) ?? results[0];
  const legalCap = getEffectiveTermHourCap(targetRes?.region);
  const effectiveMaxHours = Math.min(maxWeeklyHours, legalCap);
  const safeWeeks = Math.max(1, weeksPerYear);

  const sortedItems = [...items].sort((a, b) => {
    const aSelected = selectedIds.has(a.id) ? 1 : 0;
    const bSelected = selectedIds.has(b.id) ? 1 : 0;
    if (aSelected !== bSelected) return bSelected - aSelected;
    return b.annualValueUsd - a.annualValueUsd;
  });

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    const annual = Number(customAnnualUsd);
    const hrs = Number(customHours);
    if (!trimmed || !Number.isFinite(annual) || annual <= 0 || !Number.isFinite(hrs) || hrs < 0) {
      return;
    }
    const clampedHrs = Math.min(legalCap, Math.max(0, Math.round(hrs)));
    onAddCustomItem({
      id: `custom-${Date.now()}`,
      name: trimmed,
      category: customCategory,
      annualValueUsd: Math.round(annual),
      weeklyHours: clampedHrs,
      notes: t("knap.customTag"),
      sourceKind: "user_custom",
    });
    setCustomName("");
    setCustomAnnualUsd("2000");
    setCustomHours("0");
    setShowCustomForm(false);
  };

  return (
    <section className="knapsack-panel" aria-label={t("knap.aria")}>
      <div className="panel-header">
        <div>
          <h2 className="panel-title">{t("knap.title")}</h2>
          <p className="panel-subtitle">{t("knap.subtitle")}</p>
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
            {results.map((r) => {
              const baseTotal = r.baselineFundingGapUsd ?? r.totalFundingGapUsd;
              const baseAnn = Math.round(baseTotal / Math.max(1, r.calendarYearsToGraduate || 1));
              const hypAnn = Math.round(r.annualFundingGapUsd);
              const isHyp = r.fundingCertainty === "hypothetical" && hypAnn !== baseAnn;
              return (
                <option key={r.optionId} value={r.optionId}>
                  {r.optionName} (
                  {isHyp
                    ? `${language === "vi" ? "Cơ sở" : "Baseline"} ${t("unit.perYear", { v: formatUsd(baseAnn) })} · ${language === "vi" ? "Giả định" : "Hyp."} ${t("unit.perYear", { v: formatUsd(hypAnn) })}`
                    : t("unit.perYear", { v: formatUsd(baseAnn) })}
                  )
                </option>
              );
            })}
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

      {hasHypotheticalAid && (
        <div className="knapsack-scenario-banner" role="note">
          <div className="knapsack-scenario-copy">
            <strong>
              {includeHypotheticalAid
                ? language === "vi"
                  ? `Đang tối ưu theo kịch bản giả định (${t("unit.perYear", { v: formatUsd(hypotheticalAnnualGapUsd ?? 0) })})`
                  : `Optimizing against Hypothetical Gap (${t("unit.perYear", { v: formatUsd(hypotheticalAnnualGapUsd ?? 0) })})`
                : language === "vi"
                  ? `Đang tối ưu theo thiếu hụt cơ sở chưa có học bổng (${t("unit.perYear", { v: formatUsd(baselineAnnualGapUsd ?? targetGapUsd) })})`
                  : `Optimizing against Baseline Gap without confirmed aid (${t("unit.perYear", { v: formatUsd(baselineAnnualGapUsd ?? targetGapUsd) })})`}
            </strong>
            <span>
              {includeHypotheticalAid
                ? language === "vi"
                  ? `Cảnh báo: giả định bạn đã trúng ${targetRes?.activeScholarshipName ?? "học bổng đang mô phỏng"} (chưa xác nhận). Nếu trượt học bổng, thiếu hụt cơ sở là ${t("unit.perYear", { v: formatUsd(baselineAnnualGapUsd ?? 0) })}.`
                  : `Warning: assumes ${targetRes?.activeScholarshipName ?? "simulated scholarship"} is already awarded (unconfirmed). Without it, baseline gap is ${t("unit.perYear", { v: formatUsd(baselineAnnualGapUsd ?? 0) })}.`
                : language === "vi"
                  ? `Học bổng giả định (${targetRes?.activeScholarshipName ?? "chờ xét"}) chưa được xác nhận nên không dùng để báo thiếu hụt $0.`
                  : `Pending award (${targetRes?.activeScholarshipName ?? "unconfirmed"}) is NOT treated as guaranteed $0 funding gap.`}
            </span>
          </div>
          {onToggleIncludeHypotheticalAid && (
            <label className="check-pill knapsack-hyp-toggle">
              <input
                type="checkbox"
                checked={includeHypotheticalAid}
                onChange={(e) => onToggleIncludeHypotheticalAid(e.target.checked)}
              />
              <span>
                {language === "vi"
                  ? "Giả định đã trúng HB (không khuyến nghị)"
                  : "Assume pending award won (hypothetical)"}
              </span>
            </label>
          )}
        </div>
      )}

      {optimization?.exclusivityNote && (() => {
        let noteText = optimization.exclusivityNote;
        if (language === "vi") {
          const conflicts = optimization.excludedConflictsCount ?? 0;
          const baseVi =
            optimization.stopReason === "already_funded"
              ? `Thiếu hụt ngân sách đã là ${formatUsd(0)} — không cần thêm học bổng hay làm thêm.`
              : conflicts > 0
                ? `Đã áp dụng loại trừ học bổng trùng lặp: loại ${conflicts} học bổng chồng chéo/dư thừa (tối đa 1 học bổng toàn phần chính, ≤100% học phí).`
                : optimization.stopReason === "gap_closed_min_hours"
                  ? "Đã dừng ở số giờ làm thêm tối thiểu mỗi tuần vừa đủ lấp đầy thiếu hụt."
                  : "";
          const heuristicVi =
            optimization.solverMode === "bounded_heuristic"
              ? "Đã dùng chế độ xấp xỉ có giới hạn do số lượng mục lớn — không đảm bảo tối ưu toàn cục."
              : "";
          noteText = [baseVi, heuristicVi].filter(Boolean).join(" ") || optimization.exclusivityNote;
        }
        return (
          <div className="schol-unverified-box" role="note" style={{ marginBottom: 12 }}>
            <span>ⓘ {noteText}</span>
          </div>
        );
      })()}

      <div className="knapsack-top-grid">
        <div className="knapsack-control-box">
          <div className="slider-label-row">
            <label htmlFor="slider-max-hours">{t("knap.maxHours")}</label>
            <span className="slider-readout tabular is-override">
              {t("unit.hrsWk", { n: effectiveMaxHours })}
            </span>
          </div>
          <input
            id="slider-max-hours"
            type="range"
            min={0}
            max={Math.max(0, legalCap)}
            step={1}
            disabled={legalCap === 0}
            value={effectiveMaxHours}
            onChange={(e) => onMaxHoursChange(Number(e.target.value))}
          />
          <div className="slider-scale tabular">
            <span>{t("knap.aidOnly")}</span>
            <span>{t("unit.hrs", { n: Math.round(legalCap / 2) })}</span>
            <span>{t("whatif.legalCapHint", { n: legalCap })}</span>
          </div>
        </div>

        {(() => {
          const hasUnconfirmedSelected =
            (optimization?.selectedItems ?? []).some(
              (item) => item.weeklyHours === 0 && item.certainty !== "guaranteed",
            );
          return (
        <div className="knapsack-stats">
          <div className="stat-box accent-emerald">
            <span className="stat-label">
              {hasUnconfirmedSelected
                ? language === "vi"
                  ? "Độ phủ dự kiến (nếu trúng HB)"
                  : "Projected gap coverage (if awarded)"
                : t("knap.gapCovered")}
            </span>
            <span className="stat-value tabular">{coveredPct.toFixed(1)}%</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">
              {hasUnconfirmedSelected
                ? language === "vi"
                  ? "Tài trợ dự kiến/năm (chưa xác nhận)"
                  : "Projected annual aid (unconfirmed)"
                : t("knap.selectedAid")}
            </span>
            <span className="stat-value tabular">
              {formatUsd(optimization?.totalAnnualValueUsd ?? 0)}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">{t("knap.hoursUsed")}</span>
            <span className="stat-value tabular">
              {t("knap.hoursOf", {
                used: optimization?.totalWeeklyHours ?? 0,
                cap: effectiveMaxHours,
              })}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">
              {hasUnconfirmedSelected
                ? language === "vi"
                  ? "Thiếu hụt dự kiến còn lại (nếu trúng HB)"
                  : "Projected remaining gap (if awarded)"
                : t("knap.remaining")}
            </span>
            <span className="stat-value tabular">
              {formatUsd(optimization?.remainingGapUsd ?? targetGapUsd)}
            </span>
          </div>
        </div>
          );
        })()}
      </div>

      <div className="progress-wrap">
        <div className="progress-meta tabular">
          <span>
            {t("knap.gapTarget")} <strong>{t("unit.perYear", { v: formatUsd(targetGapUsd) })}</strong>
          </span>
          <span>
            {(optimization?.selectedItems ?? []).some(
              (item) => item.weeklyHours === 0 && item.certainty !== "guaranteed",
            )
              ? language === "vi"
                ? `Dự kiến bù ${formatUsd(optimization?.totalAnnualValueUsd ?? 0)} (${coveredPct.toFixed(1)}% · nếu trúng HB)`
                : `${formatUsd(optimization?.totalAnnualValueUsd ?? 0)} projected (${coveredPct.toFixed(1)}% · if awarded)`
              : t("knap.covered", {
                  v: formatUsd(optimization?.totalAnnualValueUsd ?? 0),
                  pct: coveredPct.toFixed(1),
                })}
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
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowCustomForm((v) => !v)}
          >
            {showCustomForm ? t("common.cancel") : t("knap.addCustomBtn")}
          </button>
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

      {showCustomForm && (
        <form className="knap-custom-form" onSubmit={handleCustomSubmit}>
          <input
            type="text"
            maxLength={100}
            required
            placeholder={t("knap.customNamePlaceholder")}
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
          />
          <select
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value as AidItem["category"])}
          >
            <option value="scholarship">{t("aidcat.scholarship")}</option>
            <option value="grant">{t("aidcat.grant")}</option>
            <option value="work_study">{t("aidcat.work_study")}</option>
            <option value="assistantship">{t("aidcat.assistantship")}</option>
          </select>
          <input
            type="number"
            min={50}
            max={200_000}
            step={50}
            required
            aria-label={t("knap.customAnnualUsd")}
            placeholder={t("knap.customAnnualUsd")}
            value={customAnnualUsd}
            onChange={(e) => setCustomAnnualUsd(e.target.value)}
          />
          <input
            type="number"
            min={0}
            max={legalCap}
            step={1}
            required
            aria-label={t("knap.customHours")}
            placeholder={t("knap.customHours")}
            value={customHours}
            onChange={(e) => setCustomHours(e.target.value)}
          />
          <button type="submit" className="btn btn-apply-schol btn-sm">
            {t("knap.customSave")}
          </button>
        </form>
      )}

      <div className="aid-grid">
        {sortedItems.map((item) => {
          const isSelected = selectedIds.has(item.id);
          const hourlyEq =
            item.weeklyHours > 0
              ? Math.round((item.annualValueUsd / (item.weeklyHours * safeWeeks)) * 100) / 100
              : null;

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
                  {item.sourceKind === "user_custom" ? (
                    <span className="badge badge-amber">{t("knap.customBadge")}</span>
                  ) : item.sourceKind === "legal_work_scenario" ? (
                    <span className="badge badge-cobalt">{t("knap.legalBadge")}</span>
                  ) : (
                    <span className="badge badge-emerald">{t("knap.verifiedBadge")}</span>
                  )}
                  <span className={`badge ${isSelected ? "badge-emerald" : "badge-slate"}`}>
                    {isSelected ? t("knap.selected") : t("knap.skipped")}
                  </span>
                </div>
                {item.notes && <span className="aid-item-notes">{item.notes}</span>}
                <div className="aid-item-links">
                  {item.officialUrl && (
                    <a
                      href={item.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="citation-link"
                    >
                      {t("scenario.officialSource")} ↗
                    </a>
                  )}
                  {item.sourceKind === "user_custom" && (
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => onRemoveCustomItem(item.id)}
                    >
                      × {t("picker.remove")}
                    </button>
                  )}
                </div>
              </div>

              <div className="aid-item-figures tabular">
                <span className="aid-value">{t("unit.perYear", { v: formatUsd(item.annualValueUsd) })}</span>
                <span className="aid-hours">{t("unit.hrsWk", { n: item.weeklyHours })}</span>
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
