import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { DisplayCurrency, HuntingRoadmapStage, RegionCode } from "../core/types";
import {
  HUNTING_STAGES_I18N,
  isLocale,
  isThemeMode,
  translate,
  type Locale,
  type ThemeMode,
  type TKey,
  type TranslateVars,
} from "./i18n-dict";
import {
  EXTRA_LANGUAGE_OVERRIDES,
  getLocalizedRegionName,
  getWorldLanguage,
  isWorldLanguageCode,
} from "./world-languages";

export * from "./i18n-dict";

export const LOCALE_STORAGE_KEY = "tuitionpath_locale";
export const THEME_STORAGE_KEY = "tuitionpath_theme";
export const CURRENCY_STORAGE_KEY = "tuitionpath_currency";
const BUNDLE_STORAGE_PREFIX = "tuitionpath_i18n_v2_";

export function isDisplayCurrency(value: unknown): value is DisplayCurrency {
  return value === "USD" || value === "VND";
}

function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const val = vars[name];
    return val === undefined ? match : String(val);
  });
}

interface DynamicBundle {
  dict: Record<string, string>;
  huntingStages: HuntingRoadmapStage[];
}

interface I18nThemeContextValue {
  /** Base dictionary locale ("en" | "fr" | "vi") */
  locale: Locale;
  setLocale: (next: Locale) => void;
  /** Full BCP-47 / ISO 639-1 language selected from WORLD_LANGUAGES */
  language: string;
  setLanguage: (nextCode: string) => void;
  translating: boolean;
  huntingStages: HuntingRoadmapStage[];
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  currency: DisplayCurrency;
  setCurrency: (next: DisplayCurrency) => void;
  t: (key: TKey, vars?: TranslateVars) => string;
}

const I18nThemeContext = createContext<I18nThemeContextValue | null>(null);

function readStored<T>(key: string, guard: (v: unknown) => v is T, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return guard(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

function writeStored(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable (private mode); preference still applies for this session.
  }
}

function readStoredBundle(lang: string): DynamicBundle | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${BUNDLE_STORAGE_PREFIX}${lang}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DynamicBundle>;
    if (
      parsed &&
      typeof parsed.dict === "object" &&
      parsed.dict !== null &&
      Array.isArray(parsed.huntingStages)
    ) {
      return { dict: parsed.dict, huntingStages: parsed.huntingStages };
    }
    return null;
  } catch {
    return null;
  }
}

export function I18nThemeProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<string>(() =>
    readStored(LOCALE_STORAGE_KEY, isWorldLanguageCode, "vi"),
  );
  const [dynamicBundles, setDynamicBundles] = useState<Record<string, DynamicBundle>>(() => {
    const initialLang = readStored(LOCALE_STORAGE_KEY, isWorldLanguageCode, "vi");
    if (!isLocale(initialLang)) {
      const cached = readStoredBundle(initialLang);
      if (cached) return { [initialLang]: cached };
    }
    return {};
  });
  const [translating, setTranslating] = useState(false);

  const [theme, setThemeState] = useState<ThemeMode>(() =>
    readStored(THEME_STORAGE_KEY, isThemeMode, "light"),
  );
  const [currency, setCurrencyState] = useState<DisplayCurrency>(() =>
    readStored(CURRENCY_STORAGE_KEY, isDisplayCurrency, "VND"),
  );

  const locale: Locale = isLocale(language) ? language : "en";

  useEffect(() => {
    if (typeof document === "undefined") return;
    const meta = getWorldLanguage(language);
    document.documentElement.lang = language;
    document.documentElement.dir = meta.rtl ? "rtl" : "ltr";
    writeStored(LOCALE_STORAGE_KEY, language);
  }, [language]);

  useEffect(() => {
    if (isLocale(language)) {
      setTranslating(false);
      return;
    }
    if (dynamicBundles[language]) {
      setTranslating(false);
      return;
    }

    const local = readStoredBundle(language);
    if (local) {
      setDynamicBundles((prev) => ({ ...prev, [language]: local }));
      setTranslating(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setTranslating(true);

    fetch(`/api/i18n/${encodeURIComponent(language)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as {
          dict?: Record<string, string>;
          huntingStages?: HuntingRoadmapStage[];
        };
      })
      .then((data) => {
        if (cancelled || !data.dict) return;
        const bundle: DynamicBundle = {
          dict: data.dict,
          huntingStages: Array.isArray(data.huntingStages)
            ? data.huntingStages
            : HUNTING_STAGES_I18N.en,
        };
        setDynamicBundles((prev) => ({ ...prev, [language]: bundle }));
        writeStored(`${BUNDLE_STORAGE_PREFIX}${language}`, JSON.stringify(bundle));
      })
      .catch(() => {
        // Keep graceful English + core override fallback if offline.
      })
      .finally(() => {
        if (!cancelled) setTranslating(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [language, dynamicBundles]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    writeStored(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    writeStored(CURRENCY_STORAGE_KEY, currency);
  }, [currency]);

  const setLanguage = useCallback((nextCode: string) => {
    if (isWorldLanguageCode(nextCode)) {
      setLanguageState(nextCode);
    }
  }, []);

  const setLocale = useCallback((next: Locale) => setLanguageState(next), []);
  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === "dark" ? "light" : "dark")),
    [],
  );
  const setCurrency = useCallback((next: DisplayCurrency) => setCurrencyState(next), []);

  const activeDynamic = dynamicBundles[language];

  const t = useCallback(
    (key: TKey, vars?: TranslateVars) => {
      if (isLocale(language)) {
        return translate(language, key, vars);
      }
      if (key.startsWith("region.")) {
        const region = key.slice("region.".length) as RegionCode;
        const enFallback = translate("en", key, vars);
        return getLocalizedRegionName(language, region, enFallback);
      }
      const dynVal = activeDynamic?.dict[key];
      if (dynVal) {
        return interpolate(dynVal, vars);
      }
      const override = EXTRA_LANGUAGE_OVERRIDES[language]?.[key];
      if (override) {
        return interpolate(override, vars);
      }
      return translate("en", key, vars);
    },
    [language, activeDynamic],
  );

  const huntingStages = useMemo<HuntingRoadmapStage[]>(() => {
    if (isLocale(language)) return HUNTING_STAGES_I18N[language];
    return activeDynamic?.huntingStages ?? HUNTING_STAGES_I18N.en;
  }, [language, activeDynamic]);

  const value = useMemo<I18nThemeContextValue>(
    () => ({
      locale,
      setLocale,
      language,
      setLanguage,
      translating,
      huntingStages,
      theme,
      setTheme,
      toggleTheme,
      currency,
      setCurrency,
      t,
    }),
    [
      locale,
      setLocale,
      language,
      setLanguage,
      translating,
      huntingStages,
      theme,
      setTheme,
      toggleTheme,
      currency,
      setCurrency,
      t,
    ],
  );

  return <I18nThemeContext.Provider value={value}>{children}</I18nThemeContext.Provider>;
}

export function useI18nTheme(): I18nThemeContextValue {
  const ctx = useContext(I18nThemeContext);
  if (!ctx) {
    throw new Error("useI18nTheme must be used inside <I18nThemeProvider>.");
  }
  return ctx;
}
