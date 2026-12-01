import { logger } from "../config/logger.js";
import { AuditLog } from "../models/index.js";

/** Records an audit entry. Never throws: auditing must not break a user flow. Never pass secrets. */
export async function audit({ actor, actorType = "staff", action, entity, entityId = null, summary = "", ipHash = null }) {
  try {
    await AuditLog.create({
      actorType,
      actorId: actor?.id ?? null,
      actorEmail: actor?.email ?? null,
      action,
      entity,
      entityId: entityId ? String(entityId) : null,
      summary: String(summary).slice(0, 400),
      ipHash,
    });
  } catch (error) {
    logger.warn("Audit write failed", { err: error, action });
  }
}
