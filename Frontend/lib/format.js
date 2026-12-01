/**
 * The public site is English only. Content in the database is stored as
 * `{ en, bn }`; the site always reads the English value.
 * @param {{ en?: string } | string | null | undefined} value
 */
export function t(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return (value.en ?? "").trim();
}

/** @param {{ en?: string[] } | null | undefined} value */
export function tl(value) {
  return Array.isArray(value?.en) ? value.en.filter(Boolean) : [];
}

/** Money is stored as integer minor units ({ amount: 150000, currency: "USD" } = $1,500). */
export function formatMoney(money) {
  const amount = money?.amount ?? 0;
  const currency = money?.currency || "USD";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(0)} ${currency}`;
  }
}

/** USDT is not an ISO currency, so Intl cannot format it: 1250 → "12.50 USDT". */
export function formatUsdt(cents) {
  return `${((cents ?? 0) / 100).toFixed(2)} USDT`;
}

/** Any order amount: BDT/USD via Intl, USDT with two decimals. */
export function formatAmount(money) {
  return money?.currency === "USDT" ? formatUsdt(money.amount) : formatMoney(money);
}

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

/** Splits a plain-text body into headings ("## ") and paragraphs, so editors never paste raw HTML. */
export function bodyBlocks(value) {
  const raw = t(value);
  return raw
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => (block.startsWith("## ") ? { type: "heading", text: block.replace(/^##\s+/, "") } : { type: "paragraph", text: block }));
}

export function readingMinutes(value) {
  const words = t(value).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Only same-site paths and https/mailto/tel links are rendered (content comes from the CMS). */
export function safeHref(href, fallback = "/contact") {
  if (typeof href !== "string" || !href) return fallback;
  if (/^\/(?!\/)/.test(href) || /^https:\/\//i.test(href) || /^(mailto|tel):/i.test(href)) return href;
  return fallback;
}

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
