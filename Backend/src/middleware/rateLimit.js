import { rateLimit } from "express-rate-limit";
import { getEnv } from "../config/env.js";
import { clientIpHash } from "../utils/request.js";

const handler = (_req, res) =>
  res.status(429).json({ error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a moment and try again." } });

function limiter({ windowMs, limit, key }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: key ?? ((req) => clientIpHash(req)),
    handler,
    validate: { keyGeneratorIpFallback: false },
    skip: () => getEnv().isTest && process.env.TEST_RATE_LIMITS !== "1",
  });
}

export const apiLimiter = () => limiter({ windowMs: 60_000, limit: 300 });
export const leadLimiter = () => limiter({ windowMs: 60 * 60_000, limit: getEnv().LEAD_RATE_LIMIT_PER_HOUR });
/** Per signed-in user (not per IP), so the same limit applies to web and MCP calls. */
export const agentRunLimiter = () =>
  limiter({ windowMs: 60_000, limit: getEnv().AGENT_RUNS_PER_MINUTE, key: (req) => `user:${req.customer?.id ?? clientIpHash(req)}` });
/** Starting a payment: per user, generous enough for retries, blocks scripted abuse. */
export const checkoutLimiter = () => limiter({ windowMs: 10 * 60_000, limit: 10, key: (req) => `checkout:${req.customer?.id ?? clientIpHash(req)}` });
