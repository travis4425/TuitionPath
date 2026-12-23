import type { DisplayCurrency, StudentHunterProfile, StudentProfile } from "../../core/types";
import { formatMoney } from "../format";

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
  const vnGpa10 = Math.min(10, Math.round((hunter.gpaScale4 / 4) * 10 * 10) / 10);

  return (
    <section className="panel profile-bar-panel" aria-label="Student profile and scholarship readiness">
      <div className="profile-bar-top">
        <div className="profile-bar-summary">
          <strong>Your profile &amp; scholarship readiness:</strong>{" "}
          <span className="mono">
            Family {formatMoney(profile.annualFamilyContribution, currency)}/yr · Salary{" "}
            {formatMoney(profile.expectedStartingSalary, currency)}/yr · GPA{" "}
            {hunter.gpaScale4.toFixed(2)}/4.0 (~{vnGpa10.toFixed(1)}/10) · IELTS{" "}
            {hunter.ieltsScore.toFixed(1)}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-expanded={open}
          onClick={onToggleOpen}
        >
          {open ? "Hide profile editor" : "Edit my budget & GPA"}
        </button>
      </div>

      {open && (
        <div className="profile-editor-grid">
          <div className="profile-group">
            <div className="profile-group-title">Budget &amp; income assumptions (USD/yr)</div>
            <div className="profile-fields">
              <label>
                <span>Family contribution / yr ($)</span>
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
                <span>Expected starting salary ($)</span>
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
                <span>Part-time hourly wage ($)</span>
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
            <div className="profile-group-title">Scholarship hunter profile (updates match scores live)</div>
            <div className="profile-fields">
              <label>
                <span>GPA (4.0 scale)</span>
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
                <span>Or VN 10-pt GPA</span>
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
                <span>IELTS score</span>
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
                <span>Olympiad / Research / Shipped project</span>
              </label>
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={hunter.hasCommunityLeadership}
                  onChange={(e) =>
                    onHunterChange({ ...hunter, hasCommunityLeadership: e.target.checked })
                  }
                />
                <span>Leadership &amp; essay ready</span>
              </label>
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={hunter.needsFinancialAid}
                  onChange={(e) =>
                    onHunterChange({ ...hunter, needsFinancialAid: e.target.checked })
                  }
                />
                <span>Eligible for need-based aid</span>
              </label>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
