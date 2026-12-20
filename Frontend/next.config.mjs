/**
 * The browser only ever talks to this site's own origin. Public API paths are
 * proxied to the Express API, so customer cookies stay on this domain and the
 * admin API is never reachable through the public site.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

const api = (process.env.API_INTERNAL_URL || "http://localhost:4000").replace(/\/$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  turbopack: { root: path.dirname(fileURLToPath(import.meta.url)) },
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  async rewrites() {
    return [
      { source: "/api/health", destination: `${api}/api/health` },
      { source: "/api/leads", destination: `${api}/api/leads` },
      { source: "/api/content/:path*", destination: `${api}/api/content/:path*` },
      // Customer accounts, agent runs and bKash payments (customer portal).
      { source: "/api/auth/:path*", destination: `${api}/api/auth/:path*` },
      { source: "/api/me", destination: `${api}/api/me` },
      { source: "/api/me/:path*", destination: `${api}/api/me/:path*` },
      { source: "/api/agents/:path*", destination: `${api}/api/agents/:path*` },
      { source: "/api/payments/:path*", destination: `${api}/api/payments/:path*` },
    ];
  },
  async redirects() {
    // Folded into /hire in the redesign. Temporary (307), so these pages can come back.
    return [
      { source: "/agents", destination: "/hire", permanent: false },
      { source: "/pricing", destination: "/hire#plans", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
