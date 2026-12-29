import { useEffect, useMemo, useState } from "react";
import {
  computeProfileUpgradeImpacts,
  evaluateScholarshipReadiness,
  filterScholarshipsForInstitution,
  getScholarshipContinent,
  getScholarshipCountry,
  getScholarshipType,
} from "../../core/scholarship-utils";
import {
  CONTINENT_CODES,
  MAJOR_FIELD_CODES,
  REGION_TO_CONTINENT,
  type CollegeOption,
  type ContinentCode,
  type DisplayCurrency,
  type HuntingRoadmapStage,
  type InstitutionBenchmark,
  type InstitutionScholarship,
  type MajorField,
  type ProfileUpgradeId,
  type ProfileUpgradeImpact,
  type ScholarshipCountryCode,
  type ScholarshipMatchResult,
  type StudentHunterProfile,
} from "../../core/types";
import { formatMoney } from "../format";
import { useI18nTheme, type TKey } from "../i18n";

function extractHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function localizeBlockingReason(
  reason: string,
  scholarship: InstitutionScholarship,
  hunter: StudentHunterProfile,
  t: (key: TKey, vars?: Record<string, string | number>) => string,
): string {
  const lower = reason.toLowerCase();
  if (lower.includes("currently enrolled")) return t("reason.currentOnly");
  if (lower.includes("incoming freshmen")) return t("reason.incomingOnly");
  if (lower.startsWith("need gpa")) {
    return t("reason.gpaBelow", {
      min: scholarship.minGpa4.toFixed(2),
      cur: hunter.gpaScale4.toFixed(2),
    });
  }
  if (lower.startsWith("need ielts")) {
    return t("reason.ieltsBelow", {
      min: (scholarship.minIelts ?? 0).toFixed(1),
      cur: hunter.ieltsScore.toFixed(1),
    });
  }
  if (lower.includes("olympiad")) return t("reason.researchRequired");
  if (lower.includes("leadership")) return t("reason.leadershipRequired");
  if (lower.includes("financial need")) return t("reason.needRequired");
  return reason;
}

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
  onApplyHunterPatch?: (patch: Partial<StudentHunterProfile>) => void;
  onGoToTuition?: () => void;
}

type HubTab = "compared" | "finder" | "roadmap";

function getBadgeVisual(
  match: ScholarshipMatchResult,
  t: (key: TKey, vars?: Record<string, string | number>) => string,
  language: string,
): { cls: string; label: string } {
  const miss = match.blockingReasons.length;
  const total =
    match.totalCriteria !== undefined && match.totalCriteria > 0
      ? match.totalCriteria
      : Math.max(1, miss + match.strengths.length);
  const met =
    match.metCount !== undefined ? match.metCount : Math.max(0, total - miss);

  if (match.status === "ELIGIBLE") {
    return { cls: "tier-strong", label: t("tier.eligibleBadge", { met, total }) };
  }
  if (match.status === "MANUAL_REVIEW_REQUIRED") {
    return {
      cls: "tier-stretch",
      label:
        language === "vi"
          ? `Cần kiểm tra thủ công · ${met}/${total}`
          : `Manual Review · ${met}/${total}`,
    };
  }
  if (match.status === "INSUFFICIENT_INFORMATION") {
    return {
      cls: "tier-stretch",
      label:
        language === "vi"
          ? `Có khả năng (thiếu thông tin) · ${met}/${total}`
          : `Potentially Eligible · ${met}/${total}`,
    };
  }
  if (miss === 1) {
    return { cls: "tier-stretch", label: t("tier.closeBadge", { met, total }) };
  }
  return { cls: "tier-gap", label: t("tier.missingBadge", { miss, met, total }) };
}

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
  onApplyHunterPatch,
  onGoToTuition,
}: ScholarshipHubPanelProps) {
  const { language, huntingStages, localizeScholarship, t } = useI18nTheme();
  const [tab, setTab] = useState<HubTab>(focusedOptionId ? "compared" : "finder");
  const [continentFilter, setContinentFilter] = useState<"ALL" | ContinentCode>("ALL");
  const [countryFilter, setCountryFilter] = useState<"ALL" | ScholarshipCountryCode>("ALL");
  const [majorFilter, setMajorFilter] = useState<"ALL" | MajorField>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [fullRideOnly, setFullRideOnly] = useState(false);
  const [strongOnly, setStrongOnly] = useState(false);
  const [finderPage, setFinderPage] = useState(1);
  const FINDER_PAGE_SIZE = 9;
  const [tipsModalSchol, setTipsModalSchol] = useState<InstitutionScholarship | null>(null);
  const [targetSlot, setTargetSlot] = useState<number>(options.length > 0 ? options.length - 1 : 0);
  const [previewUpgradeId, setPreviewUpgradeId] = useState<ProfileUpgradeId | null>(null);
  const safeTargetSlot = options.length > 0 ? Math.min(targetSlot, options.length - 1) : 0;

  useEffect(() => {
    setFinderPage(1);
  }, [continentFilter, countryFilter, majorFilter, searchQuery, fullRideOnly, strongOnly]);

  useEffect(() => {
    if (options.length === 0 && targetSlot !== 0) {
      setTargetSlot(0);
    } else if (options.length > 0 && targetSlot >= options.length) {
      setTargetSlot(options.length - 1);
    }
  }, [options.length, targetSlot]);

  useEffect(() => {
    if (focusedOptionId) {
      setTab("compared");
    }
  }, [focusedOptionId]);

  const visibleOptions = useMemo(() => {
    if (!focusedOptionId) return options;
    const match = options.find((o) => o.id === focusedOptionId);
    return match ? [match, ...options.filter((o) => o.id !== focusedOptionId)] : options;
  }, [options, focusedOptionId]);

  const continentCounts = useMemo(() => {
    const counts: Record<ContinentCode, number> = {
      ASIA: 0,
      EUROPE: 0,
      NORTH_AMERICA: 0,
      OCEANIA: 0,
      MIDDLE_EAST_AFRICA: 0,
      SOUTH_AMERICA: 0,
    };
    for (const s of scholarships) {
      counts[getScholarshipContinent(s)] += 1;
    }
    return counts;
  }, [scholarships]);

  const availableCountries = useMemo(() => {
    const set = new Set<ScholarshipCountryCode>();
    for (const s of scholarships) {
      if (continentFilter !== "ALL" && getScholarshipContinent(s) !== continentFilter) continue;
      set.add(getScholarshipCountry(s));
    }
    return Array.from(set);
  }, [scholarships, continentFilter]);

  const scopedScholarships = useMemo(
    () =>
      scholarships
        .filter((s) =>
          continentFilter === "ALL" ? true : getScholarshipContinent(s) === continentFilter,
        )
        .filter((s) => (countryFilter === "ALL" ? true : getScholarshipCountry(s) === countryFilter))
        .filter((s) =>
          majorFilter === "ALL"
            ? true
            : !s.eligibleMajors || s.eligibleMajors.length === 0 || s.eligibleMajors.includes(majorFilter),
        )
        .filter((s) => (fullRideOnly ? s.tuitionPercentWaiver >= 100 : true)),
    [scholarships, continentFilter, countryFilter, majorFilter, fullRideOnly],
  );

  const comparedScholarships = useMemo(() => {
    const merged: InstitutionScholarship[] = [];
    const seen = new Set<string>();
    for (const opt of visibleOptions) {
      const list = filterScholarshipsForInstitution(
        scholarships,
        opt.institutionId,
        opt.region,
        institutions,
      );
      for (const s of list) {
        if (!seen.has(s.id)) {
          seen.add(s.id);
          merged.push(s);
        }
      }
    }
    return merged;
  }, [visibleOptions, scholarships, institutions]);

  const barPool = tab === "compared" ? comparedScholarships : scopedScholarships;
  const showUpgradeBar = tab !== "roadmap" && barPool.length > 0;

  const upgradeImpacts = useMemo(
    () => computeProfileUpgradeImpacts(barPool, hunter),
    [barPool, hunter],
  );

  const baseEligibleCount = useMemo(() => {
    if (upgradeImpacts.length > 0) return upgradeImpacts[0].baseEligibleCount;
    let count = 0;
    for (const s of barPool) {
      if (evaluateScholarshipReadiness(s, hunter).eligible) count += 1;
    }
    return count;
  }, [upgradeImpacts, barPool, hunter]);

  const unlockableImpacts = useMemo(
    () => upgradeImpacts.filter((u) => u.unlockedCount > 0),
    [upgradeImpacts],
  );

  const activePreview = useMemo(
    () =>
      previewUpgradeId
        ? unlockableImpacts.find((u) => u.id === previewUpgradeId) ?? null
        : null,
    [previewUpgradeId, unlockableImpacts],
  );

  useEffect(() => {
    if (previewUpgradeId !== null && !activePreview) {
      setPreviewUpgradeId(null);
    }
  }, [previewUpgradeId, activePreview]);

  const effectiveHunter = useMemo<StudentHunterProfile>(
    () => (activePreview ? { ...hunter, ...activePreview.patch } : hunter),
    [hunter, activePreview],
  );

  const formatUpgradeLabel = (impact: ProfileUpgradeImpact): string => {
    if (impact.id === "gpa_plus") {
      return t("upgrade.gpaLabel", { v: impact.targetValue ?? "" });
    }
    if (impact.id === "ielts_plus") {
      return t("upgrade.ieltsLabel", { v: impact.targetValue ?? "" });
    }
    if (impact.id === "research") {
      return t("upgrade.researchLabel");
    }
    return t("upgrade.leadershipLabel");
  };

  const finderMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedScholarships
      .filter((s) => {
        if (!q) return true;
        const country = getScholarshipCountry(s);
        const continent = getScholarshipContinent(s);
        return (
          s.name.toLowerCase().includes(q) ||
          (s.universityOrOrg ?? "").toLowerCase().includes(q) ||
          s.coverageSummary.toLowerCase().includes(q) ||
          t(`region.${country}` as TKey).toLowerCase().includes(q) ||
          t(`continent.${continent}` as TKey).toLowerCase().includes(q) ||
          (s.eligibleMajors ?? []).some((m) => t(`major.${m}` as TKey).toLowerCase().includes(q))
        );
      })
      .map((s) => {
        const realMatch = evaluateScholarshipReadiness(s, hunter);
        const displayMatch = activePreview
          ? evaluateScholarshipReadiness(s, effectiveHunter)
          : realMatch;
        return { realMatch, displayMatch };
      })
      .filter(({ displayMatch }) => (strongOnly ? displayMatch.eligible : true))
      .sort(
        (a, b) =>
          Number(b.displayMatch.eligible) - Number(a.displayMatch.eligible) ||
          b.displayMatch.readinessScore - a.displayMatch.readinessScore,
      );
  }, [scopedScholarships, searchQuery, strongOnly, hunter, activePreview, effectiveHunter, t]);

  const localizedStages = huntingStages.length > 0 ? huntingStages : huntingPlaybook;

  return (
    <section
      id="scholarship-hub"
      className="scholarship-hub-panel"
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
            id="hub-tab-finder"
            type="button"
            role="tab"
            aria-selected={tab === "finder"}
            aria-controls="hub-panel-finder"
            className={`hub-tab ${tab === "finder" ? "active" : ""}`}
            onClick={() => setTab("finder")}
          >
            {t("hub.tabFinder", { n: scholarships.length })}
          </button>
          <button
            id="hub-tab-compared"
            type="button"
            role="tab"
            aria-selected={tab === "compared"}
            aria-controls="hub-panel-compared"
            className={`hub-tab ${tab === "compared" ? "active" : ""}`}
            onClick={() => setTab("compared")}
          >
            {t("hub.tabCompared", { n: options.length })}
          </button>
          <button
            id="hub-tab-roadmap"
            type="button"
            role="tab"
            aria-selected={tab === "roadmap"}
            aria-controls="hub-panel-roadmap"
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

      <div className="tier-legend" role="note">
        <span className="tier-legend-item">
          <span className="tier-dot tier-dot-strong" aria-hidden="true" />
          <span>{t("tier.legendStrong")}</span>
        </span>
        <span className="tier-legend-item">
          <span className="tier-dot tier-dot-stretch" aria-hidden="true" />
          <span>{t("tier.legendStretch")}</span>
        </span>
        <span className="tier-legend-item">
          <span className="tier-dot tier-dot-gap" aria-hidden="true" />
          <span>{t("tier.legendGap")}</span>
        </span>
      </div>

      {showUpgradeBar && (
      <div className="upgrade-unlock-bar" aria-label={t("upgrade.title")}>
        <div className="upgrade-unlock-head">
          <span className="upgrade-unlock-title">{t("upgrade.title")}</span>
          <span className="upgrade-eligible-pill mono">
            {t("upgrade.eligibleNow", {
              eligible: baseEligibleCount,
              total: barPool.length,
            })}
          </span>
        </div>

        {unlockableImpacts.length > 0 ? (
          <div className="upgrade-chips-row" role="group" aria-label={t("upgrade.title")}>
            {unlockableImpacts.map((impact) => {
              const isActive = activePreview?.id === impact.id;
              return (
                <button
                  key={impact.id}
                  type="button"
                  aria-pressed={isActive}
                  className={`upgrade-chip ${isActive ? "is-active" : ""}`}
                  onClick={() => setPreviewUpgradeId(isActive ? null : impact.id)}
                >
                  <span>{formatUpgradeLabel(impact)}</span>
                  <span className="upgrade-chip-delta mono">
                    {t("upgrade.unlocksDelta", { n: impact.unlockedCount })}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="upgrade-all-maxed">{t("upgrade.allMaxed")}</p>
        )}

        {activePreview && (
          <div className="upgrade-preview-row" role="status">
            <span>
              {t("upgrade.previewBanner", {
                label: formatUpgradeLabel(activePreview),
                eligible: activePreview.nextEligibleCount,
                total: barPool.length,
                delta: activePreview.unlockedCount,
              })}
            </span>
            <div className="upgrade-preview-actions">
              {onApplyHunterPatch && (
                <button
                  type="button"
                  className="btn btn-apply-schol btn-sm"
                  onClick={() => {
                    onApplyHunterPatch(activePreview.patch);
                    setPreviewUpgradeId(null);
                  }}
                >
                  {t("upgrade.applyBtn")}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPreviewUpgradeId(null)}
              >
                {t("upgrade.exitPreview")}
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {tab === "compared" && (
        <div id="hub-panel-compared" role="tabpanel" aria-labelledby="hub-tab-compared">
        {visibleOptions.length === 0 ? (
          <div className="empty-compare-box">
            <h3>{t("picker.emptyTitle")}</h3>
            <p>{t("picker.emptyDesc")}</p>
            {onGoToTuition && (
              <button type="button" className="btn btn-apply-schol" onClick={onGoToTuition}>
                {t("picker.goTuition")}
              </button>
            )}
          </div>
        ) : (
        <div className="compared-scholarships-grid">
          {visibleOptions.map((opt) => {
            const list = filterScholarshipsForInstitution(
              scholarships,
              opt.institutionId,
              opt.region,
              institutions,
            );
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

                {list.map((rawS) => {
                  const s = localizeScholarship(rawS);
                  const realMatch = evaluateScholarshipReadiness(rawS, hunter);
                  const displayMatch = activePreview
                    ? evaluateScholarshipReadiness(rawS, effectiveHunter)
                    : realMatch;
                  const isActive = opt.activeScholarshipId === s.id;
                  const isClaimVerified =
                    rawS.verificationStatus === "verified" || Boolean(rawS.verifiedAt);
                  const badge = getBadgeVisual(displayMatch, t, language);
                  const stageKey = `hub.stage.${s.eligibleStage ?? "both"}` as TKey;
                  const localizedReasons = displayMatch.blockingReasons.map((r) =>
                    localizeBlockingReason(r, rawS, effectiveHunter, t),
                  );
                  const realReasons = [
                    ...realMatch.blockingReasons.map((r) =>
                      localizeBlockingReason(r, rawS, hunter, t),
                    ),
                    ...realMatch.unverifiedRequirements,
                  ];
                  const previewOnlyEligible =
                    Boolean(activePreview) && displayMatch.canSimulateHypothetical && !realMatch.canSimulateHypothetical;
                  const majorsText =
                    rawS.eligibleMajors && rawS.eligibleMajors.length > 0
                      ? rawS.eligibleMajors.map((m) => t(`major.${m}` as TKey)).join(" · ")
                      : t("hub.allMajors");
                  const gpaLine =
                    rawS.minGpa4 > 0 && rawS.minGpaIsOfficialCutoff !== false
                      ? t("hub.minGpa", { n: rawS.minGpa4.toFixed(2) })
                      : rawS.advisoryGpaBenchmark
                        ? language === "vi"
                          ? `Tham khảo ~${rawS.advisoryGpaBenchmark.toFixed(2)} GPA (không có sàn cứng)`
                          : `Ref ~${rawS.advisoryGpaBenchmark.toFixed(2)} GPA (no hard cutoff)`
                        : language === "vi"
                          ? "Xét duyệt tổng thể (không công bố sàn GPA cứng)"
                          : "Holistic review (no published GPA floor)";
                  const renewalScaleNote =
                    rawS.renewalGpa !== undefined && rawS.renewalGpaScale && rawS.renewalGpaScale !== 4.0
                      ? ` · ${language === "vi" ? "Duy trì" : "Renewal"} > ${rawS.renewalGpa}/${rawS.renewalGpaScale}`
                      : "";

                  return (
                    <article
                      key={s.id}
                      className={`schol-card ${isActive ? "is-active" : ""} ${!displayMatch.canSimulateHypothetical ? "is-ineligible" : ""}`}
                    >
                      <div className="schol-card-top">
                        <span className={`tier-badge ${badge.cls}`}>{badge.label}</span>
                        <span className="schol-stage-tag">
                          {rawS.degreeLevel === "master"
                            ? language === "vi"
                              ? "Chỉ Thạc sĩ (MSc)"
                              : "Master's Only"
                            : t(stageKey)}
                        </span>
                      </div>
                      <div className="schol-geo-line">
                        <span className="schol-type-pill">
                          {t(`stype.${getScholarshipType(s)}` as TKey)}
                          {s.tuitionPercentWaiver > 0 ? ` · ${s.tuitionPercentWaiver}%` : ""}
                        </span>
                        <span
                          className={`provenance-pill ${isClaimVerified ? "is-verified" : "is-estimated"}`}
                        >
                          {isClaimVerified
                            ? language === "vi"
                              ? "✓ Xác minh từng tiêu chí"
                              : "✓ Claim-verified"
                            : language === "vi"
                              ? "🔗 Có link nguồn chính thức"
                              : "🔗 Official source linked"}
                        </span>
                      </div>
                      <h4 className="schol-name">{s.name}</h4>
                      <p className="schol-coverage">{s.coverageSummary}</p>
                      <div className="schol-majors-line">
                        <span className="schol-majors-label">{t("catalog.majorsLabel")}</span>{" "}
                        <span>{majorsText}</span>
                      </div>
                      <div className="schol-meta mono">
                        {gpaLine}
                        {s.minIelts ? ` · IELTS ${s.minIelts.toFixed(1)}` : ""}
                        {renewalScaleNote}
                        {s.annualFixedUsd > 0
                          ? ` · +${t("unit.perYear", { v: formatMoney(s.annualFixedUsd, currency, language) })}`
                          : ""}
                      </div>
                      <div className="schol-deadline">{t("hub.deadline", { d: s.deadlineWindow })}</div>

                      {s.bondNote && <div className="schol-bond">⚠ {s.bondNote}</div>}

                      {displayMatch.unverifiedRequirements.length > 0 && (
                        <ul className="schol-unverified-box">
                          {displayMatch.unverifiedRequirements.map((req, i) => (
                            <li key={i}>ⓘ {req}</li>
                          ))}
                        </ul>
                      )}

                      {localizedReasons.length > 0 && (
                        <ul className="schol-gaps">
                          {localizedReasons.map((g, i) => (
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
                            disabled={!realMatch.canSimulateHypothetical}
                            title={!realMatch.canSimulateHypothetical ? realReasons.join("; ") : undefined}
                            onClick={() =>
                              realMatch.canSimulateHypothetical && onApplyScholarship(opt.id, s)
                            }
                          >
                            {realMatch.status === "ELIGIBLE"
                              ? `${t("hub.apply")} (${language === "vi" ? "giả định" : "hypothetical"})`
                              : realMatch.canSimulateHypothetical
                                ? language === "vi"
                                  ? "Mô phỏng giả định"
                                  : "Simulate (hypothetical)"
                                : previewOnlyEligible
                                  ? t("upgrade.applyUpgradeFirst")
                                  : realMatch.status === "INSUFFICIENT_INFORMATION"
                                    ? language === "vi"
                                      ? "Thiếu điểm thi"
                                      : "Missing exam info"
                                    : t("hub.notEligible")}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-link"
                          onClick={() => setTipsModalSchol(s)}
                        >
                          {t("hub.showTactics")}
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
                    </article>
                  );
                })}
              </div>
            );
          })}
        </div>
        )}
        </div>
      )}

      {tab === "finder" && (
        <div id="hub-panel-finder" role="tabpanel" aria-labelledby="hub-tab-finder" className="finder-wrap">
          <div className="finder-filters schol-sticky-filters">
            <div className="region-pills" role="group" aria-label={t("hub.continentAria")}>
              <button
                type="button"
                aria-pressed={continentFilter === "ALL"}
                className={`region-pill ${continentFilter === "ALL" ? "active" : ""}`}
                onClick={() => {
                  setContinentFilter("ALL");
                  setCountryFilter("ALL");
                }}
              >
                {t("continent.ALL")} ({scholarships.length})
              </button>
              {CONTINENT_CODES.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={continentFilter === c}
                  className={`region-pill ${continentFilter === c ? "active" : ""}`}
                  onClick={() => {
                    setContinentFilter(c);
                    setCountryFilter("ALL");
                  }}
                >
                  {t(`continent.${c}` as TKey)} ({continentCounts[c]})
                </button>
              ))}
            </div>

            <div className="filter-toolbar">
              <input
                type="search"
                className="toolbar-input"
                aria-label={t("hub.searchPlaceholder")}
                placeholder={t("hub.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />

              <select
                aria-label={t("hub.countryAria")}
                className="toolbar-select"
                value={countryFilter}
                onChange={(e) =>
                  setCountryFilter(e.target.value as "ALL" | ScholarshipCountryCode)
                }
              >
                <option value="ALL">
                  {t("filter.allCountries", { n: availableCountries.length })}
                </option>
                {CONTINENT_CODES.filter(
                  (c) => continentFilter === "ALL" || continentFilter === c,
                ).map((c) => {
                  const countriesInCont = availableCountries
                    .filter((country) => REGION_TO_CONTINENT[country] === c)
                    .sort((a, b) =>
                      t(`region.${a}` as TKey).localeCompare(t(`region.${b}` as TKey)),
                    );
                  if (countriesInCont.length === 0) return null;
                  return (
                    <optgroup key={c} label={t(`continent.${c}` as TKey)}>
                      {countriesInCont.map((country) => {
                        const count = scholarships.filter(
                          (s) =>
                            (continentFilter === "ALL" ||
                              getScholarshipContinent(s) === continentFilter) &&
                            getScholarshipCountry(s) === country,
                        ).length;
                        return (
                          <option key={country} value={country}>
                            {t(`region.${country}` as TKey)} ({count})
                          </option>
                        );
                      })}
                    </optgroup>
                  );
                })}
              </select>

              <select
                aria-label={t("filter.majorAria")}
                className="toolbar-select toolbar-select-sm"
                value={majorFilter}
                onChange={(e) => setMajorFilter(e.target.value as "ALL" | MajorField)}
              >
                <option value="ALL">
                  {t("filter.allMajors", { n: MAJOR_FIELD_CODES.length })}
                </option>
                {MAJOR_FIELD_CODES.map((m) => (
                  <option key={m} value={m}>
                    {t(`major.${m}` as TKey)}
                  </option>
                ))}
              </select>

              {(continentFilter !== "ALL" ||
                countryFilter !== "ALL" ||
                majorFilter !== "ALL" ||
                searchQuery.trim().length > 0) && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm toolbar-reset-btn"
                  onClick={() => {
                    setContinentFilter("ALL");
                    setCountryFilter("ALL");
                    setMajorFilter("ALL");
                    setSearchQuery("");
                  }}
                >
                  {t("filter.reset")}
                </button>
              )}
            </div>

            <div className="finder-toggles">
              <span className="finder-count-summary">
                {(() => {
                  const totalClaimVerified = scholarships.filter(
                    (s) => s.verificationStatus === "verified" || Boolean(s.verifiedAt),
                  ).length;
                  const totalSourceOnly = Math.max(0, scholarships.length - totalClaimVerified);
                  return language === "vi"
                    ? `Tìm thấy ${finderMatches.length} học bổng có nguồn chính thức (${totalClaimVerified} xác minh từng tiêu chí · ${totalSourceOnly} gắn link nguồn)`
                    : `Showing ${finderMatches.length} source-linked scholarships (${totalClaimVerified} claim-verified · ${totalSourceOnly} official source linked)`;
                })()}
              </span>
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
              {options.length > 0 && (
                <label className="slot-select">
                  <span>{t("hub.swapInto")}</span>
                  <select
                    value={safeTargetSlot}
                    onChange={(e) => setTargetSlot(Number(e.target.value))}
                  >
                    {options.map((opt, idx) => (
                      <option key={opt.id} value={idx}>
                        {t("hub.cardOption", { n: idx + 1, name: opt.name })}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>

          {(() => {
            const totalPages = Math.max(1, Math.ceil(finderMatches.length / FINDER_PAGE_SIZE));
            const safePage = Math.min(finderPage, totalPages);
            const startIdx = (safePage - 1) * FINDER_PAGE_SIZE;
            const pageMatches = finderMatches.slice(startIdx, startIdx + FINDER_PAGE_SIZE);
            const fromN = finderMatches.length === 0 ? 0 : startIdx + 1;
            const toN = Math.min(safePage * FINDER_PAGE_SIZE, finderMatches.length);

            return (
              <>
          <div className="finder-grid">
            {pageMatches.map(({ realMatch, displayMatch }) => {
              const rawS = displayMatch.scholarship;
              const s = localizeScholarship(rawS);
              const badge = getBadgeVisual(displayMatch, t, language);
              const primaryInst = institutions.find((i) => i.id === s.institutionIds[0]);
              const isClaimVerified =
                rawS.verificationStatus === "verified" || Boolean(rawS.verifiedAt);
              const stageKey = `hub.stage.${s.eligibleStage ?? "both"}` as TKey;
              const continent = getScholarshipContinent(s);
              const country = getScholarshipCountry(s);
              const localizedReasons = displayMatch.blockingReasons.map((r) =>
                localizeBlockingReason(r, rawS, effectiveHunter, t),
              );
              const realReasons = [
                ...realMatch.blockingReasons.map((r) =>
                  localizeBlockingReason(r, rawS, hunter, t),
                ),
                ...realMatch.unverifiedRequirements,
              ];
              const previewOnlyEligible =
                Boolean(activePreview) &&
                displayMatch.canSimulateHypothetical &&
                !realMatch.canSimulateHypothetical;
              const majorsText =
                rawS.eligibleMajors && rawS.eligibleMajors.length > 0
                  ? rawS.eligibleMajors.map((m) => t(`major.${m}` as TKey)).join(" · ")
                  : t("hub.allMajors");
              const gpaLine =
                rawS.minGpa4 > 0 && rawS.minGpaIsOfficialCutoff !== false
                  ? t("hub.minGpa", { n: rawS.minGpa4.toFixed(2) })
                  : rawS.advisoryGpaBenchmark
                    ? language === "vi"
                      ? `Tham khảo ~${rawS.advisoryGpaBenchmark.toFixed(2)} GPA (không có sàn cứng)`
                      : `Ref ~${rawS.advisoryGpaBenchmark.toFixed(2)} GPA (no hard cutoff)`
                    : language === "vi"
                      ? "Xét duyệt tổng thể (không công bố sàn GPA cứng)"
                      : "Holistic review (no published GPA floor)";
              const renewalScaleNote =
                rawS.renewalGpa !== undefined && rawS.renewalGpaScale && rawS.renewalGpaScale !== 4.0
                  ? ` · ${language === "vi" ? "Duy trì" : "Renewal"} > ${rawS.renewalGpa}/${rawS.renewalGpaScale}`
                  : "";

              return (
                <article
                  key={s.id}
                  className={`schol-card ${!displayMatch.canSimulateHypothetical ? "is-ineligible" : ""}`}
                >
                  <div className="schol-card-top">
                    <span className={`tier-badge ${badge.cls}`}>{badge.label}</span>
                    <span className="schol-stage-tag">
                      {rawS.degreeLevel === "master"
                        ? language === "vi"
                          ? "Chỉ Thạc sĩ (MSc)"
                          : "Master's Only"
                        : t(stageKey)}
                    </span>
                  </div>
                  <div className="schol-geo-line">
                    <span className="schol-type-pill">
                      {t(`stype.${getScholarshipType(s)}` as TKey)}
                      {s.tuitionPercentWaiver > 0 ? ` · ${s.tuitionPercentWaiver}%` : ""}
                    </span>
                    <span
                      className={`provenance-pill ${isClaimVerified ? "is-verified" : "is-estimated"}`}
                    >
                      {isClaimVerified
                        ? language === "vi"
                          ? "✓ Xác minh từng tiêu chí"
                          : "✓ Claim-verified"
                        : language === "vi"
                          ? "🔗 Link nguồn"
                          : "🔗 Source-linked"}
                    </span>
                    <span>{t(`continent.${continent}` as TKey)}</span>
                    <span>·</span>
                    <span>{t(`region.${country}` as TKey)}</span>
                    {s.universityOrOrg && (
                      <>
                        <span>·</span>
                        <strong>{s.universityOrOrg}</strong>
                      </>
                    )}
                  </div>
                  <h3 className="schol-name">{s.name}</h3>
                  <p className="schol-coverage">{s.coverageSummary}</p>
                  <div className="schol-majors-line">
                    <span className="schol-majors-label">{t("catalog.majorsLabel")}</span>{" "}
                    <span>{majorsText}</span>
                  </div>
                  <div className="schol-meta mono">
                    {gpaLine}
                    {s.minIelts ? ` · IELTS ${s.minIelts.toFixed(1)}` : ""}
                    {renewalScaleNote}
                    {s.annualFixedUsd > 0
                      ? ` · +${t("unit.perYear", { v: formatMoney(s.annualFixedUsd, currency, language) })}`
                      : ""}
                  </div>
                  <div className="schol-deadline">{t("hub.deadline", { d: s.deadlineWindow })}</div>
                  {s.bondNote && <div className="schol-bond">⚠ {s.bondNote}</div>}
                  {displayMatch.unverifiedRequirements.length > 0 && (
                    <ul className="schol-unverified-box">
                      {displayMatch.unverifiedRequirements.map((req, i) => (
                        <li key={i}>ⓘ {req}</li>
                      ))}
                    </ul>
                  )}
                  {localizedReasons.length > 0 && (
                    <ul className="schol-gaps">
                      {localizedReasons.map((g, i) => (
                        <li key={i}>{g}</li>
                      ))}
                    </ul>
                  )}

                  <div className="schol-actions">
                    {primaryInst ? (
                      <button
                        type="button"
                        className="btn btn-apply-schol btn-sm"
                        disabled={!realMatch.canSimulateHypothetical}
                        title={!realMatch.canSimulateHypothetical ? realReasons.join("; ") : undefined}
                        onClick={() =>
                          realMatch.canSimulateHypothetical &&
                          onSwapAndApply(safeTargetSlot, primaryInst, s)
                        }
                      >
                        {realMatch.status === "ELIGIBLE"
                          ? t("hub.swapApply", { n: safeTargetSlot + 1 })
                          : realMatch.canSimulateHypothetical
                            ? language === "vi"
                              ? `Mô phỏng giả định → #${safeTargetSlot + 1}`
                              : `Simulate (hypothetical) → #${safeTargetSlot + 1}`
                            : previewOnlyEligible
                              ? t("upgrade.applyUpgradeFirst")
                              : realMatch.status === "INSUFFICIENT_INFORMATION"
                                ? language === "vi"
                                  ? "Thiếu điểm thi"
                                  : "Missing exam info"
                                : t("hub.notEligible")}
                      </button>
                    ) : (
                      <a
                        href={s.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-apply-schol btn-sm schol-official-cta"
                      >
                        {t("hub.visitOfficial")}
                      </a>
                    )}
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => setTipsModalSchol(s)}
                    >
                      {t("hub.showTactics")}
                    </button>
                    <a
                      href={s.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="citation-link"
                      title={s.officialUrl}
                    >
                      {extractHost(s.officialUrl)} ↗
                    </a>
                  </div>
                </article>
              );
            })}
            {finderMatches.length === 0 && (
              <p className="empty-state">
                {t("hub.empty")}
              </p>
            )}
          </div>

          {finderMatches.length > FINDER_PAGE_SIZE && (
            <nav
              className="selector-pagination schol-pagination"
              aria-label={language === "vi" ? "Phân trang học bổng" : "Scholarship pagination"}
            >
              <span className="selector-page-info mono">
                {language === "vi"
                  ? `Hiển thị ${fromN}–${toN} / ${finderMatches.length} học bổng · Trang ${safePage}/${totalPages}`
                  : `Showing ${fromN}–${toN} of ${finderMatches.length} scholarships · Page ${safePage}/${totalPages}`}
              </span>
              <div className="selector-page-btns">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setFinderPage((p) => Math.max(1, p - 1));
                    document
                      .getElementById("scholarship-hub")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  {language === "vi" ? "← Trước" : "← Prev"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setFinderPage((p) => Math.min(totalPages, p + 1));
                    document
                      .getElementById("scholarship-hub")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  {language === "vi" ? "Sau →" : "Next →"}
                </button>
              </div>
            </nav>
          )}
              </>
            );
          })()}
        </div>
      )}

      {tipsModalSchol && (
        <div
          className="tips-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tips-drawer-title"
          onClick={() => setTipsModalSchol(null)}
        >
          <div className="tips-drawer-card" onClick={(e) => e.stopPropagation()}>
            <div className="tips-drawer-head">
              <div>
                <span className="provenance-pill is-range">
                  {language === "vi" ? "Chiến thuật săn học bổng" : "Scholarship Hunting Tactics"}
                </span>
                <h3 id="tips-drawer-title" className="tips-drawer-title">
                  {tipsModalSchol.name}
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label={language === "vi" ? "Đóng" : "Close"}
                onClick={() => setTipsModalSchol(null)}
              >
                ×
              </button>
            </div>
            <p className="tips-drawer-coverage">{tipsModalSchol.coverageSummary}</p>
            <ul className="schol-tips-list">
              {tipsModalSchol.huntingTips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
            <div className="tips-drawer-foot">
              <a
                href={tipsModalSchol.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-apply-schol btn-sm"
              >
                {t("hub.visitOfficial")} ↗
              </a>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setTipsModalSchol(null)}
              >
                {language === "vi" ? "Đóng" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "roadmap" && (
        <div id="hub-panel-roadmap" role="tabpanel" aria-labelledby="hub-tab-roadmap" className="roadmap-grid">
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
