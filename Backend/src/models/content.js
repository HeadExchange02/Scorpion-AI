import mongoose from "mongoose";
import { Localized, LocalizedList, Money, Schema, Seo, publishable } from "./_shared.js";

const model = (name, schema) => mongoose.models[name] ?? mongoose.model(name, schema);

/* ------------------------------- site & pages ------------------------------ */

const SiteSettingsSchema = new Schema(
  {
    key: { type: String, default: "site", unique: true },
    brandName: { type: String, default: "Scorpion AI" },
    tagline: { type: Localized, default: () => ({}) },
    contactEmail: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    whatsappNumber: { type: String, default: "" },
    bookingUrl: { type: String, default: "" },
    location: { type: Localized, default: () => ({}) },
    socials: { type: [{ label: String, href: String, _id: false }], default: [] },
    seo: { type: Seo, default: () => ({}) },
    footerNote: { type: Localized, default: () => ({}) },
    pricingNote: { type: Localized, default: () => ({}) },
    announcement: { type: Localized, default: () => ({}) },
    announcementEnabled: { type: Boolean, default: false },
    accentColor: { type: String, default: "#7c5cff" },
    /** Manual Binance payments: customers send USDT to this Binance UID. Empty = switched off. */
    binanceUid: { type: String, default: "" },
    binanceName: { type: String, default: "" },
    binanceQrUrl: { type: String, default: "" },
    updatedBy: { type: String, default: null },
  },
  { timestamps: true },
);

export const SECTION_TYPES = ["hero", "problems", "services", "agents", "workflow", "work", "portfolio", "testimonials", "caseStudies", "pricing", "faq", "cta", "richText"];

const SectionSchema = new Schema(
  {
    key: { type: String, required: true },
    type: { type: String, enum: SECTION_TYPES, required: true },
    name: { type: String, default: "" },
    visible: { type: Boolean, default: true },
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    eyebrow: { type: Localized, default: () => ({}) },
    heading: { type: Localized, default: () => ({}) },
    body: { type: Localized, default: () => ({}) },
    note: { type: Localized, default: () => ({}) },
    imageUrl: { type: String, default: "" },
    primaryCta: { label: { type: Localized, default: () => ({}) }, href: { type: String, default: "" } },
    secondaryCta: { label: { type: Localized, default: () => ({}) }, href: { type: String, default: "" } },
    items: { type: [Schema.Types.Mixed], default: [] },
  },
  { _id: true },
);

const PageSchema = publishable(
  new Schema({
    title: { type: Localized, default: () => ({}) },
    intro: { type: Localized, default: () => ({}) },
    body: { type: Localized, default: () => ({}) },
    seo: { type: Seo, default: () => ({}) },
    /** Ordered homepage-style sections. Order in the array is the display order. */
    sections: { type: [SectionSchema], default: [] },
  }),
);

const ContentVersionSchema = new Schema(
  {
    entity: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId, required: true, index: true },
    label: { type: String, default: "" },
    snapshot: { type: Schema.Types.Mixed, required: true },
    createdBy: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const MediaAssetSchema = new Schema(
  {
    url: { type: String, required: true },
    kind: { type: String, enum: ["image", "video", "file"], default: "image" },
    alt: { type: Localized, default: () => ({}) },
    width: Number,
    height: Number,
    bytes: Number,
    provider: { type: String, default: "url" },
    providerId: { type: String, default: null },
    createdBy: { type: String, default: null },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

/* -------------------------------- catalogue ------------------------------- */

const ServiceSchema = publishable(
  new Schema({
    title: { type: Localized, default: () => ({}) },
    summary: { type: Localized, default: () => ({}) },
    body: { type: Localized, default: () => ({}) },
    features: { type: LocalizedList, default: () => ({}) },
    startingPrice: { type: Money, default: () => ({}) },
    icon: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    seo: { type: Seo, default: () => ({}) },
  }),
);

const PricingPlanSchema = publishable(
  new Schema({
    name: { type: Localized, default: () => ({}) },
    description: { type: Localized, default: () => ({}) },
    price: { type: Money, default: () => ({}) },
    interval: { type: String, enum: ["one_time", "month", "year", "custom"], default: "month" },
    features: { type: LocalizedList, default: () => ({}) },
    highlighted: { type: Boolean, default: false },
    ctaLabel: { type: Localized, default: () => ({}) },
    ctaHref: { type: String, default: "/contact" },
  }),
);

const PortfolioItemSchema = publishable(
  new Schema({
    title: { type: Localized, default: () => ({}) },
    summary: { type: Localized, default: () => ({}) },
    body: { type: Localized, default: () => ({}) },
    kind: { type: String, enum: ["client", "internal", "demo"], default: "demo" },
    clientName: { type: String, default: "" },
    tags: { type: [String], default: [] },
    imageUrl: { type: String, default: "" },
    projectUrl: { type: String, default: "" },
    featured: { type: Boolean, default: false },
  }),
);

const CaseStudySchema = publishable(
  new Schema({
    title: { type: Localized, default: () => ({}) },
    clientName: { type: String, default: "" },
    challenge: { type: Localized, default: () => ({}) },
    solution: { type: Localized, default: () => ({}) },
    results: { type: LocalizedList, default: () => ({}) },
    imageUrl: { type: String, default: "" },
  }),
);

const TestimonialSchema = publishable(
  new Schema({
    quote: { type: Localized, default: () => ({}) },
    author: { type: String, required: true },
    role: { type: Localized, default: () => ({}) },
    company: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    verified: { type: Boolean, default: false },
  }),
  { slug: false },
);

const FaqSchema = publishable(
  new Schema({
    question: { type: Localized, default: () => ({}) },
    answer: { type: Localized, default: () => ({}) },
    category: { type: String, default: "general" },
  }),
  { slug: false },
);

const PostSchema = publishable(
  new Schema({
    title: { type: Localized, default: () => ({}) },
    excerpt: { type: Localized, default: () => ({}) },
    body: { type: Localized, default: () => ({}) },
    coverUrl: { type: String, default: "" },
    tags: { type: [String], default: [] },
    authorName: { type: String, default: "Scorpion AI" },
    publishedAt: { type: Date, default: null },
    seo: { type: Seo, default: () => ({}) },
  }),
);

export const SiteSettings = model("SiteSettings", SiteSettingsSchema);
export const Page = model("Page", PageSchema);
export const ContentVersion = model("ContentVersion", ContentVersionSchema);
export const MediaAsset = model("MediaAsset", MediaAssetSchema);
export const Service = model("Service", ServiceSchema);
export const PricingPlan = model("PricingPlan", PricingPlanSchema);
export const PortfolioItem = model("PortfolioItem", PortfolioItemSchema);
export const CaseStudy = model("CaseStudy", CaseStudySchema);
export const Testimonial = model("Testimonial", TestimonialSchema);
export const Faq = model("Faq", FaqSchema);
export const Post = model("Post", PostSchema);
