import { useEffect, useMemo, useRef, useState } from "react";
import { useI18nTheme } from "../i18n";
import { getWorldLanguage, WORLD_LANGUAGES } from "../world-languages";

export function LanguagePicker() {
  const { language, setLanguage, translating, t } = useI18nTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = getWorldLanguage(language);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();

    const onMouseDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WORLD_LANGUAGES;
    return WORLD_LANGUAGES.filter(
      (lang) =>
        lang.nativeName.toLowerCase().includes(q) ||
        lang.englishName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div className="lang-picker" ref={containerRef}>
      <button
        type="button"
        className="lang-picker-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("header.languageAria")}
        title={`${current.nativeName} (${current.englishName})`}
        onClick={() => setOpen((v) => !v)}
      >
        <svg
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
        <span className="lang-picker-current">
          {translating ? `${current.nativeName}…` : current.nativeName}
        </span>
        <span className="lang-picker-caret" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div className="lang-picker-popover" role="dialog" aria-label={t("header.languageAria")}>
          <div className="lang-picker-search-wrap">
            <input
              ref={inputRef}
              type="search"
              className="lang-picker-search"
              placeholder={t("lang.searchPlaceholder", { n: WORLD_LANGUAGES.length })}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="lang-picker-list" role="listbox" aria-label={t("header.languageAria")}>
            {filtered.map((lang) => {
              const selected = lang.code === language;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`lang-picker-option ${selected ? "active" : ""}`}
                  onClick={() => {
                    setLanguage(lang.code);
                    setOpen(false);
                    setQuery("");
                  }}
                >
                  <span className="lang-opt-main">
                    <span className="lang-opt-native">{lang.nativeName}</span>
                    <span className="lang-opt-en">{lang.englishName}</span>
                  </span>
                  <span className="lang-opt-meta">
                    {lang.fullUi && <span className="lang-opt-full">100%</span>}
                    <span className="lang-opt-code mono">{lang.code.toUpperCase()}</span>
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="lang-picker-empty">{t("lang.empty")}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
