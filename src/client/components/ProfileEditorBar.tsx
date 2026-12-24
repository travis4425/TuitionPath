import type { DisplayCurrency, StudentHunterProfile, StudentProfile } from "../../core/types";
import { formatMoney } from "../format";
import { useI18nTheme } from "../i18n";

interface ProfileEditorBarProps {
  profile: StudentProfile;
  hunter: StudentHunterProfile;
  currency: DisplayCurrency;
  open: boolean;
  onToggleOpen: () => void;
  onProfileChange: (next: StudentProfile) => void;
  onHunterChange: (next: StudentHunterProfile) => void;
}

export function ProfileEditorBar({
  profile,
  hunter,
  currency,
  open,
  onToggleOpen,
  onProfileChange,
  onHunterChange,
}: ProfileEditorBarProps) {
  const { language, t } = useI18nTheme();
  const vnGpa10 = Math.min(10, Math.round((hunter.gpaScale4 / 4) * 10 * 10) / 10);

  return (
    <section className="panel profile-bar-panel" aria-label={t("profile.aria")}>
      <div className="profile-bar-top">
        <div className="profile-bar-summary">
          <strong>{t("profile.summaryLabel")}</strong>{" "}
          <span className="mono">
            {t("profile.summary", {
              family: formatMoney(profile.annualFamilyContribution, currency, language),
              salary: formatMoney(profile.expectedStartingSalary, currency, language),
              gpa: hunter.gpaScale4.toFixed(2),
              gpa10: vnGpa10.toFixed(1),
              ielts: hunter.ieltsScore.toFixed(1),
            })}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-expanded={open}
          onClick={onToggleOpen}
        >
          {open ? t("profile.hide") : t("profile.edit")}
        </button>
      </div>

      {open && (
        <div className="profile-editor-grid">
          <div className="profile-group">
            <div className="profile-group-title">{t("profile.budgetGroup")}</div>
            <div className="profile-fields profile-fields-3">
              <label>
                <span>{t("profile.family")}</span>
                <input
                  type="number"
                  min={0}
                  max={500_000}
                  step={500}
                  value={profile.annualFamilyContribution}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(500_000, Number(e.target.value) || 0));
                    onProfileChange({ ...profile, annualFamilyContribution: v });
                  }}
                />
              </label>
              <label>
                <span>{t("profile.salary")}</span>
                <input
                  type="number"
                  min={1_000}
                  max={1_000_000}
                  step={1_000}
                  value={profile.expectedStartingSalary}
                  onChange={(e) => {
                    const v = Math.max(1_000, Math.min(1_000_000, Number(e.target.value) || 1_000));
                    onProfileChange({ ...profile, expectedStartingSalary: v });
                  }}
                />
              </label>
              <label>
                <span>{t("profile.wage")}</span>
                <input
                  type="number"
                  min={0}
                  max={250}
                  step={0.5}
                  value={profile.hourlyWage}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(250, Number(e.target.value) || 0));
                    onProfileChange({ ...profile, hourlyWage: v });
                  }}
                />
              </label>
            </div>
          </div>

          <div className="profile-group">
            <div className="profile-group-title">{t("profile.hunterGroup")}</div>
            <div className="profile-fields profile-fields-4">
              <label>
                <span>{t("profile.stage")}</span>
                <select
                  value={hunter.studentStage ?? "incoming"}
                  onChange={(e) =>
                    onHunterChange({
                      ...hunter,
                      studentStage: e.target.value === "current" ? "current" : "incoming",
                    })
                  }
                >
                  <option value="incoming">{t("profile.stageIncoming")}</option>
                  <option value="current">{t("profile.stageCurrent")}</option>
                </select>
              </label>
              <label>
                <span>{t("profile.gpa4")}</span>
                <input
                  type="number"
                  min={0}
                  max={4}
                  step={0.05}
                  value={hunter.gpaScale4}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(4, Number(e.target.value) || 0));
                    onHunterChange({ ...hunter, gpaScale4: v });
                  }}
                />
              </label>
              <label>
                <span>{t("profile.gpa10")}</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={vnGpa10}
                  onChange={(e) => {
                    const g10 = Math.max(0, Math.min(10, Number(e.target.value) || 0));
                    onHunterChange({
                      ...hunter,
                      gpaScale4: Math.round((g10 / 10) * 4 * 100) / 100,
                    });
                  }}
                />
              </label>
              <label>
                <span>{t("profile.ielts")}</span>
                <input
                  type="number"
                  min={0}
                  max={9}
                  step={0.5}
                  value={hunter.ieltsScore}
                  onChange={(e) => {
                    const v = Math.max(0, Math.min(9, Number(e.target.value) || 0));
                    onHunterChange({ ...hunter, ieltsScore: v });
                  }}
                />
              </label>
            </div>

            <div className="hunter-checks">
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={hunter.hasResearchOrOlympiad}
                  onChange={(e) =>
                    onHunterChange({ ...hunter, hasResearchOrOlympiad: e.target.checked })
                  }
                />
                <span>{t("profile.research")}</span>
              </label>
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={hunter.hasCommunityLeadership}
                  onChange={(e) =>
                    onHunterChange({ ...hunter, hasCommunityLeadership: e.target.checked })
                  }
                />
                <span>{t("profile.leadership")}</span>
              </label>
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={hunter.needsFinancialAid}
                  onChange={(e) =>
                    onHunterChange({ ...hunter, needsFinancialAid: e.target.checked })
                  }
                />
                <span>{t("profile.needAid")}</span>
              </label>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
