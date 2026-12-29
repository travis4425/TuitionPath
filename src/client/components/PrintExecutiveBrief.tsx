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
  const money = (v: number) => formatMoney(v, currency, language);

  if (action.id === "pathway-arbitrage-hypothetical" || action.certainty === "hypothetical") {
    const p = action.params ?? {};
    const school = String(p.school ?? action.targetOptionName ?? "");
    const award = String(p.award ?? "scholarship");
    const baseGap = money(Number(p.baselineGapUsd ?? 0));
    const hypGap = money(Number(p.hypGapUsd ?? 0));
    const savings = money(Number(p.savingsUsd ?? action.impactUsd));
    const baseWinner = String(p.baselineWinner ?? "");
    const baseWinnerGap = money(Number(p.baselineWinnerGapUsd ?? 0));

    if (language === "vi") {
      return {
        title: `Giả định (chỉ khi trúng ${award}): ${school}`,
        detail: `Nếu chưa có học bổng xác nhận, thiếu hụt cơ sở của ${school} là ${baseGap}. CHỈ KHI trúng ${award} (chưa xác nhận) thiếu hụt mới giảm còn ${hypGap}${
          baseWinner && baseWinner !== school
            ? ` (thấp hơn ${savings} so với mức cơ sở ${baseWinnerGap} của ${baseWinner})`
            : ""
        }. Không coi tài trợ giả định là khoản tiết kiệm chắc chắn.`,
      };
    }
    return { title: action.title, detail: action.detail };
  }

  if (!action.params || !KNOWN_PLAYBOOK_IDS.has(action.id)) {
    return { title: action.title, detail: action.detail };
  }
  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(action.params)) {
    if (k.endsWith("Usd")) {
      vars[k.slice(0, -3)] = money(Number(v));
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
          <div className="print-brief-title">{t("print.briefTitle")}</div>
        </div>
        <div className="print-brief-date mono">{dateLabel}</div>
      </header>

      <p className="print-profile-line">
        {t("print.profileLine", {
          major: profile.major,
          gpa: hunter.gpaScale4.toFixed(2),
          ielts: hunter.ieltsScore.toFixed(1),
          salary: money(profile.expectedStartingSalary),
        })}
      </p>

      <table className="print-table">
        <thead>
          <tr>
            <th>{t("print.colSchool")}</th>
            <th>{t("metric.duration")}</th>
            <th>{t("scenario.totalTuition")}</th>
            <th>{t("metric.aid")}</th>
            <th>{t("print.colFundingGap")}</th>
            <th>{t("gap.visaPofHeading")}</th>
            <th>{t("gap.costMultiple")}</th>
          </tr>
        </thead>
        <tbody>
          {summary.results.map((res) => {
            const totalTuition = res.years.reduce((sum, y) => sum + y.tuition, 0);
            const pof = res.visaPof;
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
                  <strong>{money(res.totalFundingGapUsd)}</strong>
                  <div className="print-cell-sub">
                    {t("unit.perYear", { v: money(res.annualFundingGapUsd) })}
                  </div>
                </td>
                <td className="mono">
                  {pof.status === "domestic_no_visa"
                    ? t("gap.pofDomestic", { pct: pof.year1CoveragePercent.toFixed(0) })
                    : pof.status === "meets_requirement"
                      ? t("gap.pofPass")
                      : t("gap.pofShortfall", { amount: money(pof.shortfallUsd) })}
                </td>
                <td className="mono">{t("gap.multipleVal", { n: res.costToSalaryMultiple.toFixed(1) })}</td>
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
          <h2 className="print-section-title">{t("gap.title")}</h2>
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
