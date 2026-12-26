import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  HUNTING_STAGES_I18N,
  LOCALES,
  PRESET_COPY_I18N,
  TRANSLATIONS,
  isLocale,
  isThemeMode,
  translate,
  type TKey,
} from "../src/client/i18n-dict";
import {
  WORLD_LANGUAGES,
  getLocalizedRegionName,
  isWorldLanguageCode,
} from "../src/client/world-languages";
import { de, es, HUNTING_STAGES_DE, HUNTING_STAGES_ES } from "../src/client/i18n-pack-de-es";
import {
  ja,
  ko,
  zhCN,
  HUNTING_STAGES_JA,
  HUNTING_STAGES_KO,
  HUNTING_STAGES_ZH_CN,
} from "../src/client/i18n-pack-cjk";
import { zhTW, th, HUNTING_STAGES_ZH_TW, HUNTING_STAGES_TH } from "../src/client/i18n-pack-zh-tw-th";
import { pt, it as itDict, HUNTING_STAGES_PT, HUNTING_STAGES_IT } from "../src/client/i18n-pack-pt-it";
import { ru, nl, HUNTING_STAGES_RU, HUNTING_STAGES_NL } from "../src/client/i18n-pack-ru-nl";
import { ar, id, HUNTING_STAGES_AR, HUNTING_STAGES_ID } from "../src/client/i18n-pack-ar-id";
import { ALL_PACK_CODES, loadLanguagePack } from "../src/client/i18n";
import { STUDENT_PRESETS } from "../src/core/presets";
import { SCHOLARSHIP_HUNTING_PLAYBOOK } from "../src/core/scholarships";
import { MAJOR_FIELD_CODES, REGION_LABELS, type AlertCode } from "../src/core/types";
import { formatMoney, formatMoneyCompact } from "../src/client/format";

const ALERT_CODES: AlertCode[] = [
  "FUNDING_GAP_UNCOVERED",
  "VISA_POF_SHORTFALL",
  "WORK_HOURS_CLAMPED_TO_LEGAL_CAP",
  "WORK_WAITING_PERIOD_ZERO_INCOME",
  "WORK_PERMIT_PREREQUISITE",
  "SCHOLARSHIP_LOSS",
  "SCHOLARSHIP_EXPIRED_EXTRA_TERM",
  "GPA_RETENTION_RISK",
  "FRONTLOADED_AID_DROP",
  "OVERLOAD_SURCHARGE",
];

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

describe("i18n dictionary", () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();

  it("exposes exactly en, fr and vi", () => {
    assert.deepEqual([...LOCALES], ["en", "fr", "vi"]);
    assert.deepEqual(Object.keys(TRANSLATIONS).sort(), ["en", "fr", "vi"]);
  });

  it("has identical key structure across every locale", () => {
    for (const locale of LOCALES) {
      assert.deepEqual(Object.keys(TRANSLATIONS[locale]).sort(), enKeys, `key mismatch in ${locale}`);
    }
  });

  it("has a non-empty string for every key in every locale", () => {
    for (const locale of LOCALES) {
      for (const key of enKeys) {
        const value = TRANSLATIONS[locale][key as TKey];
        assert.equal(typeof value, "string", `${locale}.${key} is not a string`);
        assert.ok(value.trim().length > 0, `${locale}.${key} is empty`);
      }
    }
  });

  it("keeps the same {placeholders} in every locale", () => {
    for (const key of enKeys) {
      const expected = placeholders(TRANSLATIONS.en[key as TKey]);
      for (const locale of LOCALES) {
        assert.deepEqual(
          placeholders(TRANSLATIONS[locale][key as TKey]),
          expected,
          `placeholder mismatch in ${locale}.${key}`,
        );
      }
    }
  });

  it("actually translates FR and VI (not copies of EN) for core UI labels", () => {
    const coreKeys: TKey[] = ["action.savePlan", "scenarios.heading", "hub.title", "whatif.title", "kpi.lowestDebt"];
    for (const key of coreKeys) {
      assert.notEqual(TRANSLATIONS.fr[key], TRANSLATIONS.en[key], `fr.${key} untranslated`);
      assert.notEqual(TRANSLATIONS.vi[key], TRANSLATIONS.en[key], `vi.${key} untranslated`);
    }
  });

  it("covers all 35 region codes, all 8 major codes, and all 5 scholarship type labels", () => {
    const regions = Object.keys(REGION_LABELS);
    assert.equal(regions.length, 35);
    assert.ok(regions.includes("NO"));
    assert.ok(regions.includes("EE"));
    assert.equal(MAJOR_FIELD_CODES.length, 8);
    for (const locale of LOCALES) {
      for (const region of regions) {
        const key = `region.${region}` as TKey;
        assert.ok(TRANSLATIONS[locale][key], `${locale} missing ${key}`);
      }
      assert.ok(TRANSLATIONS[locale]["major.ALL"], `${locale} missing major.ALL`);
      for (const major of MAJOR_FIELD_CODES) {
        const key = `major.${major}` as TKey;
        assert.ok(TRANSLATIONS[locale][key], `${locale} missing ${key}`);
      }
      for (const st of ["merit", "need_based", "government", "tuition_waiver", "corporate"]) {
        const key = `stype.${st}` as TKey;
        assert.ok(TRANSLATIONS[locale][key], `${locale} missing ${key}`);
      }
    }
  });

  it("formats VND and USD cleanly per active language without Vietnamese suffixes leaking", () => {
    assert.ok(formatMoney(10_000, "VND", "vi").includes("tr ₫"));
    assert.ok(formatMoney(50_000, "VND", "vi").includes("tỷ ₫"));
    const enVnd = formatMoney(10_000, "VND", "en");
    assert.ok(!enVnd.includes("tr ₫") && !enVnd.includes("tỷ ₫") && enVnd.includes("₫"));
    const frVnd = formatMoney(50_000, "VND", "fr");
    assert.ok(!frVnd.includes("tr ₫") && !frVnd.includes("tỷ ₫") && frVnd.includes("₫"));
    assert.ok(formatMoney(12_500, "USD", "en").includes("$12,500"));
    assert.ok(formatMoneyCompact(12_500, "USD", "en").includes("$"));
  });

  it("covers all 10 honest alert codes", () => {
    assert.equal(ALERT_CODES.length, 10);
    for (const locale of LOCALES) {
      for (const code of ALERT_CODES) {
        const key = `alert.${code}` as TKey;
        const msgKey = `alertMsg.${code}` as TKey;
        assert.ok(TRANSLATIONS[locale][key], `${locale} missing ${key}`);
        assert.ok(TRANSLATIONS[locale][msgKey], `${locale} missing ${msgKey}`);
      }
    }
  });

  it("interpolates variables and leaves unknown placeholders intact", () => {
    assert.equal(translate("en", "unit.yrs", { n: "3.5" }), "3.5 yrs");
    assert.equal(translate("fr", "unit.yrs", { n: "3.5" }), "3.5 ans");
    assert.equal(translate("vi", "unit.yrs", { n: "3.5" }), "3.5 năm");
    assert.equal(translate("en", "unit.yrs"), "{n} yrs");
  });

  it("validates locale and theme values from storage", () => {
    assert.ok(isLocale("fr"));
    assert.ok(!isLocale("de"));
    assert.ok(!isLocale(null));
    assert.ok(isThemeMode("dark"));
    assert.ok(!isThemeMode("sepia"));
  });

  it("exposes 16 verified 100%-complete offline languages and dynamic Intl region localization", () => {
    assert.equal(WORLD_LANGUAGES.length, 16, `Expected 16 verified offline languages, got ${WORLD_LANGUAGES.length}`);
    for (const code of [
      "vi", "en", "fr", "de", "es", "ja", "ko", "zh-CN",
      "zh-TW", "pt", "it", "ru", "ar", "th", "id", "nl",
    ]) {
      assert.ok(isWorldLanguageCode(code), `Missing verified language ${code}`);
    }
    for (const lang of WORLD_LANGUAGES) {
      assert.equal(lang.fullUi, true, `${lang.code} must be fullUi: true`);
    }
    const deGermany = getLocalizedRegionName("de", "DE", "Germany");
    assert.equal(deGermany, "Deutschland");
    const jaFinland = getLocalizedRegionName("ja", "FI", "Finland");
    assert.ok(jaFinland.length > 0 && jaFinland !== "Finland");
    const frNorway = getLocalizedRegionName("fr", "NO", "Norway");
    assert.equal(frNorway, "Norvège");
    const deEstonia = getLocalizedRegionName("de", "EE", "Estonia");
    assert.equal(deEstonia, "Estland");
  });
});

describe("i18n preset copy", () => {
  it("covers all 5 presets in every locale with non-empty label and tagline", () => {
    assert.equal(STUDENT_PRESETS.length, 5);
    for (const locale of LOCALES) {
      for (const preset of STUDENT_PRESETS) {
        const copy = PRESET_COPY_I18N[locale][preset.id];
        assert.ok(copy, `${locale} missing preset ${preset.id}`);
        assert.ok(copy.label.trim().length > 0);
        assert.ok(copy.tagline.trim().length > 0);
      }
      assert.equal(Object.keys(PRESET_COPY_I18N[locale]).length, STUDENT_PRESETS.length);
    }
  });
});

describe("i18n hunting stages", () => {
  it("has 5 stages per locale aligned with the core playbook", () => {
    assert.equal(SCHOLARSHIP_HUNTING_PLAYBOOK.length, 5);
    for (const locale of LOCALES) {
      const stages = HUNTING_STAGES_I18N[locale];
      assert.equal(stages.length, 5, `${locale} stage count`);
      stages.forEach((stage, idx) => {
        assert.ok(stage.phase.trim() && stage.timeframe.trim() && stage.goal.trim());
        assert.equal(
          stage.checklist.length,
          SCHOLARSHIP_HUNTING_PLAYBOOK[idx].checklist.length,
          `${locale} stage ${idx + 1} checklist length`,
        );
        for (const item of stage.checklist) assert.ok(item.trim().length > 0);
      });
    }
  });

  it("keeps the English stages identical to the core playbook", () => {
    HUNTING_STAGES_I18N.en.forEach((stage, idx) => {
      const core = SCHOLARSHIP_HUNTING_PLAYBOOK[idx];
      assert.equal(stage.phase, core.phase);
      assert.equal(stage.goal, core.goal);
      assert.deepEqual(stage.checklist, core.checklist);
    });
  });

  it("bundles all 16 verified offline full-UI languages with 100% key, placeholder, and 5-stage roadmap parity", async () => {
    const expectedLangs = [
      "vi", "en", "fr", "de", "es", "ja", "ko", "zh-CN",
      "zh-TW", "pt", "it", "ru", "ar", "th", "id", "nl",
    ];
    assert.deepEqual([...ALL_PACK_CODES].sort(), [...expectedLangs].sort());
    for (const code of expectedLangs) {
      const pack = await loadLanguagePack(code);
      assert.ok(pack.dict["nav.tuition"].trim().length > 0, `lazy loader failed for ${code}`);
      assert.equal(pack.huntingStages.length, 5, `lazy loader stages failed for ${code}`);
    }

    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const extraPacks: Record<string, typeof TRANSLATIONS.en> = {
      de, es, ja, ko, "zh-CN": zhCN,
      "zh-TW": zhTW, th, pt, it: itDict, ru, nl, ar, id,
    };
    const coreCheckKeys: TKey[] = [
      "nav.tuition",
      "guide.title",
      "profile.budgetGroupCurr",
      "hub.title",
      "tier.eligibleBadge",
      "chat.openBtn",
      "catalog.scholCountOne",
      "filter.countryAria",
      "preset.us-cs-pathways.label",
      "gap.title",
      "worklaw.title",
    ];

    for (const [code, pack] of Object.entries(extraPacks)) {
      assert.deepEqual(Object.keys(pack).sort(), enKeys, `key mismatch in offline pack ${code}`);
      for (const key of enKeys) {
        const val = pack[key as TKey];
        assert.equal(typeof val, "string", `${code}.${key} must be string`);
        assert.ok(val.trim().length > 0, `${code}.${key} must be non-empty`);
        assert.deepEqual(
          placeholders(val),
          placeholders(TRANSLATIONS.en[key as TKey]),
          `placeholder mismatch in ${code}.${key}`,
        );
      }
      for (const key of coreCheckKeys) {
        assert.notEqual(pack[key], TRANSLATIONS.en[key], `${code}.${key} must be translated`);
      }
    }

    for (const [code, stages] of Object.entries({
      de: HUNTING_STAGES_DE,
      es: HUNTING_STAGES_ES,
      ja: HUNTING_STAGES_JA,
      ko: HUNTING_STAGES_KO,
      "zh-CN": HUNTING_STAGES_ZH_CN,
      "zh-TW": HUNTING_STAGES_ZH_TW,
      th: HUNTING_STAGES_TH,
      pt: HUNTING_STAGES_PT,
      it: HUNTING_STAGES_IT,
      ru: HUNTING_STAGES_RU,
      nl: HUNTING_STAGES_NL,
      ar: HUNTING_STAGES_AR,
      id: HUNTING_STAGES_ID,
    })) {
      assert.equal(stages.length, 5, `${code} hunting stages count`);
      stages.forEach((stage, idx) => {
        assert.ok(stage.phase.trim() && stage.timeframe.trim() && stage.goal.trim());
        assert.equal(stage.checklist.length, 3, `${code} stage ${idx + 1} checklist`);
      });
    }
  });
});
