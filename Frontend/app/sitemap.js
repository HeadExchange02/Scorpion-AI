import { getAgents, getPortfolioItems, getPosts, getServices } from "@/lib/content";
import { siteUrl } from "@/lib/format";

export const revalidate = 3600;

const STATIC = ["", "/agents", "/solutions", "/services", "/how-it-works", "/portfolio", "/case-studies", "/pricing", "/about", "/blog", "/contact", "/privacy", "/terms"];

export default async function sitemap() {
  const base = siteUrl();
  const [agents, services, portfolio, posts] = await Promise.all([getAgents(), getServices(), getPortfolioItems(), getPosts()]);
  const now = new Date();
  return [
    ...STATIC.map((path) => ({ url: `${base}${path}`, lastModified: now, changeFrequency: path === "" ? "weekly" : "monthly", priority: path === "" ? 1 : 0.7 })),
    ...agents.map((item) => ({ url: `${base}/agents/${item.slug}`, lastModified: item.updatedAt ? new Date(item.updatedAt) : now })),
    ...services.map((item) => ({ url: `${base}/services/${item.slug}`, lastModified: item.updatedAt ? new Date(item.updatedAt) : now })),
    ...portfolio.map((item) => ({ url: `${base}/portfolio/${item.slug}`, lastModified: item.updatedAt ? new Date(item.updatedAt) : now })),
    ...posts.map((item) => ({ url: `${base}/blog/${item.slug}`, lastModified: item.updatedAt ? new Date(item.updatedAt) : now })),
  ];
}
