import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { DisplayCurrency } from "../core/types";
import {
  isLocale,
  isThemeMode,
  translate,
  type Locale,
  type ThemeMode,
  type TKey,
  type TranslateVars,
} from "./i18n-dict";

export * from "./i18n-dict";

export const LOCALE_STORAGE_KEY = "tuitionpath_locale";
export const THEME_STORAGE_KEY = "tuitionpath_theme";
export const CURRENCY_STORAGE_KEY = "tuitionpath_currency";

export function isDisplayCurrency(value: unknown): value is DisplayCurrency {
  return value === "USD" || value === "VND";
}

interface I18nThemeContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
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

export function I18nThemeProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() =>
    readStored(LOCALE_STORAGE_KEY, isLocale, "en"),
  );
  const [theme, setThemeState] = useState<ThemeMode>(() =>
    readStored(THEME_STORAGE_KEY, isThemeMode, "light"),
  );
  const [currency, setCurrencyState] = useState<DisplayCurrency>(() =>
    readStored(CURRENCY_STORAGE_KEY, isDisplayCurrency, "VND"),
  );

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = locale;
    writeStored(LOCALE_STORAGE_KEY, locale);
  }, [locale]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    writeStored(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    writeStored(CURRENCY_STORAGE_KEY, currency);
  }, [currency]);

  const setLocale = useCallback((next: Locale) => setLocaleState(next), []);
  const setTheme = useCallback((next: ThemeMode) => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === "dark" ? "light" : "dark")),
    [],
  );
  const setCurrency = useCallback((next: DisplayCurrency) => setCurrencyState(next), []);
  const t = useCallback(
    (key: TKey, vars?: TranslateVars) => translate(locale, key, vars),
    [locale],
  );

  const value = useMemo<I18nThemeContextValue>(
    () => ({ locale, setLocale, theme, setTheme, toggleTheme, currency, setCurrency, t }),
    [locale, setLocale, theme, setTheme, toggleTheme, currency, setCurrency, t],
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
