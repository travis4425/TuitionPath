import {
  getCountryPolicy,
  getEffectiveTermHourCap,
  resolveStatutoryMinWage,
} from "../../core/country-policies";
import type { CollegeOption, DisplayCurrency, RegionCode } from "../../core/types";
import { formatMoney } from "../format";
import { useI18nTheme, type TKey } from "../i18n";

interface LegalWorkTimelineCardProps {
  options: CollegeOption[];
  currency: DisplayCurrency;
  currentHourlyWageUsd: number;
  onApplyMinWageUsd: (hourlyUsd: number, label: string) => void;
}

interface CountryRow {
  region: RegionCode;
  schools: CollegeOption[];
  cityHint?: string;
}

export function LegalWorkTimelineCard({
  options,
  currency,
  currentHourlyWageUsd,
  onApplyMinWageUsd,
}: LegalWorkTimelineCardProps) {
  const { language, t } = useI18nTheme();
  if (options.length === 0) return null;

  const grouped = new Map<RegionCode, CountryRow>();
  for (const opt of options) {
    const region: RegionCode = opt.region ?? "VN";
    const existing = grouped.get(region);
    if (!existing) {
      grouped.set(region, { region, schools: [opt], cityHint: opt.cityOrProvince ?? opt.name });
    } else {
      existing.schools.push(opt);
    }
  }
  const rows = Array.from(grouped.values());
  const money = (v: number) => formatMoney(v, currency, language);

  return (
    <section className="panel worklaw-panel" aria-labelledby="worklaw-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="worklaw-heading" className="panel-title">
            {t("worklaw.title")}
          </h2>
          <p className="panel-subtitle">{t("worklaw.subtitle")}</p>
        </div>
        <span className="worklaw-verified-pill">{t("worklaw.govBadge")}</span>
      </div>

      <div className="worklaw-table-wrap">
        <table className="worklaw-table">
          <thead>
            <tr>
              <th>{t("worklaw.colCountry")}</th>
              <th>{t("worklaw.colWhen")}</th>
              <th>{t("worklaw.colWhere")}</th>
              <th>{t("worklaw.colCap")}</th>
              <th>{t("worklaw.colMinWage")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ region, schools, cityHint }) => {
              const policy = getCountryPolicy(region);
              const law = policy.studentWorkLaw;
              const cap = getEffectiveTermHourCap(region);
              const resolvedWage = resolveStatutoryMinWage(region, cityHint);
              const isProhibited = law.termMaxHoursPerWeek === 0;
              const isUnlimited = law.termMaxHoursPerWeek === null;
              const alreadyApplied =
                resolvedWage.hourlyUsd !== null &&
                Math.abs(currentHourlyWageUsd - resolvedWage.hourlyUsd) < 0.05;

              return (
                <tr key={region}>
                  <td>
                    <div className="worklaw-country-cell">
                      <strong>{t(`region.${region}` as TKey)}</strong>
                      <span className="worklaw-visa-name">{law.visaName}</span>
                      <div className="worklaw-school-chips">
                        {schools.map((s) => (
                          <span key={s.id} className="citation-chip">
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </td>

                  <td>
                    <div className="worklaw-badges">
                      {isProhibited ? (
                        <span className="wl-pill wl-pill-danger">{t("worklaw.prohibitedOffCampus")}</span>
                      ) : law.waitingPeriodMonths > 0 ? (
                        <span className="wl-pill wl-pill-warn">
                          {t("worklaw.waitMonths", { n: law.waitingPeriodMonths })}
                        </span>
                      ) : (
                        <span className="wl-pill wl-pill-ok">{t("worklaw.noWait")}</span>
                      )}
                      {law.cannotWorkBeforeCourseStart && !isProhibited && (
                        <span className="wl-pill wl-pill-neutral">{t("worklaw.afterStart")}</span>
                      )}
                      {law.firstYearOnCampusOnly && (
                        <span className="wl-pill wl-pill-warn">{t("worklaw.yr1OnCampus")}</span>
                      )}
                      {law.requiresPriorPermit && !isProhibited && (
                        <span className="wl-pill wl-pill-warn">{t("worklaw.priorPermit")}</span>
                      )}
                      {law.approvedInstitutionsOnly && (
                        <span className="wl-pill wl-pill-warn">{t("worklaw.approvedList")}</span>
                      )}
                    </div>
                    {law.permitName && <p className="worklaw-note">{law.permitName}</p>}
                  </td>

                  <td>
                    <p className="worklaw-scope">{law.allowedScopeSummary}</p>
                    {law.prohibitedWork.length > 0 && (
                      <div className="worklaw-prohibited-list">
                        <span className="worklaw-prohibited-label">{t("worklaw.prohibitedLabel")}</span>
                        <ul>
                          {law.prohibitedWork.slice(0, 3).map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </td>

                  <td>
                    <div className="worklaw-cap-box">
                      <span className={`worklaw-cap-num mono ${isProhibited ? "text-danger" : ""}`}>
                        {isProhibited
                          ? t("worklaw.zeroHrs")
                          : isUnlimited
                            ? t("worklaw.unlimitedHrs")
                            : t("unit.hrsWk", { n: cap })}
                      </span>
                      <span className="worklaw-cap-detail">{law.termCapDetail}</span>
                      <span className="worklaw-break-note">
                        <strong>{t("worklaw.breaksLabel")}</strong> {law.breakRuleNote}
                      </span>
                      <a
                        href={law.immigrationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="citation-link"
                      >
                        {t("worklaw.immigrationLink")} ↗
                      </a>
                    </div>
                  </td>

                  <td>
                    <div className="worklaw-wage-box">
                      {resolvedWage.hasStatutoryMinWage &&
                      resolvedWage.hourlyLocal !== null &&
                      resolvedWage.hourlyUsd !== null ? (
                        <>
                          <span className="worklaw-wage-num mono">
                            {resolvedWage.currency} {resolvedWage.hourlyLocal.toLocaleString("en-US")}/hr
                          </span>
                          <span className="worklaw-wage-usd mono">
                            ≈ {money(resolvedWage.hourlyUsd)}/hr
                          </span>
                          {resolvedWage.effectiveDate && (
                            <span className="worklaw-wage-date">
                              {t("worklaw.effective", { date: resolvedWage.effectiveDate })}
                            </span>
                          )}
                          {!isProhibited && (
                            <button
                              type="button"
                              className={`btn btn-sm ${alreadyApplied ? "btn-secondary" : "btn-apply-schol"}`}
                              disabled={alreadyApplied}
                              onClick={() =>
                                onApplyMinWageUsd(
                                  resolvedWage.hourlyUsd!,
                                  `${t(`region.${region}` as TKey)} (${resolvedWage.currency} ${resolvedWage.hourlyLocal}/hr)`,
                                )
                              }
                            >
                              {alreadyApplied ? t("worklaw.wageApplied") : t("worklaw.applyMinWage")}
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="wl-pill wl-pill-neutral">{t("worklaw.noStatutoryWage")}</span>
                      )}
                      <p className="worklaw-note">{policy.statutoryMinWage.wageSubRegionalNote}</p>
                      <a
                        href={policy.statutoryMinWage.wageLawUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="citation-link"
                      >
                        {t("worklaw.wageLawLink")} ↗
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
