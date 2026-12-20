import { defineModel } from "../db/model.js";

/**
 * One customer's access to one agent. The server checks this on every run:
 * status must be `active`, startsAt <= now and (expiresAt empty or > now).
 */
export const Entitlement = defineModel("Entitlement", "entitlements", {
  userId: "text",
  agentId: "uuid",
  status: "text",
  startsAt: "date",
  expiresAt: "date",
  source: "text",
  orderId: "uuid",
  lockedReason: "text",
  grantedBy: "text",
  note: "text",
  expiryNotifiedAt: "date",
});

/** Append-only history of every access change. */
export const EntitlementEvent = defineModel("EntitlementEvent", "entitlement_events", { entitlementId: "uuid", userId: "text", agentId: "uuid", action: "text", before: "json", after: "json", reason: "text", actorId: "text", actorEmail: "text" }, { updatedAt: false });

/**
 * Payments: recorded by admin (manual), created by the bKash checkout, or sent by the
 * customer to the Binance UID ("binance_uid": pending until admin approves it).
 * `gateway` holds the bKash details: provider, paymentId (bKash's id), invoice (ours), trxId,
 * transactionStatus, payerAccount, lastError, completedAt.
 */
export const Order = defineModel("Order", "orders", { userId: "text", agentId: "uuid", amount: "money", method: "text", reference: "text", status: "text", periodDays: "int", note: "text", recordedBy: "text", gateway: "json" });
