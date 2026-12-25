import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  AidItem,
  DisplayCurrency,
  HuntingRoadmapStage,
  InstitutionScholarship,
  StudentPreset,
} from "../core/types";
import {
  HUNTING_STAGES_I18N,
  PRESET_COPY_I18N,
  TRANSLATIONS,
  isLocale,
  isThemeMode,
  type Dictionary,
  type Locale,
  type PresetCopy,
  type ThemeMode,
  type TKey,
  type TranslateVars,
} from "./i18n-dict";
import { getWorldLanguage, isWorldLanguageCode } from "./world-languages";

export * from "./i18n-dict";

export const LOCALE_STORAGE_KEY = "uniatlas_locale";
export const THEME_STORAGE_KEY = "uniatlas_theme";
export const CURRENCY_STORAGE_KEY = "uniatlas_currency";

export interface LanguagePack {
  dict: Dictionary;
  huntingStages: HuntingRoadmapStage[];
}

/**
 * Eagerly bundled core languages (vi, en, fr).
 * The other 13 verified offline languages are code-split into tiny lazy Vite chunks
 * and loaded on-demand (still 100% local/offline, zero external API or 429 failures),
 * cutting the initial JS bundle by >60%.
 */
const loadedPacks = new Map<string, LanguagePack>([
  ["vi", { dict: TRANSLATIONS.vi, huntingStages: HUNTING_STAGES_I18N.vi }],
  ["en", { dict: TRANSLATIONS.en, huntingStages: HUNTING_STAGES_I18N.en }],
  ["fr", { dict: TRANSLATIONS.fr, huntingStages: HUNTING_STAGES_I18N.fr }],
]);

const PACK_LOADERS: Record<string, () => Promise<LanguagePack>> = {
  de: async () => {
    const m = await import("./i18n-pack-de-es");
    return { dict: m.de, huntingStages: m.HUNTING_STAGES_DE };
  },
  es: async () => {
    const m = await import("./i18n-pack-de-es");
    return { dict: m.es, huntingStages: m.HUNTING_STAGES_ES };
  },
  ja: async () => {
    const m = await import("./i18n-pack-cjk");
    return { dict: m.ja, huntingStages: m.HUNTING_STAGES_JA };
  },
  ko: async () => {
    const m = await import("./i18n-pack-cjk");
    return { dict: m.ko, huntingStages: m.HUNTING_STAGES_KO };
  },
  "zh-CN": async () => {
    const m = await import("./i18n-pack-cjk");
    return { dict: m.zhCN, huntingStages: m.HUNTING_STAGES_ZH_CN };
  },
  "zh-TW": async () => {
    const m = await import("./i18n-pack-zh-tw-th");
    return { dict: m.zhTW, huntingStages: m.HUNTING_STAGES_ZH_TW };
  },
  th: async () => {
    const m = await import("./i18n-pack-zh-tw-th");
    return { dict: m.th, huntingStages: m.HUNTING_STAGES_TH };
  },
  pt: async () => {
    const m = await import("./i18n-pack-pt-it");
    return { dict: m.pt, huntingStages: m.HUNTING_STAGES_PT };
  },
  it: async () => {
    const m = await import("./i18n-pack-pt-it");
    return { dict: m.it, huntingStages: m.HUNTING_STAGES_IT };
  },
  ru: async () => {
    const m = await import("./i18n-pack-ru-nl");
    return { dict: m.ru, huntingStages: m.HUNTING_STAGES_RU };
  },
  nl: async () => {
    const m = await import("./i18n-pack-ru-nl");
    return { dict: m.nl, huntingStages: m.HUNTING_STAGES_NL };
  },
  ar: async () => {
    const m = await import("./i18n-pack-ar-id");
    return { dict: m.ar, huntingStages: m.HUNTING_STAGES_AR };
  },
  id: async () => {
    const m = await import("./i18n-pack-ar-id");
    return { dict: m.id, huntingStages: m.HUNTING_STAGES_ID };
  },
};

export const ALL_PACK_CODES = [
  "vi", "en", "fr", "de", "es", "ja", "ko", "zh-CN",
  "zh-TW", "pt", "it", "ru", "ar", "th", "id", "nl",
] as const;

export async function loadLanguagePack(code: string): Promise<LanguagePack> {
  const cached = loadedPacks.get(code);
  if (cached) return cached;
  const loader = PACK_LOADERS[code];
  if (!loader) {
    return loadedPacks.get("en")!;
  }
  const pack = await loader();
  loadedPacks.set(code, pack);
  return pack;
}

/**
 * Natural Vietnamese copy for Vietnam domestic scholarships so `src/core/scholarships.ts`
 * stays 100% clean English canonically (zero Vietnamese text leaking into non-VN languages),
 * while Vietnamese users see authentic Vietnamese labels and tips when language === "vi".
 */
const VI_SCHOLARSHIP_COPY: Record<string, LocalizedScholarshipCopy> = {
  "vn-kkht-top": {
    name: "Học bổng Khuyến khích học tập (KKHT Loại A/Xuất sắc)",
    deadlineWindow: "Xét cuối mỗi học kỳ (SV đang học)",
    coverageSummary:
      "Chỉ xét sau khi đã hoàn thành học kỳ tại trường công lập: 100% học phí kỳ (Xuất sắc) hoặc 50–70% (Giỏi/Khá).",
    huntingTips: [
      "Không cấp trước khi nhập học — phải giữ GPA học kỳ >= 3.6/4.0 và điểm rèn luyện >= 80–90 ở trường công.",
      "Đừng dồn quá nhiều môn đại cương khó cùng 1 kỳ; xen kẽ môn để bảo vệ mức xét học bổng liên tục.",
    ],
  },
  "vn-corporate-stem": {
    name: "Học bổng Doanh nghiệp STEM (VNG / Samsung / Bosch / Odon Vallet)",
    deadlineWindow: "Tháng 8–10 hàng năm (qua Phòng CTSV)",
    coverageSummary:
      "~20–25 triệu VNĐ/năm (~$900 USD) + cơ hội thực tập / mentor kỹ sư (xét cho SV đang học).",
    huntingTips: [
      "Thắng giải Hackathon / ICPC / NCKH sinh viên sẽ giúp hồ sơ vượt xa sinh viên chỉ có GPA cao.",
      "Theo dõi fanpage Phòng Công tác Sinh viên và Đoàn trường đầu mỗi học kỳ vì nhiều suất hết hạn rất nhanh.",
    ],
  },
  "fpt-nguyen-van-dao-100": {
    name: "Học bổng Nguyễn Văn Đạo — 100% Toàn khóa (ĐH FPT)",
    deadlineWindow: "Xét tuyển / Hội đồng Nhân tài: Tháng 3–6 hàng năm",
    coverageSummary:
      "Miễn 100% học phí 9 kỳ chuyên ngành (xét thẳng giải HSG Quốc gia/Olympic hoặc qua Hội đồng Tìm kiếm Nhân tài Kỷ nguyên số). Không bắt buộc IELTS 6.5 (IELTS 6.0 chỉ để miễn tiếng Anh dự bị).",
    huntingTips: [
      "Cấp thẳng cho giải Nhất/Nhì/Ba HSG Quốc gia hoặc đội tuyển Olympic quốc tế; hoặc nộp hồ sơ dự án + video + phỏng vấn Hội đồng.",
      "Nên có IELTS >= 6.0 để được miễn 1–6 mức Tiếng Anh dự bị (~9,17–13,1tr/mức).",
    ],
  },
  "fpt-nguyen-van-dao-50": {
    name: "Học bổng Nguyễn Văn Đạo — 50% Toàn khóa (ĐH FPT)",
    deadlineWindow: "Tháng 3–6 hàng năm",
    coverageSummary:
      "Giảm 50% học phí chuyên ngành toàn khóa (cả TP.HCM, HN và Đà Nẵng), xét theo học bạ Top đầu + hồ sơ năng lực/phỏng vấn.",
    huntingTips: [
      "Chuẩn bị bảng điểm THPT Top đầu, hồ sơ năng lực và video giới thiệu bản thân/dự án cho vòng xét Hội đồng.",
      "Cân nhắc cơ sở Đà Nẵng/Cần Thơ (đã giảm sẵn 30% học phí vùng) để tối ưu tổng chi phí.",
    ],
  },
  "vinuni-president-100": {
    name: "VinUni Merit Scholarship — 100% (Chủ tịch / Toàn phần)",
    deadlineWindow: "Early Admission: Tháng 11–12 | Regular: Tháng 1–3",
    coverageSummary: "100% học phí thực nộp (tương đương ~530 triệu VNĐ/năm sau hỗ trợ 35%).",
    huntingTips: [
      "Nộp đợt Early Admission để được ưu tiên phỏng vấn vòng đầu với quỹ học bổng lớn nhất.",
      "Thể hiện rõ bộ tiêu chí AACC của VinUni: Academic, Aspiration, Creativity, Commitment trong bài luận cá nhân.",
    ],
  },
  "vinuni-merit-75": {
    name: "VinUni Talent Merit — 75% Học phí",
    deadlineWindow: "Early / Regular (Tháng 11–4)",
    coverageSummary: "Giảm 75% học phí thực nộp (đã tính trên nền hỗ trợ 35% từ Vingroup).",
    huntingTips: [
      "Có thể nộp kèm hồ sơ Hỗ trợ tài chính (Need-based) để nâng tổng mức miễn giảm lên 85–100% nếu gia đình cần.",
      "Chuẩn bị kỹ phần phỏng vấn phản biện bằng tiếng Anh về một vấn đề xã hội tại Việt Nam.",
    ],
  },
  "rmit-vn-vc-100": {
    name: "RMIT Vietnam Vice-Chancellor’s Scholars (100%)",
    deadlineWindow: "Tháng 5–7 (sau khi có Thư mời nhập học)",
    coverageSummary:
      "Học bổng danh giá nhất của RMIT VN cho tân sinh viên: 100% học phí chương trình Cử nhân (cần Thư mời nhập học, hồ sơ lãnh đạo, thư giới thiệu & phỏng vấn).",
    huntingTips: [
      "Phải có Thư mời nhập học (Letter of Offer) từ RMIT trước khi nộp hồ sơ học bổng.",
      "Chuẩn bị video giới thiệu, thư giới thiệu giáo viên và bằng chứng tác động cộng đồng cụ thể.",
    ],
  },
  "rmit-vn-current-academic": {
    name: "RMIT Vietnam Academic Achievement (SV đang học — 50% phần còn lại)",
    deadlineWindow: "Xét theo đợt cho SV RMIT đã hoàn thành >= 96 credit points",
    coverageSummary:
      "CHỈ dành cho sinh viên đang học tại RMIT VN đã hoàn thành tối thiểu 96 credit points với GPA >= 3.4/4.0: giảm 25%–50% học phí các môn còn lại.",
    huntingTips: [
      "Tân sinh viên chưa thể nhận suất này ngay năm 1 — cần hoàn thành ít nhất 8 môn (96 credit points) tại RMIT trước.",
      "Xếp hạng cạnh tranh thuần theo GPA tích lũy và số tín chỉ đã hoàn thành.",
    ],
  },
  "fulbright-vn-merit-60": {
    name: "Fulbright Vietnam Merit Scholarship (Dean / Provost 60%–80%)",
    deadlineWindow: "Priority Cycle: Tháng 11–12 | Spring: Tháng 3–4",
    coverageSummary:
      "Học bổng thành tích (President 100%, Provost 80%, Dean 60%, 10%–50%) xét toàn diện qua bài luận, hoạt động và phỏng vấn — không yêu cầu chứng minh khó khăn tài chính.",
    huntingTips: [
      "Thể hiện rõ 3 giá trị Fulbright tìm kiếm: Intellectual Curiosity, Pioneering Spirit và Care for Others.",
      "Nộp hồ sơ học bổng song song với hồ sơ tuyển sinh ở vòng Priority để cạnh tranh ngân sách cao nhất.",
    ],
  },
  "fulbright-vn-need-80": {
    name: "Fulbright Vietnam Need-Based Financial Aid — Hỗ trợ tài chính",
    deadlineWindow: "Priority Cycle: Tháng 11–12 | Spring: Tháng 3–4",
    coverageSummary:
      "Hỗ trợ 10%–100% học phí (và KTX với hộ khó khăn) dựa hoàn toàn trên hồ sơ chứng minh thu nhập gia đình.",
    huntingTips: [
      "Bắt buộc kê khai minh bạch thu nhập, tài sản và người phụ thuộc của gia đình — không dành cho hồ sơ không có nhu cầu tài chính.",
      "Nộp Priority Cycle để hội đồng có đủ thời gian thẩm định hồ sơ tài chính.",
    ],
  },
  "ueh-admission-merit": {
    name: "Học bổng Tuyển sinh Xuất sắc UEH",
    deadlineWindow: "Tự động theo điểm trúng tuyển (Tháng 8)",
    coverageSummary: "Giảm 50%–100% học phí năm đầu/2 năm đầu cho top thí sinh điểm cao.",
    huntingTips: [
      "Sau khi hết học bổng tuyển sinh, tiếp tục giữ GPA để nối tiếp sang học bổng KKHT của UEH từng học kỳ.",
    ],
  },
};

const VI_AID_ITEM_COPY: Record<string, { name: string; notes: string }> = {
  "vn3-kkht": {
    name: "Học bổng KKHT (Loại A/Giỏi)",
    notes: "Xét theo GPA & điểm rèn luyện mỗi học kỳ.",
  },
  "vn3-corp": {
    name: "Học bổng Doanh nghiệp STEM (VNG/Samsung)",
    notes: "Ưu tiên sinh viên có giải Hackathon hoặc nghiên cứu khoa học.",
  },
  "vn3-ta": {
    name: "Trợ giảng / Chấm bài DSA",
    notes: "Làm ngay tại trường, không tốn chi phí đi lại.",
  },
  "vn3-tutor": {
    name: "Gia sư Toán / Lập trình",
    notes: "Linh hoạt buổi tối.",
  },
  "vn3-intern": {
    name: "Thực tập sinh Part-time AI/Web",
    notes: "Thu nhập tốt và tăng sức mạnh CV.",
  },
};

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

export interface LocalizedScholarshipCopy {
  name: string;
  coverageSummary: string;
  deadlineWindow: string;
  universityOrOrg?: string;
  bondNote?: string;
  huntingTips: string[];
}

interface I18nThemeContextValue {
  /** Base dictionary locale ("en" | "fr" | "vi") */
  locale: Locale;
  setLocale: (next: Locale) => void;
  /** Verified offline language selected from WORLD_LANGUAGES */
  language: string;
  setLanguage: (nextCode: string) => void;
  translating: boolean;
  huntingStages: HuntingRoadmapStage[];
  localizeScholarship: (s: InstitutionScholarship) => InstitutionScholarship;
  localizeAidItem: (item: AidItem) => AidItem;
  localizePreset: (preset: StudentPreset) => PresetCopy;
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
  const [language, setLanguageState] = useState<string>(() =>
    readStored(LOCALE_STORAGE_KEY, isWorldLanguageCode, "vi"),
  );
  const [activePack, setActivePack] = useState<LanguagePack>(
    () => loadedPacks.get(readStored(LOCALE_STORAGE_KEY, isWorldLanguageCode, "vi")) ?? loadedPacks.get("en")!,
  );
  const [translating, setTranslating] = useState<boolean>(
    () => !loadedPacks.has(readStored(LOCALE_STORAGE_KEY, isWorldLanguageCode, "vi")),
  );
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
    const cached = loadedPacks.get(language);
    if (cached) {
      setActivePack(cached);
      setTranslating(false);
      return;
    }
    let cancelled = false;
    setTranslating(true);
    loadLanguagePack(language)
      .then((pack) => {
        if (!cancelled) {
          setActivePack(pack);
          setTranslating(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActivePack(loadedPacks.get("en")!);
          setTranslating(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [language]);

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

  const t = useCallback(
    (key: TKey, vars?: TranslateVars) => {
      return interpolate(activePack.dict[key] ?? TRANSLATIONS.en[key], vars);
    },
    [activePack],
  );

  const huntingStages = useMemo<HuntingRoadmapStage[]>(() => {
    return activePack.huntingStages;
  }, [activePack]);

  const localizeScholarship = useCallback(
    (s: InstitutionScholarship): InstitutionScholarship => {
      if (language !== "vi") return s;
      const tr = VI_SCHOLARSHIP_COPY[s.id];
      if (!tr) return s;
      return {
        ...s,
        name: tr.name || s.name,
        coverageSummary: tr.coverageSummary || s.coverageSummary,
        deadlineWindow: tr.deadlineWindow || s.deadlineWindow,
        universityOrOrg: tr.universityOrOrg || s.universityOrOrg,
        bondNote: tr.bondNote || s.bondNote,
        huntingTips:
          Array.isArray(tr.huntingTips) && tr.huntingTips.length > 0
            ? tr.huntingTips
            : s.huntingTips,
      };
    },
    [language],
  );

  const localizeAidItem = useCallback(
    (item: AidItem): AidItem => {
      if (language !== "vi") return item;
      const tr = VI_AID_ITEM_COPY[item.id];
      if (!tr) return item;
      return {
        ...item,
        name: tr.name,
        notes: tr.notes,
      };
    },
    [language],
  );

  const localizePreset = useCallback(
    (preset: StudentPreset): PresetCopy => {
      const labelKey = `preset.${preset.id}.label` as TKey;
      const taglineKey = `preset.${preset.id}.tagline` as TKey;
      if (Object.prototype.hasOwnProperty.call(TRANSLATIONS.en, labelKey)) {
        return {
          label: t(labelKey),
          tagline: t(taglineKey),
        };
      }
      const byLocale = PRESET_COPY_I18N[locale]?.[preset.id];
      if (byLocale) return byLocale;
      const fallbackEn = PRESET_COPY_I18N.en[preset.id];
      if (fallbackEn) return fallbackEn;
      return { label: preset.label, tagline: preset.tagline };
    },
    [locale, t],
  );

  const value = useMemo<I18nThemeContextValue>(
    () => ({
      locale,
      setLocale,
      language,
      setLanguage,
      translating,
      huntingStages,
      localizeScholarship,
      localizeAidItem,
      localizePreset,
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
      localizeScholarship,
      localizeAidItem,
      localizePreset,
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
