import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import request from "supertest";
import { ADMIN, FRONTEND, setup, signUpCustomer, staffSignIn } from "./helpers.js";

const OWNER = { email: "owner-bn@example.com", password: "Owner-Strong-Pass-2026!", name: "Owner" };
const UID = "123456789";
let ctx;
let models;
let buyer;
let owner;

const submit = (who, binanceOrderId, agentSlug = "usdt-bot") => who.agent.post("/api/payments/binance-uid/orders").set("origin", FRONTEND).send({ agentSlug, binanceOrderId });

before(async () => {
  ctx = await setup();
  models = await import("../src/models/index.js");
  await models.Agent.create({
    slug: "usdt-bot",
    name: "USDT Bot",
    status: "published",
    availability: "available",
    priceUsdt: 1250,
    billing: "month",
    n8n: { webhookPath: "webhook/usdt-bot" },
    inputSchema: { type: "object", properties: { question: { type: "string" } } },
  });
  await models.Agent.create({ slug: "no-usdt", name: "No USDT", status: "published", availability: "available", price: { amount: 50000, currency: "BDT" }, billing: "month" });
  const { seedSuperAdmin } = await import("../scripts/seed.js");
  await seedSuperAdmin(ctx.adminAuth, OWNER);
  owner = await staffSignIn(ctx.app, OWNER);
  buyer = await signUpCustomer(ctx.app, { email: "usdt-buyer@example.com" });
});
after(async () => ctx?.teardown());

describe("manual Binance payment (pay to UID)", () => {
  test("switched off until admin sets a UID", async () => {
    const config = await request(ctx.app).get("/api/payments/config");
    assert.deepEqual(config.body.data.binanceUid, { enabled: false });
    const res = await submit(buyer, "BN12345678");
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, "BINANCE_OFF");
  });

  test("admin sets the UID in Settings and it shows in the payment config", async () => {
    const current = (await owner.agent.get("/api/admin/settings").set("origin", ADMIN)).body.data;
    const bad = await owner.agent.put("/api/admin/settings").set("origin", ADMIN).send({ ...current, binanceUid: "abc" });
    assert.equal(bad.status, 400);
    const ok = await owner.agent.put("/api/admin/settings").set("origin", ADMIN).send({ ...current, binanceUid: UID, binanceName: "Test_Shop" });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const config = await request(ctx.app).get("/api/payments/config");
    assert.equal(config.body.data.binanceUid.enabled, true);
    assert.equal(config.body.data.binanceUid.uid, UID);
    assert.equal(config.body.data.binanceUid.name, "Test_Shop");
  });

  test("admin can set an agent's USDT price", async () => {
    const agent = await models.Agent.findOne({ slug: "no-usdt" }).lean();
    const res = await owner.agent.patch(`/api/admin/agents/${agent._id}`).set("origin", ADMIN).send({ priceUsdt: 990 });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal((await models.Agent.findById(agent._id).lean()).priceUsdt, 990);
    await models.Agent.updateOne({ _id: agent._id }, { priceUsdt: 0 });
  });

  test("needs a signed-in customer, a USDT price and a valid order ID", async () => {
    const anon = await request(ctx.app).post("/api/payments/binance-uid/orders").set("origin", FRONTEND).send({ agentSlug: "usdt-bot", binanceOrderId: "BN12345678" });
    assert.equal(anon.status, 401);
    assert.equal((await submit(buyer, "BN12345678", "no-usdt")).body.error.code, "NOT_PURCHASABLE");
    assert.equal((await submit(buyer, "x y")).status, 400);
    const cross = await buyer.agent.post("/api/payments/binance-uid/orders").set("origin", "https://evil.example").send({ agentSlug: "usdt-bot", binanceOrderId: "BN12345678" });
    assert.equal(cross.status, 403);
  });

  let orderId;
  test("submitting creates a pending USDT order and gives no access", async () => {
    const res = await submit(buyer, "BN12345678");
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.status, "pending");
    assert.deepEqual(res.body.data.amount, { amount: 1250, currency: "USDT" });
    orderId = res.body.data.orderId;
    assert.equal((await submit(buyer, "BN99999999")).body.error.code, "ALREADY_PENDING");
    const run = await buyer.agent.post("/api/agents/usdt-bot/run").set("origin", FRONTEND).send({ input: { question: "Hi" } });
    assert.equal(run.status, 403);
    const mine = (await buyer.agent.get("/api/me/orders")).body.data;
    assert.equal(mine[0].method, "binance_uid");
    assert.equal(mine[0].reference, "BN12345678");
  });

  test("the same Binance order ID cannot be used twice", async () => {
    const other = await signUpCustomer(ctx.app, { email: "copycat@example.com" });
    assert.equal((await submit(other, "BN12345678")).body.error.code, "DUPLICATE_REFERENCE");
  });

  test("customers cannot approve; admin approval unlocks the agent for 30 days", async () => {
    const customerTry = await buyer.agent.post(`/api/admin/orders/${orderId}/approve`).set("origin", ADMIN).send({});
    assert.equal(customerTry.status, 401);
    const res = await owner.agent.post(`/api/admin/orders/${orderId}/approve`).set("origin", ADMIN).send({});
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, "paid");
    const agents = (await buyer.agent.get("/api/me/agents")).body.data;
    assert.equal(agents[0].state, "active");
    const days = (new Date(agents[0].expiresAt) - Date.now()) / 86_400_000;
    assert.ok(days > 29 && days <= 30.01, `expected about 30 days, got ${days}`);
    const again = await owner.agent.post(`/api/admin/orders/${orderId}/approve`).set("origin", ADMIN).send({});
    assert.equal(again.status, 409, "an order is approved only once");
  });

  test("rejecting marks the order failed and gives no access", async () => {
    const other = await signUpCustomer(ctx.app, { email: "rejected@example.com" });
    const res = await submit(other, "BN55555555");
    const rejected = await owner.agent.post(`/api/admin/orders/${res.body.data.orderId}/reject`).set("origin", ADMIN).send({ reason: "Not found in Binance" });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.data.status, "failed");
    assert.match(rejected.body.data.note, /Not found in Binance/);
    assert.equal((await other.agent.get("/api/me/agents")).body.data.length, 0);
  });
});
