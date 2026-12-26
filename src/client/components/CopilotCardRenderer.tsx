import { useState } from "react";
import type {
  ChatAction,
  CopilotCard,
  DisplayCurrency,
} from "../../core/types";
import { formatMoney } from "../format";
import { useI18nTheme, type TKey } from "../i18n";

interface CopilotCardRendererProps {
  cards: CopilotCard[];
  currency: DisplayCurrency;
  onExecuteAction?: (action: ChatAction) => void;
  onSelectPrompt?: (message: string) => void;
}

export function CopilotCardRenderer({
  cards,
  currency,
  onExecuteAction,
  onSelectPrompt,
}: CopilotCardRendererProps) {
  const { language, t } = useI18nTheme();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const money = (v: number) => formatMoney(v, currency, language);

  if (!cards || cards.length === 0) return null;

  const handleCopy = async (key: string, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="copilot-cards-stack">
      {cards.map((card, idx) => {
        const key = `${card.type}-${idx}`;

        if (card.type === "slot_picker_card") {
          return (
            <div key={key} className="copilot-card copilot-card-slot">
              <div className="copilot-card-head">
                <strong className="copilot-card-title">{card.title}</strong>
                <span className="copilot-step-pill mono">
                  {t("copilot.stepLabel", { step: card.step, total: card.totalSteps })}
                </span>
              </div>
              {card.capturedSlots.length > 0 && (
                <div className="copilot-slot-captured">
                  {card.capturedSlots.map((s, sIdx) => (
                    <span key={sIdx} className="citation-chip">
                      {s.label}: <strong>{s.value}</strong>
                    </span>
                  ))}
                </div>
              )}
              <p className="copilot-card-desc">{card.prompt}</p>
              <div className="copilot-slot-options">
                {card.options.map((opt, oIdx) => (
                  <button
                    key={oIdx}
                    type="button"
                    className="copilot-slot-chip"
                    onClick={() => onSelectPrompt?.(opt.message)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          );
        }

        if (card.type === "portfolio_card") {
          return (
            <div key={key} className="copilot-card copilot-card-portfolio">
              <div className="copilot-card-head">
                <strong className="copilot-card-title">{card.title}</strong>
              </div>
              <p className="copilot-card-sub mono">{card.budgetNote}</p>
              <ul className="copilot-portfolio-list">
                {card.tiers.map((item) => (
                  <li key={item.institutionId} className="copilot-portfolio-row">
                    <div className="copilot-portfolio-main">
                      <span className={`copilot-tier-pill tier-${item.tier}`}>
                        {item.tier === "dream"
                          ? t("copilot.tierDream")
                          : item.tier === "target"
                            ? t("copilot.tierTarget")
                            : t("copilot.tierSafety")}
                      </span>
                      <div className="copilot-portfolio-info">
                        <a
                          href={item.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="copilot-school-link"
                        >
                          {item.name} ↗
                        </a>
                        <span className="copilot-portfolio-meta">
                          {t(`region.${item.region}` as TKey)}
                          {item.bestScholarshipName ? ` · 🎓 ${item.bestScholarshipName}` : ""}
                        </span>
                      </div>
                    </div>
                    <div className="copilot-portfolio-nums mono">
                      {item.potentialNetTuitionUsd < item.totalPublishedTuitionUsd && (
                        <span className="copilot-strike">{money(item.totalPublishedTuitionUsd)}</span>
                      )}
                      <strong className="text-emerald">{money(item.potentialNetTuitionUsd)}</strong>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        }

        if (card.type === "gap_coach_card") {
          return (
            <div key={key} className="copilot-card copilot-card-gap">
              <div className="copilot-card-head">
                <strong className="copilot-card-title">{card.title}</strong>
                <span className="upgrade-eligible-pill mono">
                  {card.currentEligible}/{card.totalEvaluated}
                </span>
              </div>
              <div className="copilot-upgrade-list">
                {card.upgrades.map((u) => (
                  <div key={u.id} className="copilot-upgrade-row">
                    <div className="copilot-upgrade-info">
                      <span className="copilot-upgrade-label">{u.label}</span>
                      <span className="copilot-upgrade-meta mono">
                        +{u.unlockedCount} ({u.nextEligibleCount}/{card.totalEvaluated})
                        {u.maxWaiverUnlockedPct > 0 ? ` · ${u.maxWaiverUnlockedPct}%` : ""}
                      </span>
                    </div>
                    {onExecuteAction && (
                      <button
                        type="button"
                        className="btn btn-sm btn-apply-schol copilot-mini-btn"
                        onClick={() =>
                          onExecuteAction({
                            type: "update_hunter",
                            label: u.label,
                            patch: u.patch,
                          })
                        }
                      >
                        {t("copilot.applyUpgrade")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {card.roadmapSteps.length > 0 && (
                <ol className="copilot-roadmap-list">
                  {card.roadmapSteps.map((st, sIdx) => (
                    <li key={sIdx}>
                      <strong>{st.phase}</strong> ({st.timeframe}): {st.action}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        }

        if (card.type === "comparison_table_card") {
          return (
            <div key={key} className="copilot-card copilot-card-compare">
              <div className="copilot-card-head">
                <strong className="copilot-card-title">{card.title}</strong>
              </div>
              <div className="copilot-table-wrap">
                <table className="copilot-mini-table">
                  <thead>
                    <tr>
                      <th>{t("print.colSchool")}</th>
                      <th>{t("matrix.rowPotentialNet")}</th>
                      <th>{t("gap.totalGap")}</th>
                      <th>{t("matrix.rowVisaPof")}</th>
                      <th>{t("matrix.rowWorkCap")}</th>
                      <th>{t("matrix.rowPostStudy")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {card.rows.map((r) => (
                      <tr key={r.institutionId}>
                        <td>
                          <a
                            href={r.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="copilot-school-link"
                          >
                            {r.name} ↗
                          </a>
                          {r.bondWarning && (
                            <span className="copilot-bond-note">⚠ {r.bondWarning}</span>
                          )}
                        </td>
                        <td className="mono">{money(r.netTuitionUsd)}</td>
                        <td className="mono">{money(r.fundingGapUsd)}</td>
                        <td>
                          <span className={`copilot-pof-pill pof-${r.visaPofStatus}`}>
                            {r.visaPofLabel}
                          </span>
                        </td>
                        <td className="mono">{r.legalWorkCapLabel}</td>
                        <td>
                          <a
                            href={r.policyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="citation-link"
                          >
                            {r.postStudyLabel} ↗
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {card.prosCons.length > 0 && (
                <div className="copilot-proscons">
                  {card.prosCons.map((pc, pIdx) => (
                    <div key={pIdx} className="copilot-procon-item">
                      <strong>{pc.school}:</strong>{" "}
                      <span className="text-emerald">+{pc.pro}</span> ·{" "}
                      <span className="copilot-con-text">−{pc.con}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }

        if (card.type === "what_if_delta_card") {
          return (
            <div key={key} className="copilot-card copilot-card-whatif">
              <div className="copilot-card-head">
                <strong className="copilot-card-title">{card.title}</strong>
              </div>
              <p className="copilot-card-sub">{card.scenarioSummary}</p>
              <ul className="copilot-delta-list">
                {card.items.map((it) => {
                  const sign = it.gapDeltaUsd > 0 ? "+" : it.gapDeltaUsd < 0 ? "-" : "";
                  const tone =
                    it.gapDeltaUsd > 0
                      ? "is-worse"
                      : it.gapDeltaUsd < 0
                        ? "is-better"
                        : "is-neutral";
                  return (
                    <li key={it.optionId} className="copilot-delta-row">
                      <div className="copilot-delta-left">
                        <strong>{it.name}</strong>
                        <span className="copilot-delta-meta mono">
                          {money(it.baselineGapUsd)} → {money(it.proposedGapUsd)}
                          {Math.abs(it.proposedYears - it.baselineYears) > 0.05
                            ? ` · ${it.baselineYears.toFixed(1)}y → ${it.proposedYears.toFixed(1)}y`
                            : ""}
                        </span>
                        {it.newAlerts.length > 0 && (
                          <span className="copilot-alert-pills">
                            {it.newAlerts.map((code) => (
                              <span key={code} className="wl-pill wl-pill-warn">
                                {code}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                      <span className={`copilot-delta-badge mono ${tone}`}>
                        {sign}
                        {money(Math.abs(it.gapDeltaUsd))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        }

        if (card.type === "checklist_export_card") {
          const isCopied = copiedKey === key;
          return (
            <div key={key} className="copilot-card copilot-card-brief">
              <div className="copilot-card-head">
                <strong className="copilot-card-title">{card.title}</strong>
                <div className="copilot-brief-btns">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm copilot-mini-btn"
                    onClick={() => void handleCopy(key, card.markdownContent)}
                  >
                    {isCopied ? t("copilot.copiedMd") : t("copilot.copyMd")}
                  </button>
                  {onExecuteAction && (
                    <button
                      type="button"
                      className="btn btn-apply-schol btn-sm copilot-mini-btn"
                      onClick={() =>
                        onExecuteAction({
                          type: "export_markdown",
                          label: t("copilot.downloadMd"),
                          filename: card.filename,
                          content: card.markdownContent,
                        })
                      }
                    >
                      {t("copilot.downloadMd")}
                    </button>
                  )}
                </div>
              </div>
              {card.sections.map((sec, sIdx) => (
                <div key={sIdx} className="copilot-brief-sec">
                  <h4>{sec.heading}</h4>
                  <ul>
                    {sec.items.map((item, iIdx) => (
                      <li key={iIdx}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
