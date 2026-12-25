import type { CashflowAlert, DisplayCurrency } from "../core/types";
import { formatMoney } from "./format";
import type { TKey } from "./i18n";

export function formatLocalizedAlert(
  alert: CashflowAlert,
  currency: DisplayCurrency,
  language: string,
  t: (key: TKey, vars?: Record<string, string | number>) => string,
): string {
  if (!alert.params) return alert.message;
  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(alert.params)) {
    if (k.endsWith("Usd")) {
      vars[k.slice(0, -3)] = formatMoney(Number(v), currency, language);
    } else {
      vars[k] = v;
    }
  }
  return t(`alertMsg.${alert.code}` as TKey, vars);
}
