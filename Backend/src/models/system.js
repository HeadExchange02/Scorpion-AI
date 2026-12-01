import mongoose from "mongoose";
import { Schema } from "./_shared.js";

const model = (name, schema) => mongoose.models[name] ?? mongoose.model(name, schema);

const AuditLogSchema = new Schema(
  {
    actorType: { type: String, enum: ["staff", "customer", "system", "public"], default: "staff" },
    actorId: { type: String, default: null, index: true },
    actorEmail: { type: String, default: null },
    action: { type: String, required: true, index: true },
    entity: { type: String, required: true },
    entityId: { type: String, default: null },
    summary: { type: String, default: "", maxlength: 400 },
    ipHash: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
AuditLogSchema.index({ createdAt: -1 });

/**
 * API keys for non-browser clients (reserved for the MCP server and integrations).
 * Only a SHA-256 hash is stored; the raw key is shown once at creation.
 */
const ApiKeySchema = new Schema(
  {
    ownerType: { type: String, enum: ["customer", "staff"], required: true },
    ownerId: { type: String, required: true, index: true },
    name: { type: String, required: true, maxlength: 80 },
    prefix: { type: String, required: true },
    keyHash: { type: String, required: true, unique: true },
    scopes: { type: [String], default: ["agents:run"] },
    lastUsedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const AuditLog = model("AuditLog", AuditLogSchema);
export const ApiKey = model("ApiKey", ApiKeySchema);
