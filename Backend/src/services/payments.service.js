import mongoose from "mongoose";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { Agent, Entitlement, Order } from "../models/index.js";
import { HttpError, badRequest, forbidden, notFound } from "../utils/http.js";
import { audit } from "./audit.service.js";
import { createOrder as createBinanceOrder, queryOrder as queryBinanceOrder, verifyWebhook as verifyBinanceWebhook } from "./binance-pay.service.js";
import { createPayment, executePayment, queryPayment } from "./bkash.service.js";
import { entitlementState, grantAccess } from "./entitlements.service.js";

/**
 * Selling agents online with bKash and Binance Pay. A paid order creates or
 * extends the customer's Entitlement; admin locks always win over payments.
 * Both gateways share the same rules: the order is marked paid only after the
 * gateway itself confirms it on the server, with the amount, currency and our
 * invoice number matching the order.
 */

const PERIOD_DAYS = { month: 30, year: 365, one_time: null };
const PROVIDERS = {
  bkash: { label: "bKash", actor: { id: null, email: "bkash" } },
  binance_pay: { label: "Binance Pay", actor: { id: null, email: "binance-pay" } },
};
const providerOf = (order) => PROVIDERS[order.method] ?? PROVIDERS.bkash;
/** Binance Pay prices are in USDT. */
export const BINANCE_CURRENCY = "USDT";

/** Can this agent be bought online right now, with this payment method? */
export function purchaseInfo(agent, method = "bkash") {
  if (!agent || agent.deletedAt) return { purchasable: false, reason: "Agent not found." };
  if (agent.status !== "published" || agent.availability !== "available") return { purchasable: false, reason: "This agent is not on sale yet." };
  if (!(agent.billing in PERIOD_DAYS)) return { purchasable: false, reason: "This agent has custom pricing. Please contact us." };
  if (method === "binance_pay") {
    if (!(agent.priceUsdt > 0)) return { purchasable: false, reason: "This agent has no Binance Pay price. Please contact us." };
    return { purchasable: true, amount: agent.priceUsdt, currency: BINANCE_CURRENCY, periodDays: PERIOD_DAYS[agent.billing] };
  }
  if (!(agent.price?.amount > 0)) return { purchasable: false, reason: "This agent has no online price. Please contact us." };
  if ((agent.price.currency ?? "BDT") !== "BDT") return { purchasable: false, reason: "bKash only accepts BDT prices. Please contact us." };
  return { purchasable: true, amount: agent.price.amount, currency: "BDT", periodDays: PERIOD_DAYS[agent.billing] };
}

/** Shared checks before any checkout, then a pending order. Locked customers cannot pay. */
async function createPendingOrder({ userId, slug, method }) {
  const agent = await Agent.findOne({ slug: String(slug).toLowerCase(), deletedAt: null }).lean();
  if (!agent) throw notFound("Agent not found.");
  const info = purchaseInfo(agent, method);
  if (!info.purchasable) throw new HttpError(409, info.reason, "NOT_PURCHASABLE");

  const existing = await Entitlement.findOne({ userId: String(userId), agentId: agent._id }).lean();
  const state = entitlementState(existing);
  if (state === "locked" || state === "revoked") throw forbidden("Your access to this agent is on hold. Please contact support before paying.", "ACCESS_ON_HOLD");
  if (state === "active" && !existing.expiresAt) throw new HttpError(409, "You already own this agent.", "ALREADY_OWNED");

  const order = await Order.create({
    userId: String(userId),
    agentId: agent._id,
    amount: { amount: info.amount, currency: info.currency },
    method,
    status: "pending",
    periodDays: info.periodDays,
    note: `Online purchase: ${agent.name}`,
    gateway: { provider: method },
  });
  return { agent, info, order, invoice: `SA${String(order._id)}` };
}

const formatAmount = (money) => `${(Number(money.amount) / 100).toFixed(2)} ${money.currency}`;

function callbackUrl() {
  const env = getEnv();
  return env.BKASH_CALLBACK_URL || `${env.FRONTEND_URL.replace(/\/$/, "")}/api/payments/bkash/callback`;
}

/** Step 1: customer clicks "Buy with bKash". Returns the bKash page to send them to. */
export async function startBkashCheckout({ userId, slug }) {
  const { info, order, invoice } = await createPendingOrder({ userId, slug, method: "bkash" });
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
async function grantForOrder(order) {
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
  const provider = providerOf(order);
  return grantAccess({ userId: order.userId, agentId: order.agentId, startsAt, expiresAt, source: "purchase", orderId: order._id, note: `${provider.label} order ${order._id}`, actor: provider.actor });
}

/** Marks a pending order paid exactly once (safe against double callbacks), then grants access. */
async function markPaid(order, payment) {
  const paid = await Order.findOneAndUpdate(
    { _id: order._id, status: "pending" },
    { status: "paid", reference: payment.trxId ?? "", "gateway.trxId": payment.trxId, "gateway.transactionStatus": payment.transactionStatus, "gateway.payerAccount": payment.payerAccount, "gateway.completedAt": new Date(), "gateway.lastError": "" },
    { new: true },
  ).lean();
  if (!paid) return Order.findById(order._id).lean(); // another request already finished it
  const provider = providerOf(paid);
  await audit({ actor: provider.actor, actorType: "system", action: "order.paid", entity: "order", entityId: paid._id, summary: `${provider.label} ${payment.trxId} ${formatAmount(paid.amount)} for user ${paid.userId}` });
  await grantForOrder(paid);
  return paid;
}

/**
 * Exact decimal -> integer minor units ("5.00" -> 500, "5.00000000" -> 500).
 * Anything with a non-zero digit past the cents ("4.99999999", "5.001") or
 * that is not a plain number gives null, so it can never match.
 */
export function toMinorUnits(value) {
  const match = /^(\d{1,12})(?:\.(\d{1,18}))?$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const fraction = (match[2] ?? "").padEnd(2, "0");
  if (/[^0]/.test(fraction.slice(2))) return null;
  return Number(match[1]) * 100 + Number(fraction.slice(0, 2));
}

/**
 * Checks the gateway's answer matches what we asked for. bKash may leave out the
 * invoice/currency on some answers; Binance Pay must always send both.
 */
export function matches(order, payment) {
  const strict = order.method !== "bkash";
  const amountOk = toMinorUnits(payment.amount) === order.amount.amount;
  const invoiceOk = payment.invoice ? payment.invoice === order.gateway?.invoice : !strict;
  const currencyOk = payment.currency ? payment.currency === order.amount.currency : !strict;
  return amountOk && invoiceOk && currencyOk;
}

async function settle(order, payment) {
  if (payment.final === false) {
    // The gateway has no final answer yet: keep the order pending.
    await Order.updateOne({ _id: order._id, status: "pending" }, { "gateway.transactionStatus": payment.transactionStatus });
    return Order.findById(order._id).lean();
  }
  if (payment.completed && matches(order, payment)) return markPaid(order, payment);
  if (payment.completed) {
    logger.error("Payment does not match the order", { provider: order.method, orderId: String(order._id), amount: payment.amount, currency: payment.currency, invoice: payment.invoice });
    await Order.updateOne({ _id: order._id, status: "pending" }, { status: "failed", "gateway.trxId": payment.trxId, "gateway.transactionStatus": payment.transactionStatus, "gateway.lastError": "Paid amount, currency or invoice did not match. Review before granting access." });
  } else {
    await Order.updateOne({ _id: order._id, status: "pending" }, { status: payment.cancelled ? "cancelled" : "failed", "gateway.transactionStatus": payment.transactionStatus, "gateway.lastError": payment.message });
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

/** Admin: re-check a pending online order (e.g. the customer closed the browser before returning). */
export async function recheckOrder(orderId, actor) {
  if (!mongoose.isValidObjectId(orderId)) throw badRequest("Invalid order id.");
  const order = await Order.findById(orderId).lean();
  if (!order) throw notFound("Order not found.");
  if (order.method === "binance_pay" && order.gateway?.invoice) {
    if (order.status !== "pending") return order;
    const payment = await queryBinanceOrder(order.gateway.invoice);
    await audit({ actor, action: "order.recheck", entity: "order", entityId: order._id, summary: `Binance Pay status: ${payment.transactionStatus || payment.message}` });
    return settle(order, payment);
  }
  if (order.method !== "bkash" || !order.gateway?.paymentId) throw badRequest("This is not an online payment order.");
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

/* ------------------------------ Binance Pay ------------------------------ */

function binanceUrls(orderId) {
  const env = getEnv();
  const site = env.FRONTEND_URL.replace(/\/$/, "");
  return {
    // Binance allows at most one query parameter, so the order id goes in the path.
    returnUrl: `${site}/api/payments/binance/return/${orderId}`,
    cancelUrl: `${site}/api/payments/binance/cancel/${orderId}`,
    webhookUrl: env.BINANCE_PAY_WEBHOOK_URL || `${env.API_URL.replace(/\/$/, "")}/api/payments/binance/webhook`,
  };
}

/** Step 1: customer clicks "Pay with Binance Pay". Returns Binance's checkout page. */
export async function startBinanceCheckout({ userId, slug }) {
  const { agent, info, order, invoice } = await createPendingOrder({ userId, slug, method: "binance_pay" });
  try {
    const { prepayId, checkoutUrl } = await createBinanceOrder({
      merchantTradeNo: invoice,
      amountMinor: info.amount,
      currency: info.currency,
      goodsName: agent.name,
      description: `Scorpion AI agent: ${agent.name}`,
      ...binanceUrls(String(order._id)),
    });
    await Order.updateOne({ _id: order._id }, { "gateway.paymentId": prepayId, "gateway.invoice": invoice });
    return { orderId: String(order._id), checkoutUrl };
  } catch (error) {
    await Order.updateOne({ _id: order._id }, { status: "failed", "gateway.invoice": invoice, "gateway.lastError": String(error.message).slice(0, 300) });
    throw error;
  }
}

/** Asks Binance Pay for the order status and settles it. Leaves it pending if Binance cannot be reached. */
async function confirmBinanceOrder(order, { throwOnError = false } = {}) {
  if (order.status !== "pending" || !order.gateway?.invoice) return order;
  let payment;
  try {
    payment = await queryBinanceOrder(order.gateway.invoice);
  } catch (error) {
    await Order.updateOne({ _id: order._id }, { "gateway.lastError": String(error.message).slice(0, 300) });
    if (throwOnError) throw error;
    return Order.findById(order._id).lean();
  }
  return settle(order, payment);
}

const outcomeOf = (order) => (order.status === "paid" ? "paid" : order.status === "cancelled" ? "cancelled" : order.status === "pending" ? "pending" : "failed");

/**
 * Step 2a: Binance sends the customer's browser back (return or cancel URL).
 * Nothing in the URL is trusted: we query Binance for the real status.
 */
export async function handleBinanceReturn({ orderId, cancelled = false }) {
  if (!mongoose.isValidObjectId(orderId)) return { outcome: "unknown" };
  let order = await Order.findOne({ _id: orderId, method: "binance_pay" }).lean();
  if (!order) return { outcome: "unknown" };
  const agent = await Agent.findById(order.agentId).select("slug").lean();
  order = await confirmBinanceOrder(order);
  // Customer pressed cancel and Binance has no payment: show "cancelled". The order itself
  // stays pending until Binance closes it (webhook) so a late payment is never lost.
  const outcome = cancelled && order.status === "pending" ? "cancelled" : outcomeOf(order);
  return { outcome, order, agentSlug: agent?.slug ?? "" };
}

/**
 * Step 2b: Binance Pay's server-to-server notice. The signature must verify
 * against Binance's certificate; even then the body only tells us which order
 * to look at, and the order query decides.
 * Returns { status, body } for the HTTP reply.
 */
export async function handleBinanceWebhook({ headers, rawBody, body }) {
  if (!(await verifyBinanceWebhook(headers, rawBody))) {
    logger.warn("Binance Pay webhook with a bad signature was rejected");
    return { status: 401, body: { returnCode: "FAIL", returnMessage: "Invalid signature" } };
  }
  let data = body?.data;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = null;
    }
  }
  const tradeNo = typeof data?.merchantTradeNo === "string" ? data.merchantTradeNo : "";
  const order = tradeNo ? await Order.findOne({ "gateway.invoice": tradeNo, method: "binance_pay" }).lean() : null;
  if (order) {
    try {
      await confirmBinanceOrder(order, { throwOnError: true });
    } catch {
      // Ask Binance to send the notice again later.
      return { status: 500, body: { returnCode: "FAIL", returnMessage: "Could not confirm the order yet" } };
    }
  }
  return { status: 200, body: { returnCode: "SUCCESS", returnMessage: null } };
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
