import { getEnv } from "../config/env.js";

/** Cloudflare Turnstile check. Skipped (allowed) when TURNSTILE_SECRET_KEY is not set. */
export async function verifyCaptcha(token, ip) {
  const secret = getEnv().TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: String(token) });
    if (ip) body.set("remoteip", ip);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(5000) });
    const data = await response.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}
