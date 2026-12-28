import { useEffect, useState } from "react";
import { useI18nTheme } from "../i18n";
import type { AppPage } from "../workspace-state";
import { AnimatedNumber } from "./AnimatedNumber";

interface MissionHeroProps {
  totalSchools: number;
  totalScholarships: number;
  selectedCount: number;
  onStartCompare: () => void;
  onOpenPage: (page: AppPage) => void;
  onFilterEuropeGermany: () => void;
}

export function MissionHero({
  totalSchools,
  totalScholarships,
  selectedCount,
  onStartCompare,
  onOpenPage,
  onFilterEuropeGermany,
}: MissionHeroProps) {
  const { t } = useI18nTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const schoolCount = totalSchools || 111;
  const scholCount = totalScholarships || 116;

  return (
    <section className="mission-hero" aria-labelledby="mission-hero-heading">
      {/* Live animated Aurora mesh backdrop */}
      <div className="aurora-backdrop" aria-hidden="true">
        <span className="aurora-orb aurora-orb-indigo" />
        <span className="aurora-orb aurora-orb-teal" />
        <span className="aurora-orb aurora-orb-coral" />
      </div>

      <div className="mission-hero-inner">
        {/* Left: Clear Product Goal, CTAs & Animated Count-Up Proof */}
        <div className="mission-hero-copy">
          <div className="mission-live-pill">
            <span className="mission-live-dot" aria-hidden="true" />
            <span>{t("hero.badge")}</span>
          </div>

          <h2 id="mission-hero-heading" className="mission-headline">
            {t("hero.headline")}
          </h2>

          <p className="mission-subhead">{t("hero.subhead")}</p>

          <div className="mission-cta-row">
            <button
              type="button"
              className="btn-aurora-primary"
              onClick={onStartCompare}
            >
              <span>{t("hero.ctaExplore")}</span>
              <svg
                viewBox="0 0 20 20"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10 4v12M5 11l5 5 5-5" />
              </svg>
            </button>

            <button
              type="button"
              className="btn-aurora-secondary"
              onClick={() => onOpenPage("scholarships")}
            >
              <span>{t("hero.ctaScholarships", { count: scholCount })}</span>
            </button>
          </div>

          <div className="mission-stats-row">
            <div className="mission-stat-card">
              <div className="mission-stat-val mono stat-indigo">
                <AnimatedNumber
                  value={mounted ? schoolCount : 0}
                  format={(v) => `${Math.round(v)}`}
                  durationMs={850}
                />
              </div>
              <div className="mission-stat-label">{t("hero.statSchools")}</div>
            </div>

            <div className="mission-stat-card">
              <div className="mission-stat-val mono stat-teal">
                <AnimatedNumber
                  value={mounted ? scholCount : 0}
                  format={(v) => `${Math.round(v)}`}
                  durationMs={950}
                />
              </div>
              <div className="mission-stat-label">{t("hero.statScholarships")}</div>
            </div>

            <div className="mission-stat-card">
              <div className="mission-stat-val mono stat-coral">
                <AnimatedNumber
                  value={mounted ? 140 : 0}
                  format={(v) => `${Math.round(v)}`}
                  durationMs={1050}
                />
              </div>
              <div className="mission-stat-label">{t("hero.statGovLinks")}</div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Animated Global Atlas Orbit & Floating Insight Cards */}
        <div className="aurora-stage" aria-hidden="false">
          <svg
            className="atlas-globe-svg"
            viewBox="0 0 420 320"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="atlas-sphere-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#6366F1" stopOpacity="0.26" />
                <stop offset="55%" stopColor="#14B8A6" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="arc-emerald" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
              <linearGradient id="arc-indigo" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#818CF8" />
                <stop offset="100%" stopColor="#F97316" />
              </linearGradient>
            </defs>

            {/* Ambient sphere glow */}
            <circle cx="210" cy="164" r="142" fill="url(#atlas-sphere-glow)" />

            {/* Rotating precision azimuth ring */}
            <g className="atlas-ring-outer">
              <circle
                cx="210"
                cy="164"
                r="128"
                stroke="#6366F1"
                strokeOpacity="0.34"
                strokeWidth="1.25"
                strokeDasharray="6 8"
              />
              <circle cx="338" cy="164" r="4" fill="#38BDF8" />
              <circle cx="82" cy="164" r="3.5" fill="#F97316" />
            </g>

            {/* Counter-rotating meridian wireframes */}
            <g className="atlas-ring-inner">
              <circle cx="210" cy="164" r="96" stroke="#14B8A6" strokeOpacity="0.38" strokeWidth="1.35" />
              <ellipse cx="210" cy="164" rx="48" ry="96" stroke="#818CF8" strokeOpacity="0.32" strokeWidth="1.1" />
              <ellipse cx="210" cy="164" rx="96" ry="38" stroke="#38BDF8" strokeOpacity="0.28" strokeWidth="1.1" />
              <ellipse cx="210" cy="164" rx="82" ry="70" stroke="#10B981" strokeOpacity="0.2" strokeWidth="1" transform="rotate(-24 210 164)" />
            </g>

            {/* Animated Geodesic Flight Arcs (VN -> Europe, US, Asia-Pac) */}
            <path
              id="flight-arc-eu"
              d="M 248 192 Q 186 84 128 118"
              stroke="url(#arc-emerald)"
              strokeWidth="2.4"
              strokeLinecap="round"
              className="atlas-flight-arc"
            />
            <path
              id="flight-arc-us"
              d="M 248 192 Q 212 66 96 150"
              stroke="url(#arc-indigo)"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="atlas-flight-arc arc-delay-1"
            />
            <path
              id="flight-arc-ap"
              d="M 248 192 Q 292 140 314 176"
              stroke="#34D399"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="atlas-flight-arc arc-delay-2"
            />

            {/* Traveling glowing signal packets along arcs */}
            <circle r="4.5" fill="#34D399" className="atlas-packet">
              <animateMotion dur="3.4s" repeatCount="indefinite" path="M 248 192 Q 186 84 128 118" />
            </circle>
            <circle r="4.5" fill="#F97316" className="atlas-packet">
              <animateMotion dur="4.2s" repeatCount="indefinite" begin="0.8s" path="M 248 192 Q 212 66 96 150" />
            </circle>
            <circle r="4" fill="#38BDF8" className="atlas-packet">
              <animateMotion dur="2.9s" repeatCount="indefinite" begin="1.4s" path="M 248 192 Q 292 140 314 176" />
            </circle>

            {/* Pulsing origin & destination hubs */}
            <g className="atlas-hub">
              <circle cx="248" cy="192" r="11" fill="#F97316" fillOpacity="0.22" className="hub-pulse" />
              <circle cx="248" cy="192" r="5" fill="#F97316" />
            </g>
            <g className="atlas-hub">
              <circle cx="128" cy="118" r="9" fill="#10B981" fillOpacity="0.22" className="hub-pulse hub-delay-1" />
              <circle cx="128" cy="118" r="4.5" fill="#10B981" />
            </g>
            <g className="atlas-hub">
              <circle cx="96" cy="150" r="9" fill="#818CF8" fillOpacity="0.24" className="hub-pulse hub-delay-2" />
              <circle cx="96" cy="150" r="4.5" fill="#818CF8" />
            </g>
            <g className="atlas-hub">
              <circle cx="314" cy="176" r="8" fill="#38BDF8" fillOpacity="0.22" className="hub-pulse hub-delay-1" />
              <circle cx="314" cy="176" r="4" fill="#38BDF8" />
            </g>
          </svg>

          {/* 3 Live Interactive Floating Insight Cards */}
          <button
            type="button"
            className="floating-insight-card card-float-a"
            onClick={onFilterEuropeGermany}
          >
            <span className="fic-dot dot-emerald" aria-hidden="true" />
            <span className="fic-body">
              <span className="fic-title">DE · LMU Munich</span>
              <span className="fic-metric mono">€0 Tuition · .edu ✓</span>
            </span>
          </button>

          <button
            type="button"
            className="floating-insight-card card-float-b"
            onClick={() => onOpenPage("scholarships")}
          >
            <span className="fic-dot dot-indigo" aria-hidden="true" />
            <span className="fic-body">
              <span className="fic-title">KAIST · MEXT · NUS</span>
              <span className="fic-metric mono">100% Merit · {scholCount} Awards</span>
            </span>
          </button>

          <button
            type="button"
            className="floating-insight-card card-float-c"
            onClick={() => onOpenPage("simulator")}
          >
            <span className="fic-dot dot-coral" aria-hidden="true" />
            <span className="fic-body">
              <span className="fic-title">35 Countries · .gov</span>
              <span className="fic-metric mono">
                {selectedCount > 0 ? `${selectedCount}/5 Comparing` : "Visa PoF & Work Cap"}
              </span>
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
