import { useMemo, useState } from "react";
import {
  evaluateScholarshipReadiness,
  getScholarshipsForInstitution,
} from "../../core/scholarships";
import {
  REGION_LABELS,
  type CollegeOption,
  type DisplayCurrency,
  type HuntingRoadmapStage,
  type InstitutionBenchmark,
  type InstitutionScholarship,
  type RegionCode,
  type StudentHunterProfile,
} from "../../core/types";
import { formatMoney } from "../format";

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
}

type HubTab = "compared" | "finder" | "roadmap";

const TIER_META = {
  strong_match: { label: "Strong match", cls: "tier-strong" },
  stretch: { label: "Stretch", cls: "tier-stretch" },
  gap: { label: "Needs prep", cls: "tier-gap" },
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
}: ScholarshipHubPanelProps) {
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

  return (
    <section
      id="scholarship-hub"
      className="panel scholarship-hub-panel"
      aria-labelledby="scholarship-hub-heading"
    >
      <div className="panel-head-row">
        <div>
          <h2 id="scholarship-hub-heading" className="panel-title">
            Scholarship Intelligence &amp; Hunting Hub
          </h2>
          <p className="panel-subtitle">
            Verified school, government, and corporate scholarships with readiness scoring, bond warnings, 1-click simulation, and hunting tactics.
          </p>
        </div>

        <div className="hub-tabs" role="tablist" aria-label="Scholarship Hub views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "compared"}
            className={`hub-tab ${tab === "compared" ? "active" : ""}`}
            onClick={() => setTab("compared")}
          >
            Your 3 Schools
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "finder"}
            className={`hub-tab ${tab === "finder" ? "active" : ""}`}
            onClick={() => setTab("finder")}
          >
            Global Finder ({scholarships.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "roadmap"}
            className={`hub-tab ${tab === "roadmap" ? "active" : ""}`}
            onClick={() => setTab("roadmap")}
          >
            5-Stage Hunting Guide
          </button>
        </div>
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
                      {list.length} verified scholarship{list.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {opt.activeScholarshipId && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onClearScholarship(opt.id)}
                    >
                      Clear active
                    </button>
                  )}
                </div>

                {list.map((s) => {
                  const match = evaluateScholarshipReadiness(s, hunter);
                  const isActive = opt.activeScholarshipId === s.id;
                  const tipsOpen = Boolean(expandedTips[`${opt.id}-${s.id}`]);
                  const tierInfo = TIER_META[match.tier];

                  return (
                    <article
                      key={s.id}
                      className={`schol-card ${isActive ? "is-active" : ""}`}
                    >
                      <div className="schol-card-top">
                        <span className={`tier-badge ${tierInfo.cls}`}>
                          {tierInfo.label} · {match.readinessScore}%
                        </span>
                        <span className="schol-provider">{s.provider}</span>
                      </div>
                      <h4 className="schol-name">{s.name}</h4>
                      <p className="schol-coverage">{s.coverageSummary}</p>
                      <div className="schol-meta mono">
                        Min GPA {s.minGpa4.toFixed(2)}
                        {s.minIelts ? ` · IELTS ${s.minIelts.toFixed(1)}` : ""}
                        {s.annualFixedUsd > 0 ? ` · +${formatMoney(s.annualFixedUsd, currency)}/yr` : ""}
                      </div>
                      <div className="schol-deadline">Deadline: {s.deadlineWindow}</div>

                      {s.bondNote && <div className="schol-bond">⚠ {s.bondNote}</div>}

                      {match.gaps.length > 0 && (
                        <ul className="schol-gaps">
                          {match.gaps.map((g, i) => (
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
                            Applied ✓ (Remove)
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-apply-schol btn-sm"
                            onClick={() => onApplyScholarship(opt.id, s)}
                          >
                            Apply to school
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
                          {tipsOpen ? "Hide tactics" : "Cách săn"}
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
                          Official ↗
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
                  {r === "ALL" ? "All" : r}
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
                <span>100% Tuition only</span>
              </label>
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={strongOnly}
                  onChange={(e) => setStrongOnly(e.target.checked)}
                />
                <span>Strong matches only</span>
              </label>
              <label className="slot-select">
                <span>Swap into:</span>
                <select
                  value={targetSlot}
                  onChange={(e) => setTargetSlot(Number(e.target.value))}
                >
                  {options.map((opt, idx) => (
                    <option key={opt.id} value={idx}>
                      Card #{idx + 1}: {opt.name.slice(0, 26)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="finder-grid">
            {finderMatches.map((match) => {
              const s = match.scholarship;
              const tierInfo = TIER_META[match.tier];
              const primaryInst = institutions.find((i) => i.id === s.institutionIds[0]);
              const tipsOpen = Boolean(expandedTips[`finder-${s.id}`]);

              return (
                <article key={s.id} className="schol-card">
                  <div className="schol-card-top">
                    <span className={`tier-badge ${tierInfo.cls}`}>
                      {tierInfo.label} · {match.readinessScore}%
                    </span>
                    <span className="schol-provider">
                      {s.regions.map((r) => REGION_LABELS[r]).join(", ")} · {s.provider}
                    </span>
                  </div>
                  <h4 className="schol-name">{s.name}</h4>
                  <p className="schol-coverage">{s.coverageSummary}</p>
                  <div className="schol-deadline">Deadline: {s.deadlineWindow}</div>
                  {s.bondNote && <div className="schol-bond">⚠ {s.bondNote}</div>}

                  <div className="schol-actions">
                    {primaryInst && (
                      <button
                        type="button"
                        className="btn btn-apply-schol btn-sm"
                        onClick={() => onSwapAndApply(targetSlot, primaryInst, s)}
                      >
                        Swap &amp; apply → Card #{targetSlot + 1}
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
                      {tipsOpen ? "Hide tactics" : "Cách săn"}
                    </button>
                    <a
                      href={s.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="citation-link"
                    >
                      Official ↗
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
                No scholarships match the current filter combination. Clear a filter or update your GPA/IELTS above.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === "roadmap" && (
        <div className="roadmap-grid">
          {huntingPlaybook.map((stage, idx) => (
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
