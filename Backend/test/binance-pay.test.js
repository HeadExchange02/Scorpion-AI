import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { after, before, describe, test } from "node:test";
import request from "supertest";
import { ADMIN, FRONTEND, setup, signUpCustomer, staffSignIn } from "./helpers.js";

const OWNER = { email: "owner@example.com", password: "Owner-Strong-Pass-2026!", name: "Owner" };
const DAY = 86_400_000;
let ctx;
let models;
let agent;

const checkout = (who, agentSlug = "crypto-bot") => who.agent.post("/api/payments/binance/checkout").set("origin", FRONTEND).send({ agentSlug });
const sendWebhook = ({ headers, body }) => request(ctx.app).post("/api/payments/binance/webhook").set(headers).send(body);
const tradeNoOf = (orderId) => `SA${orderId}`;
const binanceOrder = (orderId) => ctx.binance.state.orders.get(tradeNoOf(orderId));
const myAgents = async (who) => (await who.agent.get("/api/me/agents")).body.data;

before(async () => {
  ctx = await setup();
  models = await import("../src/models/index.js");
  agent = await models.Agent.create({
    slug: "crypto-bot",
    name: "Crypto Bot",
    status: "published",
    availability: "available",
    price: { amount: 50000, currency: "BDT" },
    priceUsdt: 500, // 5.00 USDT
    billing: "month",
    n8n: { webhookPath: "webhook/crypto-bot" },
    inputSchema: { type: "object", required: ["question"], properties: { question: { type: "string", minLength: 3 } }, additionalProperties: false },
  });
  await models.Agent.create({ slug: "bdt-only", name: "BDT Only", status: "published", availability: "available", price: { amount: 50000, currency: "BDT" }, billing: "month" });
});
after(async () => ctx?.teardown());

describe("Binance Pay checkout", () => {
  test("switched on, needs a signed-in customer from our own site", async () => {
    const config = await request(ctx.app).get("/api/payments/config");
    assert.deepEqual(config.body.data, { bkash: true, binancePay: true });
    const anon = await request(ctx.app).post("/api/payments/binance/checkout").set("origin", FRONTEND).send({ agentSlug: "crypto-bot" });
    assert.equal(anon.status, 401);
    const buyer = await signUpCustomer(ctx.app, { email: "cross@example.com" });
    const cross = await buyer.agent.post("/api/payments/binance/checkout").set("origin", "https://evil.example").send({ agentSlug: "crypto-bot" });
    assert.equal(cross.status, 403);
  });

  test("agents without a USDT price cannot be bought with Binance Pay", async () => {
    const buyer = await signUpCustomer(ctx.app, { email: "bdt@example.com" });
    const res = await checkout(buyer, "bdt-only");
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "NOT_PURCHASABLE");
  });

  test("creates a signed USDT order with our invoice, return and webhook URLs", async () => {
    const buyer = await signUpCustomer(ctx.app, { email: "create@example.com" });
    const res = await checkout(buyer);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.match(res.body.data.checkoutUrl, /^https:\/\/pay\.binance\.example\/checkout\//);
    const { orderId } = res.body.data;
    const create = ctx.binance.state.calls.filter((call) => call.path === "/binancepay/openapi/v3/order").at(-1).data;
    assert.equal(create.orderAmount, "5.00");
    assert.equal(create.currency, "USDT");
    assert.equal(create.merchantTradeNo, tradeNoOf(orderId));
    assert.ok(/^[A-Za-z0-9]{1,32}$/.test(create.merchantTradeNo), "Binance allows letters and digits only, max 32");
    assert.equal(create.returnUrl, `${FRONTEND}/api/payments/binance/return/${orderId}`);
    assert.equal(create.cancelUrl, `${FRONTEND}/api/payments/binance/cancel/${orderId}`);
    assert.equal(create.webhookUrl, "http://localhost:4000/api/payments/binance/webhook");
    assert.equal(ctx.binance.state.badSignatures, 0, "every request was signed correctly");

    const order = await models.Order.findById(orderId).lean();
    assert.equal(order.status, "pending");
    assert.equal(order.method, "binance_pay");
    assert.deepEqual(order.amount, { amount: 500, currency: "USDT" });
    assert.equal(order.gateway.invoice, tradeNoOf(orderId));
    assert.ok(order.gateway.paymentId, "prepayId stored");
  });

  test("coming back without paying (or cancelling) unlocks nothing", async () => {
    const buyer = await signUpCustomer(ctx.app, { email: "unpaid@example.com" });
    const { orderId } = (await checkout(buyer)).body.data;
    const back = await request(ctx.app).get(`/api/payments/binance/return/${orderId}`);
    assert.equal(back.status, 303);
    assert.match(back.headers.location, /^http:\/\/localhost:3000\/portal\/payment\?result=pending&agent=crypto-bot/);
    const cancel = await request(ctx.app).get(`/api/payments/binance/cancel/${orderId}`);
    assert.match(cancel.headers.location, /result=cancelled/);
    assert.match(cancel.headers.location, /via=binance/);
    assert.equal((await models.Order.findById(orderId).lean()).status, "pending", "kept pending so a late payment is not lost");
    assert.equal((await myAgents(buyer)).length, 0);
    const run = await buyer.agent.post("/api/agents/crypto-bot/run").set("origin", FRONTEND).send({ input: { question: "Hello" } });
    assert.equal(run.status, 403);
  });

  test("a made-up order id unlocks nothing", async () => {
    const back = await request(ctx.app).get("/api/payments/binance/return/64b7f0c2a1b2c3d4e5f60718");
    assert.match(back.headers.location, /result=unknown/);
    const bad = await request(ctx.app).get("/api/payments/binance/return/not-an-id");
    assert.match(bad.headers.location, /result=unknown/);
  });

  test("a webhook with a bad signature is rejected, even if the order is paid", async () => {
    const buyer = await signUpCustomer(ctx.app, { email: "forged@example.com" });
    const { orderId } = (await checkout(buyer)).body.data;
    binanceOrder(orderId).status = "PAID";
    const { privateKey: attackerKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const forged = await sendWebhook(ctx.binance.webhook(tradeNoOf(orderId), { key: attackerKey }));
    assert.equal(forged.status, 401);
    const unknownCert = await sendWebhook(ctx.binance.webhook(tradeNoOf(orderId), { serial: "00000000000000000000000000000000" }));
    assert.equal(unknownCert.status, 401);
    const tampered = ctx.binance.webhook(tradeNoOf(orderId));
    tampered.body = tampered.body.replace("PAY_SUCCESS", "PAY_SUCCESS ");
    assert.equal((await sendWebhook(tampered)).status, 401);
    const unsigned = await request(ctx.app).post("/api/payments/binance/webhook").send({ bizType: "PAY", bizStatus: "PAY_SUCCESS", data: JSON.stringify({ merchantTradeNo: tradeNoOf(orderId) }) });
    assert.equal(unsigned.status, 401);
    assert.equal((await models.Order.findById(orderId).lean()).status, "pending");
    assert.equal((await myAgents(buyer)).length, 0);
  });

  test("a signed webhook only triggers a check: if Binance says unpaid, nothing unlocks", async () => {
    const buyer = await signUpCustomer(ctx.app, { email: "liar@example.com" });
    const { orderId } = (await checkout(buyer)).body.data;
    const res = await sendWebhook(ctx.binance.webhook(tradeNoOf(orderId), { extra: { totalFee: 5 } }));
    assert.equal(res.status, 200);
    assert.equal((await models.Order.findById(orderId).lean()).status, "pending");
    assert.equal((await myAgents(buyer)).length, 0);
  });

  let buyer;
  let firstExpiry;
  test("paid + signed webhook: order paid and agent unlocked for 30 days, exactly once", async () => {
    buyer = await signUpCustomer(ctx.app, { email: "buyer@example.com" });
    const { orderId } = (await checkout(buyer)).body.data;
    binanceOrder(orderId).status = "PAID";
    const res = await sendWebhook(ctx.binance.webhook(tradeNoOf(orderId)));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { returnCode: "SUCCESS", returnMessage: null });

    const order = await models.Order.findById(orderId).lean();
    assert.equal(order.status, "paid");
    assert.equal(order.reference, `BTX${binanceOrder(orderId).prepayId}`);
    const mine = await myAgents(buyer);
    assert.equal(mine[0].state, "active");
    firstExpiry = new Date(mine[0].expiresAt);
    assert.ok(Math.abs(firstExpiry - (Date.now() + 30 * DAY)) < 60_000);
    const run = await buyer.agent.post("/api/agents/crypto-bot/run").set("origin", FRONTEND).send({ input: { question: "Hello" } });
    assert.equal(run.status, 200, JSON.stringify(run.body));

    // Replays and the browser return change nothing.
    assert.equal((await sendWebhook(ctx.binance.webhook(tradeNoOf(orderId)))).status, 200);
    const back = await request(ctx.app).get(`/api/payments/binance/return/${orderId}`);
    assert.match(back.headers.location, /result=paid&agent=crypto-bot/);
    assert.equal(await models.EntitlementEvent.countDocuments({ userId: buyer.user.id, action: "grant" }), 1);
    // Webhook certificates are cached, not fetched for every notice.
    assert.ok(ctx.binance.state.certCalls <= 2);
  });

  test("the return URL confirms the payment if the webhook never arrives, and renews on top", async () => {
    const { orderId } = (await checkout(buyer)).body.data;
    binanceOrder(orderId).status = "PAID";
    const back = await request(ctx.app).get(`/api/payments/binance/return/${orderId}`);
    assert.match(back.headers.location, /result=paid/);
    const expiry = new Date((await myAgents(buyer))[0].expiresAt);
    assert.ok(Math.abs(expiry - (firstExpiry.getTime() + 30 * DAY)) < 60_000);
  });

  for (const [name, change] of [
    ["amount is lower", { paidAmount: "1.00" }],
    ["amount is a fraction off", { paidAmount: "4.99999999" }],
    ["currency is different", { paidCurrency: "BUSD" }],
    ["currency is missing", { paidCurrency: "" }],
  ]) {
    test(`a paid order whose ${name} never grants access`, async () => {
      const other = await signUpCustomer(ctx.app, { email: `mismatch-${name.replace(/\W+/g, "-")}@example.com` });
      const { orderId } = (await checkout(other)).body.data;
      Object.assign(binanceOrder(orderId), { status: "PAID", ...change });
      await sendWebhook(ctx.binance.webhook(tradeNoOf(orderId)));
      const order = await models.Order.findById(orderId).lean();
      assert.equal(order.status, "failed");
      assert.match(order.gateway.lastError, /did not match/);
      assert.equal((await myAgents(other)).length, 0);
    });
  }

  test("admin lock wins: locked customers cannot pay, and payments never unlock", async () => {
    const entitlement = await models.Entitlement.findOne({ userId: buyer.user.id, agentId: agent._id });
    const { orderId } = (await checkout(buyer)).body.data;
    await models.Entitlement.updateOne({ _id: entitlement._id }, { status: "locked", lockedReason: "Chargeback" });
    binanceOrder(orderId).status = "PAID";
    await sendWebhook(ctx.binance.webhook(tradeNoOf(orderId)));
    assert.equal((await models.Entitlement.findById(entitlement._id).lean()).status, "locked");
    const order = await models.Order.findById(orderId).lean();
    assert.equal(order.status, "paid");
    assert.match(order.note, /access not changed/);

    const blocked = await checkout(buyer);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, "ACCESS_ON_HOLD");
    await models.Entitlement.updateOne({ _id: entitlement._id }, { status: "active", lockedReason: "" });
  });

  test("Binance down during the webhook: 500 so Binance retries; admin re-check settles it", async () => {
    const { seedSuperAdmin } = await import("../scripts/seed.js");
    await seedSuperAdmin(ctx.adminAuth, OWNER);
    const owner = await staffSignIn(ctx.app, OWNER);
    const other = await signUpCustomer(ctx.app, { email: "retry@example.com" });
    const { orderId } = (await checkout(other)).body.data;
    binanceOrder(orderId).status = "PAID";
    const hook = ctx.binance.webhook(tradeNoOf(orderId)); // certificates are already cached
    ctx.binance.state.down = true;
    try {
      const res = await sendWebhook(hook);
      assert.equal(res.status, 500);
      assert.equal((await models.Order.findById(orderId).lean()).status, "pending");
    } finally {
      ctx.binance.state.down = false;
    }
    const check = await owner.agent.post(`/api/admin/orders/${orderId}/recheck`).set("origin", ADMIN).send({});
    assert.equal(check.status, 200, JSON.stringify(check.body));
    assert.equal(check.body.data.status, "paid");
    assert.equal((await myAgents(other))[0].state, "active");

    // An order Binance closed is marked cancelled on re-check.
    const late = await signUpCustomer(ctx.app, { email: "expired@example.com" });
    const second = (await checkout(late)).body.data.orderId;
    binanceOrder(second).status = "EXPIRED";
    const closed = await owner.agent.post(`/api/admin/orders/${second}/recheck`).set("origin", ADMIN).send({});
    assert.equal(closed.body.data.status, "cancelled");
    assert.equal((await myAgents(late)).length, 0);
  });
});

describe("payment matching (unit)", () => {
  test("amount, currency and invoice must all match for Binance Pay", async () => {
    const { matches } = await import("../src/services/payments.service.js");
    const order = { method: "binance_pay", amount: { amount: 500, currency: "USDT" }, gateway: { invoice: "SA1" } };
    const ok = { amount: "5.00", currency: "USDT", invoice: "SA1" };
    assert.equal(matches(order, ok), true);
    assert.equal(matches(order, { ...ok, amount: "5.00000000" }), true);
    assert.equal(matches(order, { ...ok, amount: "5.001" }), false);
    assert.equal(matches(order, { ...ok, amount: "4.99" }), false);
    assert.equal(matches(order, { ...ok, amount: null }), false);
    assert.equal(matches(order, { ...ok, amount: "abc" }), false);
    assert.equal(matches(order, { ...ok, currency: "USDC" }), false);
    assert.equal(matches(order, { ...ok, currency: null }), false);
    assert.equal(matches(order, { ...ok, invoice: "SA2" }), false);
    assert.equal(matches(order, { ...ok, invoice: null }), false);
  });

  test("bKash keeps its rules (BDT, invoice optional on some answers)", async () => {
    const { matches } = await import("../src/services/payments.service.js");
    const order = { method: "bkash", amount: { amount: 50000, currency: "BDT" }, gateway: { invoice: "SA1" } };
    assert.equal(matches(order, { amount: "500.00", currency: "BDT", invoice: "SA1" }), true);
    assert.equal(matches(order, { amount: "500.00", currency: null, invoice: null }), true);
    assert.equal(matches(order, { amount: "1.00", currency: "BDT", invoice: "SA1" }), false);
    assert.equal(matches(order, { amount: "500.00", currency: "USD", invoice: "SA1" }), false);
  });

  test("request signature is uppercase HMAC-SHA512 of timestamp, nonce and body", async () => {
    const { signRequest } = await import("../src/services/binance-pay.service.js");
    const sig = signRequest("1700000000000", "a".repeat(32), '{"x":1}', "secret");
    assert.match(sig, /^[0-9A-F]{128}$/);
  });
});
