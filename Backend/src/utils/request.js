import { getEnv } from "../config/env.js";
import { hashIp } from "./crypto.js";

/**
 * Client IP from a header only the hosting proxy sets (CLIENT_IP_HEADER), else
 * Express's req.ip which honours TRUST_PROXY_HOPS. Never the raw first
 * X-Forwarded-For entry, which the visitor controls.
 */
export function clientIp(req) {
  const env = getEnv();
  if (env.CLIENT_IP_HEADER) {
    const value = req.get(env.CLIENT_IP_HEADER);
    if (value && !value.includes(",")) return value.trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

export function clientIpHash(req) {
  return hashIp(clientIp(req), getEnv().CUSTOMER_AUTH_SECRET);
}

export function userAgent(req) {
  return String(req.get("user-agent") ?? "unknown").slice(0, 280);
}
