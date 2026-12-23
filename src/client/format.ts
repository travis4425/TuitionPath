import { USD_TO_VND_RATE, type DisplayCurrency } from "../core/types";

const usdExact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatMoney(usdValue: number, currency: DisplayCurrency): string {
  const safe = Number.isFinite(usdValue) ? usdValue : 0;
  if (currency === "USD") {
    return usdExact.format(safe);
  }
  const vnd = safe * USD_TO_VND_RATE;
  const abs = Math.abs(vnd);
  const sign = vnd < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)} tỷ ₫`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${Math.round(abs / 1_000_000).toLocaleString("vi-VN")} tr ₫`;
  }
  return `${sign}${Math.round(abs).toLocaleString("vi-VN")} ₫`;
}

export function formatMoneyCompact(usdValue: number, currency: DisplayCurrency): string {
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
  return formatMoney(safe, "VND");
}
