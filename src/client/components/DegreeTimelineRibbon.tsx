import type { DisplayCurrency, SimulationResult } from "../../core/types";
import { formatMoneyCompact } from "../format";
import { useI18nTheme } from "../i18n";

interface DegreeTimelineRibbonProps {
  results: SimulationResult[];
  expectedStartingSalary: number;
  currency: DisplayCurrency;
}

export function DegreeTimelineRibbon({
  results,
  expectedStartingSalary,
  currency,
}: DegreeTimelineRibbonProps) {
  const { language, t } = useI18nTheme();
  const formatShortUsd = (value: number) => formatMoneyCompact(value, currency, language);
  const maxStudyAndCoop = Math.max(
    8,
    ...results.map((r) => r.studySemestersCount + r.coopSemestersCount),
  );
  const salaryHalfYear = Math.round(expectedStartingSalary * 0.5);

  return (
    <section className="blueprint-panel" aria-labelledby="timeline-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="timeline-heading" className="panel-title">
            {t("timeline.title")}
          </h2>
          <p className="panel-subtitle">{t("timeline.subtitle")}</p>
        </div>

        <div className="ribbon-legend" aria-label={t("timeline.legendAria")}>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-merit" /> {t("legend.merit")}
          </span>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-study" /> {t("legend.study")}
          </span>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-coop" /> {t("legend.coop")}
          </span>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-cliff" /> {t("legend.cliff")}
          </span>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-salary" /> {t("legend.salary")}
          </span>
        </div>
      </div>

      <div className="ribbon-list">
        {results.map((res) => {
          const regularBlocks = res.semesters.filter((s) => s.kind !== "summer");
          const summerCount = res.summerTermsCount;
          const emptyEarlySlots = Math.max(0, 8 - regularBlocks.length);
          const salaryImpact = res.earlyOrDelayedSalaryImpactUsd;

          return (
            <div key={res.optionId} className="ribbon-row">
              <div className="ribbon-meta">
                <div className="ribbon-name">{res.optionName}</div>
                <div className="ribbon-stats mono">
                  {t("timeline.stats", {
                    yrs: res.calendarYearsToGraduate.toFixed(1),
                    study: res.studySemestersCount,
                  })}
                  {res.coopSemestersCount > 0 ? t("timeline.coopSuffix", { n: res.coopSemestersCount }) : ""}
                  {summerCount > 0 ? t("timeline.summerSuffix", { n: summerCount }) : ""}
                </div>
              </div>

              <div className="ribbon-track" role="list" aria-label={t("timeline.semAria", { name: res.optionName })}>
                {regularBlocks.map((sem, blockIdx) => {
                  const isCliff = sem.scholarshipExpiredCliff;
                  const isCoop = sem.kind === "coop";
                  const cls = isCliff
                    ? "ribbon-block block-cliff"
                    : isCoop
                      ? "ribbon-block block-coop"
                      : sem.meritActive && sem.meritScholarship > 0
                        ? "ribbon-block block-merit"
                        : "ribbon-block block-study";

                  const title = isCoop
                    ? t("timeline.coopTitle", { n: sem.index, earn: formatShortUsd(sem.coopEarnings) })
                    : t("timeline.termTitle", {
                        n: sem.index,
                        term: sem.term,
                        year: sem.academicYear,
                        credits: sem.creditsTaken,
                        tuition: formatShortUsd(sem.tuition),
                        aid: formatShortUsd(sem.meritScholarship + sem.needGrant + sem.oneTimeGrant),
                      }) + (isCliff ? t("timeline.expired") : "");

                  return (
                    <div
                      key={sem.index}
                      role="listitem"
                      className={cls}
                      style={{ animationDelay: `${blockIdx * 36}ms` }}
                      title={title}
                    >
                      <span className="block-term mono">
                        {isCoop ? t("timeline.coopShort") : `S${sem.index}`}
                      </span>
                      <span className="block-sub">
                        {isCoop
                          ? sem.coopEarnings > 0
                            ? `+${formatShortUsd(sem.coopEarnings)}`
                            : formatShortUsd(0)
                          : `${sem.creditsTaken}c`}
                      </span>
                    </div>
                  );
                })}

                {Array.from({ length: emptyEarlySlots }).map((_, idx) => (
                  <div
                    key={`early-${idx}`}
                    role="listitem"
                    className="ribbon-block block-salary"
                    style={{ animationDelay: `${(regularBlocks.length + idx) * 36}ms` }}
                    title={t("timeline.earlyTitle", { amount: formatShortUsd(salaryHalfYear) })}
                  >
                    <span className="block-term mono">{t("timeline.earn")}</span>
                    <span className="block-sub">+{formatShortUsd(salaryHalfYear)}</span>
                  </div>
                ))}

                {Array.from({ length: Math.max(0, maxStudyAndCoop - Math.max(8, regularBlocks.length)) }).map(
                  (_, idx) => (
                    <div
                      key={`pad-${idx}`}
                      className="ribbon-block block-empty"
                      aria-hidden="true"
                    />
                  ),
                )}
              </div>

              <div className="ribbon-impact mono">
                {salaryImpact > 0 ? (
                  <span className="impact-gain">{t("timeline.early", { amount: formatShortUsd(salaryImpact) })}</span>
                ) : salaryImpact < 0 ? (
                  <span className="impact-loss">{t("timeline.delay", { amount: formatShortUsd(salaryImpact) })}</span>
                ) : (
                  <span className="impact-flat">{t("timeline.onTime")}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
