import type { DisplayCurrency, PlaybookAction } from "../../core/types";
import { formatMoney } from "../format";
import { useI18nTheme, type TKey } from "../i18n";

interface PlaybookPanelProps {
  actions: PlaybookAction[];
  currency: DisplayCurrency;
}

const KNOWN_PLAYBOOK_IDS = new Set([
  "pathway-arbitrage",
  "flat-rate-overload",
  "retake-rescue",
  "retake-buffer",
  "merit-gpa-guard",
]);

function localizePlaybookCopy(
  action: PlaybookAction,
  currency: DisplayCurrency,
  language: string,
  t: (key: TKey, vars?: Record<string, string | number>) => string,
): { title: string; detail: string; impactText: string } {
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
        impactText: `Tối đa ${savings} (giả định)`,
      };
    }
    return {
      title: action.title,
      detail: action.detail,
      impactText: `Up to ${savings} (hypothetical)`,
    };
  }

  if (!action.params || !KNOWN_PLAYBOOK_IDS.has(action.id)) {
    return {
      title: action.title,
      detail: action.detail,
      impactText: t(`impact.${action.category}`, { v: money(action.impactUsd) }),
    };
  }
  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(action.params)) {
    if (k.endsWith("Usd")) {
      const stripped = k.slice(0, -3);
      vars[stripped] = money(Number(v));
    } else {
      vars[k] = v;
    }
  }
  return {
    title: t(`play.${action.id}.title` as TKey, vars),
    detail: t(`play.${action.id}.detail` as TKey, vars),
    impactText: t(`impact.${action.category}`, { v: money(action.impactUsd) }),
  };
}

export function PlaybookPanel({ actions, currency }: PlaybookPanelProps) {
  const { language, t } = useI18nTheme();
  if (actions.length === 0) return null;

  return (
    <section className="playbook-panel" aria-labelledby="playbook-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="playbook-heading" className="panel-title">
            {t("playbook.title")}
          </h2>
          <p className="panel-subtitle">{t("playbook.subtitle")}</p>
        </div>
      </div>

      <div className="playbook-grid">
        {actions.map((action) => {
          const localized = localizePlaybookCopy(action, currency, language, t);
          const isHypothetical =
            action.certainty === "hypothetical" ||
            action.id === "pathway-arbitrage-hypothetical";
          const isBaselineConfirmed =
            action.certainty === "confirmed" && action.id === "pathway-arbitrage";
          return (
            <article
              key={action.id}
              className={`playbook-card ${
                isHypothetical
                  ? "priority-hypothetical"
                  : action.priority === "high"
                    ? "priority-high"
                    : "priority-medium"
              }`}
            >
              <div className="playbook-card-top">
                <div className="playbook-cat-group">
                  <span className="playbook-cat">{t(`playcat.${action.category}`)}</span>
                  {isHypothetical && (
                    <span className="playbook-certainty-pill is-hypothetical">
                      {language === "vi" ? "Giả định · Chờ HB" : "Hypothetical · Pending Aid"}
                    </span>
                  )}
                  {isBaselineConfirmed && (
                    <span className="playbook-certainty-pill is-confirmed">
                      {language === "vi"
                        ? "Cơ sở · Chưa tính HB"
                        : "Baseline · Without Confirmed Aid"}
                    </span>
                  )}
                </div>
                <span className="playbook-impact mono">{localized.impactText}</span>
              </div>
              <h3 className="playbook-title">{localized.title}</h3>
              <p className="playbook-detail">{localized.detail}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
