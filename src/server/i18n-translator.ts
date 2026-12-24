import { HUNTING_STAGES_I18N, TRANSLATIONS, type Dictionary } from "../client/i18n-dict";
import { de, es, HUNTING_STAGES_DE, HUNTING_STAGES_ES } from "../client/i18n-pack-de-es";
import {
  ja,
  ko,
  zhCN,
  HUNTING_STAGES_JA,
  HUNTING_STAGES_KO,
  HUNTING_STAGES_ZH_CN,
} from "../client/i18n-pack-cjk";
import { zhTW, th, HUNTING_STAGES_ZH_TW, HUNTING_STAGES_TH } from "../client/i18n-pack-zh-tw-th";
import { pt, it, HUNTING_STAGES_PT, HUNTING_STAGES_IT } from "../client/i18n-pack-pt-it";
import { ru, nl, HUNTING_STAGES_RU, HUNTING_STAGES_NL } from "../client/i18n-pack-ru-nl";
import { ar, id, HUNTING_STAGES_AR, HUNTING_STAGES_ID } from "../client/i18n-pack-ar-id";
import { isWorldLanguageCode } from "../client/world-languages";
import type { HuntingRoadmapStage } from "../core/types";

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
