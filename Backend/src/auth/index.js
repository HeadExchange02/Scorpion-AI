import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { twoFactor } from "better-auth/plugins";
import { ObjectId } from "mongodb";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";

/**
 * Two completely separate Better Auth instances:
 *  - customer: yourdomain.com visitors who buy and run agents (`/api/auth/*`)
 *  - admin:    staff on admin.yourdomain.com (`/api/admin-auth/*`), invite-only, MFA required
 * They use different secrets, cookie names and MongoDB collections, so a
 * customer session can never be used on an admin route (or the reverse).
 */

export const STAFF_ROLES = ["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF"];
export const ADMIN_COLLECTIONS = {
  user: "staff_users",
  session: "staff_sessions",
  account: "staff_accounts",
  verification: "staff_verifications",
  rateLimit: "staff_rate_limits",
  twoFactor: "staff_two_factors",
};

/**
 * Origins Better Auth accepts for POST requests. In development the same site is often
 * opened as localhost or 127.0.0.1; both are trusted so sign-in does not fail with
 * "Invalid origin". Production uses exactly the configured URL.
 */
export function trustedOriginsFor(url, { isProd = false } = {}) {
  const origins = new Set([url]);
  if (!isProd) {
    const parsed = new URL(url);
    const loopback = ["localhost", "127.0.0.1"];
    if (loopback.includes(parsed.hostname)) {
      for (const host of loopback) {
        const copy = new URL(url);
        copy.hostname = host;
        origins.add(copy.origin);
      }
    }
  }
  return [...origins];
}

function ipOptions(env) {
  return env.CLIENT_IP_HEADER ? { ipAddressHeaders: [env.CLIENT_IP_HEADER.toLowerCase()] } : undefined;
}

/** Blocks sign-in (session creation) for disabled/suspended accounts. */
function activeOnlyHook(db, collection) {
  return {
    session: {
      create: {
        before: async (session) => {
          let id = session.userId;
          try {
            id = new ObjectId(String(session.userId));
          } catch {
            /* keep string id */
          }
          const user = await db.collection(collection).findOne({ _id: id }, { projection: { status: 1 } });
          if (user && user.status && user.status !== "active") {
            throw new APIError("FORBIDDEN", { message: "This account is disabled. Contact support." });
          }
        },
      },
    },
  };
}

export function createCustomerAuth(db) {
  const env = getEnv();
  return betterAuth({
    appName: "Scorpion AI",
    baseURL: env.API_URL,
    basePath: "/api/auth",
    secret: env.CUSTOMER_AUTH_SECRET,
    database: mongodbAdapter(db),
    trustedOrigins: trustedOriginsFor(env.FRONTEND_URL, { isProd: env.isProd }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      autoSignIn: true,
      revokeSessionsOnPasswordReset: true,
      // Sent by an n8n workflow (N8N_EMAIL_WEBHOOK_URL). Without it the link is only logged outside production.
      sendResetPassword: async ({ user, url }) => {
        if (env.N8N_EMAIL_WEBHOOK_URL) {
          const { postToN8n } = await import("../services/n8n.service.js");
          const result = await postToN8n(env.N8N_EMAIL_WEBHOOK_URL, { event: "customer.password_reset", to: user.email, name: user.name, url }, { timeoutMs: 10_000 }).catch((error) => ({ ok: false, error }));
          if (!result.ok) logger.warn("Password reset email could not be sent", { userId: user.id, status: result.status });
          return;
        }
        logger.info("Password reset requested (no email webhook set)", { userId: user.id, url: env.isProd ? undefined : url });
      },
    },
    user: {
      additionalFields: {
        phone: { type: "string", required: false, defaultValue: "", input: true },
        company: { type: "string", required: false, defaultValue: "", input: true },
        status: { type: "string", required: false, defaultValue: "active", input: false },
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    rateLimit: {
      enabled: !env.isTest,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 15 * 60, max: 8 },
        "/sign-up/email": { window: 60 * 60, max: 5 },
        "/request-password-reset": { window: 60 * 60, max: 3 },
      },
    },
    databaseHooks: activeOnlyHook(db, "user"),
    advanced: {
      cookiePrefix: "scorpion",
      useSecureCookies: env.isProd,
      ipAddress: ipOptions(env),
    },
  });
}

export function createAdminAuth(db) {
  const env = getEnv();
  return betterAuth({
    appName: "Scorpion AI Admin",
    baseURL: env.API_URL,
    basePath: "/api/admin-auth",
    secret: env.ADMIN_AUTH_SECRET,
    database: mongodbAdapter(db),
    trustedOrigins: trustedOriginsFor(env.ADMIN_URL, { isProd: env.isProd }),
    emailAndPassword: {
      enabled: true,
      // Invite-only: accounts are created by a super admin / admin, never by sign-up.
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
    },
    user: {
      modelName: ADMIN_COLLECTIONS.user,
      additionalFields: {
        role: { type: "string", required: true, defaultValue: "STAFF", input: false },
        status: { type: "string", required: false, defaultValue: "active", input: false },
        mustChangePassword: { type: "boolean", required: false, defaultValue: true, input: false },
        invitedBy: { type: "string", required: false, defaultValue: "", input: false },
      },
    },
    session: { modelName: ADMIN_COLLECTIONS.session, expiresIn: 60 * 60 * 12, updateAge: 60 * 60 },
    account: { modelName: ADMIN_COLLECTIONS.account },
    verification: { modelName: ADMIN_COLLECTIONS.verification },
    rateLimit: {
      enabled: !env.isTest,
      storage: "database",
      modelName: ADMIN_COLLECTIONS.rateLimit,
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 15 * 60, max: 8 },
        "/two-factor/verify-totp": { window: 15 * 60, max: 8 },
        "/two-factor/verify-backup-code": { window: 15 * 60, max: 5 },
      },
    },
    plugins: [
      twoFactor({
        issuer: "Scorpion AI Admin",
        schema: { twoFactor: { modelName: ADMIN_COLLECTIONS.twoFactor } },
        twoFactorCookieMaxAge: 600,
        trustDeviceMaxAge: 60 * 60 * 24 * 7,
      }),
    ],
    databaseHooks: activeOnlyHook(db, ADMIN_COLLECTIONS.user),
    advanced: {
      cookiePrefix: "scorpion_admin",
      useSecureCookies: env.isProd,
      ipAddress: ipOptions(env),
    },
  });
}

/** Paths of the admin auth API that are never allowed (MFA cannot be switched off). */
export const BLOCKED_ADMIN_AUTH_PATHS = ["/api/admin-auth/two-factor/disable", "/api/admin-auth/sign-up/email", "/api/admin-auth/delete-user"];

/**
 * Creates a staff account server-side (invite). Returns the created user.
 * Uses Better Auth's own password hashing so normal sign-in works.
 */
export async function createStaffAccount(adminAuth, { email, name, role, password, invitedBy = "", mustChangePassword = true }) {
  if (!STAFF_ROLES.includes(role)) throw new Error(`Invalid role ${role}`);
  const ctx = await adminAuth.$context;
  const existing = await ctx.internalAdapter.findUserByEmail(email.toLowerCase());
  if (existing) {
    const error = new Error("An account with that email already exists.");
    error.status = 409;
    throw error;
  }
  const user = await ctx.internalAdapter.createUser({
    email: email.toLowerCase(),
    name,
    emailVerified: true,
    role,
    status: "active",
    mustChangePassword,
    invitedBy,
  });
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: "credential",
    accountId: user.id,
    password: await ctx.password.hash(password),
  });
  return user;
}

export async function revokeAllSessions(auth, userId) {
  const ctx = await auth.$context;
  await ctx.internalAdapter.deleteUserSessions(userId);
}
