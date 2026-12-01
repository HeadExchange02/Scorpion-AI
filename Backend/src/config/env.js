import { z } from "zod";

/**
 * Environment is validated once at startup. The process refuses to boot when a
 * required secret is missing or weak, so a misconfigured deploy fails loudly
 * instead of running with unsafe defaults.
 */
const csv = (value) =>
  String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB: z.string().min(1).default("scorpion_ai"),

  API_URL: z.url().default("http://localhost:4000"),
  FRONTEND_URL: z.url().default("http://localhost:3000"),
  ADMIN_URL: z.url().default("http://localhost:3001"),

  CUSTOMER_AUTH_SECRET: z.string().min(32, "CUSTOMER_AUTH_SECRET must be at least 32 characters"),
  ADMIN_AUTH_SECRET: z.string().min(32, "ADMIN_AUTH_SECRET must be at least 32 characters"),

  /** Number of reverse proxies in front of the API (Render/Railway: 1). Used for req.ip. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  /** Header the hosting proxy sets with the real client IP, e.g. cf-connecting-ip. Empty = use socket/req.ip. */
  CLIENT_IP_HEADER: z.string().default(""),

  N8N_BASE_URL: z.string().default(""),
  N8N_SIGNING_SECRET: z.string().default(""),
  N8N_LEAD_WEBHOOK_URL: z.string().default(""),
  N8N_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),

  LEAD_RATE_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(5),
  AGENT_RUNS_PER_MINUTE: z.coerce.number().int().positive().default(10),
  TURNSTILE_SECRET_KEY: z.string().default(""),
  LEAD_NOTIFICATION_EMAIL: z.string().default(""),

  /** Shared with the Frontend: lets admin saves refresh the public site's cache. Empty = timed refresh only. */
  REVALIDATE_SECRET: z.union([z.literal(""), z.string().min(16, "REVALIDATE_SECRET must be at least 16 characters")]).default(""),
  /** Where the API reaches the Frontend for revalidation (defaults to FRONTEND_URL). */
  FRONTEND_REVALIDATE_URL: z.union([z.literal(""), z.url()]).default(""),
});

function load() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  const env = parsed.data;
  if (env.CUSTOMER_AUTH_SECRET === env.ADMIN_AUTH_SECRET) {
    throw new Error("CUSTOMER_AUTH_SECRET and ADMIN_AUTH_SECRET must be different.");
  }
  if (env.NODE_ENV === "production") {
    if (!env.N8N_SIGNING_SECRET || env.N8N_SIGNING_SECRET.length < 32) {
      throw new Error("N8N_SIGNING_SECRET (32+ characters) is required in production.");
    }
    for (const key of ["API_URL", "FRONTEND_URL", "ADMIN_URL"]) {
      if (!env[key].startsWith("https://")) throw new Error(`${key} must use https in production.`);
    }
  }
  return Object.freeze({
    ...env,
    isProd: env.NODE_ENV === "production",
    isTest: env.NODE_ENV === "test",
    corsOrigins: [env.FRONTEND_URL, env.ADMIN_URL, ...csv(process.env.EXTRA_CORS_ORIGINS)],
  });
}

let cached;
/** Lazily validated config so tests can set process.env before first use. */
export function getEnv() {
  if (!cached) cached = load();
  return cached;
}

/** Test helper: forget the cached config after changing process.env. */
export function resetEnvCache() {
  cached = undefined;
}
