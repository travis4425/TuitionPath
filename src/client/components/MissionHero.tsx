import { useEffect, useState } from "react";
import type {
  ContinentCode,
  DisplayCurrency,
  InstitutionBenchmark,
  RegionCode,
} from "../../core/types";
import { useI18nTheme } from "../i18n";
import type { AppPage } from "../workspace-state";
import { AnimatedNumber } from "./AnimatedNumber";
import { InteractiveEarthGlobe } from "./InteractiveEarthGlobe";

interface MissionHeroProps {
  institutions: InstitutionBenchmark[];
  totalSchools: number;
  totalScholarships: number;
  currency: DisplayCurrency;
  onStartCompare: () => void;
  onOpenPage: (page: AppPage) => void;
  onSelectInstitution: (
    institutionId: string,
    continent: ContinentCode,
    region: RegionCode,
  ) => void;
}

export function MissionHero({
  institutions,
  totalSchools,
  totalScholarships,
  currency,
  onStartCompare,
  onOpenPage,
  onSelectInstitution,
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

        {/* Right: Full-Color 3D Rotating Earth Globe with Live Top-3 Schools Linked to Countries */}
        <InteractiveEarthGlobe
          institutions={institutions}
          currency={currency}
          onSelectInstitution={onSelectInstitution}
        />
      </div>
    </section>
  );
}
