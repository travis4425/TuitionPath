import fs from "node:fs";
import path from "node:path";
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
import { EXTRA_LANGUAGE_OVERRIDES, isWorldLanguageCode } from "../client/world-languages";
import { INSTITUTION_SCHOLARSHIPS } from "../core/scholarships";
import type { HuntingRoadmapStage } from "../core/types";

export interface TranslatedScholarshipCopy {
  name: string;
  coverageSummary: string;
  deadlineWindow: string;
  universityOrOrg?: string;
  bondNote?: string;
  huntingTips: string[];
}

export interface TranslatedBundle {
  lang: string;
  dict: Record<string, string>;
  huntingStages: HuntingRoadmapStage[];
  scholarships?: Record<string, TranslatedScholarshipCopy>;
  cached: boolean;
  /** True when upstream translation failed or rate-limited (never written to cache). */
  partial?: boolean;
}

const STATIC_DICTIONARIES: Record<string, Dictionary> = {
  en: TRANSLATIONS.en,
  fr: TRANSLATIONS.fr,
  vi: TRANSLATIONS.vi,
  de,
  es,
  ja,
  ko,
  "zh-CN": zhCN,
};

const STATIC_STAGES: Record<string, HuntingRoadmapStage[]> = {
  en: HUNTING_STAGES_I18N.en,
  fr: HUNTING_STAGES_I18N.fr,
  vi: HUNTING_STAGES_I18N.vi,
  de: HUNTING_STAGES_DE,
  es: HUNTING_STAGES_ES,
  ja: HUNTING_STAGES_JA,
  ko: HUNTING_STAGES_KO,
  "zh-CN": HUNTING_STAGES_ZH_CN,
};

const CACHE_VERSION = 6;
const NO_TRANSLATE_KEYS = new Set<string>(["action.markdown", "action.csv"]);
const memoryCache = new Map<string, TranslatedBundle>();
const inflight = new Map<string, Promise<TranslatedBundle>>();

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, idx: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  async function run() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => run());
  await Promise.all(workers);
  return results;
}

interface ProtectedString {
  masked: string;
  tokens: string[];
}

function protectPlaceholders(text: string): ProtectedString {
  const tokens: string[] = [];
  const masked = text.replace(/\{(\w+)\}|\bUniAtlas\b/g, (match) => {
    const idx = tokens.length;
    tokens.push(match);
    return `XVAR${idx}X`;
  });
  return { masked, tokens };
}

function restorePlaceholders(translated: string, tokens: string[], fallback: string): string {
  let out = translated;
  for (let i = 0; i < tokens.length; i++) {
    const re = new RegExp(`XVAR\\s*${i}\\s*X`, "gi");
    if (!re.test(out)) {
      return fallback;
    }
    out = out.replace(re, tokens[i]);
  }
  return out.trim() || fallback;
}

async function translateBatchViaGtx(
  texts: string[],
  targetLang: string,
  sourceLang: "en" | "auto" = "en",
  attempt: number = 0,
): Promise<string[]> {
  if (texts.length === 0) return [];

  const safeLines = texts.map((s) => s.replace(/\r?\n/g, " ").trim() || " ");
  const joined = safeLines.join("\n");
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joined)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; UniAtlas/1.0)",
      },
    });
    if (!res.ok) {
      // On 429 rate-limit, fail fast instead of burning 15+ seconds retrying a blocked IP.
      if (res.status >= 500 && attempt < 1) {
        await new Promise((r) => setTimeout(r, 350));
        return translateBatchViaGtx(texts, targetLang, sourceLang, attempt + 1);
      }
      throw new Error(`Translation upstream HTTP ${res.status}`);
    }
    const payload = (await res.json()) as unknown;
    if (!Array.isArray(payload) || !Array.isArray(payload[0])) {
      throw new Error("Unexpected translation response format");
    }
    const combined = (payload[0] as unknown[])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
      .join("");
    const split = combined.split("\n");
    if (split.length !== texts.length) {
      if (texts.length <= 1) return [combined.trim() || texts[0]];
      const mid = Math.ceil(texts.length / 2);
      const left = await translateBatchViaGtx(texts.slice(0, mid), targetLang, sourceLang);
      const right = await translateBatchViaGtx(texts.slice(mid), targetLang, sourceLang);
      return [...left, ...right];
    }
    return split;
  } finally {
    clearTimeout(timer);
  }
}

function buildChunks<T>(items: T[], maxChars: number, getText: (item: T) => string): T[][] {
  const chunks: T[][] = [];
  let current: T[] = [];
  let chars = 0;
  for (const item of items) {
    const len = getText(item).length + 2;
    if (current.length > 0 && (chars + len > maxChars || current.length >= 25)) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(item);
    chars += len;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

function readDiskCache(
  cacheFile: string,
  expectedKeys: string[],
  requireScholarships: boolean,
): TranslatedBundle | null {
  try {
    if (!fs.existsSync(cacheFile)) return null;
    const raw = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as {
      version?: number;
      lang?: string;
      partial?: boolean;
      dict?: Record<string, string>;
      huntingStages?: HuntingRoadmapStage[];
      scholarships?: Record<string, TranslatedScholarshipCopy>;
    };
    if (
      raw.version !== CACHE_VERSION ||
      raw.partial ||
      !raw.dict ||
      !Array.isArray(raw.huntingStages) ||
      raw.huntingStages.length !== HUNTING_STAGES_I18N.en.length
    ) {
      return null;
    }
    for (const k of expectedKeys) {
      if (typeof raw.dict[k] !== "string" || !raw.dict[k].trim()) return null;
    }
    if (requireScholarships) {
      if (!raw.scholarships) return null;
      for (const s of INSTITUTION_SCHOLARSHIPS) {
        if (!raw.scholarships[s.id]) return null;
      }
    }
    return {
      lang: raw.lang ?? "",
      dict: raw.dict,
      huntingStages: raw.huntingStages,
      scholarships: raw.scholarships,
      cached: true,
    };
  } catch {
    return null;
  }
}

function writeDiskCache(cacheFile: string, bundle: TranslatedBundle): void {
  if (bundle.partial) return;
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(
      cacheFile,
      JSON.stringify(
        {
          version: CACHE_VERSION,
          lang: bundle.lang,
          dict: bundle.dict,
          huntingStages: bundle.huntingStages,
          scholarships: bundle.scholarships,
        },
        null,
        2,
      ),
      "utf8",
    );
  } catch {
    // Non-fatal: in-memory cache still holds the bundle.
  }
}

async function translateAllScholarships(
  targetLang: string,
): Promise<{ map: Record<string, TranslatedScholarshipCopy>; failed: boolean }> {
  interface ScholEntry {
    id: string;
    field: "name" | "coverageSummary" | "deadlineWindow" | "universityOrOrg" | "bondNote" | "tip";
    tipIdx?: number;
    source: string;
  }

  const entries: ScholEntry[] = [];
  for (const s of INSTITUTION_SCHOLARSHIPS) {
    entries.push({ id: s.id, field: "name", source: s.name });
    entries.push({ id: s.id, field: "coverageSummary", source: s.coverageSummary });
    entries.push({ id: s.id, field: "deadlineWindow", source: s.deadlineWindow });
    if (s.universityOrOrg) {
      entries.push({ id: s.id, field: "universityOrOrg", source: s.universityOrOrg });
    }
    if (s.bondNote) {
      entries.push({ id: s.id, field: "bondNote", source: s.bondNote });
    }
    s.huntingTips.forEach((tip, tipIdx) => {
      entries.push({ id: s.id, field: "tip", tipIdx, source: tip });
    });
  }

  let failed = false;
  const chunks = buildChunks(entries, 1400, (e) => e.source);
  const results = await mapWithConcurrency(chunks, 2, async (chunk) => {
    if (failed) return null;
    try {
      return await translateBatchViaGtx(
        chunk.map((c) => c.source),
        targetLang,
        "en",
      );
    } catch {
      failed = true;
      return null;
    }
  });

  const map: Record<string, TranslatedScholarshipCopy> = {};
  for (const s of INSTITUTION_SCHOLARSHIPS) {
    map[s.id] = {
      name: s.name,
      coverageSummary: s.coverageSummary,
      deadlineWindow: s.deadlineWindow,
      universityOrOrg: s.universityOrOrg,
      bondNote: s.bondNote,
      huntingTips: [...s.huntingTips],
    };
  }

  chunks.forEach((chunk, cIdx) => {
    const outputs = results[cIdx];
    if (!outputs) return;
    chunk.forEach((entry, i) => {
      const translated = (outputs[i] ?? entry.source).trim() || entry.source;
      const target = map[entry.id];
      if (!target) return;
      if (entry.field === "tip" && entry.tipIdx !== undefined) {
        target.huntingTips[entry.tipIdx] = translated;
      } else if (entry.field !== "tip") {
        target[entry.field] = translated;
      }
    });
  });

  return { map, failed };
}

export async function getOrTranslateBundle(
  lang: string,
  dataDir: string,
  includeScholarships: boolean = false,
): Promise<TranslatedBundle> {
  if (!isWorldLanguageCode(lang)) {
    throw new Error(`Unsupported language code: ${lang}`);
  }

  // Native 100%-offline path for all 8 bundled full languages (vi, en, fr, de, es, ja, ko, zh-CN).
  if (STATIC_DICTIONARIES[lang] && !includeScholarships) {
    return {
      lang,
      dict: STATIC_DICTIONARIES[lang],
      huntingStages: STATIC_STAGES[lang] ?? HUNTING_STAGES_I18N.en,
      cached: true,
    };
  }

  const cacheKey = `${lang}:${includeScholarships ? "full" : "ui"}`;
  const mem =
    memoryCache.get(cacheKey) ?? (includeScholarships ? undefined : memoryCache.get(`${lang}:full`));
  if (mem) return mem;

  const enDict = TRANSLATIONS.en;
  const allKeys = Object.keys(enDict) as (keyof Dictionary)[];
  const safeFile = path.join(dataDir, "i18n-cache", `${lang.replace(/[^a-zA-Z0-9-]/g, "")}.json`);
  const disk = readDiskCache(safeFile, allKeys, includeScholarships);
  if (disk) {
    memoryCache.set(cacheKey, disk);
    return disk;
  }

  const pending = inflight.get(cacheKey);
  if (pending) return pending;

  const work = (async (): Promise<TranslatedBundle> => {
    let finalDict: Record<string, string>;
    let finalStages: HuntingRoadmapStage[];
    let anyFailed = false;

    if (STATIC_DICTIONARIES[lang]) {
      finalDict = STATIC_DICTIONARIES[lang];
      finalStages = STATIC_STAGES[lang] ?? HUNTING_STAGES_I18N.en;
    } else {
      const overrides = EXTRA_LANGUAGE_OVERRIDES[lang] ?? {};
      const dictItems: { key: keyof Dictionary; source: string; protected: ProtectedString }[] = [];

      for (const key of allKeys) {
        if (NO_TRANSLATE_KEYS.has(key)) continue;
        if (overrides[key]) continue;
        const src = enDict[key];
        dictItems.push({ key, source: src, protected: protectPlaceholders(src) });
      }

      const stageStrings: {
        stageIdx: number;
        field: "phase" | "timeframe" | "goal" | "checklist";
        itemIdx?: number;
        source: string;
      }[] = [];
      HUNTING_STAGES_I18N.en.forEach((stage, sIdx) => {
        stageStrings.push({ stageIdx: sIdx, field: "phase", source: stage.phase });
        stageStrings.push({ stageIdx: sIdx, field: "timeframe", source: stage.timeframe });
        stageStrings.push({ stageIdx: sIdx, field: "goal", source: stage.goal });
        stage.checklist.forEach((item, cIdx) => {
          stageStrings.push({ stageIdx: sIdx, field: "checklist", itemIdx: cIdx, source: item });
        });
      });

      const dictChunks = buildChunks(dictItems, 1400, (it) => it.protected.masked);
      const stageChunks = buildChunks(stageStrings, 1400, (it) => it.source);

      const dictResults = await mapWithConcurrency(dictChunks, 2, async (chunk) => {
        if (anyFailed) return null;
        try {
          return await translateBatchViaGtx(
            chunk.map((c) => c.protected.masked),
            lang,
            "en",
          );
        } catch {
          anyFailed = true;
          return null;
        }
      });

      const stageResults = await mapWithConcurrency(stageChunks, 2, async (chunk) => {
        if (anyFailed) return null;
        try {
          return await translateBatchViaGtx(
            chunk.map((c) => c.source),
            lang,
            "en",
          );
        } catch {
          anyFailed = true;
          return null;
        }
      });

      // Only include genuinely translated keys + curated overrides! Never write English fallback
      // strings into partial dicts, so the client's Intl.DisplayNames country names stay intact.
      const translatedDict: Record<string, string> = anyFailed
        ? { ...overrides }
        : { ...enDict, ...overrides };

      dictChunks.forEach((chunk, cIdx) => {
        const outputs = dictResults[cIdx];
        if (!outputs) return;
        chunk.forEach((item, i) => {
          const rawOut = outputs[i];
          if (!rawOut) return;
          translatedDict[item.key] = restorePlaceholders(rawOut, item.protected.tokens, item.source);
        });
      });

      finalDict = translatedDict;
      finalStages = HUNTING_STAGES_I18N.en.map((s) => ({
        phase: s.phase,
        timeframe: s.timeframe,
        goal: s.goal,
        checklist: [...s.checklist],
      }));
      stageChunks.forEach((chunk, cIdx) => {
        const outputs = stageResults[cIdx];
        if (!outputs) return;
        chunk.forEach((entry, i) => {
          const text = (outputs[i] ?? entry.source).trim() || entry.source;
          const targetStage = finalStages[entry.stageIdx];
          if (entry.field === "checklist" && entry.itemIdx !== undefined) {
            targetStage.checklist[entry.itemIdx] = text;
          } else if (entry.field !== "checklist") {
            targetStage[entry.field] = text;
          }
        });
      });
    }

    let scholarships: Record<string, TranslatedScholarshipCopy> | undefined;
    if (includeScholarships && !anyFailed) {
      const scholRes = await translateAllScholarships(lang);
      if (scholRes.failed) {
        anyFailed = true;
      } else {
        scholarships = scholRes.map;
      }
    }

    const bundle: TranslatedBundle = {
      lang,
      dict: finalDict,
      huntingStages: finalStages,
      scholarships,
      cached: false,
      partial: anyFailed || undefined,
    };

    // Never poison memoryCache or disk cache when upstream returned 429 or failed!
    if (!anyFailed) {
      memoryCache.set(cacheKey, bundle);
      writeDiskCache(safeFile, bundle);
    }
    return bundle;
  })();

  inflight.set(cacheKey, work);
  try {
    return await work;
  } finally {
    inflight.delete(cacheKey);
  }
}
