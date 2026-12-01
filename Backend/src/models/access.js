import mongoose from "mongoose";
import { Money, Schema } from "./_shared.js";

const model = (name, schema) => mongoose.models[name] ?? mongoose.model(name, schema);

/**
 * One customer's access to one agent. The server checks this on every run:
 * status must be `active`, startsAt <= now and (expiresAt empty or > now).
 */
const EntitlementSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    agentId: { type: Schema.Types.ObjectId, ref: "Agent", required: true, index: true },
    status: { type: String, enum: ["active", "locked", "revoked"], default: "active", index: true },
    startsAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, default: null, index: true },
    source: { type: String, enum: ["purchase", "admin", "trial"], default: "admin" },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    lockedReason: { type: String, default: "" },
    grantedBy: { type: String, default: null },
    note: { type: String, default: "" },
    expiryNotifiedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
EntitlementSchema.index({ userId: 1, agentId: 1 }, { unique: true });

/** Append-only history of every access change. */
const EntitlementEventSchema = new Schema(
  {
    entitlementId: { type: Schema.Types.ObjectId, ref: "Entitlement", required: true, index: true },
    userId: { type: String, required: true, index: true },
    agentId: { type: Schema.Types.ObjectId, required: true },
    action: { type: String, enum: ["grant", "lock", "unlock", "set_expiry", "revoke", "expire"], required: true },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    reason: { type: String, default: "" },
    actorId: { type: String, default: null },
    actorEmail: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

/** Manual payments for now; a payment-gateway webhook can create these later. */
const OrderSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    agentId: { type: Schema.Types.ObjectId, ref: "Agent", required: true },
    amount: { type: Money, default: () => ({}) },
    method: { type: String, enum: ["manual", "bkash", "nagad", "bank", "card", "sslcommerz", "stripe", "other"], default: "manual" },
    reference: { type: String, default: "" },
    status: { type: String, enum: ["pending", "paid", "refunded", "cancelled"], default: "paid", index: true },
    periodDays: { type: Number, default: null },
    note: { type: String, default: "" },
    recordedBy: { type: String, default: null },
  },
  { timestamps: true },
);

export const Entitlement = model("Entitlement", EntitlementSchema);
export const EntitlementEvent = model("EntitlementEvent", EntitlementEventSchema);
export const Order = model("Order", OrderSchema);
