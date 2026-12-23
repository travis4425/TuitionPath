import type { StudentProfile, WhatIfParams } from "../../core/types";

interface WhatIfPanelProps {
  profile: StudentProfile;
  whatIf: WhatIfParams;
  baselineInflationPercent: number;
  hasActiveOverrides: boolean;
  onChange: (next: WhatIfParams) => void;
  onReset: () => void;
}

export function WhatIfPanel({
  profile,
  whatIf,
  baselineInflationPercent,
  hasActiveOverrides,
  onChange,
  onReset,
}: WhatIfPanelProps) {
  const loseMerit = whatIf.loseMeritAfterYear1 ?? false;
  const aprValue = whatIf.loanAprPercentOverride ?? profile.defaultLoanAprPercent;
  const workHoursValue = whatIf.workHoursPerWeekOverride ?? profile.workHoursPerWeek;
  const inflationValue = whatIf.tuitionInflationPercentOverride ?? baselineInflationPercent;

  const apCredits = whatIf.apOrTransferCreditsOverride ?? profile.apOrTransferCredits ?? 0;
  const creditsPerSem = whatIf.creditsPerSemesterOverride ?? profile.creditsPerSemester ?? 15;
  const summerCredits = whatIf.summerCreditsPerYearOverride ?? profile.summerCreditsPerYear ?? 0;
  const failedCredits = whatIf.failedOrRetakenCreditsOverride ?? profile.failedOrRetakenCredits ?? 0;

  const totalRequired = Math.max(
    12,
    (profile.totalDegreeCredits ?? 120) - apCredits + failedCredits,
  );
  const estStudySems = Math.ceil(totalRequired / creditsPerSem);
  const isAccelerated = estStudySems < 8;
  const spillsPastCap = estStudySems > 8;

  return (
    <section className="panel whatif-panel" aria-labelledby="whatif-heading">
      <div className="panel-header-compact">
        <div>
          <h2 id="whatif-heading" className="panel-title">
            Stress Test &amp; Academic Pace Studio
          </h2>
          <p className="panel-subtitle">
            Test scholarship cliffs, credit overloads, AP transfer shortcuts, and failed-course retakes in real time.
          </p>
        </div>
        {hasActiveOverrides && (
          <span className="pill-warning" role="status">
            Modified scenario
          </span>
        )}
      </div>

      <div className="whatif-toggle-card">
        <div className="whatif-toggle-copy">
          <label htmlFor="lose-merit-toggle" className="whatif-toggle-title">
            Lose merit scholarship after Year 1
          </label>
          <span className="whatif-toggle-desc">
            Models missing a GPA renewal cutoff after Freshman year.
          </span>
        </div>
        <button
          id="lose-merit-toggle"
          type="button"
          role="switch"
          aria-checked={loseMerit}
          className={`switch-btn ${loseMerit ? "is-on" : ""}`}
          onClick={() => onChange({ ...whatIf, loseMeritAfterYear1: !loseMerit })}
        >
          <span className="switch-thumb" />
        </button>
      </div>

      <div className="whatif-group-label">Academic trajectory (credits &amp; pacing)</div>
      <div className="whatif-sliders">
        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-credits-sem">Credits per semester</label>
            <span className={`slider-value mono ${isAccelerated ? "val-good" : ""}`}>
              {creditsPerSem} cr/sem {isAccelerated ? "· Fast" : ""}
            </span>
          </div>
          <input
            id="whatif-credits-sem"
            type="range"
            min={12}
            max={21}
            step={1}
            value={creditsPerSem}
            onChange={(e) =>
              onChange({ ...whatIf, creditsPerSemesterOverride: Number(e.target.value) })
            }
          />
          <div className="slider-hints">
            <span>12 (min full-time)</span>
            <span>Flat window ~18</span>
            <span>21 (overload)</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-ap">AP / transfer credits</label>
            <span className="slider-value mono">{apCredits} cr</span>
          </div>
          <input
            id="whatif-ap"
            type="range"
            min={0}
            max={45}
            step={3}
            value={apCredits}
            onChange={(e) =>
              onChange({ ...whatIf, apOrTransferCreditsOverride: Number(e.target.value) })
            }
          />
          <div className="slider-hints">
            <span>0 cr</span>
            <span>15 cr (1 sem)</span>
            <span>45 cr</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-summer">Summer credits per year</label>
            <span className="slider-value mono">{summerCredits} cr/yr</span>
          </div>
          <input
            id="whatif-summer"
            type="range"
            min={0}
            max={9}
            step={3}
            value={summerCredits}
            onChange={(e) =>
              onChange({ ...whatIf, summerCreditsPerYearOverride: Number(e.target.value) })
            }
          />
          <div className="slider-hints">
            <span>0 cr</span>
            <span>3 cr</span>
            <span>9 cr/yr</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-retake">Failed / retaken credits</label>
            <span className={`slider-value mono ${failedCredits >= 9 || spillsPastCap ? "val-danger" : ""}`}>
              {failedCredits} cr {spillsPastCap ? "· Sem 9+ cliff" : ""}
            </span>
          </div>
          <input
            id="whatif-retake"
            type="range"
            min={0}
            max={24}
            step={3}
            value={failedCredits}
            onChange={(e) =>
              onChange({ ...whatIf, failedOrRetakenCreditsOverride: Number(e.target.value) })
            }
          />
          <div className="slider-hints">
            <span>0 (on track)</span>
            <span>9 cr (GPA risk)</span>
            <span>24 cr</span>
          </div>
        </div>
      </div>

      <div className="whatif-group-label">Financial assumptions</div>
      <div className="whatif-sliders">
        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-apr">Loan APR</label>
            <span className="slider-value mono">{aprValue.toFixed(2)}%</span>
          </div>
          <input
            id="whatif-apr"
            type="range"
            min={0}
            max={15}
            step={0.25}
            value={aprValue}
            onChange={(e) =>
              onChange({ ...whatIf, loanAprPercentOverride: Number(e.target.value) })
            }
          />
          <div className="slider-hints">
            <span>0%</span>
            <span>Baseline {profile.defaultLoanAprPercent.toFixed(2)}%</span>
            <span>15%</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-hours">Part-time work hours</label>
            <span className="slider-value mono">{workHoursValue} hrs/wk</span>
          </div>
          <input
            id="whatif-hours"
            type="range"
            min={0}
            max={30}
            step={1}
            value={workHoursValue}
            onChange={(e) =>
              onChange({ ...whatIf, workHoursPerWeekOverride: Number(e.target.value) })
            }
          />
          <div className="slider-hints">
            <span>0 hrs</span>
            <span>Baseline {profile.workHoursPerWeek} hrs</span>
            <span>30 hrs</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-inflation">Tuition inflation override</label>
            <span className="slider-value mono">{inflationValue.toFixed(1)}%</span>
          </div>
          <input
            id="whatif-inflation"
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={inflationValue}
            onChange={(e) =>
              onChange({ ...whatIf, tuitionInflationPercentOverride: Number(e.target.value) })
            }
          />
          <div className="slider-hints">
            <span>0% (frozen)</span>
            <span>Avg ~{baselineInflationPercent.toFixed(1)}%</span>
            <span>12%</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-secondary btn-full"
        disabled={!hasActiveOverrides}
        onClick={onReset}
      >
        Reset to preset baseline
      </button>
    </section>
  );
}
