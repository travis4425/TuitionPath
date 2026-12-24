import { USD_TO_VND_RATE, type DisplayCurrency } from "../core/types";

const usdExact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const compactCache = new Map<string, Intl.NumberFormat>();
const integerCache = new Map<string, Intl.NumberFormat>();

function getCompactFormatter(lang: string): Intl.NumberFormat {
  let fmt = compactCache.get(lang);
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat(lang, {
        notation: "compact",
        compactDisplay: "short",
        maximumFractionDigits: 1,
      });
    } catch {
      fmt = new Intl.NumberFormat("en-US", {
        notation: "compact",
        compactDisplay: "short",
        maximumFractionDigits: 1,
      });
    }
    compactCache.set(lang, fmt);
  }
  return fmt;
}

function getIntegerFormatter(lang: string): Intl.NumberFormat {
  let fmt = integerCache.get(lang);
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 });
    } catch {
      fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
    }
    integerCache.set(lang, fmt);
  }
  return fmt;
}

export function formatMoney(
  usdValue: number,
  currency: DisplayCurrency,
  lang: string = "vi",
): string {
  const safe = Number.isFinite(usdValue) ? usdValue : 0;
  if (currency === "USD") {
    return usdExact.format(safe);
  }
  const vnd = safe * USD_TO_VND_RATE;
  const abs = Math.abs(vnd);
  const sign = vnd < 0 ? "-" : "";

  if (lang === "vi") {
    if (abs >= 1_000_000_000) {
      return `${sign}${(abs / 1_000_000_000).toFixed(2)} tỷ ₫`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${Math.round(abs / 1_000_000).toLocaleString("vi-VN")} tr ₫`;
    }
    return `${sign}${Math.round(abs).toLocaleString("vi-VN")} ₫`;
  }

  if (abs >= 1_000_000) {
    return `${getCompactFormatter(lang).format(Math.round(vnd))} ₫`;
  }
  return `${getIntegerFormatter(lang).format(Math.round(vnd))} ₫`;
}

export function formatMoneyCompact(
  usdValue: number,
  currency: DisplayCurrency,
  lang: string = "vi",
): string {
  const safe = Number.isFinite(usdValue) ? usdValue : 0;
  if (currency === "USD") {
    const abs = Math.abs(safe);
    const sign = safe < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) {
      const k = abs / 1_000;
      return `${sign}$${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}k`;
    }
    return `${sign}$${Math.round(abs)}`;
  }
  return formatMoney(safe, "VND", lang);
}
