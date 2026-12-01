/** English editing on top of bilingual `{ en, bn }` storage: only `en` changes, `bn` is kept. */
export const en = (value) => (typeof value === "string" ? value : (value?.en ?? ""));
export const setEn = (original, text) => ({ en: text, bn: typeof original === "object" && original ? (original.bn ?? "") : "" });
export const enList = (value) => (Array.isArray(value?.en) ? value.en : []);
export const setEnList = (original, list) => ({ en: list, bn: Array.isArray(original?.bn) ? original.bn : [] });

export function formatDate(value, withTime = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", withTime ? { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatMoney(money) {
  const amount = money?.amount ?? 0;
  const currency = money?.currency || "USD";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency}`;
  }
}

/** yyyy-mm-dd for <input type="date"> */
export function toDateInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

export const slugify = (input) =>
  String(input ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
