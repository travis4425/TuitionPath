import { useMemo, useState } from "react";
import {
  evaluateScholarshipReadiness,
  getScholarshipsForInstitution,
} from "../../core/scholarships";
import {
  type CollegeOption,
  type DisplayCurrency,
  type HuntingRoadmapStage,
  type InstitutionBenchmark,
  type InstitutionScholarship,
  type RegionCode,
  type StudentHunterProfile,
} from "../../core/types";
import { formatMoney } from "../format";
import { HUNTING_STAGES_I18N, useI18nTheme, type TKey } from "../i18n";

interface ScholarshipHubPanelProps {
  options: CollegeOption[];
  institutions: InstitutionBenchmark[];
  scholarships: InstitutionScholarship[];
  huntingPlaybook: HuntingRoadmapStage[];
  hunter: StudentHunterProfile;
  currency: DisplayCurrency;
  focusedOptionId?: string | null;
  onApplyScholarship: (optionId: string, scholarship: InstitutionScholarship) => void;
  onClearScholarship: (optionId: string) => void;
  onSwapAndApply: (
    slotIndex: number,
    institution: InstitutionBenchmark,
    scholarship: InstitutionScholarship,
  ) => void;
  onGoToTuition?: () => void;
}

type HubTab = "compared" | "finder" | "roadmap";

const TIER_CLASS = {
  strong_match: "tier-strong",
  stretch: "tier-stretch",
  gap: "tier-gap",
} as const;

export function ScholarshipHubPanel({
  options,
  institutions,
  scholarships,
  huntingPlaybook,
  hunter,
  currency,
  focusedOptionId,
  onApplyScholarship,
  onClearScholarship,
  onSwapAndApply,
  onGoToTuition,
}: ScholarshipHubPanelProps) {
  const { locale, t } = useI18nTheme();
  const [tab, setTab] = useState<HubTab>("compared");
  const [regionFilter, setRegionFilter] = useState<"ALL" | RegionCode>("ALL");
  const [fullRideOnly, setFullRideOnly] = useState(false);
  const [strongOnly, setStrongOnly] = useState(false);
  const [targetSlot, setTargetSlot] = useState<number>(options.length > 0 ? options.length - 1 : 0);
  const [expandedTips, setExpandedTips] = useState<Record<string, boolean>>({});

  const visibleOptions = useMemo(() => {
    if (!focusedOptionId) return options;
    const match = options.find((o) => o.id === focusedOptionId);
    return match ? [match, ...options.filter((o) => o.id !== focusedOptionId)] : options;
  }, [options, focusedOptionId]);

  const finderMatches = useMemo(() => {
    return scholarships
      .filter((s) => (regionFilter === "ALL" ? true : s.regions.includes(regionFilter)))
      .filter((s) => (fullRideOnly ? s.tuitionPercentWaiver >= 100 : true))
      .map((s) => evaluateScholarshipReadiness(s, hunter))
      .filter((m) => (strongOnly ? m.tier === "strong_match" : true))
      .sort((a, b) => b.readinessScore - a.readinessScore);
  }, [scholarships, regionFilter, fullRideOnly, strongOnly, hunter]);

  const localizedStages = HUNTING_STAGES_I18N[locale] ?? huntingPlaybook;

  return (
    <section
      id="scholarship-hub"
      className="panel scholarship-hub-panel"
      aria-labelledby="scholarship-hub-heading"
    >
      <div className="panel-head-row">
        <div>
          <h2 id="scholarship-hub-heading" className="panel-title">
            {t("hub.title")}
          </h2>
          <p className="panel-subtitle">
            {t("hub.subtitle")}
          </p>
        </div>

        <div className="hub-tabs" role="tablist" aria-label={t("hub.tabsAria")}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "compared"}
            className={`hub-tab ${tab === "compared" ? "active" : ""}`}
            onClick={() => setTab("compared")}
          >
            {t("hub.tabCompared", { n: options.length })}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "finder"}
            className={`hub-tab ${tab === "finder" ? "active" : ""}`}
            onClick={() => setTab("finder")}
          >
            {t("hub.tabFinder", { n: scholarships.length })}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "roadmap"}
            className={`hub-tab ${tab === "roadmap" ? "active" : ""}`}
            onClick={() => setTab("roadmap")}
          >
            {t("hub.tabRoadmap")}
          </button>
        </div>
      </div>

      <div className="schol-gate-notice" role="note">
        <span>{t("hub.gateHint")}</span>
        {onGoToTuition && (
          <button type="button" className="btn-link" onClick={onGoToTuition}>
            {t("hub.viewTuition")}
          </button>
        )}
      </div>

      {tab === "compared" && (
        <div className="compared-scholarships-grid">
          {visibleOptions.map((opt) => {
            const list = getScholarshipsForInstitution(opt.institutionId, opt.region);
            return (
              <div
                key={opt.id}
                className={`school-schol-column ${focusedOptionId === opt.id ? "is-focused" : ""}`}
              >
                <div className="school-schol-header">
                  <div>
                    <h3>{opt.name}</h3>
                    <span className="mono schol-count-note">
                      {t("hub.verifiedCount", { n: list.length })}
                    </span>
                  </div>
                  {opt.activeScholarshipId && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onClearScholarship(opt.id)}
                    >
                      {t("hub.clearActive")}
                    </button>
                  )}
                </div>

                {list.map((s) => {
                  const match = evaluateScholarshipReadiness(s, hunter);
                  const isActive = opt.activeScholarshipId === s.id;
                  const tipsOpen = Boolean(expandedTips[`${opt.id}-${s.id}`]);
                  const tierCls = TIER_CLASS[match.tier];
                  const tierLabel = t(`tier.${match.tier}` as TKey);
                  const stageKey = `hub.stage.${s.eligibleStage ?? "both"}` as TKey;

                  return (
                    <article
                      key={s.id}
                      className={`schol-card ${isActive ? "is-active" : ""} ${!match.eligible ? "is-ineligible" : ""}`}
                    >
                      <div className="schol-card-top">
                        <span className={`tier-badge ${tierCls}`}>
                          {tierLabel} · {match.readinessScore}%
                        </span>
                        <span className="schol-stage-tag">{t(stageKey)}</span>
                      </div>
                      <h4 className="schol-name">{s.name}</h4>
                      <p className="schol-coverage">{s.coverageSummary}</p>
                      <div className="schol-meta mono">
                        {t("hub.minGpa", { n: s.minGpa4.toFixed(2) })}
                        {s.minIelts ? ` · IELTS ${s.minIelts.toFixed(1)}` : ""}
                        {s.annualFixedUsd > 0
                          ? ` · +${t("unit.perYear", { v: formatMoney(s.annualFixedUsd, currency) })}`
                          : ""}
                      </div>
                      <div className="schol-deadline">{t("hub.deadline", { d: s.deadlineWindow })}</div>

                      {s.bondNote && <div className="schol-bond">⚠ {s.bondNote}</div>}

                      {match.blockingReasons.length > 0 && (
                        <ul className="schol-gaps">
                          {match.blockingReasons.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      )}

                      <div className="schol-actions">
                        {isActive ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onClearScholarship(opt.id)}
                          >
                            {t("hub.appliedRemove")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-apply-schol btn-sm"
                            disabled={!match.eligible}
                            title={!match.eligible ? match.blockingReasons.join("; ") : undefined}
                            onClick={() => match.eligible && onApplyScholarship(opt.id, s)}
                          >
                            {match.eligible ? t("hub.apply") : t("hub.notEligible")}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-link"
                          aria-expanded={tipsOpen}
                          onClick={() =>
                            setExpandedTips((prev) => ({
                              ...prev,
                              [`${opt.id}-${s.id}`]: !prev[`${opt.id}-${s.id}`],
                            }))
                          }
                        >
                          {tipsOpen ? t("hub.hideTactics") : t("hub.showTactics")}
                        </button>
                        <a
                          href={
                            s.institutionIds.length > 1 && opt.officialSourceUrl
                              ? opt.officialSourceUrl
                              : s.officialUrl
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="citation-link"
                        >
                          {t("hub.official")}
                        </a>
                      </div>

                      {tipsOpen && (
                        <ul className="schol-tips-list">
                          {s.huntingTips.map((tip, idx) => (
                            <li key={idx}>{tip}</li>
                          ))}
                        </ul>
                      )}
                    </article>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {tab === "finder" && (
        <div className="finder-wrap">
          <div className="finder-filters">
            <div className="region-pills">
              {(["ALL", "VN", "US", "SG", "KR", "JP", "AU", "CA", "DE"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={regionFilter === r}
                  className={`region-pill ${regionFilter === r ? "active" : ""}`}
                  onClick={() => setRegionFilter(r)}
                >
                  {r === "ALL" ? t("common.all") : r}
                </button>
              ))}
            </div>

            <div className="finder-toggles">
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={fullRideOnly}
                  onChange={(e) => setFullRideOnly(e.target.checked)}
                />
                <span>{t("hub.fullRide")}</span>
              </label>
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={strongOnly}
                  onChange={(e) => setStrongOnly(e.target.checked)}
                />
                <span>{t("hub.strongOnly")}</span>
              </label>
              <label className="slot-select">
                <span>{t("hub.swapInto")}</span>
                <select
                  value={targetSlot}
                  onChange={(e) => setTargetSlot(Number(e.target.value))}
                >
                  {options.map((opt, idx) => (
                    <option key={opt.id} value={idx}>
                      {t("hub.cardOption", { n: idx + 1, name: opt.name })}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="finder-grid">
            {finderMatches.map((match) => {
              const s = match.scholarship;
              const tierCls = TIER_CLASS[match.tier];
              const tierLabel = t(`tier.${match.tier}` as TKey);
              const primaryInst = institutions.find((i) => i.id === s.institutionIds[0]);
              const tipsOpen = Boolean(expandedTips[`finder-${s.id}`]);

              const stageKey = `hub.stage.${s.eligibleStage ?? "both"}` as TKey;

              return (
                <article key={s.id} className={`schol-card ${!match.eligible ? "is-ineligible" : ""}`}>
                  <div className="schol-card-top">
                    <span className={`tier-badge ${tierCls}`}>
                      {tierLabel} · {match.readinessScore}%
                    </span>
                    <span className="schol-stage-tag">{t(stageKey)}</span>
                  </div>
                  <div className="schol-provider">
                    {s.regions.map((r) => t(`region.${r}` as TKey)).join(", ")} · {s.provider}
                  </div>
                  <h4 className="schol-name">{s.name}</h4>
                  <p className="schol-coverage">{s.coverageSummary}</p>
                  <div className="schol-deadline">{t("hub.deadline", { d: s.deadlineWindow })}</div>
                  {s.bondNote && <div className="schol-bond">⚠ {s.bondNote}</div>}
                  {match.blockingReasons.length > 0 && (
                    <ul className="schol-gaps">
                      {match.blockingReasons.map((g, i) => (
                        <li key={i}>{g}</li>
                      ))}
                    </ul>
                  )}

                  <div className="schol-actions">
                    {primaryInst && (
                      <button
                        type="button"
                        className="btn btn-apply-schol btn-sm"
                        disabled={!match.eligible}
                        title={!match.eligible ? match.blockingReasons.join("; ") : undefined}
                        onClick={() => match.eligible && onSwapAndApply(targetSlot, primaryInst, s)}
                      >
                        {match.eligible
                          ? t("hub.swapApply", { n: targetSlot + 1 })
                          : t("hub.notEligible")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-link"
                      aria-expanded={tipsOpen}
                      onClick={() =>
                        setExpandedTips((prev) => ({
                          ...prev,
                          [`finder-${s.id}`]: !prev[`finder-${s.id}`],
                        }))
                      }
                    >
                      {tipsOpen ? t("hub.hideTactics") : t("hub.showTactics")}
                    </button>
                    <a
                      href={s.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="citation-link"
                    >
                      {t("hub.official")}
                    </a>
                  </div>

                  {tipsOpen && (
                    <ul className="schol-tips-list">
                      {s.huntingTips.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
            {finderMatches.length === 0 && (
              <p className="empty-state">
                {t("hub.empty")}
              </p>
            )}
          </div>
        </div>
      )}

      {tab === "roadmap" && (
        <div className="roadmap-grid">
          {localizedStages.map((stage, idx) => (
            <article key={stage.phase} className="roadmap-card">
              <div className="roadmap-step-num mono">0{idx + 1}</div>
              <div className="roadmap-timeframe">{stage.timeframe}</div>
              <h3 className="roadmap-title">{stage.phase}</h3>
              <p className="roadmap-goal">{stage.goal}</p>
              <ul className="roadmap-list">
                {stage.checklist.map((item, cIdx) => (
                  <li key={cIdx}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
