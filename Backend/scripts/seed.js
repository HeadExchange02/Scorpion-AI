/**
 * One-off, idempotent database seed. Run with: npm run seed
 *  - Upserts site settings, pages (+ homepage sections), services, agents,
 *    pricing, portfolio, FAQs, posts and media from seed-data/content.json.
 *    Existing documents (matched by slug) are NOT overwritten.
 *  - Creates the first SUPER_ADMIN only when none exists, and refuses to run
 *    without a strong SEED_ADMIN_PASSWORD. There is no default password.
 * Safe to re-run: a failed run can simply be run again.
 */
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { ADMIN_COLLECTIONS, createAdminAuth, createStaffAccount } from "../src/auth/index.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { logger } from "../src/config/logger.js";
import { Agent, Faq, MediaAsset, Page, PortfolioItem, Post, PricingPlan, Service, SiteSettings } from "../src/models/index.js";

const WEAK = new Set(["scorpion#2026", "password", "changeme", "admin123"]);

export function assertStrongPassword(password) {
  if (!password) throw new Error("SEED_ADMIN_PASSWORD is required. Use 16+ characters with upper, lower, numbers and symbols.");
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (password.length < 16 || classes < 3 || WEAK.has(password.toLowerCase())) {
    throw new Error("SEED_ADMIN_PASSWORD is too weak. Use 16+ characters with at least three of: upper, lower, numbers, symbols.");
  }
}

const L = (value) => (typeof value === "string" ? { en: value, bn: value } : { en: value?.en ?? "", bn: value?.bn ?? "" });
const LIST = (value) => ({ en: value?.en ?? [], bn: value?.bn ?? [] });
const INTERVAL = { "one-time": "one_time", "per month": "month", monthly: "month", "per year": "year", yearly: "year" };

async function upsertBySlug(Model, docs) {
  let created = 0;
  for (const doc of docs) {
    const result = await Model.updateOne({ slug: doc.slug, deletedAt: null }, { $setOnInsert: { ...doc, createdBy: "seed", updatedBy: "seed" } }, { upsert: true, runValidators: true });
    created += result.upsertedCount;
  }
  return created;
}

export async function seedContent(data) {
  const counts = {};
  const s = data.siteSettings?.[0] ?? {};
  const settings = await SiteSettings.updateOne(
    { key: "site" },
    {
      $setOnInsert: {
        key: "site",
        brandName: s.brandName ?? "Scorpion AI",
        tagline: L(s.tagline),
        contactEmail: s.contactEmail ?? "",
        contactPhone: s.contactPhone ?? "",
        whatsappNumber: process.env.SEED_WHATSAPP_NUMBER ?? s.whatsappNumber ?? "",
        bookingUrl: process.env.SEED_BOOKING_URL ?? s.bookingUrl ?? "",
        location: L(s.location),
        socials: s.socials ?? [],
        seo: { title: L(s.seoTitle), description: L(s.seoDescription) },
        footerNote: L(s.footerNote),
        pricingNote: L(s.pricingNote),
        announcement: L(s.announcement),
        announcementEnabled: Boolean(s.announcementEnabled),
        accentColor: s.accentColor ?? "#7c5cff",
      },
    },
    { upsert: true },
  );
  counts.settings = settings.upsertedCount;

  const sectionsByPage = {};
  for (const section of data.sections ?? []) (sectionsByPage[section.pageId] ??= []).push(section);
  counts.pages = await upsertBySlug(
    Page,
    (data.pages ?? []).map((page, position) => ({
      slug: page.slug,
      status: "published",
      position,
      title: L(page.title),
      intro: L(page.intro),
      body: L(page.body),
      sections: (sectionsByPage[page.id] ?? [])
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((section) => ({
          key: `${section.type}-${section.position ?? 0}`,
          type: section.type,
          name: section.name ?? "",
          visible: section.visible !== false,
          status: section.status ?? "published",
          eyebrow: L(section.content?.eyebrow),
          heading: L(section.content?.heading),
          body: L(section.content?.body),
          note: L(section.content?.note),
          primaryCta: section.content?.primaryCta ? { label: L(section.content.primaryCta.label), href: section.content.primaryCta.href ?? "" } : undefined,
          secondaryCta: section.content?.secondaryCta ? { label: L(section.content.secondaryCta.label), href: section.content.secondaryCta.href ?? "" } : undefined,
          items: section.content?.items ?? [],
        })),
    })),
  );

  counts.services = await upsertBySlug(
    Service,
    (data.services ?? []).map((item) => ({ slug: item.slug, status: item.status ?? "published", position: item.position ?? 0, title: L(item.title), summary: L(item.summary), body: L(item.description), features: LIST(item.deliverables), icon: item.icon ?? "", startingPrice: { amount: item.startingPriceMinor ?? 0, currency: item.currency ?? "USD" } })),
  );

  counts.agents = await upsertBySlug(
    Agent,
    (data.agents ?? []).map((item) => ({ slug: item.slug, name: item.name, status: item.status ?? "published", position: item.position ?? 0, tagline: L(item.tagline), description: L(item.description), capabilities: LIST(item.capabilities), availability: item.availability === "available" ? "available" : "coming_soon", price: { amount: 0, currency: item.currency ?? "USD" } })),
  );

  counts.pricing = await upsertBySlug(
    PricingPlan,
    (data.pricingPlans ?? []).map((item) => ({ slug: item.slug, status: item.status ?? "published", position: item.position ?? 0, name: L(item.name), description: L(item.tagline), price: { amount: item.priceMinor ?? 0, currency: item.currency ?? "USD" }, interval: INTERVAL[item.billing] ?? "custom", features: LIST(item.features), ctaLabel: L(item.ctaLabel), highlighted: item.slug === "growth" })),
  );

  counts.portfolio = await upsertBySlug(
    PortfolioItem,
    (data.portfolioItems ?? []).map((item) => ({ slug: item.slug, status: item.status ?? "published", position: item.position ?? 0, title: L(item.title), summary: L(item.summary), body: L(item.details), kind: item.kind ?? "demo", tags: item.category ? [item.category] : [], imageUrl: item.imageUrl ?? "" })),
  );

  counts.posts = await upsertBySlug(
    Post,
    (data.posts ?? []).map((item) => ({ slug: item.slug, status: item.status ?? "published", title: L(item.title), excerpt: L(item.excerpt), body: L(item.body), coverUrl: item.coverImage ?? "", publishedAt: item.publishedAt ? new Date(item.publishedAt) : null })),
  );

  if ((await Faq.countDocuments()) === 0) {
    await Faq.insertMany((data.faqs ?? []).map((item, position) => ({ status: item.status ?? "published", position: item.position ?? position, question: L(item.question), answer: L(item.answer), category: item.category ?? "general", createdBy: "seed" })));
    counts.faqs = data.faqs?.length ?? 0;
  }
  if ((await MediaAsset.countDocuments()) === 0) {
    await MediaAsset.insertMany((data.mediaAssets ?? []).map((item) => ({ url: item.url, alt: L(item.alt), createdBy: "seed" })));
    counts.media = data.mediaAssets?.length ?? 0;
  }
  return counts;
}

export async function seedSuperAdmin(adminAuth, { email, password, name }) {
  const existing = await mongoose.connection.db.collection(ADMIN_COLLECTIONS.user).countDocuments({ role: "SUPER_ADMIN" });
  if (existing > 0) return { created: false };
  assertStrongPassword(password);
  if (!email) throw new Error("SEED_ADMIN_EMAIL is required.");
  // The owner chose this password, so no forced change; MFA setup is still required at first sign-in.
  await createStaffAccount(adminAuth, { email, name: name || "Owner", role: "SUPER_ADMIN", password, invitedBy: "seed", mustChangePassword: false });
  return { created: true };
}

async function main() {
  const db = await connectDatabase();
  const hasSuperAdmin = (await db.collection(ADMIN_COLLECTIONS.user).countDocuments({ role: "SUPER_ADMIN" })) > 0;
  if (!hasSuperAdmin) assertStrongPassword(process.env.SEED_ADMIN_PASSWORD); // fail before writing anything
  const adminAuth = createAdminAuth(db);
  await Promise.all([Page, Service, Agent, PricingPlan, PortfolioItem, Post].map((Model) => Model.syncIndexes()));
  const data = JSON.parse(await readFile(new URL("./seed-data/content.json", import.meta.url), "utf8"));
  const counts = await seedContent(data);
  const admin = await seedSuperAdmin(adminAuth, { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD, name: process.env.SEED_ADMIN_NAME });
  logger.info("Seed finished", { created: counts, superAdminCreated: admin.created });
  if (admin.created) logger.info("Sign in at the admin app, then set up two-factor authentication (required).");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main()
    .catch((err) => {
      logger.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => disconnectDatabase());
}
