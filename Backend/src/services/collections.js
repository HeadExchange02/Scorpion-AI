import { CaseStudy, Faq, PortfolioItem, Post, PricingPlan, Service, Testimonial } from "../models/index.js";
import { collectionSchemas } from "../validators/admin.js";

/** Generic catalogue collections: one config drives public reads and admin CRUD. */
export const COLLECTIONS = {
  services: { model: Service, label: "Services", hasSlug: true, publicPath: "/services", titleField: "title" },
  pricing: { model: PricingPlan, label: "Pricing plans", hasSlug: true, publicPath: "/pricing", titleField: "name" },
  portfolio: { model: PortfolioItem, label: "Portfolio", hasSlug: true, publicPath: "/portfolio", titleField: "title" },
  "case-studies": { model: CaseStudy, label: "Case studies", hasSlug: true, publicPath: "/case-studies", titleField: "title" },
  testimonials: { model: Testimonial, label: "Testimonials", hasSlug: false, publicPath: null, titleField: "author" },
  faqs: { model: Faq, label: "FAQs", hasSlug: false, publicPath: null, titleField: "question" },
  posts: { model: Post, label: "Blog posts", hasSlug: true, publicPath: "/blog", titleField: "title" },
};

for (const [key, config] of Object.entries(COLLECTIONS)) config.schema = collectionSchemas[key];

export function getCollection(key) {
  return Object.hasOwn(COLLECTIONS, key) ? COLLECTIONS[key] : null;
}

export function titleOf(config, doc) {
  const value = doc?.[config.titleField];
  return typeof value === "string" ? value : value?.en ?? "";
}
