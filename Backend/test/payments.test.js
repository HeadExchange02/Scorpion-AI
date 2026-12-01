import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import request from "supertest";
import { ADMIN, FRONTEND, setup, signUpCustomer, staffSignIn } from "./helpers.js";

const OWNER = { email: "owner@example.com", password: "Owner-Strong-Pass-2026!", name: "Owner" };
let ctx;
let models;
let buyer;
let agent;

const checkout = (who, agentSlug = "sales-bot") => who.agent.post("/api/payments/bkash/checkout").set("origin", FRONTEND).send({ agentSlug });
const callback = (paymentID, status = "success") => request(ctx.app).get("/api/payments/bkash/callback").query({ paymentID, status, signature: "ignored" });
const paymentIdOf = (bkashURL) => new URL(bkashURL).searchParams.get("paymentID");
const DAY = 86_400_000;

before(async () => {
  ctx = await setup();
  models = await import("../src/models/index.js");
  agent = await models.Agent.create({
    slug: "sales-bot",
    name: "Sales Bot",
    status: "published",
    availability: "available",
    price: { amount: 50000, currency: "BDT" },
    billing: "month",
    n8n: { webhookPath: "webhook/sales-bot" },
    inputSchema: { type: "object", required: ["question"], properties: { question: { type: "string", minLength: 3 } }, additionalProperties: false },
  });
  await models.Agent.create({ slug: "soon-bot", name: "Soon Bot", status: "published", availability: "coming_soon", price: { amount: 50000, currency: "BDT" } });
  buyer = await signUpCustomer(ctx.app, { email: "buyer@example.com" });
});
after(async () => ctx?.teardown());

describe("bKash checkout", () => {
  test("payments are switched on and need a signed-in customer", async () => {
    const config = await request(ctx.app).get("/api/payments/config");
    assert.equal(config.body.data.bkash, true);
    const anon = await request(ctx.app).post("/api/payments/bkash/checkout").set("origin", FRONTEND).send({ agentSlug: "sales-bot" });
    assert.equal(anon.status, 401);
  });

  test("agents that are not on sale cannot be bought", async () => {
    const res = await checkout(buyer, "soon-bot");
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "NOT_PURCHASABLE");
  });

  test("cross-site checkout is blocked", async () => {
    const res = await buyer.agent.post("/api/payments/bkash/checkout").set("origin", "https://evil.example").send({ agentSlug: "sales-bot" });
    assert.equal(res.status, 403);
  });

  test("cancelled payment: order cancelled, no access", async () => {
    const res = await checkout(buyer);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const back = await callback(paymentIdOf(res.body.data.bkashURL), "cancel");
    assert.equal(back.status, 303);
    assert.match(back.headers.location, /^http:\/\/localhost:3000\/portal\/payment\?result=cancelled/);
    const order = await models.Order.findById(res.body.data.orderId).lean();
    assert.equal(order.status, "cancelled");
    assert.equal(await models.Entitlement.countDocuments({ userId: buyer.user.id }), 0);
    const run = await buyer.agent.post("/api/agents/sales-bot/run").set("origin", FRONTEND).send({ input: { question: "Hello" } });
    assert.equal(run.status, 403);
  });

  let firstExpiry;
  test("successful payment is confirmed with bKash, then unlocks the agent", async () => {
    const res = await checkout(buyer);
    assert.equal(res.status, 200);
    const create = ctx.bkash.state.calls.filter((call) => call.path === "/create").at(-1);
    assert.equal(create.data.amount, "500.00");
    assert.equal(create.data.currency, "BDT");
    assert.equal(create.data.callbackURL, `${FRONTEND}/api/payments/bkash/callback`);
    assert.equal(create.data.merchantInvoiceNumber, `SA${res.body.data.orderId}`);

    const paymentID = paymentIdOf(res.body.data.bkashURL);
    const back = await callback(paymentID);
    assert.match(back.headers.location, /result=paid&agent=sales-bot/);
    assert.ok(ctx.bkash.state.calls.some((call) => call.path === "/execute" && call.data.paymentID === paymentID));

    const order = await models.Order.findById(res.body.data.orderId).lean();
    assert.equal(order.status, "paid");
    assert.ok(order.gateway.trxId);
    assert.equal(order.reference, order.gateway.trxId);

    const mine = await buyer.agent.get("/api/me/agents");
    assert.equal(mine.body.data[0].state, "active");
    firstExpiry = new Date(mine.body.data[0].expiresAt);
    assert.ok(Math.abs(firstExpiry - (Date.now() + 30 * DAY)) < 60_000, "30 days for a monthly agent");

    const run = await buyer.agent.post("/api/agents/sales-bot/run").set("origin", FRONTEND).send({ input: { question: "Hello" } });
    assert.equal(run.status, 200, JSON.stringify(run.body));

    // A replayed callback changes nothing.
    const replay = await callback(paymentID);
    assert.match(replay.headers.location, /result=paid/);
    const grants = await models.EntitlementEvent.countDocuments({ userId: buyer.user.id, action: "grant" });
    assert.equal(grants, 1);
  });

  test("paying again renews on top of the remaining time", async () => {
    const res = await checkout(buyer);
    await callback(paymentIdOf(res.body.data.bkashURL));
    const mine = await buyer.agent.get("/api/me/agents");
    const expiry = new Date(mine.body.data[0].expiresAt);
    assert.ok(Math.abs(expiry - (firstExpiry.getTime() + 30 * DAY)) < 60_000);
  });

  test("if execute errors, the payment status query decides", async () => {
    const other = await signUpCustomer(ctx.app, { email: "retry@example.com" });
    ctx.bkash.state.mode = "execute-error";
    try {
      const res = await checkout(other);
      const back = await callback(paymentIdOf(res.body.data.bkashURL));
      assert.match(back.headers.location, /result=paid/);
      assert.equal((await other.agent.get("/api/me/agents")).body.data[0].state, "active");
    } finally {
      ctx.bkash.state.mode = "ok";
    }
  });

  test("a payment whose amount does not match never grants access", async () => {
    const other = await signUpCustomer(ctx.app, { email: "mismatch@example.com" });
    ctx.bkash.state.mode = "mismatch";
    try {
      const res = await checkout(other);
      const back = await callback(paymentIdOf(res.body.data.bkashURL));
      assert.match(back.headers.location, /result=failed/);
      const order = await models.Order.findById(res.body.data.orderId).lean();
      assert.equal(order.status, "failed");
      assert.match(order.gateway.lastError, /did not match/);
      assert.equal((await other.agent.get("/api/me/agents")).body.data.length, 0);
    } finally {
      ctx.bkash.state.mode = "ok";
    }
  });

  test("a made-up payment id unlocks nothing", async () => {
    const back = await callback("PAY-fake-123");
    assert.match(back.headers.location, /result=unknown/);
  });

  test("admin lock wins: locked customers cannot pay, and payments never unlock", async () => {
    const entitlement = await models.Entitlement.findOne({ userId: buyer.user.id, agentId: agent._id });
    // Start a checkout while active, then admin locks before the customer returns.
    const res = await checkout(buyer);
    await models.Entitlement.updateOne({ _id: entitlement._id }, { status: "locked", lockedReason: "Abuse" });
    await callback(paymentIdOf(res.body.data.bkashURL));
    const after = await models.Entitlement.findById(entitlement._id).lean();
    assert.equal(after.status, "locked");
    const order = await models.Order.findById(res.body.data.orderId).lean();
    assert.equal(order.status, "paid");
    assert.match(order.note, /access not changed/);

    const blocked = await checkout(buyer);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, "ACCESS_ON_HOLD");
    await models.Entitlement.updateOne({ _id: entitlement._id }, { status: "active", lockedReason: "" });
  });

  test("customer sees their orders", async () => {
    const res = await buyer.agent.get("/api/me/orders");
    assert.equal(res.status, 200);
    assert.ok(res.body.data.length >= 4);
    assert.ok(res.body.data.every((order) => order.agent.slug === "sales-bot" && order.method === "bkash"));
    assert.equal(res.body.data[0].gateway, undefined, "gateway internals are not exposed");
  });

  test("admin can re-check an order when the customer never came back", async () => {
    const { seedSuperAdmin } = await import("../scripts/seed.js");
    await seedSuperAdmin(ctx.adminAuth, OWNER);
    const owner = await staffSignIn(ctx.app, OWNER);
    const other = await signUpCustomer(ctx.app, { email: "closed-tab@example.com" });
    const res = await checkout(other);
    const paymentID = paymentIdOf(res.body.data.bkashURL);

    let check = await owner.agent.post(`/api/admin/orders/${res.body.data.orderId}/recheck`).set("origin", ADMIN).send({});
    assert.equal(check.status, 200, JSON.stringify(check.body));
    assert.equal(check.body.data.status, "pending", "not paid yet at bKash");

    ctx.bkash.state.payments.get(paymentID).executed = true; // the customer paid, but closed the tab
    check = await owner.agent.post(`/api/admin/orders/${res.body.data.orderId}/recheck`).set("origin", ADMIN).send({});
    assert.equal(check.body.data.status, "paid");
    assert.equal((await other.agent.get("/api/me/agents")).body.data[0].state, "active");

    const customerTry = await other.agent.post(`/api/admin/orders/${res.body.data.orderId}/recheck`).set("origin", ADMIN).send({});
    assert.equal(customerTry.status, 401, "customers cannot use the admin route");
  });
});
