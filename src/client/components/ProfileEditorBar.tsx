import { useEffect, useState } from "react";
import {
  USD_TO_VND_RATE,
  type DisplayCurrency,
  type StudentHunterProfile,
  type StudentProfile,
} from "../../core/types";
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

interface CurrencyAmountInputProps {
  currency: DisplayCurrency;
  usdValue: number;
  minUsd: number;
  maxUsd: number;
  usdStep: number;
  vndRoundUnit: number;
  vndStep: number;
  onChangeUsd: (nextUsd: number) => void;
}

function toDisplayAmount(usd: number, currency: DisplayCurrency, vndRoundUnit: number): number {
  if (currency === "USD") {
    return Math.round(usd * 100) / 100;
  }
  const rawVnd = usd * USD_TO_VND_RATE;
  return Math.round(rawVnd / vndRoundUnit) * vndRoundUnit;
}

function CurrencyAmountInput({
  currency,
  usdValue,
  minUsd,
  maxUsd,
  usdStep,
  vndRoundUnit,
  vndStep,
  onChangeUsd,
}: CurrencyAmountInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  useEffect(() => {
    setDraft(null);
  }, [currency]);

  const isVnd = currency === "VND";
  const displayVal = toDisplayAmount(usdValue, currency, vndRoundUnit);
  const minVal = isVnd ? Math.round((minUsd * USD_TO_VND_RATE) / vndRoundUnit) * vndRoundUnit : minUsd;
  const maxVal = isVnd ? Math.round((maxUsd * USD_TO_VND_RATE) / vndRoundUnit) * vndRoundUnit : maxUsd;
  const stepVal = isVnd ? vndStep : usdStep;

  return (
    <input
      type="number"
      min={minVal}
      max={maxVal}
      step={stepVal}
      value={draft !== null ? draft : displayVal}
      onFocus={() => setDraft(String(displayVal))}
      onBlur={() => {
        if (draft !== null && draft.trim() !== "") {
          const parsed = Number(draft);
          if (Number.isFinite(parsed)) {
            const nextUsdRaw = isVnd ? parsed / USD_TO_VND_RATE : parsed;
            const clampedUsd = Math.max(minUsd, Math.min(maxUsd, nextUsdRaw));
            onChangeUsd(Math.round(clampedUsd * 100) / 100);
          }
        }
        setDraft(null);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === "") return;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) return;
        const nextUsdRaw = isVnd ? parsed / USD_TO_VND_RATE : parsed;
        const clampedUsd = Math.max(minUsd, Math.min(maxUsd, nextUsdRaw));
        onChangeUsd(Math.round(clampedUsd * 100) / 100);
      }}
    />
  );
}

interface NumericDraftInputProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onCommit: (next: number) => void;
}

function NumericDraftInput({ value, min, max, step, onCommit }: NumericDraftInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      value={draft !== null ? draft : value}
      onFocus={() => setDraft(String(value))}
      onBlur={() => {
        if (draft !== null && draft.trim() !== "") {
          const parsed = Number(draft);
          if (Number.isFinite(parsed)) {
            onCommit(Math.max(min, Math.min(max, parsed)));
          }
        }
        setDraft(null);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === "") return;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) return;
        onCommit(Math.max(min, Math.min(max, parsed)));
      }}
    />
  );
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
  const currLabel = currency === "VND" ? (language === "vi" ? "VNĐ" : "VND") : "USD";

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
            <div className="profile-group-title">
              {t("profile.budgetGroupCurr", { curr: currLabel })}
            </div>
            <div className="profile-fields profile-fields-3">
              <label>
                <span>{t("profile.familyCurr", { curr: currLabel })}</span>
                <CurrencyAmountInput
                  currency={currency}
                  usdValue={profile.annualFamilyContribution}
                  minUsd={0}
                  maxUsd={500_000}
                  usdStep={500}
                  vndRoundUnit={100_000}
                  vndStep={1_000_000}
                  onChangeUsd={(v) =>
                    onProfileChange({ ...profile, annualFamilyContribution: v })
                  }
                />
              </label>
              <label>
                <span>{t("profile.salaryCurr", { curr: currLabel })}</span>
                <CurrencyAmountInput
                  currency={currency}
                  usdValue={profile.expectedStartingSalary}
                  minUsd={1_000}
                  maxUsd={1_000_000}
                  usdStep={1_000}
                  vndRoundUnit={100_000}
                  vndStep={1_000_000}
                  onChangeUsd={(v) =>
                    onProfileChange({ ...profile, expectedStartingSalary: v })
                  }
                />
              </label>
              <label>
                <span>{t("profile.wageCurr", { curr: currLabel })}</span>
                <CurrencyAmountInput
                  currency={currency}
                  usdValue={profile.hourlyWage}
                  minUsd={0}
                  maxUsd={250}
                  usdStep={0.5}
                  vndRoundUnit={1_000}
                  vndStep={5_000}
                  onChangeUsd={(v) => onProfileChange({ ...profile, hourlyWage: v })}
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
                <NumericDraftInput
                  value={hunter.gpaScale4}
                  min={0}
                  max={4}
                  step={0.05}
                  onCommit={(v) => onHunterChange({ ...hunter, gpaScale4: v })}
                />
              </label>
              <label>
                <span>{t("profile.gpa10")}</span>
                <NumericDraftInput
                  value={vnGpa10}
                  min={0}
                  max={10}
                  step={0.1}
                  onCommit={(g10) =>
                    onHunterChange({
                      ...hunter,
                      gpaScale4: Math.round((g10 / 10) * 4 * 100) / 100,
                    })
                  }
                />
              </label>
              <label>
                <span>{language === "vi" ? "Bậc học" : "Degree level"}</span>
                <select
                  value={hunter.degreeLevel ?? "bachelor"}
                  onChange={(e) =>
                    onHunterChange({
                      ...hunter,
                      degreeLevel: e.target.value === "master" ? "master" : "bachelor",
                    })
                  }
                >
                  <option value="bachelor">
                    {language === "vi" ? "Cử nhân (Bachelor)" : "Bachelor's (UG)"}
                  </option>
                  <option value="master">
                    {language === "vi" ? "Thạc sĩ (Master)" : "Master's (Grad)"}
                  </option>
                </select>
              </label>
              <label>
                <span>{t("profile.ielts")}</span>
                <NumericDraftInput
                  value={hunter.ieltsScore}
                  min={0}
                  max={9}
                  step={0.5}
                  onCommit={(v) => onHunterChange({ ...hunter, ieltsScore: v })}
                />
              </label>
              <label>
                <span>{language === "vi" ? "Điểm SAT (tùy chọn)" : "SAT (optional)"}</span>
                <NumericDraftInput
                  value={hunter.satScore ?? 0}
                  min={0}
                  max={1600}
                  step={10}
                  onCommit={(v) =>
                    onHunterChange({
                      ...hunter,
                      satScore: v > 0 ? v : undefined,
                    })
                  }
                />
              </label>
            </div>

            <div className="hunter-checks">
              <label className="check-pill">
                <input
                  type="checkbox"
                  checked={Boolean(hunter.hasAdmissionOffer)}
                  onChange={(e) =>
                    onHunterChange({ ...hunter, hasAdmissionOffer: e.target.checked })
                  }
                />
                <span>
                  {language === "vi"
                    ? "Đã có thư mời nhập học (Offer)"
                    : "Holds admission offer"}
                </span>
              </label>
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
