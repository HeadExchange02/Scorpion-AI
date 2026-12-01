import mongoose from "mongoose";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { Agent, Entitlement, Order } from "../models/index.js";
import { HttpError, badRequest, forbidden, notFound } from "../utils/http.js";
import { getSettings } from "./content.service.js";
import { audit } from "./audit.service.js";
import { createPayment, executePayment, queryPayment, toBkashAmount } from "./bkash.service.js";
import { entitlementState, grantAccess } from "./entitlements.service.js";

/**
 * Selling agents online with bKash. A paid order creates or extends the
 * customer's Entitlement; admin locks always win over payments.
 */

const PERIOD_DAYS = { month: 30, year: 365, one_time: null };
const SYSTEM_ACTOR = { id: null, email: "bkash" };

/** Can this agent be bought online right now? */
export function purchaseInfo(agent) {
  if (!agent || agent.deletedAt) return { purchasable: false, reason: "Agent not found." };
  if (agent.status !== "published" || agent.availability !== "available") return { purchasable: false, reason: "This agent is not on sale yet." };
  if (!(agent.price?.amount > 0)) return { purchasable: false, reason: "This agent has no online price. Please contact us." };
  if ((agent.price.currency ?? "BDT") !== "BDT") return { purchasable: false, reason: "bKash only accepts BDT prices. Please contact us." };
  if (!(agent.billing in PERIOD_DAYS)) return { purchasable: false, reason: "This agent has custom pricing. Please contact us." };
  return { purchasable: true, amount: agent.price.amount, currency: "BDT", periodDays: PERIOD_DAYS[agent.billing] };
}

function callbackUrl() {
  const env = getEnv();
  return env.BKASH_CALLBACK_URL || `${env.FRONTEND_URL.replace(/\/$/, "")}/api/payments/bkash/callback`;
}

/** Step 1: customer clicks "Buy with bKash". Returns the bKash page to send them to. */
export async function startBkashCheckout({ userId, slug }) {
  const agent = await Agent.findOne({ slug: String(slug).toLowerCase(), deletedAt: null }).lean();
  if (!agent) throw notFound("Agent not found.");
  const info = purchaseInfo(agent);
  if (!info.purchasable) throw new HttpError(409, info.reason, "NOT_PURCHASABLE");

  const existing = await Entitlement.findOne({ userId: String(userId), agentId: agent._id }).lean();
  const state = entitlementState(existing);
  if (state === "locked" || state === "revoked") throw forbidden("Your access to this agent is on hold. Please contact support before paying.", "ACCESS_ON_HOLD");
  if (state === "active" && !existing.expiresAt) throw new HttpError(409, "You already own this agent.", "ALREADY_OWNED");

  const order = await Order.create({
    userId: String(userId),
    agentId: agent._id,
    amount: { amount: info.amount, currency: "BDT" },
    method: "bkash",
    status: "pending",
    periodDays: info.periodDays,
    note: `Online purchase: ${agent.name}`,
    gateway: { provider: "bkash" },
  });
  const invoice = `SA${String(order._id)}`;
  try {
    const { paymentId, bkashURL } = await createPayment({ amountMinor: info.amount, invoice, payerReference: String(userId), callbackURL: callbackUrl() });
    await Order.updateOne({ _id: order._id }, { "gateway.paymentId": paymentId, "gateway.invoice": invoice });
    return { orderId: String(order._id), bkashURL };
  } catch (error) {
    await Order.updateOne({ _id: order._id }, { status: "failed", "gateway.invoice": invoice, "gateway.lastError": String(error.message).slice(0, 300) });
    throw error;
  }
}

/** Grants or extends access for a paid order (admin locks are never overridden). */
async function grantForOrder(order, actor = SYSTEM_ACTOR, label = "bKash order") {
  const existing = await Entitlement.findOne({ userId: order.userId, agentId: order.agentId }).lean();
  const state = entitlementState(existing);
  if (state === "locked" || state === "revoked") {
    await Order.updateOne({ _id: order._id }, { note: `${order.note} | Paid while access was ${state}; access not changed. Review in admin.`.slice(0, 1000) });
    return null;
  }
  const now = new Date();
  let startsAt = now;
  let expiresAt = null;
  if (order.periodDays) {
    // Renewal: add the paid days on top of time the customer still has.
    const base = state === "active" && existing.expiresAt && existing.expiresAt > now ? existing.expiresAt : now;
    if (state === "active") startsAt = existing.startsAt ?? now;
    expiresAt = new Date(base.getTime() + order.periodDays * 86_400_000);
  }
  return grantAccess({ userId: order.userId, agentId: order.agentId, startsAt, expiresAt, source: "purchase", orderId: order._id, note: `${label} ${order._id}`, actor });
}

/** Marks a pending order paid exactly once (safe against double callbacks), then grants access. */
async function markPaid(order, payment) {
  const paid = await Order.findOneAndUpdate(
    { _id: order._id, status: "pending" },
    { status: "paid", reference: payment.trxId ?? "", "gateway.trxId": payment.trxId, "gateway.transactionStatus": payment.transactionStatus, "gateway.payerAccount": payment.payerAccount, "gateway.completedAt": new Date(), "gateway.lastError": "" },
    { new: true },
  ).lean();
  if (!paid) return Order.findById(order._id).lean(); // another request already finished it
  await audit({ actor: SYSTEM_ACTOR, actorType: "system", action: "order.paid", entity: "order", entityId: paid._id, summary: `bKash ${payment.trxId} ${toBkashAmount(paid.amount.amount)} BDT for user ${paid.userId}` });
  await grantForOrder(paid);
  return paid;
}

/** Checks the bKash answer matches what we asked for. */
function matches(order, payment) {
  const amountOk = payment.amount !== null && Math.round(Number(payment.amount) * 100) === order.amount.amount;
  const invoiceOk = !payment.invoice || payment.invoice === order.gateway?.invoice;
  const currencyOk = !payment.currency || payment.currency === "BDT";
  return amountOk && invoiceOk && currencyOk;
}

async function settle(order, payment) {
  if (payment.completed && matches(order, payment)) return markPaid(order, payment);
  if (payment.completed) {
    logger.error("bKash payment does not match the order", { orderId: String(order._id), amount: payment.amount, invoice: payment.invoice });
    await Order.updateOne({ _id: order._id, status: "pending" }, { status: "failed", "gateway.trxId": payment.trxId, "gateway.transactionStatus": payment.transactionStatus, "gateway.lastError": "Paid amount or invoice did not match. Review before granting access." });
  } else {
    await Order.updateOne({ _id: order._id, status: "pending" }, { status: "failed", "gateway.transactionStatus": payment.transactionStatus, "gateway.lastError": payment.message });
  }
  return Order.findById(order._id).lean();
}

/**
 * Step 2: bKash sends the customer back with ?paymentID=&status=.
 * The status in the URL is only used to skip execute for cancel/failure;
 * a payment is marked paid only after bKash's execute (or query) says Completed.
 * Returns { outcome: "paid"|"cancelled"|"failed"|"unknown", order, agentSlug }.
 */
export async function handleBkashCallback({ paymentId, status }) {
  if (!paymentId || typeof paymentId !== "string" || paymentId.length > 100) return { outcome: "unknown" };
  let order = await Order.findOne({ "gateway.paymentId": paymentId }).lean();
  if (!order) return { outcome: "unknown" };
  const agent = await Agent.findById(order.agentId).select("slug").lean();
  const done = (current) => ({ outcome: current.status === "paid" ? "paid" : current.status === "cancelled" ? "cancelled" : current.status === "pending" ? "pending" : "failed", order: current, agentSlug: agent?.slug ?? "" });

  if (order.status !== "pending") return done(order);
  if (status !== "success") {
    await Order.updateOne({ _id: order._id, status: "pending" }, { status: status === "cancel" ? "cancelled" : "failed", "gateway.transactionStatus": String(status ?? "").slice(0, 40) });
    return done(await Order.findById(order._id).lean());
  }

  let payment;
  try {
    payment = await executePayment(paymentId);
    // Execute can fail if it already ran (e.g. a double click); the query tells us the truth.
    if (!payment.completed) payment = await queryPayment(paymentId);
  } catch (error) {
    logger.warn("bKash execute failed, trying query", { orderId: String(order._id), err: error });
    try {
      payment = await queryPayment(paymentId);
    } catch (queryError) {
      // Leave the order pending so admin (or the customer re-visiting) can re-check it later.
      await Order.updateOne({ _id: order._id }, { "gateway.lastError": String(queryError.message).slice(0, 300) });
      return done(order);
    }
  }
  order = await settle(order, payment);
  return done(order);
}

/** Admin: re-check a pending bKash order (e.g. the customer closed the browser before returning). */
export async function recheckBkashOrder(orderId, actor) {
  if (!mongoose.isValidObjectId(orderId)) throw badRequest("Invalid order id.");
  const order = await Order.findById(orderId).lean();
  if (!order) throw notFound("Order not found.");
  if (order.method !== "bkash" || !order.gateway?.paymentId) throw badRequest("This is not an online bKash order.");
  if (order.status !== "pending") return order;
  const payment = await queryPayment(order.gateway.paymentId);
  await audit({ actor, action: "order.recheck", entity: "order", entityId: order._id, summary: `bKash status: ${payment.transactionStatus || payment.message}` });
  if (payment.completed) return settle(order, payment);
  if (!payment.ok || ["Initiated", "Inprogress", "Pending Authorized"].includes(payment.transactionStatus)) {
    // bKash has no final answer yet: keep the order pending.
    await Order.updateOne({ _id: order._id }, { "gateway.transactionStatus": payment.transactionStatus, "gateway.lastError": payment.ok ? "" : payment.message });
    return Order.findById(order._id).lean();
  }
  return settle(order, payment);
}

/** Customer: their orders, newest first. */
export async function listOrdersForUser(userId) {
  const orders = await Order.find({ userId: String(userId) }).populate({ path: "agentId", select: "slug name" }).sort({ createdAt: -1 }).limit(100).lean();
  return orders.map((order) => ({
    id: String(order._id),
    agent: order.agentId ? { slug: order.agentId.slug, name: order.agentId.name } : null,
    amount: order.amount,
    method: order.method,
    status: order.status,
    reference: order.reference,
    periodDays: order.periodDays,
    createdAt: order.createdAt,
  }));
}

/* ------------------------- manual Binance (pay to UID) ------------------------- */

/** The Binance UID customers pay to, from admin Settings. `enabled` is false when no UID is set. */
export async function binanceUidConfig() {
  const settings = await getSettings();
  const uid = String(settings.binanceUid ?? "").trim();
  return { enabled: /^\d{5,20}$/.test(uid), uid, name: settings.binanceName ?? "", qrUrl: settings.binanceQrUrl ?? "" };
}

/** Can this agent be bought with a manual Binance (USDT) payment? */
export function binancePurchaseInfo(agent) {
  if (!agent || agent.deletedAt) return { purchasable: false, reason: "Agent not found." };
  if (agent.status !== "published" || agent.availability !== "available") return { purchasable: false, reason: "This agent is not on sale yet." };
  if (!(agent.priceUsdt > 0)) return { purchasable: false, reason: "This agent has no USDT price. Please contact us." };
  if (!(agent.billing in PERIOD_DAYS)) return { purchasable: false, reason: "This agent has custom pricing. Please contact us." };
  return { purchasable: true, amount: agent.priceUsdt, currency: "USDT", periodDays: PERIOD_DAYS[agent.billing] };
}

/**
 * Customer: "I sent USDT to your Binance UID, here is the Binance order ID."
 * Creates a pending order. Nothing is unlocked until admin checks Binance and approves it.
 */
export async function submitBinanceUidOrder({ userId, slug, binanceOrderId }) {
  const config = await binanceUidConfig();
  if (!config.enabled) throw new HttpError(409, "Binance payment is not available right now.", "BINANCE_OFF");
  const agent = await Agent.findOne({ slug: String(slug).toLowerCase(), deletedAt: null }).lean();
  if (!agent) throw notFound("Agent not found.");
  const info = binancePurchaseInfo(agent);
  if (!info.purchasable) throw new HttpError(409, info.reason, "NOT_PURCHASABLE");

  const existing = await Entitlement.findOne({ userId: String(userId), agentId: agent._id }).lean();
  const state = entitlementState(existing);
  if (state === "locked" || state === "revoked") throw forbidden("Your access to this agent is on hold. Please contact support before paying.", "ACCESS_ON_HOLD");
  if (state === "active" && !existing.expiresAt) throw new HttpError(409, "You already own this agent.", "ALREADY_OWNED");

  const reference = String(binanceOrderId).trim();
  const reused = await Order.exists({ method: "binance_uid", reference, status: { $in: ["pending", "paid"] } });
  if (reused) throw new HttpError(409, "This Binance order ID has already been submitted.", "DUPLICATE_REFERENCE");
  const waiting = await Order.exists({ userId: String(userId), agentId: agent._id, method: "binance_uid", status: "pending" });
  if (waiting) throw new HttpError(409, "You already have a Binance payment waiting for confirmation for this agent.", "ALREADY_PENDING");

  const order = await Order.create({
    userId: String(userId),
    agentId: agent._id,
    amount: { amount: info.amount, currency: "USDT" },
    method: "binance_uid",
    reference,
    status: "pending",
    periodDays: info.periodDays,
    note: `Binance UID payment: ${agent.name} (sent to UID ${config.uid})`,
  });
  await audit({ actor: { id: String(userId), email: "customer" }, actorType: "customer", action: "order.binance_submitted", entity: "order", entityId: order._id, summary: `Binance order ${reference}, ${(info.amount / 100).toFixed(2)} USDT for ${agent.slug}` });
  return { orderId: String(order._id), status: order.status, amount: order.amount };
}

async function pendingBinanceOrder(orderId) {
  if (!mongoose.isValidObjectId(orderId)) throw badRequest("Invalid order id.");
  const order = await Order.findById(orderId).lean();
  if (!order) throw notFound("Order not found.");
  if (order.method !== "binance_uid") throw badRequest("This is not a Binance UID order.");
  return order;
}

/** Admin: the USDT arrived in Binance. Marks the order paid once and unlocks the agent (locks still win). */
export async function approveBinanceOrder(orderId, actor) {
  const order = await pendingBinanceOrder(orderId);
  if (order.status !== "pending") throw new HttpError(409, `This order is already ${order.status}.`, "NOT_PENDING");
  const paid = await Order.findOneAndUpdate({ _id: order._id, status: "pending" }, { status: "paid", recordedBy: actor?.email ?? null }, { new: true }).lean();
  if (!paid) return Order.findById(order._id).lean();
  await audit({ actor, action: "order.approve", entity: "order", entityId: paid._id, summary: `Approved Binance order ${paid.reference} (${(paid.amount.amount / 100).toFixed(2)} USDT) for user ${paid.userId}` });
  await grantForOrder(paid, actor, "Binance order");
  return Order.findById(order._id).lean();
}

/** Admin: the payment was not found or was wrong. No access is given. */
export async function rejectBinanceOrder(orderId, reason, actor) {
  const order = await pendingBinanceOrder(orderId);
  if (order.status !== "pending") throw new HttpError(409, `This order is already ${order.status}.`, "NOT_PENDING");
  const note = `${order.note} | Rejected${reason ? `: ${reason}` : ""}`.slice(0, 1000);
  await Order.updateOne({ _id: order._id, status: "pending" }, { status: "failed", note, recordedBy: actor?.email ?? null });
  await audit({ actor, action: "order.reject", entity: "order", entityId: order._id, summary: `Rejected Binance order ${order.reference}${reason ? `: ${reason}` : ""}` });
  return Order.findById(order._id).lean();
}
