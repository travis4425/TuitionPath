import { useMemo, useState, type ReactNode } from "react";
import {
  buildMatrixAnalytics,
  type MatrixColumnData,
  type MatrixRowId,
} from "../../core/comparison-matrix";
import type {
  CollegeOption,
  DisplayCurrency,
  InstitutionBenchmark,
  InstitutionScholarship,
  MajorField,
  SimulationResult,
  StudentHunterProfile,
} from "../../core/types";
import { formatLocalizedAlert } from "../alert-format";
import { formatMoney } from "../format";
import { useI18nTheme, type TKey } from "../i18n";

interface ComparisonMatrixProps {
  options: CollegeOption[];
  results: SimulationResult[];
  institutions: InstitutionBenchmark[];
  scholarships: InstitutionScholarship[];
  hunter: StudentHunterProfile;
  currency: DisplayCurrency;
  colorByOptionId: Record<string, string>;
  highlightedMajor?: "ALL" | MajorField;
  onRemoveOption: (optionId: string, name: string) => void;
  onApplyScholarship: (optionId: string, scholarship: InstitutionScholarship) => void;
  onClearScholarship: (optionId: string) => void;
  onJumpToScholarships: (optionId: string) => void;
}

type GroupKey = "tuition" | "scholarships" | "program" | "policies";
type DashboardTab = "overview" | "tuition" | "scholarships" | "visa_work" | "all";

interface MatrixRowDef {
  id: MatrixRowId;
  labelKey: TKey;
  renderCell: (col: MatrixColumnData) => ReactNode;
}

function institutionTypeKey(type: CollegeOption["type"]): TKey {
  switch (type) {
    case "public_in_state":
      return "matrix.typePublic";
    case "private_merit":
      return "matrix.typePrivate";
    case "transfer_2plus2":
      return "matrix.typeTransfer";
    default:
      return "matrix.typeCustom";
  }
}

export function ComparisonMatrix({
  options,
  results,
  institutions,
  scholarships,
  hunter,
  currency,
  colorByOptionId,
  highlightedMajor = "ALL",
  onRemoveOption,
  onApplyScholarship,
  onClearScholarship,
  onJumpToScholarships,
}: ComparisonMatrixProps) {
  const { language, t } = useI18nTheme();
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [pinnedBaselineId, setPinnedBaselineId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<GroupKey, boolean>>({
    tuition: false,
    scholarships: false,
    program: false,
    policies: false,
  });

  const analytics = useMemo(
    () =>
      buildMatrixAnalytics(
        options,
        results,
        institutions,
        scholarships,
        hunter,
        pinnedBaselineId,
      ),
    [options, results, institutions, scholarships, hunter, pinnedBaselineId],
  );

  const money = (v: number) => formatMoney(v, currency, language);

  if (analytics.columns.length === 0) return null;

  const { columns, baselineOptionId, isBaselinePinned, bestInRow, rowHasDifference, verdict } =
    analytics;
  const baselineCol = columns.find((c) => c.option.id === baselineOptionId) ?? columns[0];

  const toggleGroup = (key: GroupKey) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleTogglePin = (optionId: string) => {
    setPinnedBaselineId((prev) => (prev === optionId ? null : optionId));
  };

  const isBest = (rowId: MatrixRowId, optionId: string): boolean =>
    Boolean(bestInRow[rowId]?.has(optionId));

  const groups: Array<{ key: GroupKey; titleKey: TKey; rows: MatrixRowDef[] }> = [
    {
      key: "tuition",
      titleKey: "matrix.groupTuition",
      rows: [
        {
          id: "totalTuition",
          labelKey: "matrix.rowTotalTuition",
          renderCell: (col) => {
            const isBase = col.option.id === baselineOptionId;
            const delta = col.deltaFromBaselineUsd;
            const barColor = colorByOptionId[col.option.id] ?? "#059669";
            const vStatus =
              col.result.verificationStatus ?? col.institution?.verificationStatus ?? "estimated";
            const verifiedDate = col.result.verifiedAt ?? col.institution?.verifiedAt;
            const cohort =
              col.result.entryCohort ??
              col.institution?.entryCohort ??
              col.result.academicYear;
            const provCls =
              vStatus === "verified"
                ? "is-verified"
                : vStatus === "verified_range"
                  ? "is-range"
                  : "is-estimated";
            const provLabel =
              vStatus === "verified"
                ? language === "vi"
                  ? "✓ Xác minh chính xác"
                  : "✓ Verified"
                : vStatus === "verified_range"
                  ? language === "vi"
                    ? "≈ Khoảng công bố (trung vị)"
                    : "≈ Verified Range (Midpoint)"
                  : vStatus === "unverified"
                    ? language === "vi"
                      ? "? Chưa xác minh"
                      : "? Unverified"
                    : language === "vi"
                      ? "~ Ước tính tham khảo"
                      : "~ Estimated";
            const r = col.result;
            const hasExtraFees =
              r.totalAdmissionFeesUsd > 0 ||
              r.totalMandatoryFeesUsd > 0 ||
              r.totalLivingCostUsd > 0;
            const compactMode = columns.length >= 4;
            return (
              <div className="matrix-tuition-cell">
                <div className="matrix-hero-row">
                  <span className="matrix-hero-val mono">{money(r.totalTuitionFeesUsd)}</span>
                  {isBest("totalTuition", col.option.id) && (
                    <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
                  )}
                </div>
                <div className="matrix-inline-bar" aria-hidden="true">
                  <span
                    className="matrix-inline-bar-fill"
                    style={{ width: `${col.publishedBarPercent}%`, backgroundColor: barColor }}
                  />
                </div>
                <div className="matrix-provenance-row">
                  <span
                    className={`provenance-pill ${provCls}`}
                    title={col.result.evidenceExcerpt ?? col.institution?.evidenceExcerpt}
                  >
                    {provLabel}
                  </span>
                  {cohort && !compactMode && (
                    <span className="matrix-muted-sub mono">
                      {cohort}
                      {verifiedDate ? ` · ${verifiedDate}` : ""}
                    </span>
                  )}
                </div>
                {col.hasCreditPaceTuitionDelta && (
                  <div className="matrix-muted-sub mono">
                    {language === "vi"
                      ? `Công bố Năm 1: ${money(col.publishedAnnualTuitionY1Usd)}/năm · Mô phỏng Năm 1: ${money(col.simulatedAnnualTuitionY1Usd)}/năm (${col.simulatedCreditsPerSemester} / ${col.standardCreditsPerSemester} TC/kỳ)`
                      : `Published Y1: ${money(col.publishedAnnualTuitionY1Usd)}/yr · Simulated Y1: ${money(col.simulatedAnnualTuitionY1Usd)}/yr (${col.simulatedCreditsPerSemester} / ${col.standardCreditsPerSemester} cr/sem pace)`}
                  </div>
                )}
                {hasExtraFees ? (
                  compactMode ? (
                    <details className="matrix-details">
                      <summary className="matrix-details-summary mono">
                        {r.totalLivingCostUsd > 0
                          ? `${language === "vi" ? "Tổng COA" : "Total COA"}: ${money(r.totalGrossCost)}`
                          : `${language === "vi" ? "Tổng HP & phí" : "Academic total"}: ${money(r.totalGrossCost)}`}
                      </summary>
                      <dl className="matrix-cost-breakdown mono">
                        {r.totalAdmissionFeesUsd > 0 && (
                          <div>
                            <dt>{language === "vi" ? "Phí nhập học" : "Admission fee"}</dt>
                            <dd>{money(r.totalAdmissionFeesUsd)}</dd>
                          </div>
                        )}
                        {r.totalMandatoryFeesUsd > 0 && (
                          <div>
                            <dt>{language === "vi" ? "Phí bắt buộc" : "Mandatory fees"}</dt>
                            <dd>{money(r.totalMandatoryFeesUsd)}</dd>
                          </div>
                        )}
                        {r.totalLivingCostUsd > 0 && (
                          <div>
                            <dt>{language === "vi" ? "Sinh hoạt (ước tính)" : "Living (est.)"}</dt>
                            <dd>{money(r.totalLivingCostUsd)}</dd>
                          </div>
                        )}
                      </dl>
                    </details>
                  ) : (
                    <dl className="matrix-cost-breakdown mono">
                      {r.totalAdmissionFeesUsd > 0 && (
                        <div>
                          <dt>{language === "vi" ? "Phí nhập học (1 lần)" : "Admission fee"}</dt>
                          <dd>{money(r.totalAdmissionFeesUsd)}</dd>
                        </div>
                      )}
                      {r.totalMandatoryFeesUsd > 0 && (
                        <div>
                          <dt>{language === "vi" ? "Phí bắt buộc học kỳ" : "Mandatory fees"}</dt>
                          <dd>{money(r.totalMandatoryFeesUsd)}</dd>
                        </div>
                      )}
                      {r.totalLivingCostUsd > 0 && (
                        <div>
                          <dt>{language === "vi" ? "Sinh hoạt phí (ước tính)" : "Living (est.)"}</dt>
                          <dd>{money(r.totalLivingCostUsd)}</dd>
                        </div>
                      )}
                      <div className="is-coa-total">
                        <dt>
                          {r.totalLivingCostUsd > 0
                            ? language === "vi"
                              ? "Tổng chi phí (COA)"
                              : "Total COA"
                            : language === "vi"
                              ? "Tổng học phí & phí (chưa gồm sinh hoạt)"
                              : "Total Academic Cost (Excl. Living)"}
                        </dt>
                        <dd>{money(r.totalGrossCost)}</dd>
                      </div>
                    </dl>
                  )
                ) : null}
                {r.fundingCertainty === "hypothetical" && (
                  <div className="matrix-hypothetical-tag">
                    ⓘ{" "}
                    {language === "vi"
                      ? "Đang áp dụng HB giả định"
                      : "Hypothetical aid active"}
                  </div>
                )}
                <div className="matrix-delta-row">
                  {columns.length >= 2 && (
                    <span
                      className={`matrix-delta-pill mono ${
                        isBase
                          ? "is-base"
                          : delta > 0
                            ? "is-higher"
                            : "is-lower"
                      }`}
                    >
                      {isBase
                        ? t("matrix.baselineTag")
                        : delta > 0
                          ? `+${money(delta)}`
                          : `-${money(Math.abs(delta))}`}
                    </span>
                  )}
                  {col.result.officialSourceUrl && (
                    <a
                      href={col.result.officialSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="citation-link"
                    >
                      {col.result.sourceLabel ?? t("scenario.officialSource")} ↗
                    </a>
                  )}
                </div>
              </div>
            );
          },
        },
        {
          id: "year1Tuition",
          labelKey: "matrix.rowYear1",
          renderCell: (col) =>
            col.hasCreditPaceTuitionDelta ? (
              <div className="matrix-text-cell">
                <div className="matrix-val-inline">
                  <span className="matrix-muted-sub">
                    {language === "vi" ? "Công bố (Năm 1):" : "Published (Y1):"}
                  </span>
                  <span className="mono">
                    {money(col.publishedAnnualTuitionY1Usd)}
                  </span>
                </div>
                <div className="matrix-val-inline">
                  <span className="matrix-muted-sub">
                    {language === "vi" ? "Mô phỏng (Năm 1):" : "Simulated (Y1):"}
                  </span>
                  <span className="mono matrix-strong-num">
                    {money(col.simulatedAnnualTuitionY1Usd)}
                  </span>
                  {isBest("year1Tuition", col.option.id) && (
                    <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
                  )}
                </div>
                <span className="matrix-muted-sub mono">
                  {language === "vi"
                    ? `${col.simulatedCreditsPerSemester} / ${col.standardCreditsPerSemester} TC/kỳ`
                    : `${col.simulatedCreditsPerSemester} / ${col.standardCreditsPerSemester} cr/sem pace`}
                </span>
              </div>
            ) : (
              <div className="matrix-val-inline">
                <span className="mono matrix-strong-num">
                  {money(col.publishedAnnualTuitionY1Usd)}
                </span>
                {isBest("year1Tuition", col.option.id) && (
                  <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
                )}
              </div>
            ),
        },
        {
          id: "avgAnnualTuition",
          labelKey: "matrix.rowAvgYear",
          renderCell: (col) => (
            <div className="matrix-val-inline">
              <span className="mono">{t("unit.perYear", { v: money(col.avgAnnualTuitionUsd) })}</span>
              {isBest("avgAnnualTuition", col.option.id) && (
                <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
              )}
            </div>
          ),
        },
        {
          id: "nativeNote",
          labelKey: "matrix.rowNativeNote",
          renderCell: (col) => {
            const note = col.result.localCurrencyNote ?? col.institution?.localCurrencyNote;
            return (
              <div className="matrix-text-cell">
                <span>{note ?? col.result.academicYear ?? "—"}</span>
                {col.result.academicYear && note && (
                  <span className="matrix-muted-sub">{col.result.academicYear}</span>
                )}
              </div>
            );
          },
        },
        {
          id: "escalation",
          labelKey: "matrix.rowEscalation",
          renderCell: (col) => {
            const inflPct = col.option.tuitionInflationPercent;
            const schedule = col.annualTuitionSchedule;
            return (
              <div className="matrix-text-cell">
                <span>
                  {inflPct > 0
                    ? t("scenario.inflationRise", { pct: inflPct.toFixed(1) })
                    : t("scenario.inflationFixed")}
                </span>
                {schedule.length > 0 && (
                  <span className="matrix-steps mono">
                    {schedule
                      .map((entry, idx) => {
                        const isPartialFinal =
                          idx === schedule.length - 1 &&
                          entry.semestersCount > 0 &&
                          entry.semestersCount < 2;
                        const yrLabel = t("scenario.yearShort", { n: entry.year });
                        const partialTag = isPartialFinal
                          ? ` (${t("scenario.partialSemTag", { n: entry.semestersCount })})`
                          : "";
                        return `${yrLabel}${partialTag}: ${money(entry.tuitionUsd)}`;
                      })
                      .join(" → ")}
                  </span>
                )}
              </div>
            );
          },
        },
        {
          id: "billing",
          labelKey: "matrix.rowBilling",
          renderCell: (col) => {
            const totalCr = col.option.totalDegreeCredits ?? col.institution?.totalDegreeCredits ?? 120;
            const flatMin = col.option.flatRateMinCredits ?? col.institution?.flatRateMinCredits ?? 12;
            const flatMax = col.option.flatRateMaxCredits ?? col.institution?.flatRateMaxCredits ?? 18;
            const overload = col.option.perCreditOverloadUsd ?? col.institution?.perCreditOverloadUsd ?? 0;
            return (
              <div className="matrix-text-cell">
                {col.result.billingModel && (
                  <span className="citation-chip chip-billing">
                    {t(`billing.${col.result.billingModel}` as TKey)}
                  </span>
                )}
                <span className="matrix-muted-sub mono">
                  {t("matrix.creditsBand", { total: totalCr, min: flatMin, max: flatMax })}
                </span>
                {overload > 0 && (
                  <span className="matrix-muted-sub mono">
                    {t("matrix.overloadRate", { v: money(overload) })}
                  </span>
                )}
              </div>
            );
          },
        },
      ],
    },
    {
      key: "scholarships",
      titleKey: "matrix.groupScholarships",
      rows: [
        {
          id: "activeSchol",
          labelKey: "matrix.rowActiveSchol",
          renderCell: (col) =>
            col.result.activeScholarshipName ? (
              <div className="active-schol-pill matrix-active-pill">
                <span>🎓 {col.result.activeScholarshipName}</span>
                <button
                  type="button"
                  aria-label={t("scenario.removeSchol", {
                    schol: col.result.activeScholarshipName,
                    school: col.result.optionName,
                  })}
                  onClick={() => onClearScholarship(col.option.id)}
                >
                  ×
                </button>
              </div>
            ) : (
              <div className="matrix-text-cell">
                <span className="matrix-muted-sub">{t("matrix.noneApplied")}</span>
                <button
                  type="button"
                  className="btn-link matrix-inline-link"
                  onClick={() => onJumpToScholarships(col.option.id)}
                >
                  {t("scenario.scholarships")} →
                </button>
              </div>
            ),
        },
        {
          id: "bestEligible",
          labelKey: "matrix.rowBestEligible",
          renderCell: (col) => {
            if (!col.bestEligible) {
              return (
                <div className="matrix-text-cell">
                  <span className="matrix-muted-sub">{t("matrix.noneEligible")}</span>
                  {col.closestStretch && (
                    <span className="matrix-stretch-hint">
                      {col.closestStretch.scholarship.name}
                    </span>
                  )}
                </div>
              );
            }
            const s = col.bestEligible.scholarship;
            const alreadyApplied = col.result.activeScholarshipId === s.id;
            const waiverText =
              s.tuitionPercentWaiver > 0
                ? `${s.tuitionPercentWaiver}%`
                : s.annualFixedUsd > 0
                  ? `${money(s.annualFixedUsd)}/yr`
                  : money(s.oneTimeUsd);

            return (
              <div className="matrix-schol-cell">
                <div className="matrix-schol-head">
                  <strong className="matrix-schol-name">{s.name}</strong>
                  <span className="matrix-waiver-badge mono">{waiverText}</span>
                </div>
                <div className="matrix-schol-actions">
                  {alreadyApplied ? (
                    <span className="matrix-applied-pill">✓ {t("matrix.appliedBadge")}</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-apply-schol matrix-apply-btn"
                      onClick={() => onApplyScholarship(col.option.id, s)}
                    >
                      {t("matrix.applyBest")}
                    </button>
                  )}
                  <a
                    href={s.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="citation-link"
                  >
                    {t("hub.official")}
                  </a>
                </div>
              </div>
            );
          },
        },
        {
          id: "potentialNet",
          labelKey: "matrix.rowPotentialNet",
          renderCell: (col) => {
            const hasSimulatedPending =
              Boolean(col.result.activeScholarshipName) ||
              col.result.fundingCertainty === "hypothetical";
            const hasDiscount = col.potentialSavingsUsd > 0;
            return (
              <div className="matrix-net-cell">
                <div className="matrix-val-inline">
                  <span className="mono matrix-strong-num text-emerald">
                    {money(col.potentialNetTuitionUsd)}
                  </span>
                  {hasDiscount && (
                    <span className="matrix-hypothetical-pill">
                      {language === "vi" ? "Giả định" : "Hypothetical"}
                    </span>
                  )}
                  {isBest("potentialNet", col.option.id) && (
                    <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
                  )}
                </div>
                {hasDiscount ? (
                  <>
                    <span className="matrix-savings-sub mono">
                      {t("matrix.saveBadge", { v: money(col.potentialSavingsUsd) })} ·{" "}
                      {language === "vi"
                        ? `Chưa có HB: ${money(col.totalPublishedTuitionUsd)}`
                        : `Without confirmed aid: ${money(col.totalPublishedTuitionUsd)}`}
                    </span>
                    <span className="matrix-muted-sub">
                      {hasSimulatedPending
                        ? language === "vi"
                          ? `Mô phỏng: ${col.result.activeScholarshipName ?? "HB chờ xét"} (chưa xác nhận)`
                          : `Simulated: ${col.result.activeScholarshipName ?? "Pending award"} (unconfirmed)`
                        : col.bestEligible
                          ? language === "vi"
                            ? `Nếu trúng: ${col.bestEligible.scholarship.name}`
                            : `If awarded: ${col.bestEligible.scholarship.name}`
                          : null}
                    </span>
                  </>
                ) : (
                  <span className="matrix-muted-sub">
                    {language === "vi"
                      ? "Học phí gốc (chưa áp dụng học bổng)"
                      : "Baseline tuition (no scholarship applied)"}
                  </span>
                )}
              </div>
            );
          },
        },
        {
          id: "scholCount",
          labelKey: "matrix.rowScholCount",
          renderCell: (col) => {
            const waiverRange =
              col.maxWaiverPct > 0
                ? col.minWaiverPct === col.maxWaiverPct
                  ? `${col.maxWaiverPct}%`
                  : `${col.minWaiverPct}%–${col.maxWaiverPct}%`
                : "—";
            return (
              <div className="matrix-text-cell">
                <span className="mono">
                  {t("upgrade.eligibleNow", {
                    eligible: col.eligibleCount,
                    total: col.schoolScholarships.length,
                  })}
                </span>
                <span className="matrix-muted-sub mono">{waiverRange}</span>
              </div>
            );
          },
        },
        {
          id: "requirements",
          labelKey: "matrix.rowRequirements",
          renderCell: (col) => (
            <div className="matrix-text-cell">
              <span className="mono">
                {col.lowestMinGpa4 !== null ? `GPA ≥ ${col.lowestMinGpa4.toFixed(2)}` : "—"}
                {col.lowestMinIelts !== null ? ` · IELTS ≥ ${col.lowestMinIelts.toFixed(1)}` : ""}
              </span>
              {col.deadlineWindows.length > 0 && (
                <span className="matrix-muted-sub">{col.deadlineWindows.join(" · ")}</span>
              )}
            </div>
          ),
        },
        {
          id: "bond",
          labelKey: "matrix.rowBond",
          renderCell: (col) => (
            <div className="matrix-text-cell">
              {col.bondNotes.length > 0 ? (
                <span className="schol-bond matrix-bond-tag">⚠ {col.bondNotes[0]}</span>
              ) : (
                <span className="matrix-muted-sub">{t("matrix.noBond")}</span>
              )}
              {(col.option.scholarshipRenewalGpa ?? col.institution?.scholarshipRenewalGpa) && (
                <span className="matrix-muted-sub mono">
                  {t("matrix.renewalGpa", {
                    gpa: (
                      col.option.scholarshipRenewalGpa ??
                      col.institution?.scholarshipRenewalGpa ??
                      0
                    ).toFixed(2),
                  })}
                </span>
              )}
            </div>
          ),
        },
      ],
    },
    {
      key: "program",
      titleKey: "matrix.groupProgram",
      rows: [
        {
          id: "majors",
          labelKey: "matrix.rowMajors",
          renderCell: (col) =>
            col.majors.length > 0 ? (
              <div className="catalog-majors-row">
                {col.majors.map((m) => (
                  <span
                    key={m}
                    className={`major-pill ${highlightedMajor === m ? "is-highlighted" : ""}`}
                  >
                    {t(`major.${m}` as TKey)}
                  </span>
                ))}
              </div>
            ) : (
              <span className="matrix-muted-sub">—</span>
            ),
        },
        {
          id: "type",
          labelKey: "matrix.rowType",
          renderCell: (col) => <span>{t(institutionTypeKey(col.option.type))}</span>,
        },
        {
          id: "duration",
          labelKey: "matrix.rowDuration",
          renderCell: (col) => {
            if (!col.hasDurationPaceDelta) {
              return (
                <div className="matrix-val-inline">
                  <span className="mono">
                    {t("unit.yrs", { n: col.standardDurationYears.toFixed(1) })} ·{" "}
                    {t("kpi.studyTerms", { n: col.standardSemesters })}
                  </span>
                  {isBest("duration", col.option.id) && (
                    <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
                  )}
                </div>
              );
            }
            const projectedTermsText =
              col.result.coopSemestersCount > 0
                ? language === "vi"
                  ? `${col.result.studySemestersCount} kỳ học + ${col.result.coopSemestersCount} co-op`
                  : `${col.result.studySemestersCount} study + ${col.result.coopSemestersCount} co-op`
                : language === "vi"
                  ? `${col.semestersToGraduate} học kỳ`
                  : `${col.semestersToGraduate} sems`;
            return (
              <div className="matrix-text-cell">
                <div className="matrix-val-inline">
                  <span className="matrix-muted-sub">
                    {language === "vi" ? "Chuẩn:" : "Standard:"}
                  </span>
                  <span className="mono matrix-strong-num">
                    {language === "vi"
                      ? `${col.standardDurationYears.toFixed(1)} năm · ${col.standardSemesters} học kỳ`
                      : `${col.standardDurationYears.toFixed(1)} yrs · ${col.standardSemesters} sems`}
                  </span>
                  {isBest("duration", col.option.id) && (
                    <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
                  )}
                </div>
                <span className="matrix-muted-sub mono">
                  {language === "vi"
                    ? `Dự kiến: ${col.result.calendarYearsToGraduate.toFixed(1)} năm · ${projectedTermsText} (${col.simulatedCreditsPerSemester} TC/kỳ)`
                    : `Projected: ${col.result.calendarYearsToGraduate.toFixed(1)} yrs · ${projectedTermsText} at ${col.simulatedCreditsPerSemester} cr/sem`}
                </span>
              </div>
            );
          },
        },
        {
          id: "coop",
          labelKey: "matrix.rowCoop",
          renderCell: (col) => {
            const terms = col.result.coopSemestersCount;
            const earn = col.option.coopNetEarningsPerTermUsd ?? 0;
            if (terms <= 0) {
              return <span className="matrix-muted-sub">{t("matrix.noCoop")}</span>;
            }
            return (
              <div className="matrix-text-cell">
                <span className="matrix-coop-pill mono">{t("matrix.coopTerms", { n: terms })}</span>
                {earn > 0 && (
                  <span className="matrix-muted-sub mono">
                    {t("matrix.coopEarn", { v: money(earn) })}
                  </span>
                )}
              </div>
            );
          },
        },
      ],
    },
    {
      key: "policies",
      titleKey: "matrix.groupPolicies",
      rows: [
        {
          id: "workCap",
          labelKey: "matrix.rowWorkCap",
          renderCell: (col) => {
            const law = col.policy.studentWorkLaw;
            const isProhibited = law.termMaxHoursPerWeek === 0;
            const isUnlimited = law.termMaxHoursPerWeek === null;
            return (
              <div className="matrix-policy-cell">
                <div className="matrix-val-inline">
                  <span className={`mono matrix-strong-num ${isProhibited ? "text-danger" : ""}`}>
                    {isProhibited
                      ? t("worklaw.zeroHrs")
                      : isUnlimited
                        ? t("worklaw.unlimitedHrs")
                        : t("unit.hrsWk", { n: col.effectiveWorkCapHrs })}
                  </span>
                  {isBest("workCap", col.option.id) && (
                    <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
                  )}
                </div>
                <div className="matrix-policy-badges">
                  {law.waitingPeriodMonths > 0 && (
                    <span className="wl-pill wl-pill-warn">
                      {t("worklaw.waitMonths", { n: law.waitingPeriodMonths })}
                    </span>
                  )}
                  {law.firstYearOnCampusOnly && (
                    <span className="wl-pill wl-pill-warn">{t("worklaw.yr1OnCampus")}</span>
                  )}
                  {law.requiresPriorPermit && !isProhibited && (
                    <span className="wl-pill wl-pill-neutral">{t("worklaw.priorPermit")}</span>
                  )}
                </div>
                {law.termCapDetail && (
                  <details className="matrix-details">
                    <summary className="matrix-details-summary">
                      {language === "vi" ? "Chi tiết quy định" : "Rule details"}
                    </summary>
                    <span className="matrix-muted-sub">{law.termCapDetail}</span>
                  </details>
                )}
                <a
                  href={law.immigrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="citation-link"
                >
                  {t("worklaw.immigrationLink")} ↗
                </a>
              </div>
            );
          },
        },
        {
          id: "minWage",
          labelKey: "matrix.rowMinWage",
          renderCell: (col) => {
            const w = col.resolvedMinWage;
            return (
              <div className="matrix-policy-cell">
                {w.hasStatutoryMinWage && w.hourlyLocal !== null && w.hourlyUsd !== null ? (
                  <>
                    <span className="mono matrix-strong-num">
                      {w.currency} {w.hourlyLocal.toLocaleString("en-US")}/hr
                    </span>
                    <span className="matrix-muted-sub mono">
                      ≈ {money(w.hourlyUsd)}/hr
                      {w.effectiveDate ? ` · ${w.effectiveDate}` : ""}
                    </span>
                  </>
                ) : (
                  <span className="matrix-muted-sub">{t("worklaw.noStatutoryWage")}</span>
                )}
                <a
                  href={w.wageLawUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="citation-link"
                >
                  {t("worklaw.wageLawLink")} ↗
                </a>
              </div>
            );
          },
        },
        {
          id: "visaPof",
          labelKey: "matrix.rowVisaPof",
          renderCell: (col) => {
            const pof = col.policy.proofOfFunds;
            return (
              <div className="matrix-policy-cell">
                {pof.isDomesticNoVisaPof ? (
                  <span className="wl-pill wl-pill-ok">{t("matrix.pofDomestic")}</span>
                ) : pof.livingAmountLocal !== null && pof.livingAmountUsdApprox !== null ? (
                  <>
                    <span className="mono matrix-strong-num">
                      {pof.localCurrency} {pof.livingAmountLocal.toLocaleString("en-US")}
                    </span>
                    <span className="matrix-muted-sub mono">
                      ≈ {money(pof.livingAmountUsdApprox)}
                      {pof.addYear1Tuition ? ` ${t("matrix.pofPlusTuition")}` : ""}
                    </span>
                  </>
                ) : (
                  <span className="matrix-muted-sub">{t("matrix.pofCaseByCase")}</span>
                )}
                {pof.holdingRule && (
                  <details className="matrix-details">
                    <summary className="matrix-details-summary">
                      {language === "vi" ? "Quy định chứng minh" : "Holding rule"}
                    </summary>
                    <span className="matrix-muted-sub">{pof.holdingRule}</span>
                  </details>
                )}
                <a
                  href={pof.pofUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="citation-link"
                >
                  {pof.pofSourceLabel} ↗
                </a>
              </div>
            );
          },
        },
        {
          id: "postStudy",
          labelKey: "matrix.rowPostStudy",
          renderCell: (col) => {
            const psw = col.policy.postStudyWork;
            return (
              <div className="matrix-policy-cell">
                <div className="matrix-val-inline">
                  <span className="mono matrix-strong-num">{psw.postStudyDuration}</span>
                  {isBest("postStudy", col.option.id) && (
                    <span className="matrix-best-pill">{t("matrix.bestTag")}</span>
                  )}
                </div>
                <span className="matrix-muted-sub">{psw.postStudyVisaName}</span>
                <a
                  href={psw.postStudyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="citation-link"
                >
                  {t("scenario.officialSource")} (.gov) ↗
                </a>
              </div>
            );
          },
        },
      ],
    },
  ];

  return (
    <div className="matrix-shell">
      {/* Quick Trade-Off Verdict Strip */}
      <div className="matrix-verdict-strip" aria-label={t("scenarios.heading")}>
        {verdict.lowestTuition && (() => {
          const ltStatus =
            verdict.lowestTuition.result.verificationStatus ??
            verdict.lowestTuition.institution?.verificationStatus ??
            "estimated";
          const ltSub =
            ltStatus === "verified_range"
              ? language === "vi"
                ? "≈ Từ trung vị khoảng học phí công bố"
                : "≈ From published tuition range midpoint"
              : ltStatus === "estimated" || ltStatus === "unverified"
                ? language === "vi"
                  ? "~ Từ mức tham khảo ước tính"
                  : "~ From estimated benchmark"
                : null;
          return (
            <div className="matrix-verdict-card">
              <span className="matrix-verdict-label">{t("matrix.verdictLowestTuition")}</span>
              <strong className="matrix-verdict-school">{verdict.lowestTuition.option.name}</strong>
              <span className="matrix-verdict-val mono">
                {money(verdict.lowestTuition.totalPublishedTuitionUsd)}
              </span>
              {ltSub && <span className="matrix-verdict-sub">{ltSub}</span>}
            </div>
          );
        })()}
        {verdict.lowestNetTuition && (
          <div className="matrix-verdict-card is-highlight">
            <span className="matrix-verdict-label">
              {verdict.lowestNetTuition.potentialSavingsUsd > 0
                ? language === "vi"
                  ? "Học phí sau HB thấp nhất (Giả định)"
                  : "Lowest Potential Net Tuition (Hypothetical)"
                : t("matrix.verdictLowestNet")}
            </span>
            <strong className="matrix-verdict-school">{verdict.lowestNetTuition.option.name}</strong>
            <span className="matrix-verdict-val mono text-emerald">
              {money(verdict.lowestNetTuition.potentialNetTuitionUsd)}
            </span>
            <span className="matrix-verdict-sub">
              {verdict.lowestNetTuition.result.activeScholarshipName
                ? language === "vi"
                  ? `Mô phỏng: ${verdict.lowestNetTuition.result.activeScholarshipName} (chưa xác nhận · gốc ${money(verdict.lowestNetTuition.totalPublishedTuitionUsd)})`
                  : `Simulated: ${verdict.lowestNetTuition.result.activeScholarshipName} (unconfirmed · baseline ${money(verdict.lowestNetTuition.totalPublishedTuitionUsd)})`
                : verdict.lowestNetTuition.bestEligible
                  ? t("matrix.verdictAfterSchol", {
                      schol: verdict.lowestNetTuition.bestEligible.scholarship.name,
                    })
                  : verdict.lowestNetTuition.potentialSavingsUsd > 0
                    ? language === "vi"
                      ? `Học bổng giả định đang bật · gốc ${money(verdict.lowestNetTuition.totalPublishedTuitionUsd)}`
                      : `Simulated hypothetical aid active · baseline ${money(verdict.lowestNetTuition.totalPublishedTuitionUsd)}`
                    : t("matrix.verdictStickerOnly")}
            </span>
          </div>
        )}
        {verdict.longestPostStudy && (
          <div className="matrix-verdict-card">
            <span className="matrix-verdict-label">{t("matrix.verdictLongestStay")}</span>
            <strong className="matrix-verdict-school">{verdict.longestPostStudy.option.name}</strong>
            <span className="matrix-verdict-val mono">
              {verdict.longestPostStudy.policy.postStudyWork.postStudyDuration}
            </span>
            <a
              href={verdict.longestPostStudy.policy.postStudyWork.postStudyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="citation-link"
            >
              {t(`region.${verdict.longestPostStudy.region}` as TKey)} (.gov) ↗
            </a>
          </div>
        )}
      </div>

      {/* 5-Tab Progressive Disclosure Comparison Dashboard Navigation (UX-007 / UX-008) */}
      <div className="matrix-tabs-bar" role="tablist" aria-label={t("scenarios.heading")}>
        {(
          [
            { id: "overview", vi: "Tổng quan", en: "Overview" },
            { id: "tuition", vi: "Học phí & Phí", en: "Tuition & Fees" },
            { id: "scholarships", vi: "Học bổng", en: "Scholarships" },
            { id: "visa_work", vi: "Visa & Làm thêm", en: "Visa & Work" },
            { id: "all", vi: "Tất cả chỉ số", en: "All Metrics" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`matrix-tab-pill ${activeTab === tab.id ? "is-active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {language === "vi" ? tab.vi : tab.en}
          </button>
        ))}
      </div>

      {/* Matrix Toolbar */}
      <div className="matrix-toolbar">
        <label className="matrix-diff-toggle">
          <input
            type="checkbox"
            checked={differencesOnly}
            onChange={(e) => setDifferencesOnly(e.target.checked)}
            disabled={columns.length < 2}
          />
          <span>{t("matrix.diffOnly")}</span>
        </label>

        {columns.length >= 2 && baselineCol && (
          <div className="matrix-baseline-indicator">
            <span>{t("matrix.baselineLabel")}</span>
            <strong>
              {isBaselinePinned
                ? baselineCol.option.name
                : t("matrix.baselineAuto", { school: baselineCol.option.name })}
            </strong>
          </div>
        )}
      </div>

      {/* Sticky Multi-Dimension Comparison Table */}
      <div className="matrix-scroll-wrap">
        <table className={`matrix-table cols-${columns.length}`}>
          <thead>
            <tr>
              <th scope="col" className="matrix-sticky-col matrix-corner-th">
                {t("matrix.metricCol")}
              </th>
              {columns.map((col) => {
                const isPinned = isBaselinePinned && col.option.id === baselineOptionId;
                const isCurrentBaseline = col.option.id === baselineOptionId;
                return (
                  <th
                    key={col.option.id}
                    scope="col"
                    className={`matrix-school-th ${isCurrentBaseline ? "is-baseline-col" : ""}`}
                  >
                    <div className="matrix-school-head">
                      <div className="matrix-school-title-row">
                        <span
                          className="series-dot"
                          style={{ backgroundColor: colorByOptionId[col.option.id] }}
                        />
                        <span className="matrix-school-name">{col.option.name}</span>
                      </div>
                      <div className="matrix-school-meta">
                        <span className="citation-chip">
                          {t(`region.${col.region}` as TKey)}
                          {col.result.cityOrProvince ? ` · ${col.result.cityOrProvince}` : ""}
                        </span>
                      </div>
                      <div className="matrix-school-actions">
                        {columns.length >= 2 && (
                          <button
                            type="button"
                            className={`matrix-pin-btn ${isPinned ? "is-pinned" : ""}`}
                            aria-pressed={isPinned}
                            onClick={() => handleTogglePin(col.option.id)}
                          >
                            {isPinned ? `★ ${t("matrix.pinnedBaseline")}` : t("matrix.pinBaseline")}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-swap matrix-remove-btn"
                          onClick={() => onRemoveOption(col.option.id, col.option.name)}
                        >
                          × {t("picker.remove")}
                        </button>
                      </div>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {(() => {
              const OVERVIEW_ROW_IDS = new Set<MatrixRowId>([
                "totalTuition",
                "potentialNet",
                "duration",
                "visaPof",
              ]);
              const visibleGroups =
                activeTab === "overview"
                  ? [
                      {
                        key: "tuition" as GroupKey,
                        titleKey: "matrix.groupTuition" as TKey,
                        rows: groups
                          .flatMap((g) => g.rows)
                          .filter((r) => OVERVIEW_ROW_IDS.has(r.id)),
                      },
                    ]
                  : activeTab === "tuition"
                    ? groups.filter((g) => g.key === "tuition" || g.key === "program")
                    : activeTab === "scholarships"
                      ? groups.filter((g) => g.key === "scholarships")
                      : activeTab === "visa_work"
                        ? groups.filter((g) => g.key === "policies")
                        : groups;

              return visibleGroups.map((group) => {
                const isCollapsed = activeTab === "all" ? collapsed[group.key] : false;
                const visibleRows = differencesOnly
                  ? group.rows.filter((r) => rowHasDifference[r.id])
                  : group.rows;

                return (
                  <FragmentGroup
                    key={`${activeTab}-${group.key}`}
                    colSpan={columns.length + 1}
                    title={
                      activeTab === "overview"
                        ? language === "vi"
                          ? "TỔNG QUAN RA QUYẾT ĐỊNH (CHI PHÍ · HỌC BỔNG · THỜI GIAN · VISA)"
                          : "DECISION OVERVIEW (COST · SCHOLARSHIPS · DURATION · VISA)"
                        : t(group.titleKey)
                    }
                    collapsed={isCollapsed}
                    onToggle={() => toggleGroup(group.key)}
                    emptyNote={
                      !isCollapsed && visibleRows.length === 0 ? t("matrix.allIdentical") : undefined
                    }
                  >
                    {!isCollapsed &&
                      visibleRows.map((row) => (
                        <tr key={row.id} className="matrix-data-row">
                          <th scope="row" className="matrix-sticky-col matrix-metric-th">
                            {t(row.labelKey)}
                          </th>
                          {columns.map((col) => (
                            <td
                              key={`${row.id}-${col.option.id}`}
                              className={`matrix-data-td ${
                                isBest(row.id, col.option.id) ? "matrix-cell-best" : ""
                              }`}
                            >
                              {row.renderCell(col)}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </FragmentGroup>
                );
              });
            })()}

            {/* Compact tuition-only alerts & scholarship hub jump footer row */}
            <tr className="matrix-footer-row">
              <th scope="row" className="matrix-sticky-col matrix-metric-th">
                {t("scenario.scholarships")}
              </th>
              {columns.map((col) => {
                const tuitionAlerts = col.result.alerts.filter(
                  (a) =>
                    a.code !== "FUNDING_GAP_UNCOVERED" &&
                    a.code !== "VISA_POF_SHORTFALL" &&
                    a.code !== "WORK_HOURS_CLAMPED_TO_LEGAL_CAP" &&
                    a.code !== "WORK_WAITING_PERIOD_ZERO_INCOME" &&
                    a.code !== "WORK_PERMIT_PREREQUISITE",
                );
                return (
                  <td key={`foot-${col.option.id}`} className="matrix-data-td">
                    {tuitionAlerts.length > 0 && (
                      <div className="alert-stack matrix-alert-stack">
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
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => onJumpToScholarships(col.option.id)}
                    >
                      {t("scenario.scholarships")} →
                    </button>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface FragmentGroupProps {
  colSpan: number;
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  emptyNote?: string;
  children: ReactNode;
}

function FragmentGroup({
  colSpan,
  title,
  collapsed,
  onToggle,
  emptyNote,
  children,
}: FragmentGroupProps) {
  return (
    <>
      <tr className="matrix-group-row">
        <td colSpan={colSpan} className="matrix-group-cell">
          <button
            type="button"
            className="matrix-group-btn"
            aria-expanded={!collapsed}
            onClick={onToggle}
          >
            <span className={`matrix-chevron ${collapsed ? "is-collapsed" : ""}`} aria-hidden="true">
              ▾
            </span>
            <span>{title}</span>
          </button>
        </td>
      </tr>
      {emptyNote && (
        <tr className="matrix-empty-group-row">
          <td colSpan={colSpan} className="matrix-empty-group-cell">
            {emptyNote}
          </td>
        </tr>
      )}
      {children}
    </>
  );
}
