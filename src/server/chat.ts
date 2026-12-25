import { VERIFIED_INSTITUTIONS } from "../core/institutions";
import {
  evaluateScholarshipReadiness,
  getScholarshipContinent,
  getScholarshipCountry,
  getScholarshipsForInstitution,
  INSTITUTION_SCHOLARSHIPS,
} from "../core/scholarships";
import {
  REGION_TO_CONTINENT,
  USD_TO_VND_RATE,
  type ChatAction,
  type ContinentCode,
  type DisplayCurrency,
  type InstitutionBenchmark,
  type InstitutionScholarship,
  type MajorField,
  type RegionCode,
  type ScholarshipMatchResult,
  type StudentHunterProfile,
  type StudentProfile,
} from "../core/types";
import {
  CHAT_PHRASES,
  fmtTemplate,
  getServerRegionName,
  resolveReplyLang,
  type ReplyLang,
} from "./chat-i18n";

export type { ChatAction };

const VERIFIED_INSTITUTION_ID_SET = new Set(VERIFIED_INSTITUTIONS.map((i) => i.id));

export type ChatQuickIntent =
  | "europe_cs_budget"
  | "why_red"
  | "compare_selected"
  | "full_ride_profile";

export interface ChatRequestPayload {
  message: string;
  intent?: ChatQuickIntent;
  language?: string;
  currency?: DisplayCurrency;
  profile?: Partial<StudentProfile>;
  hunter?: Partial<StudentHunterProfile>;
  selectedInstitutionIds?: string[];
}

export interface ChatCitation {
  label: string;
  url: string;
}

export interface ChatResponsePayload {
  reply: string;
  citations: ChatCitation[];
  actions: ChatAction[];
}

function sanitizeActions(actions: ChatAction[]): ChatAction[] {
  const out: ChatAction[] = [];
  for (const a of actions) {
    if (out.length >= 3) break;
    if (a.type === "compare_schools") {
      const validIds = Array.from(
        new Set(a.schoolIds.filter((id) => VERIFIED_INSTITUTION_ID_SET.has(id))),
      ).slice(0, 5);
      if (validIds.length === 0) continue;
      out.push({ ...a, schoolIds: validIds });
    } else {
      out.push(a);
    }
  }
  return out;
}

const COUNTRY_KEYWORDS: Array<{ code: RegionCode; patterns: string[] }> = [
  { code: "VN", patterns: ["vietnam", "việt nam", "viet nam", "hà nội", "tp.hcm", "đà nẵng"] },
  { code: "US", patterns: ["united states", "usa", "america", "nước mỹ", "tại mỹ", "du học mỹ", "ở mỹ", "états-unis", "etats-unis"] },
  { code: "CA", patterns: ["canada", "canadian"] },
  { code: "AU", patterns: ["australia", "nước úc", "tại úc", "du học úc", "ở úc", "australie"] },
  { code: "NZ", patterns: ["new zealand", "nouvelle-zélande"] },
  { code: "UK", patterns: ["united kingdom", "britain", "england", "london", "nước anh", "tại anh", "du học anh", "vương quốc anh", "royaume-uni"] },
  { code: "DE", patterns: ["germany", "german", "nước đức", "tại đức", "du học đức", "ở đức", "allemagne", "munich", "berlin"] },
  { code: "FI", patterns: ["finland", "finnish", "phần lan", "finlande", "helsinki", "aalto"] },
  { code: "NL", patterns: ["netherlands", "holland", "dutch", "hà lan", "pays-bas", "delft", "amsterdam"] },
  { code: "NO", patterns: ["norway", "norwegian", "na uy", "norvège", "norvege", "oslo", "ntnu"] },
  { code: "EE", patterns: ["estonia", "estonian", "estonie", "tartu", "tallinn", "taltech"] },
  { code: "FR", patterns: ["france", "french", "nước pháp", "tại pháp", "du học pháp", "ở pháp", "paris"] },
  { code: "CH", patterns: ["switzerland", "swiss", "thụy sĩ", "thụy sỹ", "suisse", "zurich", "epfl"] },
  { code: "SE", patterns: ["sweden", "swedish", "thụy điển", "suède", "suede", "stockholm", "uppsala"] },
  { code: "DK", patterns: ["denmark", "danish", "đan mạch", "danemark", "copenhagen"] },
  { code: "BE", patterns: ["belgium", "belgian", "nước bỉ", "tại bỉ", "du học bỉ", "belgique", "leuven", "ghent"] },
  { code: "AT", patterns: ["austria", "austrian", "nước áo", "tại áo", "du học áo", "autriche", "vienna"] },
  { code: "IT", patterns: ["italy", "italian", "nước ý", "tại ý", "du học ý", "italie", "milan", "rome", "bologna"] },
  { code: "ES", patterns: ["spain", "spanish", "tây ban nha", "espagne", "madrid", "barcelona"] },
  { code: "PL", patterns: ["poland", "polish", "ba lan", "pologne", "warsaw", "krakow"] },
  { code: "HU", patterns: ["hungary", "hungarian", "hungarie", "budapest", "stipendium"] },
  { code: "IE", patterns: ["ireland", "irish", "irlande", "dublin", "trinity"] },
  { code: "SG", patterns: ["singapore", "singapour", "nus", "ntu"] },
  { code: "JP", patterns: ["japan", "japanese", "nhật bản", "nhật", "japon", "tokyo", "kyoto", "mext"] },
  { code: "KR", patterns: ["south korea", "korea", "korean", "hàn quốc", "corée", "coree", "seoul", "kaist"] },
  { code: "CN", patterns: ["china", "chinese", "trung quốc", "chine", "tsinghua", "peking", "fudan"] },
  { code: "HK", patterns: ["hong kong", "hồng kông", "hku", "hkust", "cuhk"] },
  { code: "TW", patterns: ["taiwan", "đài loan", "taïwan", "taipei"] },
  { code: "IN", patterns: ["india", "ấn độ", "inde", "iit"] },
  { code: "AE", patterns: ["uae", "dubai", "abu dhabi", "tiểu vương quốc"] },
  { code: "TR", patterns: ["turkey", "türkiye", "turkiye", "thổ nhĩ kỳ", "turquie"] },
  { code: "SA", patterns: ["saudi", "ả rập", "kaust"] },
  { code: "ZA", patterns: ["south africa", "nam phi", "afrique du sud"] },
  { code: "BR", patterns: ["brazil", "brasil", "brésil"] },
  { code: "MX", patterns: ["mexico", "mê-hi-cô", "mexique"] },
];

const CONTINENT_KEYWORDS: Array<{ code: ContinentCode; patterns: string[] }> = [
  {
    code: "EUROPE",
    patterns: [
      "europe", "european", "châu âu", "âu châu", "européen", "europa", "europä",
      "أوروبا", "أوروبي", "eropa", "欧州", "ヨーロッパ", "유럽", "欧洲", "歐洲",
      "европ", "ยุโรป",
    ],
  },
  {
    code: "ASIA",
    patterns: [
      "asia", "asian", "châu á", "asie", "asien", "ásia", "آسيا", "アジア",
      "아시아", "亚洲", "亞洲", "ази", "เอเชีย",
    ],
  },
  {
    code: "NORTH_AMERICA",
    patterns: [
      "north america", "bắc mỹ", "amérique du nord", "nordamerika", "américa del norte",
      "américa do norte", "nord america", "أمريكا الشمالية", "amerika utara",
      "北米", "북미", "北美", "северн", "อเมริกาเหนือ",
    ],
  },
  {
    code: "OCEANIA",
    patterns: [
      "oceania", "châu đại dương", "châu úc", "océanie", "ozeanien", "oceanía",
      "أوقيانوسيا", "oseania", "オセアニア", "오세아니아", "大洋洲", "океани", "โอเชียเนีย",
    ],
  },
  {
    code: "MIDDLE_EAST_AFRICA",
    patterns: [
      "middle east", "africa", "trung đông", "châu phi", "moyen-orient", "afrique",
      "naher osten", "afrika", "medio oriente", "áfrica", "الشرق الأوسط", "أفريقيا",
      "timur tengah", "中東", "アフリカ", "중동", "아프리카", "中东", "非洲", "中東",
      "ближн", "африк", "ตะวันออกกลาง", "แอฟริกา",
    ],
  },
  {
    code: "SOUTH_AMERICA",
    patterns: [
      "south america", "latin america", "nam mỹ", "amérique du sud", "südamerika",
      "américa del sur", "américa do sul", "sud america", "أمريكا الجنوبية",
      "amerika selatan", "南米", "남미", "南美", "южн", "อเมริกาใต้",
    ],
  },
];

const MAJOR_KEYWORDS: Array<{ field: MajorField; patterns: string[] }> = [
  {
    field: "cs_ai",
    patterns: [
      "computer science",
      "khoa học máy tính",
      "cntt",
      "công nghệ thông tin",
      "trí tuệ nhân tạo",
      "artificial intelligence",
      "software",
      "phần mềm",
      "data science",
      "informatique",
      "informatik",
      "informática",
      "informatica",
      "computação",
      "computacao",
      "علوم الحاسوب",
      "حاسوب",
      "ilmu komputer",
      "komputer",
      "コンピュータ",
      "情報科学",
      "컴퓨터공학",
      "컴퓨터",
      "计算机",
      "資訊科學",
      "資訊工程",
      "информатик",
      "компьютер",
      "คอมพิวเตอร์",
      "machine learning",
      " cs ",
      " ai ",
    ],
  },
  {
    field: "engineering",
    patterns: [
      "engineering",
      "kỹ thuật",
      "cơ khí",
      "điện tử",
      "robotics",
      "robot",
      "ingénierie",
      "ingenieur",
      "ingeniería",
      "engenharia",
      "ingegneria",
      "هندسة",
      "teknik",
      "工学",
      "공학",
      "工程",
      "инженер",
      "วิศวกรรม",
      "bách khoa",
      "civil",
      "aerospace",
    ],
  },
  {
    field: "business_finance",
    patterns: [
      "business",
      "kinh doanh",
      "kinh tế",
      "finance",
      "tài chính",
      "economics",
      "mba",
      "commerce",
      "gestion",
      "quản trị",
      "marketing",
      "accounting",
      "wirtschaft",
      "negocios",
      "negócios",
      "economia",
      "أعمال",
      "مالية",
      "bisnis",
      "経営",
      "経済",
      "경영",
      "경제",
      "商科",
      "金融",
      "бизнес",
      "экономик",
      "บริหารธุรกิจ",
    ],
  },
  {
    field: "medicine_health",
    patterns: [
      "medicine",
      "medical",
      "y khoa",
      "y dược",
      "bác sĩ",
      "health",
      "biomed",
      "pharma",
      "médecine",
      "medizin",
      "medicina",
      "طب",
      "kedokteran",
      "医学",
      "의학",
      "医学",
      "醫學",
      "медицин",
      "แพทย",
      "nursing",
      "life sciences",
    ],
  },
  {
    field: "natural_sciences",
    patterns: [
      "natural science",
      "khoa học tự nhiên",
      "physics",
      "vật lý",
      "chemistry",
      "hóa học",
      "math",
      "toán học",
      "biology",
      "sinh học",
      "sciences naturelles",
      "naturwissenschaft",
      "ciencias naturales",
      "علوم طبيعية",
      "自然科学",
      "자연과학",
      "自然科學",
      "естествен",
      "วิทยาศาสตร์",
    ],
  },
  {
    field: "design_architecture",
    patterns: [
      "design",
      "thiết kế",
      "architecture",
      "kiến trúc",
      "graphic",
      "urban",
      "industrial design",
      "fashion",
      "architektur",
      "arquitectura",
      "architettura",
      "تصميم",
      "عمارة",
      "デザイン",
      "建築",
      "디자인",
      "건축",
      "设计",
      "設計",
      "дизайн",
      "архитектур",
      "ออกแบบ",
      "สถาปัตยกรรม",
    ],
  },
  {
    field: "law_policy",
    patterns: [
      "law",
      "luật",
      "policy",
      "chính sách",
      "international relations",
      "quan hệ quốc tế",
      "droit",
      "political",
      "chính trị",
      "recht",
      "derecho",
      "direito",
      "giurisprudenza",
      "قانون",
      "hukum",
      "法学",
      "법학",
      "法律",
      "право",
      "นิติศาสตร์",
    ],
  },
  {
    field: "humanities_media",
    patterns: [
      "humanities",
      "nhân văn",
      "social science",
      "xã hội",
      "journalism",
      "báo chí",
      "communication",
      "truyền thông",
      "psychology",
      "tâm lý",
      "media",
      "geisteswissenschaft",
      "humanidades",
      "إنسانيات",
      "人文",
      "인문",
      "гуманитар",
      "มนุษยศาสตร์",
    ],
  },
];

function resolveLang(raw?: string): ReplyLang {
  return resolveReplyLang(raw);
}

function fmtMoney(usd: number, currency: DisplayCurrency, lang: ReplyLang): string {
  const safe = Number.isFinite(usd) ? Math.max(0, usd) : 0;
  if (currency === "USD") {
    return `$${Math.round(safe).toLocaleString("en-US")}`;
  }
  const vnd = safe * USD_TO_VND_RATE;
  if (lang === "vi") {
    if (vnd >= 1_000_000_000) return `${(vnd / 1_000_000_000).toFixed(2)} tỷ ₫`;
    if (vnd >= 1_000_000) return `${Math.round(vnd / 1_000_000).toLocaleString("vi-VN")} tr ₫`;
    return `${Math.round(vnd).toLocaleString("vi-VN")} ₫`;
  }
  if (vnd >= 1_000_000_000) return `${(vnd / 1_000_000_000).toFixed(2)}B ₫`;
  if (vnd >= 1_000_000) return `${Math.round(vnd / 1_000_000)}M ₫`;
  return `${Math.round(vnd).toLocaleString("en-US")} ₫`;
}

function parseMaxAnnualBudgetUsd(text: string): number | null {
  const lower = text.toLowerCase();

  // Check VND billions ("1 tỷ", "0.5 tỷ", "1,2 ty")
  const tyMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:tỷ|ty)\b/);
  if (tyMatch) {
    const val = Number(tyMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0) return Math.round((val * 1_000_000_000) / USD_TO_VND_RATE);
  }

  // Check VND millions ("300tr", "300 tr", "300 triệu", "300m vnd", "300 million vnd")
  const trMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr\b|m\s*vnd|million\s*vnd)/);
  if (trMatch) {
    const val = Number(trMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0) return Math.round((val * 1_000_000) / USD_TO_VND_RATE);
  }

  // Check CJK ten-thousand USD/EUR units ("1万ドル", "1万美元", "1 萬美元", "1만 달러")
  const wanMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:万|萬|만)\s*(?:ドル|美元|美金|달러|usd|\$|€|ユーロ|欧元|歐元)?/);
  if (wanMatch) {
    const val = Number(wanMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0 && val <= 50) return Math.round(val * 10_000);
  }

  // Check USD/EUR k ("$15k", "15k usd", "15k$", "€10k", "10k€")
  const kMatch = lower.match(/(?:[$€]\s*(\d+(?:[.,]\d+)?)\s*k(?![a-z]))|(\d+(?:[.,]\d+)?)\s*k\s*(?:[$€]|usd|eur)/);
  if (kMatch) {
    const raw = kMatch[1] ?? kMatch[2];
    const val = Number(raw.replace(",", "."));
    if (Number.isFinite(val) && val > 0) return Math.round(val * 1_000);
  }

  // Check USD/EUR plain ("$15,000", "15000 usd", "10 000 $", "10.000 €", "€10,000")
  const usdMatch = lower.match(/(?:[$€]\s*(\d[\d,.\s]*\d))|(?:(\d[\d,.\s]*\d)\s*(?:usd|eur|[$€]))/);
  if (usdMatch) {
    const raw = (usdMatch[1] ?? usdMatch[2]).trim().replace(/\s+/g, "");
    // Handle European dot-thousand separator (e.g. "10.000") vs decimal
    const normalized = /^\d{1,3}(?:\.\d{3})+$/.test(raw) ? raw.replace(/\./g, "") : raw.replace(/,/g, "");
    const val = Number(normalized);
    if (Number.isFinite(val) && val >= 500) return Math.round(val);
  }

  // Tuition-free intent
  if (/(?:tuition[- ]?free|miễn học phí|€0|\$0\s*tuition|gratuit|học phí 0)/.test(lower)) {
    return 1_200;
  }

  return null;
}

function detectCountries(text: string): RegionCode[] {
  const lower = ` ${text.toLowerCase()} `;
  const found: RegionCode[] = [];
  for (const entry of COUNTRY_KEYWORDS) {
    if (entry.patterns.some((p) => lower.includes(p))) {
      found.push(entry.code);
    }
  }
  // Short country tokens with word boundaries (avoid false hits like "us" in "must")
  if (/\b(uk)\b/.test(lower) && !found.includes("UK")) found.push("UK");
  if (/\b(us|u\.s\.a?)\b/.test(lower) && !found.includes("US")) found.push("US");
  if (/\b(vn)\b/.test(lower) && !found.includes("VN")) found.push("VN");
  return found;
}

function detectContinents(text: string): ContinentCode[] {
  const lower = text.toLowerCase();
  const found: ContinentCode[] = [];
  for (const entry of CONTINENT_KEYWORDS) {
    if (entry.patterns.some((p) => lower.includes(p))) {
      found.push(entry.code);
    }
  }
  return found;
}

function detectMajor(text: string): MajorField | null {
  const lower = ` ${text.toLowerCase()} `;
  for (const entry of MAJOR_KEYWORDS) {
    if (entry.patterns.some((p) => lower.includes(p))) {
      return entry.field;
    }
  }
  // Standalone CS / AI tokens even when adjacent to CJK/punctuation (e.g. "のCS大学")
  if (/(?:^|[^a-z])(?:cs|ai)(?:$|[^a-z])/i.test(text)) {
    return "cs_ai";
  }
  return null;
}

function detectInstitutions(text: string): InstitutionBenchmark[] {
  const lower = text.toLowerCase();
  const matched: InstitutionBenchmark[] = [];
  for (const inst of VERIFIED_INSTITUTIONS) {
    const nameL = inst.name.toLowerCase();
    const baseNameL = nameL.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
    const shortL = inst.shortName.toLowerCase();
    const idL = inst.id.toLowerCase();
    // Extract prominent acronyms from name/shortName (e.g. "TUM", "ETH", "EPFL", "KAIST", "HUST", "NUS", "UCL", "NTNU")
    const acronyms = Array.from(
      new Set(
        `${inst.name} ${inst.shortName}`
          .match(/\b[A-Z]{3,7}\b/g) ?? [],
      ),
    ).filter((a) => !["THE", "AND", "FOR", "USD", "VND", "EUR", "NON", "PUBLIC", "STATE"].includes(a));

    const hit =
      lower.includes(nameL) ||
      (baseNameL.length >= 6 && lower.includes(baseNameL)) ||
      (shortL.length >= 4 && lower.includes(shortL)) ||
      (shortL.length >= 2 && new RegExp(`\\b${escapeRegex(shortL)}\\b`, "i").test(lower)) ||
      lower.includes(idL) ||
      acronyms.some((ac) => new RegExp(`\\b${escapeRegex(ac)}\\b`, "i").test(text));
    if (hit) {
      matched.push(inst);
    }
  }
  return matched;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function addCitation(citations: ChatCitation[], seen: Set<string>, label: string, url: string): void {
  if (!url || !url.startsWith("https://") || seen.has(url) || citations.length >= 6) return;
  seen.add(url);
  citations.push({ label, url });
}

function normalizeHunter(raw?: Partial<StudentHunterProfile>): StudentHunterProfile {
  return {
    gpaScale4: typeof raw?.gpaScale4 === "number" && Number.isFinite(raw.gpaScale4) ? raw.gpaScale4 : 3.5,
    ieltsScore: typeof raw?.ieltsScore === "number" && Number.isFinite(raw.ieltsScore) ? raw.ieltsScore : 6.5,
    studentStage: raw?.studentStage === "current" ? "current" : "incoming",
    hasResearchOrOlympiad: Boolean(raw?.hasResearchOrOlympiad),
    hasCommunityLeadership: Boolean(raw?.hasCommunityLeadership),
    needsFinancialAid: Boolean(raw?.needsFinancialAid),
  };
}

function getCriteriaSummary(match: ScholarshipMatchResult): string {
  const miss = match.blockingReasons.length;
  const total =
    match.totalCriteria && match.totalCriteria > 0
      ? match.totalCriteria
      : Math.max(1, miss + match.strengths.length);
  const met = match.metCount !== undefined ? match.metCount : Math.max(0, total - miss);
  return `${met}/${total}`;
}

export function answerStudyAbroadQuestion(payload: ChatRequestPayload): ChatResponsePayload {
  const message = (payload.message ?? "").trim();
  const lang = resolveLang(payload.language);
  const p = CHAT_PHRASES[lang];
  const currency: DisplayCurrency = payload.currency === "USD" ? "USD" : "VND";
  const hunter = normalizeHunter(payload.hunter);
  const selectedIds = Array.isArray(payload.selectedInstitutionIds)
    ? payload.selectedInstitutionIds.filter(
        (id): id is string => typeof id === "string" && VERIFIED_INSTITUTION_ID_SET.has(id),
      )
    : [];

  const citations: ChatCitation[] = [];
  const seenUrls = new Set<string>();
  const lower = message.toLowerCase();

  const countries = detectCountries(message);
  let continents = detectContinents(message);
  let major = detectMajor(message);
  let maxBudgetUsd = parseMaxAnnualBudgetUsd(message);
  const mentionedInsts = detectInstitutions(message);

  const hasWhyCue =
    /(?:tại sao|vì sao|why|pourquoi|لماذا|mengapa|kenapa|理由|なぜ|이유|왜|为什么|為什麼|warum|por qué|por que|perché|почему|waarom|ทำไม)/i.test(
      lower,
    );
  const hasRedOrIneligibleCue =
    /(?:đỏ|\bred\b|rouge|أحمر|الأحمر|merah|赤|빨간|빨강|红|紅|\brot\b|rojo|vermelho|ross[aei]|красн|rood|สีแดง|แดง|không đủ|ineligible|thiếu|\bfail\b|rớt|trượt|blocked|không apply|chưa đủ|inéligible)/i.test(
      lower,
    );
  const isWhyRedQuery =
    payload.intent === "why_red" ||
    (payload.intent === undefined &&
      ((hasWhyCue && hasRedOrIneligibleCue) ||
        /(?:học bổng.*(?:đỏ|không đủ|thiếu)|scholarship.*(?:red|ineligible)|improve.*profile|cải thiện hồ sơ|đủ điều kiện|how to qualify|bourses.*(?:rouge|inéligible))/i.test(
          lower,
        )));

  const isCompareQuery =
    payload.intent === "compare_selected" ||
    (payload.intent === undefined &&
      /(?:so sánh|compare|comparer|versus|\bvs\b|khác nhau|đã chọn|selected|sélection|قارن|اخترتها|bandingkan|比較|選んで|비교|선택한|对比|比较|比較|vergleichen|gewählten|comparar|seleccionadas|selecionadas|confronta|selezionate|сравни|выбранные|vergelijk|geselecteerde|เปรียบเทียบ|เลือกไว้)/i.test(
        lower,
      ));

  const isScholarshipQuery =
    payload.intent === "full_ride_profile" ||
    (payload.intent === undefined &&
      /(?:học bổng|scholarship|bourse|full[- ]?ride|toàn phần|waiver|miễn giảm|merit|need[- ]?based|grant|منح|منحة|beasiswa|奨学金|장학금|奖学金|獎學金|stipendi|beca|bolsa|bors[ae]|стипенди|beurs|beurzen|ทุน)/i.test(
        lower,
      ));

  if (payload.intent === "europe_cs_budget") {
    continents = ["EUROPE"];
    major = "cs_ai";
    maxBudgetUsd = 10_000;
  }

  // 1. WHY SCHOLARSHIPS ARE RED / PROFILE ELIGIBILITY DIAGNOSIS
  if (isWhyRedQuery) {
    const scopeScholarships: InstitutionScholarship[] =
      selectedIds.length > 0
        ? Array.from(
            new Map(
              selectedIds
                .flatMap((id) => {
                  const inst = VERIFIED_INSTITUTIONS.find((i) => i.id === id);
                  return inst ? getScholarshipsForInstitution(inst.id, inst.region) : [];
                })
                .map((s) => [s.id, s]),
            ).values(),
          )
        : INSTITUTION_SCHOLARSHIPS;

    const evaluated = (scopeScholarships.length > 0 ? scopeScholarships : INSTITUTION_SCHOLARSHIPS).map(
      (s) => evaluateScholarshipReadiness(s, hunter),
    );
    const eligible = evaluated.filter((m) => m.eligible);
    const close = evaluated.filter((m) => !m.eligible && m.blockingReasons.length === 1);
    const red = evaluated.filter((m) => !m.eligible && m.blockingReasons.length >= 2);

    // Count most common blockers
    const blockerCounts = {
      gpa: 0,
      ielts: 0,
      stage: 0,
      leadership: 0,
      research: 0,
      need: 0,
    };
    for (const m of evaluated) {
      for (const r of m.blockingReasons) {
        const rl = r.toLowerCase();
        if (rl.startsWith("need gpa")) blockerCounts.gpa += 1;
        else if (rl.startsWith("need ielts")) blockerCounts.ielts += 1;
        else if (rl.includes("enrolled") || rl.includes("incoming")) blockerCounts.stage += 1;
        else if (rl.includes("leadership")) blockerCounts.leadership += 1;
        else if (rl.includes("olympiad")) blockerCounts.research += 1;
        else if (rl.includes("financial need")) blockerCounts.need += 1;
      }
    }

    const lines: string[] = [];
    lines.push(
      fmtTemplate(p.whyRedHead, {
        gpa: hunter.gpaScale4.toFixed(2),
        ielts: hunter.ieltsScore.toFixed(1),
        stage: hunter.studentStage === "current" ? p.current : p.incoming,
      }),
    );
    lines.push(
      fmtTemplate(p.whyRedStats, {
        total: evaluated.length,
        eligible: eligible.length,
        close: close.length,
        red: red.length,
      }),
    );
    lines.push(p.whyRedTopReasons);
    if (blockerCounts.leadership > 0 && !hunter.hasCommunityLeadership) {
      lines.push(fmtTemplate(p.blkLeadership, { n: blockerCounts.leadership }));
    }
    if (blockerCounts.research > 0 && !hunter.hasResearchOrOlympiad) {
      lines.push(fmtTemplate(p.blkResearch, { n: blockerCounts.research }));
    }
    if (blockerCounts.ielts > 0) {
      lines.push(fmtTemplate(p.blkIelts, { ielts: hunter.ieltsScore.toFixed(1), n: blockerCounts.ielts }));
    }
    if (blockerCounts.gpa > 0) {
      lines.push(fmtTemplate(p.blkGpa, { gpa: hunter.gpaScale4.toFixed(2), n: blockerCounts.gpa }));
    }
    if (blockerCounts.need > 0 && !hunter.needsFinancialAid) {
      lines.push(fmtTemplate(p.blkNeed, { n: blockerCounts.need }));
    }
    if (blockerCounts.stage > 0) {
      lines.push(fmtTemplate(p.blkStage, { n: blockerCounts.stage }));
    }

    const topPicks = [...eligible, ...close].slice(0, 3);
    if (topPicks.length > 0) {
      lines.push(p.whyRedClosest);
      for (const m of topPicks) {
        const s = m.scholarship;
        lines.push(
          `• ${s.name} (${getCriteriaSummary(m)} · ${s.tuitionPercentWaiver > 0 ? `${s.tuitionPercentWaiver}%` : fmtMoney(s.annualFixedUsd, currency, lang)})`,
        );
        addCitation(citations, seenUrls, s.name, s.officialUrl);
      }
    }

    const actions: ChatAction[] = [
      { type: "navigate", label: p.actOpenScholarships, page: "scholarships" },
    ];
    if (selectedIds.length > 0) {
      actions.push({
        type: "compare_schools",
        label: p.actCompareInSim,
        schoolIds: selectedIds.slice(0, 5),
        targetPage: "simulator",
      });
    }

    return { reply: lines.join("\n"), citations, actions: sanitizeActions(actions) };
  }

  // 2. COMPARE SELECTED SCHOOLS (or 2+ explicitly mentioned schools)
  if (isCompareQuery) {
    const targetInsts: InstitutionBenchmark[] =
      mentionedInsts.length >= 2
        ? mentionedInsts.slice(0, 5)
        : selectedIds
            .map((id) => VERIFIED_INSTITUTIONS.find((i) => i.id === id))
            .filter((x): x is InstitutionBenchmark => Boolean(x));

    if (targetInsts.length === 0) {
      return {
        reply: fmtTemplate(p.cmpEmpty, { total: VERIFIED_INSTITUTIONS.length }),
        citations,
        actions: sanitizeActions([
          { type: "navigate", label: p.actOpenTuition, page: "tuition" },
        ]),
      };
    }

    const sorted = [...targetInsts].sort((a, b) => a.annualTuitionYears1To2 - b.annualTuitionYears1To2);
    const lines: string[] = [];
    lines.push(fmtTemplate(p.cmpHeader, { n: sorted.length }));

    for (const inst of sorted) {
      const schols = getScholarshipsForInstitution(inst.id, inst.region);
      const maxWaiver = Math.max(0, ...schols.map((s) => s.tuitionPercentWaiver));
      const eligibleCount = schols.filter((s) => evaluateScholarshipReadiness(s, hunter).eligible).length;
      const years = inst.totalDegreeCredits <= 96 ? 3 : 4;
      const tuitionStr = fmtMoney(inst.annualTuitionYears1To2, currency, lang);
      const livingStr = fmtMoney(inst.annualLivingCost, currency, lang);

      lines.push(
        fmtTemplate(p.cmpLine, {
          name: inst.name,
          region: getServerRegionName(lang, inst.region),
          tuition: tuitionStr,
          living: livingStr,
          perYear: p.perYear,
          years,
          yrs: p.yrs,
          scholCount: schols.length,
          scholWord: p.scholarshipsWord,
          upTo: p.upTo,
          maxWaiver,
          eligibleCount,
          eligWord: p.eligible,
        }),
      );
      addCitation(citations, seenUrls, `${inst.shortName} (${inst.sourceLabel})`, inst.officialSourceUrl);
    }

    const cheapest = sorted[0];
    if (sorted.length >= 2) {
      const diff = sorted[sorted.length - 1].annualTuitionYears1To2 - cheapest.annualTuitionYears1To2;
      lines.push(
        fmtTemplate(p.cmpSpread, {
          low: cheapest.shortName,
          high: sorted[sorted.length - 1].shortName,
          diff: fmtMoney(diff, currency, lang),
          perYear: p.perYear,
        }),
      );
    }

    return {
      reply: lines.join("\n"),
      citations,
      actions: sanitizeActions([
        {
          type: "compare_schools",
          label: p.actCompareInSim,
          schoolIds: sorted.slice(0, 5).map((i) => i.id),
          targetPage: "simulator",
        },
        { type: "navigate", label: p.actOpenScholarships, page: "scholarships" },
      ]),
    };
  }

  // 3. SPECIFIC UNIVERSITY DEEP-DIVE (1–3 named schools)
  if (payload.intent === undefined && mentionedInsts.length >= 1 && mentionedInsts.length <= 3) {
    const lines: string[] = [];
    for (const inst of mentionedInsts) {
      const schols = getScholarshipsForInstitution(inst.id, inst.region);
      const tuitionStr = fmtMoney(inst.annualTuitionYears1To2, currency, lang);
      const livingStr = fmtMoney(inst.annualLivingCost, currency, lang);
      const majorList = (inst.majors ?? []).map((m) => p.majors[m]).join(", ");

      lines.push(`**${inst.name}** (${inst.cityOrProvince}, ${getServerRegionName(lang, inst.region)}):`);
      lines.push(
        fmtTemplate(p.deepTuition, {
          tuition: tuitionStr,
          perYear: p.perYear,
          note: inst.localCurrencyNote ? ` (${inst.localCurrencyNote})` : "",
        }),
      );
      lines.push(fmtTemplate(p.deepLiving, { living: livingStr, perYear: p.perYear }));
      if (majorList) lines.push(fmtTemplate(p.deepMajors, { majors: majorList }));
      addCitation(citations, seenUrls, `${inst.shortName} (${inst.sourceLabel})`, inst.officialSourceUrl);

      for (const s of schols.slice(0, 3)) {
        const match = evaluateScholarshipReadiness(s, hunter);
        const status = match.eligible ? p.eligible : getCriteriaSummary(match);
        lines.push(`  – ${s.name}: ${s.coverageSummary} [${status}]`);
        addCitation(citations, seenUrls, s.name, s.officialUrl);
      }
    }
    return {
      reply: lines.join("\n"),
      citations,
      actions: sanitizeActions([
        {
          type: "compare_schools",
          label: fmtTemplate(p.actCompareTop, { n: mentionedInsts.length }),
          schoolIds: mentionedInsts.map((i) => i.id),
          targetPage: "tuition",
        },
        { type: "navigate", label: p.actOpenScholarships, page: "scholarships" },
      ]),
    };
  }

  // 4. SCHOLARSHIP SEARCH (when user asks specifically about scholarships / full-ride)
  if (isScholarshipQuery && maxBudgetUsd === null) {
    const fullRide =
      payload.intent === "full_ride_profile" ||
      /(?:100\s*%|full[- ]?ride|toàn phần|intégrale|complète|التغطية الكاملة|كاملة|penuh|全額|全额|vollstipendi|integrai|integral|полн|volledige|เต็มจำนวน)/i.test(
        lower,
      );
    let matches = INSTITUTION_SCHOLARSHIPS.filter((s) => {
      if (countries.length > 0 && !countries.includes(getScholarshipCountry(s))) return false;
      if (continents.length > 0 && !continents.includes(getScholarshipContinent(s))) return false;
      if (major && s.eligibleMajors && s.eligibleMajors.length > 0 && !s.eligibleMajors.includes(major)) {
        return false;
      }
      if (fullRide && s.tuitionPercentWaiver < 100) return false;
      return true;
    })
      .map((s) => evaluateScholarshipReadiness(s, hunter))
      .sort(
        (a, b) =>
          Number(b.eligible) - Number(a.eligible) ||
          b.scholarship.tuitionPercentWaiver - a.scholarship.tuitionPercentWaiver ||
          b.readinessScore - a.readinessScore,
      );

    if (matches.length === 0) {
      matches = INSTITUTION_SCHOLARSHIPS.map((s) => evaluateScholarshipReadiness(s, hunter))
        .filter((m) => m.eligible)
        .slice(0, 5);
    }

    const top = matches.slice(0, 5);
    const lines: string[] = [];
    lines.push(fmtTemplate(p.scholFound, { total: matches.length, top: top.length }));

    const matchedSchoolIds: string[] = [];
    for (const m of top) {
      const s = m.scholarship;
      const waiver =
        s.tuitionPercentWaiver > 0
          ? `${s.tuitionPercentWaiver}%`
          : fmtMoney(s.annualFixedUsd, currency, lang);
      const extra =
        s.tuitionPercentWaiver > 0 && s.annualFixedUsd > 0
          ? ` + ${fmtMoney(s.annualFixedUsd, currency, lang)}${p.perYear}`
          : "";
      lines.push(
        `• ${s.name} (${getServerRegionName(lang, getScholarshipCountry(s))}) — ${waiver}${extra} · ${p.minGpa} ${s.minGpa4.toFixed(2)}${s.minIelts ? `, IELTS ${s.minIelts.toFixed(1)}` : ""} · [${getCriteriaSummary(m)}]`,
      );
      addCitation(citations, seenUrls, s.name, s.officialUrl);
      for (const instId of s.institutionIds) {
        if (VERIFIED_INSTITUTION_ID_SET.has(instId) && !matchedSchoolIds.includes(instId)) {
          matchedSchoolIds.push(instId);
        }
        if (matchedSchoolIds.length >= 3) break;
      }
    }

    const actions: ChatAction[] = [
      { type: "navigate", label: p.actOpenScholarships, page: "scholarships" },
    ];
    if (matchedSchoolIds.length > 0) {
      actions.push({
        type: "compare_schools",
        label: fmtTemplate(p.actCompareTop, { n: matchedSchoolIds.length }),
        schoolIds: matchedSchoolIds.slice(0, 3),
        targetPage: "tuition",
      });
    }

    return { reply: lines.join("\n"), citations, actions: sanitizeActions(actions) };
  }

  // 5. UNIVERSITY / BUDGET / COUNTRY / CONTINENT / MAJOR RECOMMENDATION
  if (countries.length > 0 || continents.length > 0 || major !== null || maxBudgetUsd !== null) {
    const filtered = VERIFIED_INSTITUTIONS.filter((inst) => {
      if (countries.length > 0 && !countries.includes(inst.region)) return false;
      if (continents.length > 0 && !continents.includes(REGION_TO_CONTINENT[inst.region])) return false;
      if (major && !(inst.majors && inst.majors.includes(major))) return false;
      if (maxBudgetUsd !== null && inst.annualTuitionYears1To2 > maxBudgetUsd) return false;
      return true;
    }).sort((a, b) => a.annualTuitionYears1To2 - b.annualTuitionYears1To2);

    if (filtered.length === 0) {
      const fallback = VERIFIED_INSTITUTIONS.filter((inst) => {
        if (countries.length > 0 && !countries.includes(inst.region)) return false;
        if (continents.length > 0 && !continents.includes(REGION_TO_CONTINENT[inst.region])) return false;
        return true;
      })
        .sort((a, b) => a.annualTuitionYears1To2 - b.annualTuitionYears1To2)
        .slice(0, 4);

      const lines: string[] = [];
      lines.push(
        fmtTemplate(p.recFallback, {
          budget: maxBudgetUsd !== null ? ` (≤ ${fmtMoney(maxBudgetUsd, currency, lang)}${p.perYear})` : "",
        }),
      );
      for (const inst of fallback) {
        lines.push(
          `• ${inst.name} (${getServerRegionName(lang, inst.region)}): ${fmtMoney(inst.annualTuitionYears1To2, currency, lang)}${p.perYear}`,
        );
        addCitation(citations, seenUrls, `${inst.shortName} (${inst.sourceLabel})`, inst.officialSourceUrl);
      }

      const fallbackIds = fallback.slice(0, 3).map((i) => i.id);
      const actions: ChatAction[] = [];
      if (fallbackIds.length > 0) {
        actions.push({
          type: "compare_schools",
          label: fmtTemplate(p.actCompareTop, { n: fallbackIds.length }),
          schoolIds: fallbackIds,
          targetPage: "tuition",
        });
      }
      if (continents[0] || countries[0] || major) {
        actions.push({
          type: "apply_filter",
          label: p.actApplyFilter,
          ...(continents[0] ? { continent: continents[0] } : {}),
          ...(countries[0] ? { region: countries[0] } : {}),
          ...(major ? { major } : {}),
        });
      }
      actions.push({ type: "navigate", label: p.actOpenScholarships, page: "scholarships" });

      return { reply: lines.join("\n"), citations, actions: sanitizeActions(actions) };
    }

    const top = filtered.slice(0, 5);
    const filterSummaryParts: string[] = [];
    if (major) filterSummaryParts.push(p.majors[major]);
    if (countries.length > 0)
      filterSummaryParts.push(countries.map((c) => getServerRegionName(lang, c)).join(", "));
    else if (continents.length > 0)
      filterSummaryParts.push(continents.map((c) => p.continents[c]).join(", "));
    if (maxBudgetUsd !== null)
      filterSummaryParts.push(`≤ ${fmtMoney(maxBudgetUsd, currency, lang)}${p.perYear}`);

    const lines: string[] = [];
    lines.push(
      fmtTemplate(p.recFound, {
        total: filtered.length,
        filters: filterSummaryParts.join(" · "),
        top: top.length,
      }),
    );

    for (const inst of top) {
      const schols = getScholarshipsForInstitution(inst.id, inst.region);
      const maxWaiver = Math.max(0, ...schols.map((s) => s.tuitionPercentWaiver));
      const tuitionStr = fmtMoney(inst.annualTuitionYears1To2, currency, lang);
      const waiverNote =
        maxWaiver > 0
          ? ` · ${schols.length} ${p.scholarshipsWord} (${p.upTo} ${maxWaiver}%)`
          : "";
      lines.push(`• ${inst.name} (${getServerRegionName(lang, inst.region)}): ${tuitionStr}${p.perYear}${waiverNote}`);
      addCitation(citations, seenUrls, `${inst.shortName} (${inst.sourceLabel})`, inst.officialSourceUrl);
    }

    const topCompareIds = top.slice(0, 3).map((i) => i.id);
    const actions: ChatAction[] = [
      {
        type: "compare_schools",
        label: fmtTemplate(p.actCompareTop, { n: topCompareIds.length }),
        schoolIds: topCompareIds,
        targetPage: "tuition",
      },
    ];
    if (continents[0] || countries[0] || major) {
      actions.push({
        type: "apply_filter",
        label: p.actApplyFilter,
        ...(continents[0] ? { continent: continents[0] } : {}),
        ...(countries[0] ? { region: countries[0] } : {}),
        ...(major ? { major } : {}),
      });
    }
    actions.push({ type: "navigate", label: p.actOpenScholarships, page: "scholarships" });

    return { reply: lines.join("\n"), citations, actions: sanitizeActions(actions) };
  }

  // 6. GENERAL OVERVIEW & HELPFUL EXAMPLES
  const uniqueCountries = new Set(VERIFIED_INSTITUTIONS.map((i) => i.region)).size;
  const eligibleCount = INSTITUTION_SCHOLARSHIPS.filter(
    (s) => evaluateScholarshipReadiness(s, hunter).eligible,
  ).length;
  const sampleTop = INSTITUTION_SCHOLARSHIPS.filter(
    (s) => evaluateScholarshipReadiness(s, hunter).eligible,
  )
    .sort((a, b) => b.tuitionPercentWaiver - a.tuitionPercentWaiver)
    .slice(0, 3);
  for (const s of sampleTop) {
    addCitation(citations, seenUrls, s.name, s.officialUrl);
  }

  return {
    reply: [
      fmtTemplate(p.overviewHead, {
        schools: VERIFIED_INSTITUTIONS.length,
        countries: uniqueCountries,
        scholarships: INSTITUTION_SCHOLARSHIPS.length,
      }),
      fmtTemplate(p.overviewEligible, {
        gpa: hunter.gpaScale4.toFixed(2),
        ielts: hunter.ieltsScore.toFixed(1),
        eligible: eligibleCount,
      }),
      p.overviewHint,
    ].join("\n"),
    citations,
    actions: sanitizeActions([
      { type: "navigate", label: p.actOpenTuition, page: "tuition" },
      { type: "navigate", label: p.actOpenScholarships, page: "scholarships" },
    ]),
  };
}
