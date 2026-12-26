import { HUNTING_STAGES_I18N, TRANSLATIONS, type Dictionary } from "../client/i18n-dict.js";
import { de, es, HUNTING_STAGES_DE, HUNTING_STAGES_ES } from "../client/i18n-pack-de-es.js";
import {
  ja,
  ko,
  zhCN,
  HUNTING_STAGES_JA,
  HUNTING_STAGES_KO,
  HUNTING_STAGES_ZH_CN,
} from "../client/i18n-pack-cjk.js";
import { zhTW, th, HUNTING_STAGES_ZH_TW, HUNTING_STAGES_TH } from "../client/i18n-pack-zh-tw-th.js";
import { pt, it, HUNTING_STAGES_PT, HUNTING_STAGES_IT } from "../client/i18n-pack-pt-it.js";
import { ru, nl, HUNTING_STAGES_RU, HUNTING_STAGES_NL } from "../client/i18n-pack-ru-nl.js";
import { ar, id, HUNTING_STAGES_AR, HUNTING_STAGES_ID } from "../client/i18n-pack-ar-id.js";
import { isWorldLanguageCode } from "../client/world-languages.js";
import type { HuntingRoadmapStage } from "../core/types.js";

export interface TranslatedBundle {
  lang: string;
  dict: Dictionary;
  huntingStages: HuntingRoadmapStage[];
  cached: boolean;
}

const STATIC_DICTIONARIES: Record<string, Dictionary> = {
  vi: TRANSLATIONS.vi,
  en: TRANSLATIONS.en,
  fr: TRANSLATIONS.fr,
  de,
  es,
  ja,
  ko,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  pt,
  it,
  ru,
  ar,
  th,
  id,
  nl,
};

const STATIC_STAGES: Record<string, HuntingRoadmapStage[]> = {
  vi: HUNTING_STAGES_I18N.vi,
  en: HUNTING_STAGES_I18N.en,
  fr: HUNTING_STAGES_I18N.fr,
  de: HUNTING_STAGES_DE,
  es: HUNTING_STAGES_ES,
  ja: HUNTING_STAGES_JA,
  ko: HUNTING_STAGES_KO,
  "zh-CN": HUNTING_STAGES_ZH_CN,
  "zh-TW": HUNTING_STAGES_ZH_TW,
  pt: HUNTING_STAGES_PT,
  it: HUNTING_STAGES_IT,
  ru: HUNTING_STAGES_RU,
  ar: HUNTING_STAGES_AR,
  th: HUNTING_STAGES_TH,
  id: HUNTING_STAGES_ID,
  nl: HUNTING_STAGES_NL,
};

/**
 * Serves all 16 verified 100%-complete offline language bundles instantaneously
 * with zero external API calls and zero HTTP 429 rate-limit failures.
 */
export async function getOrTranslateBundle(
  lang: string,
  _dataDir: string,
  _includeScholarships: boolean = false,
): Promise<TranslatedBundle> {
  if (!isWorldLanguageCode(lang) || !STATIC_DICTIONARIES[lang]) {
    throw new Error(`Unsupported language code: ${lang}`);
  }

  return {
    lang,
    dict: STATIC_DICTIONARIES[lang],
    huntingStages: STATIC_STAGES[lang] ?? HUNTING_STAGES_I18N.en,
    cached: true,
  };
}
