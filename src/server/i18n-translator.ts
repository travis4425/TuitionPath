import fs from "node:fs";
import path from "node:path";
import { HUNTING_STAGES_I18N, TRANSLATIONS, isLocale, type Dictionary } from "../client/i18n-dict";
import { EXTRA_LANGUAGE_OVERRIDES, isWorldLanguageCode } from "../client/world-languages";
import type { HuntingRoadmapStage } from "../core/types";

export interface TranslatedBundle {
  lang: string;
  dict: Dictionary;
  huntingStages: HuntingRoadmapStage[];
  cached: boolean;
}

const CACHE_VERSION = 2;
const NO_TRANSLATE_KEYS = new Set<string>(["action.markdown", "action.csv"]);
const memoryCache = new Map<string, TranslatedBundle>();
const inflight = new Map<string, Promise<TranslatedBundle>>();

interface ProtectedString {
  masked: string;
  tokens: string[];
}

function protectPlaceholders(text: string): ProtectedString {
  const tokens: string[] = [];
  const masked = text.replace(/\{(\w+)\}/g, (match) => {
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

async function translateBatchViaGtx(texts: string[], targetLang: string): Promise<string[]> {
  if (texts.length === 0) return [];

  // Mask newlines inside any individual string (should be rare) and join with unique line breaks.
  const safeLines = texts.map((s) => s.replace(/\r?\n/g, " "));
  const joined = safeLines.join("\n");
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joined)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; TuitionPath/1.0)",
      },
    });
    if (!res.ok) {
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
      // Fallback: translate in smaller sub-batches if line count shifted.
      if (texts.length <= 1) return [combined.trim() || texts[0]];
      const mid = Math.ceil(texts.length / 2);
      const [left, right] = await Promise.all([
        translateBatchViaGtx(texts.slice(0, mid), targetLang),
        translateBatchViaGtx(texts.slice(mid), targetLang),
      ]);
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
    if (current.length > 0 && (chars + len > maxChars || current.length >= 35)) {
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

function readDiskCache(cacheFile: string, expectedKeys: string[]): TranslatedBundle | null {
  try {
    if (!fs.existsSync(cacheFile)) return null;
    const raw = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as {
      version?: number;
      lang?: string;
      dict?: Record<string, string>;
      huntingStages?: HuntingRoadmapStage[];
    };
    if (
      raw.version !== CACHE_VERSION ||
      !raw.dict ||
      !Array.isArray(raw.huntingStages) ||
      raw.huntingStages.length !== HUNTING_STAGES_I18N.en.length
    ) {
      return null;
    }
    for (const k of expectedKeys) {
      if (typeof raw.dict[k] !== "string" || !raw.dict[k].trim()) return null;
    }
    return {
      lang: raw.lang ?? "",
      dict: raw.dict as Dictionary,
      huntingStages: raw.huntingStages,
      cached: true,
    };
  } catch {
    return null;
  }
}

function writeDiskCache(cacheFile: string, bundle: TranslatedBundle): void {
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

export async function getOrTranslateBundle(
  lang: string,
  dataDir: string,
): Promise<TranslatedBundle> {
  if (!isWorldLanguageCode(lang)) {
    throw new Error(`Unsupported language code: ${lang}`);
  }

  if (isLocale(lang)) {
    return {
      lang,
      dict: TRANSLATIONS[lang],
      huntingStages: HUNTING_STAGES_I18N[lang],
      cached: true,
    };
  }

  const mem = memoryCache.get(lang);
  if (mem) return mem;

  const enDict = TRANSLATIONS.en;
  const allKeys = Object.keys(enDict) as (keyof Dictionary)[];
  const safeFile = path.join(dataDir, "i18n-cache", `${lang.replace(/[^a-zA-Z0-9-]/g, "")}.json`);
  const disk = readDiskCache(safeFile, allKeys);
  if (disk) {
    memoryCache.set(lang, disk);
    return disk;
  }

  const pending = inflight.get(lang);
  if (pending) return pending;

  const work = (async (): Promise<TranslatedBundle> => {
    const overrides = EXTRA_LANGUAGE_OVERRIDES[lang] ?? {};
    const dictItems: { key: keyof Dictionary; source: string; protected: ProtectedString }[] = [];

    for (const key of allKeys) {
      if (key.startsWith("region.")) continue; // Localized natively via Intl.DisplayNames
      if (NO_TRANSLATE_KEYS.has(key)) continue;
      if (overrides[key]) continue;
      const src = enDict[key];
      dictItems.push({ key, source: src, protected: protectPlaceholders(src) });
    }

    // Also flatten the 5 hunting stages so Page 2's roadmap translates completely.
    const stageStrings: { stageIdx: number; field: "phase" | "timeframe" | "goal" | "checklist"; itemIdx?: number; source: string }[] = [];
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

    const [dictResults, stageResults] = await Promise.all([
      Promise.all(
        dictChunks.map((chunk) =>
          translateBatchViaGtx(
            chunk.map((c) => c.protected.masked),
            lang,
          ).catch(() => chunk.map((c) => c.protected.masked)),
        ),
      ),
      Promise.all(
        stageChunks.map((chunk) =>
          translateBatchViaGtx(
            chunk.map((c) => c.source),
            lang,
          ).catch(() => chunk.map((c) => c.source)),
        ),
      ),
    ]);

    const translatedDict: Record<string, string> = { ...enDict, ...overrides };
    dictChunks.forEach((chunk, cIdx) => {
      const outputs = dictResults[cIdx];
      chunk.forEach((item, i) => {
        const rawOut = outputs[i] ?? item.source;
        translatedDict[item.key] = restorePlaceholders(rawOut, item.protected.tokens, item.source);
      });
    });

    const translatedStages: HuntingRoadmapStage[] = HUNTING_STAGES_I18N.en.map((s) => ({
      phase: s.phase,
      timeframe: s.timeframe,
      goal: s.goal,
      checklist: [...s.checklist],
    }));
    stageChunks.forEach((chunk, cIdx) => {
      const outputs = stageResults[cIdx];
      chunk.forEach((entry, i) => {
        const text = (outputs[i] ?? entry.source).trim() || entry.source;
        const targetStage = translatedStages[entry.stageIdx];
        if (entry.field === "checklist" && entry.itemIdx !== undefined) {
          targetStage.checklist[entry.itemIdx] = text;
        } else if (entry.field !== "checklist") {
          targetStage[entry.field] = text;
        }
      });
    });

    const bundle: TranslatedBundle = {
      lang,
      dict: translatedDict as Dictionary,
      huntingStages: translatedStages,
      cached: false,
    };

    memoryCache.set(lang, bundle);
    writeDiskCache(safeFile, bundle);
    return bundle;
  })();

  inflight.set(lang, work);
  try {
    return await work;
  } finally {
    inflight.delete(lang);
  }
}
