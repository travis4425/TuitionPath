import { calculateDtiMetrics } from "../../core/finance";
import type { DisplayCurrency, SimulationResult } from "../../core/types";
import { formatLocalizedAlert } from "../alert-format";
import { formatMoney } from "../format";
import { useI18nTheme, type TKey } from "../i18n";

interface AffordabilityDtiPanelProps {
  results: SimulationResult[];
  expectedStartingSalary: number;
  loanTermYears: number;
  currency: DisplayCurrency;
  colorByOptionId: Record<string, string>;
}

const DTI_METER_MAX_PERCENT = 25;

export function AffordabilityDtiPanel({
  results,
  expectedStartingSalary,
  loanTermYears,
  currency,
  colorByOptionId,
}: AffordabilityDtiPanelProps) {
  const { language, t } = useI18nTheme();
  if (results.length === 0) return null;

  const money = (v: number) => formatMoney(v, currency, language);

  return (
    <section className="dti-panel" aria-labelledby="dti-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="dti-heading" className="panel-title">
            {t("dti.title")}
          </h2>
          <p className="panel-subtitle">
            {t("dti.subtitle", {
              salary: money(expectedStartingSalary),
              years: loanTermYears,
            })}
          </p>
        </div>
      </div>

      <div className="dti-grid">
        {results.map((res) => {
          const metrics = calculateDtiMetrics(res, expectedStartingSalary);
          const fillPct = Math.min(100, Math.max(0, (metrics.dtiPercent / DTI_METER_MAX_PERCENT) * 100));

          return (
            <article key={res.optionId} className={`dti-card dti-card-${metrics.band}`}>
              <div className="dti-card-head">
                <div className="scenario-title-row">
                  <span
                    className="series-dot"
                    style={{ backgroundColor: colorByOptionId[res.optionId] ?? "#059669" }}
                  />
                  <h3 className="dti-school-name">{res.optionName}</h3>
                </div>
                <span className={`dti-band-pill dti-band-${metrics.band}`}>
                  {t(`dti.band.${metrics.band}` as TKey)}
                </span>
              </div>

              <div className="dti-meter-wrap">
                <div className="dti-meter-top">
                  <span className="dti-meter-value mono">{metrics.dtiPercent.toFixed(1)}% DTI</span>
                  <span className="dti-meter-scale mono">8% · 15%</span>
                </div>
                <div
                  className="dti-meter-track"
                  role="meter"
                  aria-label={`${res.optionName} ${metrics.dtiPercent.toFixed(1)}% DTI`}
                  aria-valuenow={metrics.dtiPercent}
                  aria-valuemin={0}
                  aria-valuemax={DTI_METER_MAX_PERCENT}
                >
                  <div
                    className={`dti-meter-fill dti-fill-${metrics.band}`}
                    style={{ width: `${fillPct}%` }}
                  />
                  <span className="dti-meter-tick" style={{ insetInlineStart: "32%" }} aria-hidden="true" />
                  <span className="dti-meter-tick" style={{ insetInlineStart: "60%" }} aria-hidden="true" />
                </div>
              </div>

              <dl className="dti-metrics">
                <div>
                  <dt>{t("dti.monthlyPayment")}</dt>
                  <dd className="mono">{money(metrics.monthlyLoanPaymentUsd)}</dd>
                </div>
                <div>
                  <dt>{t("dti.monthlyIncome")}</dt>
                  <dd className="mono">{money(metrics.monthlyGrossIncomeUsd)}</dd>
                </div>
                <div>
                  <dt>{t("dti.totalInterest")}</dt>
                  <dd className="mono">{money(metrics.totalLoanInterestUsd)}</dd>
                </div>
                <div>
                  <dt>{t("dti.breakEven")}</dt>
                  <dd className="mono">{t("unit.yrs", { n: metrics.breakEvenRoiYears.toFixed(1) })}</dd>
                </div>
              </dl>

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
                <p className="dti-no-alerts">{t("dti.noAlerts")}</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
