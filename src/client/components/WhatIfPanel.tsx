import type { StudentProfile, WhatIfParams } from "../../core/types";

interface WhatIfPanelProps {
  profile: StudentProfile;
  whatIf: WhatIfParams;
  baselineInflation: number;
  onChange: (next: WhatIfParams) => void;
  onReset: () => void;
}

export function WhatIfPanel({
  profile,
  whatIf,
  baselineInflation,
  onChange,
  onReset,
}: WhatIfPanelProps) {
  const loseMerit = Boolean(whatIf.loseMeritAfterYear1);
  const effectiveApr = whatIf.loanAprPercentOverride ?? profile.defaultLoanAprPercent;
  const effectiveWorkHours = whatIf.workHoursPerWeekOverride ?? profile.workHoursPerWeek;
  const effectiveInflation = whatIf.tuitionInflationPercentOverride ?? baselineInflation;

  const hasAnyOverride =
    loseMerit ||
    whatIf.loanAprPercentOverride !== undefined ||
    whatIf.workHoursPerWeekOverride !== undefined ||
    whatIf.tuitionInflationPercentOverride !== undefined;

  return (
    <section className="panel whatif-panel" aria-label="What-If stress test controls">
      <div className="panel-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="panel-title">What-If Stress Tester</h2>
          <p className="panel-subtitle">Test GPA cliffs, rates, work hours, and inflation</p>
        </div>
        {hasAnyOverride ? (
          <span className="badge badge-crimson">Stress Test Active</span>
        ) : (
          <span className="badge badge-slate">Baseline</span>
        )}
      </div>

      <div className={`switch-card ${loseMerit ? "active" : ""}`}>
        <div className="switch-text">
          <label className="switch-title" htmlFor="toggle-lose-merit">
            Lose Merit Scholarship After Year 1
          </label>
          <span className="switch-desc">
            Simulates missing a renewal GPA cutoff after freshman year (merit drops to $0 in Y2–Y4).
          </span>
        </div>
        <button
          id="toggle-lose-merit"
          type="button"
          role="switch"
          aria-checked={loseMerit}
          className="toggle-switch"
          onClick={() =>
            onChange({
              ...whatIf,
              loseMeritAfterYear1: !loseMerit,
            })
          }
        >
          <span className="toggle-thumb" />
        </button>
      </div>

      <div className="slider-group">
        <div className="slider-row">
          <div className="slider-label-row">
            <label htmlFor="slider-apr">Loan APR (%)</label>
            <span
              className={`slider-readout tabular ${
                whatIf.loanAprPercentOverride !== undefined ? "is-override" : ""
              }`}
            >
              {effectiveApr.toFixed(2)}%
            </span>
          </div>
          <input
            id="slider-apr"
            type="range"
            min={0}
            max={15}
            step={0.25}
            value={effectiveApr}
            onChange={(e) =>
              onChange({
                ...whatIf,
                loanAprPercentOverride: Number(e.target.value),
              })
            }
          />
          <div className="slider-scale tabular">
            <span>0%</span>
            <span>Baseline {profile.defaultLoanAprPercent.toFixed(2)}%</span>
            <span>15%</span>
          </div>
        </div>

        <div className="slider-row">
          <div className="slider-label-row">
            <label htmlFor="slider-work-hours">Part-Time Work (hrs/week)</label>
            <span
              className={`slider-readout tabular ${
                whatIf.workHoursPerWeekOverride !== undefined ? "is-override" : ""
              }`}
            >
              {effectiveWorkHours} hrs/wk
            </span>
          </div>
          <input
            id="slider-work-hours"
            type="range"
            min={0}
            max={30}
            step={1}
            value={effectiveWorkHours}
            onChange={(e) =>
              onChange({
                ...whatIf,
                workHoursPerWeekOverride: Number(e.target.value),
              })
            }
          />
          <div className="slider-scale tabular">
            <span>0 hrs</span>
            <span>Baseline {profile.workHoursPerWeek} hrs</span>
            <span>30 hrs</span>
          </div>
        </div>

        <div className="slider-row">
          <div className="slider-label-row">
            <label htmlFor="slider-inflation">Tuition Inflation (%)</label>
            <span
              className={`slider-readout tabular ${
                whatIf.tuitionInflationPercentOverride !== undefined ? "is-override" : ""
              }`}
            >
              {effectiveInflation.toFixed(1)}%
            </span>
          </div>
          <input
            id="slider-inflation"
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={effectiveInflation}
            onChange={(e) =>
              onChange({
                ...whatIf,
                tuitionInflationPercentOverride: Number(e.target.value),
              })
            }
          />
          <div className="slider-scale tabular">
            <span>0%</span>
            <span>Per-school default (~{baselineInflation.toFixed(1)}%)</span>
            <span>12%</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-secondary"
        disabled={!hasAnyOverride}
        onClick={onReset}
        style={{ marginTop: "auto" }}
      >
        Reset to Baseline Assumptions
      </button>
    </section>
  );
}
