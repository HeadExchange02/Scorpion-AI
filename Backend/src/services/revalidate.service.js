import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";

/**
 * Tells the public website (Frontend) that published content changed, so it
 * drops its cache and shows the change without a deploy. Fire-and-forget:
 * a failure only means the site refreshes on its normal timer (5 minutes).
 * Calls are debounced so a burst of admin saves sends one request.
 */
let timer = null;

export function notifyContentChanged() {
  const env = getEnv();
  if (!env.REVALIDATE_SECRET) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const url = new URL("/api/revalidate", env.FRONTEND_REVALIDATE_URL || env.FRONTEND_URL);
      const res = await fetch(url, { method: "POST", headers: { "x-revalidate-secret": env.REVALIDATE_SECRET }, signal: AbortSignal.timeout(5000) });
      if (!res.ok) logger.warn("Website revalidation failed", { status: res.status });
    } catch (error) {
      logger.warn("Website revalidation unreachable", { error: error.message });
    }
  }, 500);
  timer.unref?.();
}

/** Admin paths whose writes change what the public site shows. */
const CONTENT_PATHS = /^\/(settings|pages|versions|collections|agents|media)(\/|$)/;

/** Express middleware for the admin router: after a successful write to content, revalidate the site. */
export function revalidateOnContentWrite(req, res, next) {
  if (req.method !== "GET" && req.method !== "HEAD" && CONTENT_PATHS.test(req.path)) {
    res.on("finish", () => {
      if (res.statusCode < 400) notifyContentChanged();
    });
  }
  next();
}
