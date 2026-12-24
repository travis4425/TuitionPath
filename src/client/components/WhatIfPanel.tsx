import type { StudentProfile, WhatIfParams } from "../../core/types";
import { useI18nTheme } from "../i18n";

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
  const { t } = useI18nTheme();
  const loseMerit = whatIf.loseMeritAfterYear1 ?? false;
  const includeLiving = whatIf.includeLivingCosts ?? true;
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
            {t("whatif.title")}
          </h2>
          <p className="panel-subtitle">
            {t("whatif.subtitle")}
          </p>
        </div>
        {hasActiveOverrides && (
          <span className="pill-warning" role="status">
            {t("whatif.modified")}
          </span>
        )}
      </div>

      <div className="whatif-toggle-card">
        <div className="whatif-toggle-copy">
          <label htmlFor="lose-merit-toggle" className="whatif-toggle-title">
            {t("whatif.loseMerit")}
          </label>
          <span className="whatif-toggle-desc">
            {t("whatif.loseMeritDesc")}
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

      <div className="whatif-toggle-card">
        <div className="whatif-toggle-copy">
          <label htmlFor="include-living-toggle" className="whatif-toggle-title">
            {t("whatif.includeLiving")}
          </label>
          <span className="whatif-toggle-desc">
            {t("whatif.includeLivingDesc")}
          </span>
        </div>
        <button
          id="include-living-toggle"
          type="button"
          role="switch"
          aria-checked={includeLiving}
          className={`switch-btn switch-neutral ${includeLiving ? "is-on" : ""}`}
          onClick={() => onChange({ ...whatIf, includeLivingCosts: !includeLiving })}
        >
          <span className="switch-thumb" />
        </button>
      </div>

      <div className="whatif-group-label">{t("whatif.academicGroup")}</div>
      <div className="whatif-sliders">
        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-credits-sem">{t("whatif.creditsPerSem")}</label>
            <span className={`slider-value mono ${isAccelerated ? "val-good" : ""}`}>
              {t("unit.crPerSem", { n: creditsPerSem })}
              {isAccelerated ? t("whatif.fast") : ""}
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
            <span>{t("hint.minFull")}</span>
            <span>{t("hint.flat")}</span>
            <span>{t("hint.overload")}</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-ap">{t("whatif.ap")}</label>
            <span className="slider-value mono">{t("unit.cr", { n: apCredits })}</span>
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
            <span>{t("unit.cr", { n: 0 })}</span>
            <span>{t("hint.oneSem")}</span>
            <span>{t("unit.cr", { n: 45 })}</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-summer">{t("whatif.summer")}</label>
            <span className="slider-value mono">{t("unit.crPerYr", { n: summerCredits })}</span>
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
            <span>{t("unit.cr", { n: 0 })}</span>
            <span>{t("unit.cr", { n: 3 })}</span>
            <span>{t("unit.crPerYr", { n: 9 })}</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-retake">{t("whatif.retake")}</label>
            <span className={`slider-value mono ${failedCredits >= 9 || spillsPastCap ? "val-danger" : ""}`}>
              {t("unit.cr", { n: failedCredits })}
              {spillsPastCap ? t("whatif.cliff") : ""}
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
            <span>{t("hint.onTrack")}</span>
            <span>{t("hint.gpaRisk")}</span>
            <span>{t("unit.cr", { n: 24 })}</span>
          </div>
        </div>
      </div>

      <div className="whatif-group-label">{t("whatif.financialGroup")}</div>
      <div className="whatif-sliders">
        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-apr">{t("whatif.apr")}</label>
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
            <span>{t("hint.baselinePct", { n: profile.defaultLoanAprPercent.toFixed(2) })}</span>
            <span>15%</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-hours">{t("whatif.hours")}</label>
            <span className="slider-value mono">{t("unit.hrsWk", { n: workHoursValue })}</span>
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
            <span>{t("unit.hrs", { n: 0 })}</span>
            <span>{t("hint.baselineHrs", { n: profile.workHoursPerWeek })}</span>
            <span>{t("unit.hrs", { n: 30 })}</span>
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label-row">
            <label htmlFor="whatif-inflation">{t("whatif.inflation")}</label>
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
            <span>{t("hint.frozen")}</span>
            <span>{t("hint.avg", { n: baselineInflationPercent.toFixed(1) })}</span>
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
        {t("whatif.reset")}
      </button>
    </section>
  );
}
