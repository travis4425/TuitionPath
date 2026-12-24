import type { DisplayCurrency, PlaybookAction } from "../../core/types";
import { formatMoney } from "../format";
import { useI18nTheme } from "../i18n";

interface PlaybookPanelProps {
  actions: PlaybookAction[];
  currency: DisplayCurrency;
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
        {actions.map((action) => (
          <article
            key={action.id}
            className={`playbook-card ${action.priority === "high" ? "priority-high" : "priority-medium"}`}
          >
            <div className="playbook-card-top">
              <span className="playbook-cat">{t(`playcat.${action.category}`)}</span>
              <span className="playbook-impact mono">{formatImpact(action)}</span>
            </div>
            <h3 className="playbook-title">{action.title}</h3>
            <p className="playbook-detail">{action.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
