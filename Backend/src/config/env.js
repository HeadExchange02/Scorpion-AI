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
  /** Supabase > Connect > Session pooler. Server only: never put it in the Frontend or Admin. */
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "DATABASE_URL is required (Supabase > Connect > Session pooler, starts with postgresql://)"),
  /** Optional Supabase CA certificate (PEM). When set, the database server's identity is verified. */
  DATABASE_CA_CERT: z.string().default(""),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),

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

  /** Optional n8n webhook that sends customer emails (password reset). Empty = the link is only logged (dev). */
  N8N_EMAIL_WEBHOOK_URL: z.string().default(""),

  /**
   * bKash Tokenized Checkout. Leave the four credentials empty to switch online payment off.
   * Sandbox URL by default; set the live URL only in production.
   */
  BKASH_BASE_URL: z.url().default("https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout"),
  BKASH_APP_KEY: z.string().default(""),
  BKASH_APP_SECRET: z.string().default(""),
  BKASH_USERNAME: z.string().default(""),
  BKASH_PASSWORD: z.string().default(""),
  /** Where bKash sends the customer back. Defaults to FRONTEND_URL + /api/payments/bkash/callback. */
  BKASH_CALLBACK_URL: z.union([z.literal(""), z.url()]).default(""),
  BKASH_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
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
    if (!env.BKASH_BASE_URL.startsWith("https://")) throw new Error("BKASH_BASE_URL must use https in production.");
    for (const key of ["API_URL", "FRONTEND_URL", "ADMIN_URL"]) {
      if (!env[key].startsWith("https://")) throw new Error(`${key} must use https in production.`);
    }
  }
  return Object.freeze({
    ...env,
    isProd: env.NODE_ENV === "production",
    isTest: env.NODE_ENV === "test",
    bkashEnabled: Boolean(env.BKASH_APP_KEY && env.BKASH_APP_SECRET && env.BKASH_USERNAME && env.BKASH_PASSWORD),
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
