import { useI18nTheme } from "../i18n";

export const GUIDE_DISMISSED_STORAGE_KEY = "uniatlas_guide_dismissed";

interface OnboardingBannerProps {
  visible: boolean;
  onDismiss: () => void;
  onSelectStep?: (page: "tuition" | "scholarships" | "simulator") => void;
}

export function OnboardingBanner({ visible, onDismiss, onSelectStep }: OnboardingBannerProps) {
  const { t } = useI18nTheme();

  if (!visible) return null;

  const steps = [
    {
      num: "01",
      page: "tuition" as const,
      title: t("guide.step1Title"),
      desc: t("guide.step1Desc"),
    },
    {
      num: "02",
      page: "scholarships" as const,
      title: t("guide.step2Title"),
      desc: t("guide.step2Desc"),
    },
    {
      num: "03",
      page: "simulator" as const,
      title: t("guide.step3Title"),
      desc: t("guide.step3Desc"),
    },
  ];

  return (
    <section className="onboarding-banner" aria-labelledby="onboarding-guide-heading">
      <div className="onboarding-head">
        <div className="onboarding-head-left">
          <span className="onboarding-kicker" aria-hidden="true">
            UniAtlas
          </span>
          <h2 id="onboarding-guide-heading" className="onboarding-title">
            {t("guide.title")}
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm onboarding-dismiss-btn"
          onClick={onDismiss}
        >
          {t("guide.dismiss")}
        </button>
      </div>

      <div className="onboarding-steps">
        {steps.map((step) => (
          <div key={step.num} className="onboarding-step">
            <div className="onboarding-step-head">
              <span className="onboarding-step-badge mono">{step.num}</span>
              {onSelectStep ? (
                <h3 className="onboarding-step-title">
                  <button
                    type="button"
                    className="onboarding-step-link"
                    onClick={() => onSelectStep(step.page)}
                  >
                    {step.title}
                  </button>
                </h3>
              ) : (
                <h3 className="onboarding-step-title">{step.title}</h3>
              )}
            </div>
            <p className="onboarding-step-desc">{step.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
