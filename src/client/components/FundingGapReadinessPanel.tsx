import type { DisplayCurrency, SimulationResult } from "../../core/types";
import { formatLocalizedAlert } from "../alert-format";
import { formatMoney } from "../format";
import { useI18nTheme, type TKey } from "../i18n";

interface FundingGapReadinessPanelProps {
  results: SimulationResult[];
  expectedStartingSalary: number;
  currency: DisplayCurrency;
  colorByOptionId: Record<string, string>;
}

export function FundingGapReadinessPanel({
  results,
  expectedStartingSalary,
  currency,
  colorByOptionId,
}: FundingGapReadinessPanelProps) {
  const { language, t } = useI18nTheme();
  if (results.length === 0) return null;

  const money = (v: number) => formatMoney(v, currency, language);

  return (
    <section className="dti-panel funding-readiness-panel" aria-labelledby="readiness-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="readiness-heading" className="panel-title">
            {t("gap.title")}
          </h2>
          <p className="panel-subtitle">
            {t("gap.subtitle", { salary: money(expectedStartingSalary) })}
          </p>
        </div>
      </div>

      <div className="independence-banner" role="note">
        <strong>{t("gap.independenceTitle")}</strong> {t("gap.independenceBody")}
      </div>

      <div className="dti-grid">
        {results.map((res) => {
          const pof = res.visaPof;
          const aidApplied =
            res.totalAidAppliedUsd ?? Math.min(res.totalAid, res.totalGrossCost);
          const availableSelf =
            res.availableSelfFundingUsd ??
            res.totalFamilyPaid + res.totalWorkIncome + res.totalCoopEarningsUsd;
          const appliedSelf =
            res.appliedSelfFundingUsd ??
            Math.max(0, Math.min(availableSelf, res.totalGrossCost - aidApplied));
          const surplusSelf =
            res.surplusFundingUsd ?? Math.max(0, availableSelf - appliedSelf);
          const hasSurplus = surplusSelf >= 1;
          const totalNetCost = Math.max(1, res.totalGrossCost - aidApplied);
          const gapPct = Math.min(100, Math.round((res.totalFundingGapUsd / totalNetCost) * 100));
          const coveredPct = Math.max(0, 100 - gapPct);

          const statusClass =
            res.totalFundingGapUsd <= 0 && pof.status !== "shortfall"
              ? "dti-card-debt_free"
              : pof.status === "shortfall" || gapPct > 30
                ? "dti-card-high_burden"
                : "dti-card-manageable";

          const pillClass =
            pof.status === "domestic_no_visa"
              ? res.totalFundingGapUsd <= 0
                ? "dti-band-debt_free"
                : "dti-band-manageable"
              : pof.status === "meets_requirement"
                ? "dti-band-safe"
                : "dti-band-high_burden";

          const pillLabel =
            pof.status === "domestic_no_visa"
              ? t("gap.pofDomestic", { pct: pof.year1CoveragePercent.toFixed(0) })
              : pof.status === "meets_requirement"
                ? t("gap.pofPass")
                : t("gap.pofShortfall", { amount: money(pof.shortfallUsd) });

          const isHypothetical = res.fundingCertainty === "hypothetical";
          return (
            <article key={res.optionId} className={`dti-card ${statusClass}`}>
              <div className="dti-card-head">
                <div className="scenario-title-row">
                  <span
                    className="series-dot"
                    style={{ backgroundColor: colorByOptionId[res.optionId] ?? "#059669" }}
                  />
                  <h3 className="dti-school-name">{res.optionName}</h3>
                </div>
                <span className={`dti-band-pill ${pillClass}`}>{pillLabel}</span>
              </div>

              {isHypothetical && (
                <div className="schol-unverified-box" role="note" style={{ marginBottom: 8 }}>
                  <span>
                    ⓘ{" "}
                    {language === "vi"
                      ? `Kịch bản giả định (Chưa có thư cấp học bổng: ${res.activeScholarshipName ?? "HB đang mô phỏng"}) — không phải tài trợ đảm bảo.`
                      : `Hypothetical scenario (unconfirmed award: ${res.activeScholarshipName ?? "simulated scholarship"}) — not guaranteed funding.`}
                  </span>
                </div>
              )}

              <div className="dti-meter-wrap">
                <div className="dti-meter-top">
                  <span className="dti-meter-value mono">
                    {t("gap.coveredLabel", { pct: coveredPct })}
                    {isHypothetical
                      ? language === "vi"
                        ? " (giả định)"
                        : " (hypothetical)"
                      : ""}
                  </span>
                  <span className="dti-meter-scale mono">
                    {res.totalFundingGapUsd > 0
                      ? t("gap.gapAmtShort", { amount: money(res.totalFundingGapUsd) })
                      : isHypothetical
                        ? language === "vi"
                          ? "Đủ 100% (Giả định — Chờ kết quả HB)"
                          : "100% Covered (Hypothetical — Pending Award)"
                        : hasSurplus
                          ? `${t("gap.fullyFunded")} · ${t("breakdown.surplusBadge", { v: money(surplusSelf) })}`
                          : t("gap.fullyFunded")}
                  </span>
                </div>
                <div
                  className="dti-meter-track"
                  role="progressbar"
                  aria-label={`${res.optionName} ${coveredPct}%`}
                  aria-valuenow={coveredPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={`dti-meter-fill ${
                      coveredPct >= 100
                        ? "dti-fill-debt_free"
                        : coveredPct >= 70
                          ? "dti-fill-safe"
                          : "dti-fill-high_burden"
                    }`}
                    style={{ width: `${coveredPct}%` }}
                  />
                </div>
              </div>

              <dl className="dti-metrics">
                {isHypothetical && res.baselineFundingGapUsd !== undefined && (
                  <div className="dti-metric-baseline">
                    <dt>
                      {language === "vi"
                        ? "Thiếu hụt cơ sở (Chưa có HB)"
                        : "Baseline Gap (No Confirmed Aid)"}
                    </dt>
                    <dd className="mono">{money(res.baselineFundingGapUsd)}</dd>
                  </div>
                )}
                <div>
                  <dt>
                    {isHypothetical
                      ? language === "vi"
                        ? "Thiếu hụt giả định (Nếu trúng HB)"
                        : "Hypothetical Gap (If Awarded)"
                      : t("gap.totalGap")}
                  </dt>
                  <dd className="mono">{money(res.totalFundingGapUsd)}</dd>
                </div>
                <div>
                  <dt>{t("gap.annualGap")}</dt>
                  <dd className="mono">{t("unit.perYear", { v: money(res.annualFundingGapUsd) })}</dd>
                </div>
                {hasSurplus && (
                  <>
                    <div>
                      <dt>{t("gap.availableFunding")}</dt>
                      <dd className="mono">{money(availableSelf)}</dd>
                    </div>
                    <div>
                      <dt>{t("gap.appliedFunding")}</dt>
                      <dd className="mono">{money(appliedSelf)}</dd>
                    </div>
                    <div className="dti-metric-surplus">
                      <dt>{t("gap.surplusFunding")}</dt>
                      <dd className="mono">+{money(surplusSelf)}</dd>
                    </div>
                  </>
                )}
                <div>
                  <dt>{t("gap.costMultiple")}</dt>
                  <dd className="mono">{t("gap.multipleVal", { n: res.costToSalaryMultiple.toFixed(1) })}</dd>
                </div>
                <div>
                  <dt>{t("gap.legalWorkApplied")}</dt>
                  <dd className="mono">
                    {t("unit.hrsWk", { n: res.effectiveWorkHoursPerWeek })}
                    {res.workHoursClampedFrom !== undefined
                      ? ` (${t("gap.clampedFrom", { n: res.workHoursClampedFrom })})`
                      : ""}
                  </dd>
                </div>
              </dl>

              <div className="pof-box">
                <div className="pof-box-head">
                  <strong>{t("gap.visaPofHeading")}</strong>
                  <a
                    href={pof.pofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="citation-link"
                  >
                    {pof.pofSourceLabel} ↗
                  </a>
                </div>
                {pof.status === "domestic_no_visa" ? (
                  <p className="pof-note">
                    {t("gap.domesticNote", { pct: pof.year1CoveragePercent.toFixed(0) })}
                  </p>
                ) : (
                  <>
                    <div className="pof-row mono">
                      <span>{t("gap.pofRequiredY1")}</span>
                      <strong>{money(pof.totalRequiredYear1Usd)}</strong>
                    </div>
                    <div className="pof-row mono">
                      <span>{t("gap.pofUpfrontFamily")}</span>
                      <strong>{money(pof.upfrontLiquidFundsUsd)}</strong>
                    </div>
                    <p className="pof-note">{pof.holdingRule}</p>
                    <p className="pof-excl-note">{t("gap.pofExcludesWork")}</p>
                  </>
                )}
              </div>

              {res.alerts.length > 0 ? (
                <div className="alert-stack">
                  {res.alerts.map((alert, idx) => (
                    <div
                      key={`${alert.code}-${alert.year ?? idx}`}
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
              ) : (
                <p className="dti-no-alerts">{t("gap.noAlerts")}</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
