import { cache } from "react";
import CATALOG from "./fallback-catalog.json";

/**
 * Server-side reads from the Express content API. Responses are cached with
 * the "content" tag; the API calls /api/revalidate when admin saves, so changes
 * appear without a deploy. If the API is unreachable the page still renders
 * with safe fallbacks instead of crashing.
 */
const API = () => (process.env.API_INTERNAL_URL || "http://localhost:4000").replace(/\/$/, "");
export const CONTENT_TAG = "content";
const REVALIDATE_SECONDS = 300;

async function get(path, fallback) {
  try {
    const res = await fetch(`${API()}/api/content${path}`, {
      next: { revalidate: REVALIDATE_SECONDS, tags: [CONTENT_TAG] },
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return Array.isArray(fallback) ? [] : null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body?.data ?? fallback;
  } catch (error) {
    console.warn(`[content] ${path} failed: ${error.message}`);
    return fallback;
  }
}

export const FALLBACK_SETTINGS = {
  brandName: "Scorpion AI",
  tagline: { en: "Your Business. Powered by AI Agents." },
  contactEmail: "",
  contactPhone: "",
  whatsappNumber: "",
  bookingUrl: "",
  location: { en: "" },
  socials: [],
  seo: {
    title: { en: "Scorpion AI — Your Business. Powered by AI Agents." },
    description: { en: "Scorpion AI designs, deploys and manages AI agents, automation workflows and digital business systems." },
  },
  footerNote: { en: "" },
  pricingNote: { en: "" },
  announcement: { en: "" },
  announcementEnabled: false,
  accentColor: "#7c5cff",
};

export const getSettings = cache(async () => ({ ...FALLBACK_SETTINGS, ...(await get("/settings", {})) }));
export const getPage = cache((slug) => get(`/pages/${encodeURIComponent(slug)}`, null));
export const getAgents = cache(() => get("/agents", CATALOG.agents));
export const getAgent = cache((slug) => get(`/agents/${encodeURIComponent(slug)}`, CATALOG.agents.find((item) => item.slug === slug) ?? null));
export const getCollection = cache((collection) => get(`/${collection}`, CATALOG[collection] ?? []));
export const getItem = cache((collection, slug) => get(`/${collection}/${encodeURIComponent(slug)}`, (CATALOG[collection] ?? []).find((item) => item.slug === slug) ?? null));

export const getServices = () => getCollection("services");
export const getPricingPlans = () => getCollection("pricing");
export const getPortfolioItems = () => getCollection("portfolio");
export const getCaseStudies = () => getCollection("case-studies");
export const getTestimonials = () => getCollection("testimonials");
export const getFaqs = () => getCollection("faqs");
export const getPosts = () => getCollection("posts");

/** Which payment methods are switched on: bKash (API keys) and manual Binance (UID in admin Settings). */
const PAYMENTS_OFF = { bkash: false, binanceUid: { enabled: false } };
export async function getPaymentsConfig() {
  try {
    const res = await fetch(`${API()}/api/payments/config`, { next: { revalidate: 300, tags: [CONTENT_TAG] }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ...PAYMENTS_OFF, ...((await res.json())?.data ?? {}) };
  } catch {
    return PAYMENTS_OFF;
  }
}
