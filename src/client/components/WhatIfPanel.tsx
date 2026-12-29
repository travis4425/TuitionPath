import { getCountryPolicy, getEffectiveTermHourCap } from "../../core/country-policies";
import type { CollegeOption, RegionCode, StudentProfile, WhatIfParams } from "../../core/types";
import { useI18nTheme, type TKey } from "../i18n";

interface WhatIfPanelProps {
  profile: StudentProfile;
  options: CollegeOption[];
  whatIf: WhatIfParams;
  baselineInflationPercent: number;
  hasActiveOverrides: boolean;
  onChange: (next: WhatIfParams) => void;
  onReset: () => void;
}

export function WhatIfPanel({
  profile,
  options,
  whatIf,
  baselineInflationPercent,
  hasActiveOverrides,
  onChange,
  onReset,
}: WhatIfPanelProps) {
  const { t } = useI18nTheme();
  const loseMerit = whatIf.loseMeritAfterYear1 ?? false;
  const includeLiving = whatIf.includeLivingCosts ?? true;
  const inflationValue = whatIf.tuitionInflationPercentOverride ?? baselineInflationPercent;

  const apCredits = whatIf.apOrTransferCreditsOverride ?? profile.apOrTransferCredits ?? 0;
  const creditsPerSem = whatIf.creditsPerSemesterOverride ?? profile.creditsPerSemester ?? 15;
  const summerCredits = whatIf.summerCreditsPerYearOverride ?? profile.summerCreditsPerYear ?? 0;
  const failedCredits = whatIf.failedOrRetakenCreditsOverride ?? profile.failedOrRetakenCredits ?? 0;

  // Compute legal term-time hour caps across selected universities
  const countryCaps = Array.from(
    new Map<RegionCode, { region: RegionCode; cap: number; schools: string[]; url: string }>(
      options.map((opt) => {
        const reg: RegionCode = opt.region ?? profile.region ?? "VN";
        const cap = getEffectiveTermHourCap(reg);
        const policy = getCountryPolicy(reg);
        const existingSchools = options
          .filter((o) => (o.region ?? profile.region ?? "VN") === reg)
          .map((o) => o.name);
        return [reg, { region: reg, cap, schools: existingSchools, url: policy.studentWorkLaw.immigrationUrl }];
      }),
    ).values(),
  ).sort((a, b) => a.cap - b.cap);

  const sliderMaxHours =
    countryCaps.length > 0 ? Math.max(...countryCaps.map((c) => c.cap)) : 20;
  const rawWorkHours = whatIf.workHoursPerWeekOverride ?? profile.workHoursPerWeek;
  const workHoursValue = Math.min(rawWorkHours, sliderMaxHours);
  const clampedCountries = countryCaps.filter((c) => workHoursValue > c.cap);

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
          <p className="panel-subtitle">{t("whatif.subtitle")}</p>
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
          <span className="whatif-toggle-desc">{t("whatif.loseMeritDesc")}</span>
        </div>
        <button
          id="lose-merit-toggle"
          type="button"
          role="switch"
          aria-label={t("whatif.loseMerit")}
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
          <span className="whatif-toggle-desc">{t("whatif.includeLivingDesc")}</span>
        </div>
        <button
          id="include-living-toggle"
          type="button"
          role="switch"
          aria-label={t("whatif.includeLiving")}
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
            <label htmlFor="whatif-hours">{t("whatif.hours")}</label>
            <span className={`slider-value mono ${clampedCountries.length > 0 ? "val-danger" : ""}`}>
              {t("unit.hrsWk", { n: workHoursValue })}
            </span>
          </div>
          <input
            id="whatif-hours"
            type="range"
            min={0}
            max={Math.max(0, sliderMaxHours)}
            step={1}
            disabled={sliderMaxHours === 0}
            value={workHoursValue}
            onChange={(e) =>
              onChange({ ...whatIf, workHoursPerWeekOverride: Number(e.target.value) })
            }
          />
          <div className="slider-hints">
            <span>{t("unit.hrs", { n: 0 })}</span>
            <span>{t("hint.baselineHrs", { n: Math.min(profile.workHoursPerWeek, sliderMaxHours) })}</span>
            <span>{t("whatif.legalCapHint", { n: sliderMaxHours })}</span>
          </div>
          {countryCaps.length > 1 && (
            <div className="legal-cap-markers" aria-label={t("whatif.capMarkersAria")}>
              {countryCaps.map((c) => (
                <span
                  key={c.region}
                  className={`cap-marker-chip mono ${workHoursValue > c.cap ? "is-clamped" : ""}`}
                >
                  {c.region} {c.cap}h
                </span>
              ))}
            </div>
          )}
          {clampedCountries.length > 0 && (
            <div className="whatif-clamp-note" role="status">
              {clampedCountries.map((c) => (
                <div key={c.region}>
                  {t("whatif.clampedNotice", {
                    country: t(`region.${c.region}` as TKey),
                    cap: c.cap,
                  })}{" "}
                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="citation-link">
                    .gov ↗
                  </a>
                </div>
              ))}
            </div>
          )}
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
