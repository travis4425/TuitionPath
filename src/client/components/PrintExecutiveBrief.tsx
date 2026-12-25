import { calculateDtiMetrics } from "../../core/finance";
import type {
  ComparisonSummary,
  DisplayCurrency,
  PlaybookAction,
  StudentHunterProfile,
  StudentProfile,
} from "../../core/types";
import { formatLocalizedAlert } from "../alert-format";
import { formatMoney } from "../format";
import { useI18nTheme, type TKey } from "../i18n";

interface PrintExecutiveBriefProps {
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  summary: ComparisonSummary;
  currency: DisplayCurrency;
}

const KNOWN_PLAYBOOK_IDS = new Set([
  "pathway-arbitrage",
  "flat-rate-overload",
  "retake-rescue",
  "retake-buffer",
  "merit-gpa-guard",
]);

function localizePlaybook(
  action: PlaybookAction,
  currency: DisplayCurrency,
  language: string,
  t: (key: TKey, vars?: Record<string, string | number>) => string,
): { title: string; detail: string } {
  if (!action.params || !KNOWN_PLAYBOOK_IDS.has(action.id)) {
    return { title: action.title, detail: action.detail };
  }
  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(action.params)) {
    if (k.endsWith("Usd")) {
      vars[k.slice(0, -3)] = formatMoney(Number(v), currency, language);
    } else {
      vars[k] = v;
    }
  }
  return {
    title: t(`play.${action.id}.title` as TKey, vars),
    detail: t(`play.${action.id}.detail` as TKey, vars),
  };
}

export function PrintExecutiveBrief({
  profile,
  hunter,
  summary,
  currency,
}: PrintExecutiveBriefProps) {
  const { language, t } = useI18nTheme();
  const money = (v: number) => formatMoney(v, currency, language);
  const dateLabel = new Date().toLocaleDateString(language, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const allAlerts = summary.results.flatMap((res) =>
    res.alerts.map((alert, idx) => ({
      key: `${res.optionId}-${alert.code}-${alert.year ?? idx}`,
      school: res.optionName,
      title: `${t(`alert.${alert.code}` as TKey)}${alert.year ? t("alert.yearSuffix", { n: alert.year }) : ""}`,
      text: formatLocalizedAlert(alert, currency, language, t),
    })),
  );

  return (
    <section className="print-brief" aria-hidden="true">
      <header className="print-brief-header">
        <div>
          <div className="print-brand">UniAtlas</div>
          <h1 className="print-brief-title">{t("print.briefTitle")}</h1>
        </div>
        <div className="print-brief-date mono">{dateLabel}</div>
      </header>

      <p className="print-profile-line">
        {t("print.profileLine", {
          major: profile.major,
          gpa: hunter.gpaScale4.toFixed(2),
          ielts: hunter.ieltsScore.toFixed(1),
          salary: money(profile.expectedStartingSalary),
          years: profile.loanTermYears,
        })}
      </p>

      <table className="print-table">
        <thead>
          <tr>
            <th>{t("print.colSchool")}</th>
            <th>{t("metric.duration")}</th>
            <th>{t("scenario.totalTuition")}</th>
            <th>{t("metric.aid")}</th>
            <th>{t("print.colDebtDti")}</th>
            <th>{t("dti.monthlyPayment")}</th>
            <th>{t("dti.breakEven")}</th>
          </tr>
        </thead>
        <tbody>
          {summary.results.map((res) => {
            const totalTuition = res.years.reduce((sum, y) => sum + y.tuition, 0);
            const dti = calculateDtiMetrics(res, profile.expectedStartingSalary);
            return (
              <tr key={res.optionId}>
                <td>
                  <strong>{res.optionName}</strong>
                  {res.activeScholarshipName && (
                    <div className="print-cell-sub">{res.activeScholarshipName}</div>
                  )}
                  {res.officialSourceUrl && (
                    <div className="print-cell-url mono">{res.officialSourceUrl}</div>
                  )}
                </td>
                <td className="mono">{t("unit.yrs", { n: res.calendarYearsToGraduate.toFixed(1) })}</td>
                <td className="mono">{money(totalTuition)}</td>
                <td className="mono">{res.totalAid > 0 ? `-${money(res.totalAid)}` : "—"}</td>
                <td className="mono">
                  <strong>{money(res.totalDebtAtGraduation)}</strong>
                  <div className="print-cell-sub">
                    {dti.dtiPercent.toFixed(1)}% DTI · {t(`dti.band.${dti.band}` as TKey)}
                  </div>
                </td>
                <td className="mono">{money(res.monthlyLoanPayment)}</td>
                <td className="mono">{t("unit.yrs", { n: res.breakEvenRoiYears.toFixed(1) })}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {summary.playbook.length > 0 && (
        <div className="print-section">
          <h2 className="print-section-title">{t("playbook.title")}</h2>
          <ul className="print-list">
            {summary.playbook.map((action) => {
              const loc = localizePlaybook(action, currency, language, t);
              const impact = t(`impact.${action.category}` as TKey, {
                v: money(action.impactUsd),
              });
              return (
                <li key={action.id}>
                  <strong>{loc.title}</strong> ({impact}): {loc.detail}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {allAlerts.length > 0 && (
        <div className="print-section">
          <h2 className="print-section-title">{t("dti.title")}</h2>
          <ul className="print-list">
            {allAlerts.map((item) => (
              <li key={item.key}>
                <strong>{item.school}</strong> — {item.title}: {item.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      <footer className="print-brief-footer">{t("print.disclaimer")}</footer>
    </section>
  );
}
