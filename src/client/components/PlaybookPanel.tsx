import type { DisplayCurrency, PlaybookAction } from "../../core/types";
import { formatMoney } from "../format";

interface PlaybookPanelProps {
  actions: PlaybookAction[];
  currency: DisplayCurrency;
}

const CATEGORY_LABEL: Record<PlaybookAction["category"], string> = {
  arbitrage: "Pathway Choice",
  pacing: "Credit Pacing",
  retake: "Retake Protection",
  scholarship: "Aid Renewal",
};

export function PlaybookPanel({ actions, currency }: PlaybookPanelProps) {
  if (actions.length === 0) return null;

  const formatImpact = (action: PlaybookAction) => {
    const val = formatMoney(action.impactUsd, currency);
    if (action.category === "arbitrage") return `Save ${val} debt`;
    if (action.category === "pacing") return `+${val} net value`;
    if (action.category === "retake") return `Risk ${val}`;
    return `${val} at stake`;
  };

  return (
    <section className="panel playbook-panel" aria-labelledby="playbook-heading">
      <div className="panel-head-row">
        <div>
          <h2 id="playbook-heading" className="panel-title">
            Decision Playbook
          </h2>
          <p className="panel-subtitle">
            Quantified next steps computed directly from your active schools, flat-rate credit windows, and GPA renewal rules.
          </p>
        </div>
      </div>

      <div className="playbook-grid">
        {actions.map((action) => (
          <article
            key={action.id}
            className={`playbook-card ${action.priority === "high" ? "priority-high" : "priority-medium"}`}
          >
            <div className="playbook-card-top">
              <span className="playbook-cat">{CATEGORY_LABEL[action.category]}</span>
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
