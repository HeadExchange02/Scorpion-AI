import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The admin app runs on its own host (admin.<domain>). Only the admin auth and
 * admin API paths are proxied to the Express API, so the staff session cookie
 * is set on this host only and is never sent to the public site (or the reverse).
 */
const api = (process.env.API_INTERNAL_URL || "http://localhost:4000").replace(/\/$/, "");

const securityHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cache-Control", value: "no-store" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  turbopack: { root: path.dirname(fileURLToPath(import.meta.url)) },
  async rewrites() {
    return [
      { source: "/api/admin-auth/:path*", destination: `${api}/api/admin-auth/:path*` },
      { source: "/api/admin/:path*", destination: `${api}/api/admin/:path*` },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
