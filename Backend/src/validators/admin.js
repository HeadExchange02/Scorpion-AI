import { z } from "zod";
import { SECTION_TYPES } from "../models/index.js";
import { LEAD_STATUSES } from "../models/crm.js";
import { httpsUrl, isoDate, localized, localizedList, money, objectId, safeUrl, seo, slug, status, text } from "./common.js";

const base = { status: status.default("draft"), position: z.coerce.number().int().min(0).max(100000).optional() };
const cta = z.object({ label: localized(80).default({ en: "", bn: "" }), href: safeUrl(500).default("") });

/** Write schemas for the generic catalogue collections. PATCH uses updateSchema() (no defaults). */
export const collectionSchemas = {
  services: z.object({ ...base, slug, title: localized(200), summary: localized(600), body: localized(20000), features: localizedList(), startingPrice: money.optional(), icon: text(60).default(""), imageUrl: httpsUrl().default(""), seo: seo.optional() }),
  pricing: z.object({ ...base, slug, name: localized(120), description: localized(600), price: money, interval: z.enum(["one_time", "month", "year", "custom"]).default("month"), features: localizedList(), highlighted: z.boolean().default(false), ctaLabel: localized(80).optional(), ctaHref: safeUrl(500).default("/contact") }),
  portfolio: z.object({ ...base, slug, title: localized(200), summary: localized(600), body: localized(20000), kind: z.enum(["client", "internal", "demo"]).default("demo"), clientName: text(120).default(""), tags: z.array(text(40)).max(20).default([]), imageUrl: httpsUrl().default(""), projectUrl: httpsUrl().default(""), featured: z.boolean().default(false) }),
  "case-studies": z.object({ ...base, slug, title: localized(200), clientName: text(120).default(""), challenge: localized(4000), solution: localized(4000), results: localizedList(), imageUrl: httpsUrl().default("") }),
  testimonials: z.object({ ...base, quote: localized(1200), author: text(120).min(1), role: localized(120).optional(), company: text(120).default(""), avatarUrl: httpsUrl().default(""), verified: z.boolean().default(false) }),
  faqs: z.object({ ...base, question: localized(300), answer: localized(3000), category: text(60).default("general") }),
  posts: z.object({ ...base, slug, title: localized(200), excerpt: localized(600), body: localized(50000), coverUrl: httpsUrl().default(""), tags: z.array(text(40)).max(20).default([]), authorName: text(120).default("Scorpion AI"), publishedAt: isoDate.optional(), seo: seo.optional() }),
};

export const agentSchema = z.object({
  ...base,
  slug,
  name: text(120).min(1),
  tagline: localized(240),
  description: localized(20000),
  capabilities: localizedList(),
  useCases: localizedList(),
  category: text(60).default("general"),
  icon: text(60).default(""),
  imageUrl: httpsUrl().default(""),
  price: money.optional(),
  priceUsdt: z.coerce.number().int().min(0).max(100_000_000).optional(),
  billing: z.enum(["one_time", "month", "year", "custom"]).default("month"),
  availability: z.enum(["available", "coming_soon", "retired"]).default("coming_soon"),
  runMode: z.enum(["sync", "async"]).default("sync"),
  n8n: z.object({ webhookPath: text(500).default(""), method: z.enum(["POST", "GET"]).default("POST"), timeoutMs: z.coerce.number().int().min(1000).max(300000).default(30000) }).optional(),
  inputSchema: z.record(z.string(), z.unknown()).optional(),
  seo: seo.optional(),
});

export const settingsSchema = z.object({
  brandName: text(120).min(1),
  tagline: localized(240),
  contactEmail: z.union([z.literal(""), z.email().max(200)]).default(""),
  contactPhone: text(60).default(""),
  whatsappNumber: text(60).default(""),
  bookingUrl: httpsUrl(500).default(""),
  location: localized(160).optional(),
  socials: z.array(z.object({ label: text(40).min(1), href: httpsUrl(400) })).max(10).default([]),
  seo: seo.optional(),
  footerNote: localized(300).optional(),
  pricingNote: localized(400).optional(),
  announcement: localized(200).optional(),
  announcementEnabled: z.boolean().default(false),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex colour.").default("#7c5cff"),
  binanceUid: z.union([z.literal(""), z.string().trim().regex(/^\d{5,20}$/, "A Binance UID is 5 to 20 digits.")]).default(""),
  binanceName: text(80).default(""),
  binanceQrUrl: httpsUrl(500).default(""),
});

export const rejectOrderSchema = z.object({ reason: text(300).default("") });

export const pageSchema = z.object({ status: status.optional(), title: localized(240), intro: localized(1200).optional(), body: localized(50000).optional(), seo: seo.optional() });

export const sectionSchema = z.object({
  type: z.enum(SECTION_TYPES),
  name: text(160).default(""),
  visible: z.boolean().default(true),
  status: status.default("draft"),
  eyebrow: localized(160).optional(),
  heading: localized(240).optional(),
  body: localized(3000).optional(),
  note: localized(600).optional(),
  imageUrl: httpsUrl().default(""),
  primaryCta: cta.optional(),
  secondaryCta: cta.optional(),
  items: z.array(z.record(z.string(), z.unknown())).max(30).default([]),
});

export const sectionOrderSchema = z.object({ order: z.array(z.string().min(1)).min(1).max(100) });
export const moveSchema = z.object({ direction: z.enum(["up", "down"]) });

export const mediaSchema = z.object({ url: httpsUrl().refine((value) => value !== "", "Enter an https:// URL."), kind: z.enum(["image", "video", "file"]).default("image"), alt: localized(200).refine((value) => value.en.length >= 3, "Alt text is required for accessibility.") });

export const leadUpdateSchema = z.object({ status: z.enum(LEAD_STATUSES).optional(), note: text(2000).optional(), ownerId: z.string().max(64).nullable().optional() });

export const inviteStaffSchema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), name: text(120).min(2), role: z.enum(["ADMIN", "MANAGER", "STAFF"]) });
export const updateStaffSchema = z.object({ role: z.enum(["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF"]).optional(), status: z.enum(["active", "disabled"]).optional() });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(12, "Use at least 12 characters.").max(128) });

export const grantSchema = z.object({ userId: z.string().min(1).max(64), agentId: objectId, startsAt: isoDate.optional(), expiresAt: isoDate.optional(), durationDays: z.coerce.number().int().min(1).max(3650).optional(), note: text(500).default("") });
export const reasonSchema = z.object({ reason: text(500).default("") });
export const expirySchema = z.object({ expiresAt: isoDate, reason: text(500).default("") });

export const orderSchema = z.object({
  userId: z.string().min(1).max(64),
  agentId: objectId,
  amount: money,
  method: z.enum(["manual", "bkash", "binance_uid", "nagad", "bank", "card", "sslcommerz", "stripe", "other"]).default("manual"),
  reference: text(200).default(""),
  status: z.enum(["pending", "paid", "refunded", "cancelled"]).default("paid"),
  periodDays: z.coerce.number().int().min(1).max(3650).nullable().optional(),
  note: text(1000).default(""),
  grantAccess: z.boolean().default(true),
});

export const customerStatusSchema = z.object({ status: z.enum(["active", "suspended"]) });
export const agentTestSchema = z.object({ input: z.record(z.string(), z.unknown()).default({}) });
