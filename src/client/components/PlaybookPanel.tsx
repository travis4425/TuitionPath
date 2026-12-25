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
): { title: string; detail: string } {
  if (!action.params || !KNOWN_PLAYBOOK_IDS.has(action.id)) {
    return { title: action.title, detail: action.detail };
  }
  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(action.params)) {
    if (k.endsWith("Usd")) {
      const stripped = k.slice(0, -3);
      vars[stripped] = formatMoney(Number(v), currency, language);
    } else {
      vars[k] = v;
    }
  }
  return {
    title: t(`play.${action.id}.title` as TKey, vars),
    detail: t(`play.${action.id}.detail` as TKey, vars),
  };
}

export function PlaybookPanel({ actions, currency }: PlaybookPanelProps) {
  const { language, t } = useI18nTheme();
  if (actions.length === 0) return null;

  const formatImpact = (action: PlaybookAction) =>
    t(`impact.${action.category}`, { v: formatMoney(action.impactUsd, currency, language) });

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
          return (
            <article
              key={action.id}
              className={`playbook-card ${action.priority === "high" ? "priority-high" : "priority-medium"}`}
            >
              <div className="playbook-card-top">
                <span className="playbook-cat">{t(`playcat.${action.category}`)}</span>
                <span className="playbook-impact mono">{formatImpact(action)}</span>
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
