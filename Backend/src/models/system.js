import { defineModel } from "../db/model.js";

export const AuditLog = defineModel("AuditLog", "audit_logs", { actorType: "text", actorId: "text", actorEmail: "text", action: "text", entity: "text", entityId: "text", summary: "text", ipHash: "text" }, { updatedAt: false });

/**
 * API keys for non-browser clients (reserved for the MCP server and integrations).
 * Only a SHA-256 hash is stored; the raw key is shown once at creation.
 */
export const ApiKey = defineModel("ApiKey", "api_keys", { ownerType: "text", ownerId: "text", name: "text", prefix: "text", keyHash: "text", scopes: "tags", lastUsedAt: "date", expiresAt: "date", revokedAt: "date" });
