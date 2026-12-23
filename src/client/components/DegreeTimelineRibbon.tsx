import type { SimulationResult } from "../../core/types";

interface DegreeTimelineRibbonProps {
  results: SimulationResult[];
  expectedStartingSalary: number;
}

function formatShortUsd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1000) {
    return `${value < 0 ? "-" : ""}$${(abs / 1000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  }
  return `${value < 0 ? "-" : ""}$${Math.round(abs)}`;
}

/**
 * Architectural semester-by-semester blueprint ribbon comparing exact
 * graduation timelines, scholarship cliffs, co-op work cycles, summer
 * acceleration, and early/delayed career salary impact.
 */
export function DegreeTimelineRibbon({
  results,
  expectedStartingSalary,
}: DegreeTimelineRibbonProps) {
  const maxStudyAndCoop = Math.max(
    8,
    ...results.map((r) => r.studySemestersCount + r.coopSemestersCount),
  );
  const salaryHalfYear = Math.round(expectedStartingSalary * 0.5);

  return (
    <section className="panel blueprint-panel" aria-labelledby="timeline-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="timeline-heading" className="panel-title">
            Degree Blueprint Timeline
          </h2>
          <p className="panel-subtitle">
            Semester-by-semester view of scholarship coverage, paid co-ops, summer fast-tracks, extra retake terms, and salary timing.
          </p>
        </div>

        <div className="ribbon-legend" aria-label="Timeline legend">
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-merit" /> Merit active
          </span>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-study" /> Standard term
          </span>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-coop" /> Paid Co-op ($0 tuition)
          </span>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-cliff" /> Scholarship cliff
          </span>
          <span className="ribbon-legend-item">
            <span className="ribbon-swatch swatch-salary" /> Early salary unlocked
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
                  {res.calendarYearsToGraduate.toFixed(1)} yrs · {res.studySemestersCount} study
                  {res.coopSemestersCount > 0 ? ` + ${res.coopSemestersCount} co-op` : ""}
                  {summerCount > 0 ? ` · ${summerCount} summer` : ""}
                </div>
              </div>

              <div className="ribbon-track" role="list" aria-label={`${res.optionName} semesters`}>
                {regularBlocks.map((sem) => {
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
                    ? `Term ${sem.index} (Co-op): $0 tuition, +${formatShortUsd(sem.coopEarnings)} net earnings`
                    : `Term ${sem.index} (${sem.term} Y${sem.academicYear}): ${sem.creditsTaken} cr · Tuition ${formatShortUsd(sem.tuition)} · Aid ${formatShortUsd(sem.meritScholarship + sem.needGrant + sem.oneTimeGrant)}${isCliff ? " · SCHOLARSHIP EXPIRED" : ""}`;

                  return (
                    <div
                      key={sem.index}
                      role="listitem"
                      className={cls}
                      title={title}
                    >
                      <span className="block-term mono">
                        {isCoop ? "CO-OP" : `S${sem.index}`}
                      </span>
                      <span className="block-sub">
                        {isCoop ? `$0` : `${sem.creditsTaken}c`}
                      </span>
                    </div>
                  );
                })}

                {Array.from({ length: emptyEarlySlots }).map((_, idx) => (
                  <div
                    key={`early-${idx}`}
                    role="listitem"
                    className="ribbon-block block-salary"
                    title={`Graduated early! Earns ~+${formatShortUsd(salaryHalfYear)} in this half-year`}
                  >
                    <span className="block-term mono">EARN</span>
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
                  <span className="impact-gain">+{formatShortUsd(salaryImpact)} early</span>
                ) : salaryImpact < 0 ? (
                  <span className="impact-loss">{formatShortUsd(salaryImpact)} delay</span>
                ) : (
                  <span className="impact-flat">On-time (4.0y)</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
