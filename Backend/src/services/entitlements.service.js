import mongoose from "mongoose";
import { Agent, Entitlement, EntitlementEvent } from "../models/index.js";
import { badRequest, notFound } from "../utils/http.js";
import { audit } from "./audit.service.js";

/**
 * Access rules for one customer and one agent. This module is the single source
 * of truth used by the website API, admin API and (later) the MCP server.
 * Functions take plain values, not Express objects.
 */

/** Effective state at `now`: active | scheduled | expired | locked | revoked */
export function entitlementState(entitlement, now = new Date()) {
  if (!entitlement) return "none";
  if (entitlement.status === "revoked") return "revoked";
  if (entitlement.status === "locked") return "locked";
  if (entitlement.startsAt && entitlement.startsAt > now) return "scheduled";
  if (entitlement.expiresAt && entitlement.expiresAt <= now) return "expired";
  return "active";
}

const DENIAL_MESSAGES = {
  none: "You have not bought this agent yet.",
  revoked: "Your access to this agent was removed.",
  locked: "Your access to this agent is locked. Contact support.",
  scheduled: "Your access to this agent has not started yet.",
  expired: "Your access to this agent has expired. Renew to keep using it.",
};

/** The gate. Reads the database every time; nothing is trusted from the client. */
export async function checkAccess(userId, agentId, now = new Date()) {
  const entitlement = await Entitlement.findOne({ userId: String(userId), agentId }).lean();
  const state = entitlementState(entitlement, now);
  return { allowed: state === "active", state, message: DENIAL_MESSAGES[state] ?? null, entitlement };
}

function snapshot(entitlement) {
  if (!entitlement) return null;
  return { status: entitlement.status, startsAt: entitlement.startsAt, expiresAt: entitlement.expiresAt, lockedReason: entitlement.lockedReason };
}

async function record(entitlement, action, before, { actor, reason = "" }) {
  await EntitlementEvent.create({
    entitlementId: entitlement._id,
    userId: entitlement.userId,
    agentId: entitlement.agentId,
    action,
    before,
    after: snapshot(entitlement),
    reason,
    actorId: actor?.id ?? null,
    actorEmail: actor?.email ?? null,
  });
  await audit({ actor, action: `access.${action}`, entity: "entitlement", entityId: entitlement._id, summary: `${action} agent ${entitlement.agentId} for user ${entitlement.userId}${reason ? `: ${reason}` : ""}` });
}

function toDate(value, field) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw badRequest(`Invalid ${field}.`);
  return date;
}

/** Grant (or re-activate) access. Re-granting a locked/revoked entitlement makes it active again. */
export async function grantAccess({ userId, agentId, startsAt, expiresAt, durationDays, source = "admin", orderId = null, note = "", actor }) {
  if (!mongoose.isValidObjectId(agentId)) throw badRequest("Invalid agent.");
  const agent = await Agent.findOne({ _id: agentId, deletedAt: null }).lean();
  if (!agent) throw notFound("Agent not found.");
  const start = toDate(startsAt, "start date") ?? new Date();
  let end = toDate(expiresAt, "expiry date");
  if (end === undefined && durationDays) end = new Date(start.getTime() + Number(durationDays) * 86_400_000);
  if (end && end <= start) throw badRequest("Expiry must be after the start date.");

  const existing = await Entitlement.findOne({ userId: String(userId), agentId });
  const before = snapshot(existing);
  const entitlement = existing ?? new Entitlement({ userId: String(userId), agentId });
  entitlement.set({ status: "active", startsAt: start, expiresAt: end ?? null, source, orderId, note, lockedReason: "", grantedBy: actor?.email ?? null, expiryNotifiedAt: null });
  await entitlement.save();
  await record(entitlement, "grant", before, { actor, reason: note });
  return entitlement;
}

async function load(entitlementId) {
  if (!mongoose.isValidObjectId(entitlementId)) throw badRequest("Invalid access record.");
  const entitlement = await Entitlement.findById(entitlementId);
  if (!entitlement) throw notFound("Access record not found.");
  return entitlement;
}

export async function lockAccess(entitlementId, { reason = "", actor }) {
  const entitlement = await load(entitlementId);
  if (entitlement.status === "revoked") throw badRequest("This access was revoked. Grant it again instead.");
  const before = snapshot(entitlement);
  entitlement.set({ status: "locked", lockedReason: reason });
  await entitlement.save();
  await record(entitlement, "lock", before, { actor, reason });
  return entitlement;
}

export async function unlockAccess(entitlementId, { reason = "", actor }) {
  const entitlement = await load(entitlementId);
  if (entitlement.status !== "locked") throw badRequest("Only locked access can be unlocked.");
  const before = snapshot(entitlement);
  entitlement.set({ status: "active", lockedReason: "" });
  await entitlement.save();
  await record(entitlement, "unlock", before, { actor, reason });
  return entitlement;
}

/** Set, extend or clear (null = never expires) the expiry date. */
export async function setExpiry(entitlementId, { expiresAt, reason = "", actor }) {
  const entitlement = await load(entitlementId);
  const end = toDate(expiresAt, "expiry date");
  if (end && entitlement.startsAt && end <= entitlement.startsAt) throw badRequest("Expiry must be after the start date.");
  const before = snapshot(entitlement);
  entitlement.set({ expiresAt: end ?? null, expiryNotifiedAt: null });
  await entitlement.save();
  await record(entitlement, "set_expiry", before, { actor, reason });
  return entitlement;
}

export async function revokeAccess(entitlementId, { reason = "", actor }) {
  const entitlement = await load(entitlementId);
  const before = snapshot(entitlement);
  entitlement.set({ status: "revoked", lockedReason: reason });
  await entitlement.save();
  await record(entitlement, "revoke", before, { actor, reason });
  return entitlement;
}

/** Lock every active entitlement for an agent (e.g. the workflow is broken). */
export async function lockAllForAgent(agentId, { reason = "", actor }) {
  const items = await Entitlement.find({ agentId, status: "active" });
  for (const entitlement of items) {
    const before = snapshot(entitlement);
    entitlement.set({ status: "locked", lockedReason: reason });
    await entitlement.save();
    await record(entitlement, "lock", before, { actor, reason });
  }
  return items.length;
}

/** Customer view: every agent the user has a record for, with its effective state. */
export async function listForUser(userId, now = new Date()) {
  const items = await Entitlement.find({ userId: String(userId), status: { $ne: "revoked" } }).populate({ path: "agentId", select: "slug name tagline icon imageUrl runMode availability status inputSchema price priceUsdt billing deletedAt" }).sort({ createdAt: -1 }).lean();
  return items
    .filter((item) => item.agentId && !item.agentId.deletedAt)
    .map((item) => ({
      id: String(item._id),
      state: entitlementState(item, now),
      startsAt: item.startsAt,
      expiresAt: item.expiresAt,
      lockedReason: item.status === "locked" ? item.lockedReason : "",
      agent: { id: String(item.agentId._id), slug: item.agentId.slug, name: item.agentId.name, tagline: item.agentId.tagline, icon: item.agentId.icon, imageUrl: item.agentId.imageUrl, runMode: item.agentId.runMode, inputSchema: item.agentId.inputSchema, price: item.agentId.price, priceUsdt: item.agentId.priceUsdt ?? 0, billing: item.agentId.billing, runnable: item.agentId.status === "published" && item.agentId.availability === "available" },
    }));
}

/**
 * Daily job: records an `expire` event once for entitlements that passed their
 * expiry. (Access is already denied by `checkAccess` the moment they expire.)
 */
export async function recordExpired(now = new Date()) {
  const due = await Entitlement.find({ status: "active", expiresAt: { $ne: null, $lte: now }, expiryNotifiedAt: null });
  for (const entitlement of due) {
    entitlement.expiryNotifiedAt = now;
    await entitlement.save();
    await record(entitlement, "expire", snapshot(entitlement), { actor: null, reason: "Expiry date passed" });
  }
  return due.length;
}
