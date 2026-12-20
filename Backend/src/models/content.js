import { randomUUID } from "node:crypto";
import { defineModel, localized } from "../db/model.js";
import { PUBLISHABLE } from "./_shared.js";

export const SECTION_TYPES = ["hero", "problems", "services", "agents", "workflow", "work", "portfolio", "testimonials", "caseStudies", "pricing", "faq", "cta", "richText"];

/* ------------------------------- site & pages ------------------------------ */

const cta = (value) => ({ label: localized(value?.label), href: value?.href ?? "" });

/** Homepage-style section, stored in display order inside `pages.sections`. */
const section = (value) => ({
  _id: value._id ?? randomUUID(),
  key: value.key,
  type: value.type,
  name: value.name ?? "",
  visible: value.visible ?? true,
  status: value.status ?? "draft",
  eyebrow: localized(value.eyebrow),
  heading: localized(value.heading),
  body: localized(value.body),
  note: localized(value.note),
  imageUrl: value.imageUrl ?? "",
  primaryCta: cta(value.primaryCta),
  secondaryCta: cta(value.secondaryCta),
  items: value.items ?? [],
});

export const SiteSettings = defineModel("SiteSettings", "site_settings", {
  key: "text",
  brandName: "text",
  tagline: "localized",
  contactEmail: "text",
  contactPhone: "text",
  whatsappNumber: "text",
  bookingUrl: "text",
  location: "localized",
  socials: "json",
  seo: "seo",
  footerNote: "localized",
  pricingNote: "localized",
  announcement: "localized",
  announcementEnabled: "bool",
  accentColor: "text",
  /** Manual Binance payments: customers send USDT to this Binance UID. Empty = switched off. */
  binanceUid: "text",
  binanceName: "text",
  binanceQrUrl: "text",
  updatedBy: "text",
});

export const Page = defineModel("Page", "pages", { slug: "text", ...PUBLISHABLE, title: "localized", intro: "localized", body: "localized", seo: "seo", sections: (value) => value.map(section) });

export const ContentVersion = defineModel("ContentVersion", "content_versions", { entity: "text", entityId: "uuid", label: "text", snapshot: "json", createdBy: "text" }, { updatedAt: false });

export const MediaAsset = defineModel("MediaAsset", "media_assets", { url: "text", kind: "text", alt: "localized", width: "int", height: "int", bytes: "int", provider: "text", providerId: "text", createdBy: "text", deletedAt: "date" });

/* -------------------------------- catalogue ------------------------------- */

export const Service = defineModel("Service", "services", { slug: "text", ...PUBLISHABLE, title: "localized", summary: "localized", body: "localized", features: "list", startingPrice: "money", icon: "text", imageUrl: "text", seo: "seo" });

export const PricingPlan = defineModel("PricingPlan", "pricing_plans", { slug: "text", ...PUBLISHABLE, name: "localized", description: "localized", price: "money", interval: "text", features: "list", highlighted: "bool", ctaLabel: "localized", ctaHref: "text" });

export const PortfolioItem = defineModel("PortfolioItem", "portfolio_items", { slug: "text", ...PUBLISHABLE, title: "localized", summary: "localized", body: "localized", kind: "text", clientName: "text", tags: "tags", imageUrl: "text", projectUrl: "text", featured: "bool" });

export const CaseStudy = defineModel("CaseStudy", "case_studies", { slug: "text", ...PUBLISHABLE, title: "localized", clientName: "text", challenge: "localized", solution: "localized", results: "list", imageUrl: "text" });

export const Testimonial = defineModel("Testimonial", "testimonials", { ...PUBLISHABLE, quote: "localized", author: "text", role: "localized", company: "text", avatarUrl: "text", verified: "bool" });

export const Faq = defineModel("Faq", "faqs", { ...PUBLISHABLE, question: "localized", answer: "localized", category: "text" });

export const Post = defineModel("Post", "posts", { slug: "text", ...PUBLISHABLE, title: "localized", excerpt: "localized", body: "localized", coverUrl: "text", tags: "tags", authorName: "text", publishedAt: "date", seo: "seo" });
