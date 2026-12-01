import { fromNodeHeaders } from "better-auth/node";
import { getEnv } from "../config/env.js";
import { ApiKey } from "../models/index.js";
import { can } from "../services/permissions.js";
import { sha256 } from "../utils/crypto.js";
import { forbidden, unauthorized } from "../utils/http.js";

/* -------------------------------- customers ------------------------------- */

async function customerFromApiKey(req, customerAuth) {
  const header = req.get("authorization") ?? "";
  if (!header.startsWith("Bearer sk_")) return null;
  const raw = header.slice("Bearer ".length).trim();
  const key = await ApiKey.findOne({ keyHash: sha256(raw), ownerType: "customer", revokedAt: null });
  if (!key || (key.expiresAt && key.expiresAt < new Date())) throw unauthorized("Invalid or expired API key.");
  const ctx = await customerAuth.$context;
  const user = await ctx.internalAdapter.findUserById(key.ownerId);
  if (!user || (user.status && user.status !== "active")) throw forbidden("This account is disabled.");
  ApiKey.updateOne({ _id: key._id }, { lastUsedAt: new Date() }).catch(() => undefined);
  return { id: user.id, email: user.email, name: user.name, via: "api_key", scopes: key.scopes };
}

/**
 * Requires a signed-in, active customer (cookie session, or an API key for
 * non-browser clients such as the future MCP server).
 */
export function requireCustomer(customerAuth, { scope } = {}) {
  return async (req, _res, next) => {
    try {
      const fromKey = await customerFromApiKey(req, customerAuth);
      if (fromKey) {
        if (scope && !fromKey.scopes.includes(scope)) throw forbidden("This API key does not allow that action.");
        req.customer = fromKey;
        return next();
      }
      const session = await customerAuth.api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (!session) throw unauthorized();
      if (session.user.status && session.user.status !== "active") throw forbidden("This account is disabled. Contact support.");
      req.customer = { id: session.user.id, email: session.user.email, name: session.user.name, phone: session.user.phone ?? "", company: session.user.company ?? "", via: "session" };
      next();
    } catch (error) {
      next(error);
    }
  };
}

/* ---------------------------------- staff --------------------------------- */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Paths a staff member may use before finishing MFA setup / forced password change. */
const ONBOARDING_PATHS = ["/api/admin/me", "/api/admin/me/password"];

/**
 * Requires a staff session from the admin auth instance with:
 *  - active account, MFA enabled (mandatory), password already changed after invite
 *  - same-origin admin requests for writes (CSRF defence in addition to SameSite cookies)
 *  - the given permission for the staff member's role
 */
export function requireStaff(adminAuth, permission) {
  return async (req, _res, next) => {
    try {
      const env = getEnv();
      if (!SAFE_METHODS.has(req.method)) {
        const origin = req.get("origin");
        if (origin && origin !== env.ADMIN_URL) throw forbidden("Cross-site admin request blocked.", "BAD_ORIGIN");
      }
      const session = await adminAuth.api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (!session) throw unauthorized("Please sign in to the admin panel.");
      const user = session.user;
      if (user.status !== "active") throw forbidden("This staff account is disabled.", "ACCOUNT_DISABLED");

      const onboardingPath = ONBOARDING_PATHS.includes(req.originalUrl.split("?")[0]);
      if (!onboardingPath) {
        if (!user.twoFactorEnabled) throw forbidden("Set up two-factor authentication before using the admin panel.", "MFA_REQUIRED");
        if (user.mustChangePassword) throw forbidden("Change your temporary password before continuing.", "PASSWORD_CHANGE_REQUIRED");
      }
      if (permission && !can(user.role, permission)) throw forbidden();

      req.staff = { id: user.id, email: user.email, name: user.name, role: user.role, twoFactorEnabled: Boolean(user.twoFactorEnabled), mustChangePassword: Boolean(user.mustChangePassword), sessionId: session.session.id };
      next();
    } catch (error) {
      next(error);
    }
  };
}
