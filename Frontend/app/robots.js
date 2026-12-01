import { siteUrl } from "@/lib/format";

export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/portal", "/login", "/signup", "/forgot-password", "/reset-password"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
