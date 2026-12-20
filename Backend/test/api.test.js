import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { setTimeout as wait } from "node:timers/promises";
import request from "supertest";
import { ADMIN, FRONTEND, setup, signUpCustomer, staffSignIn, totp } from "./helpers.js";

const OWNER = { email: "owner@example.com", password: "Owner-Strong-Pass-2026!", name: "Owner" };
let ctx;
let owner; // { agent, secret }
let customer; // { agent, user }
let agentDoc;

before(async () => {
  ctx = await setup();
  const { seedContent, seedSuperAdmin } = await import("../scripts/seed.js");
  const data = JSON.parse(await readFile(new URL("../scripts/seed-data/content.json", import.meta.url), "utf8"));
  await seedContent(data);
  await seedSuperAdmin(ctx.adminAuth, OWNER);
});
after(async () => ctx?.teardown());

describe("public API", () => {
  test("health reports the database", async () => {
    const res = await request(ctx.app).get("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.database, "connected");
  });

  test("seeded content is served, published only, without n8n details", async () => {
    const home = await request(ctx.app).get("/api/content/pages/home");
    assert.equal(home.status, 200);
    assert.ok(home.body.data.sections.length >= 5);
    const agents = await request(ctx.app).get("/api/content/agents");
    assert.equal(agents.body.data.length, 8);
    assert.ok(agents.body.data.every((agent) => agent.n8n === undefined));
    const services = await request(ctx.app).get("/api/content/services");
    assert.equal(services.body.data.length, 9);
    const missing = await request(ctx.app).get("/api/content/nope");
    assert.equal(missing.status, 404);
  });

  test("lead form: validation, honeypot, timing, success + n8n notification", async () => {
    const base = { name: "Ayesha", email: "ayesha@example.com", message: "We need a support agent for WhatsApp.", consent: true, elapsedMs: 8000 };
    assert.equal((await request(ctx.app).post("/api/leads").send({ ...base, consent: false })).status, 400);
    assert.equal((await request(ctx.app).post("/api/leads").send({ ...base, elapsedMs: 0 })).status, 400, "missing timer counts as too fast");
    const honeypot = await request(ctx.app).post("/api/leads").send({ ...base, website: "spam.com" });
    assert.equal(honeypot.status, 201);
    const ok = await request(ctx.app).post("/api/leads").send(base);
    assert.equal(ok.status, 201);
    const { Lead } = await import("../src/models/index.js");
    assert.equal(await Lead.countDocuments(), 1, "honeypot lead is not saved");
    const lead = await Lead.findOne().lean();
    assert.equal(lead.notificationStatus, "sent");
    assert.ok(ctx.n8n.calls.some((call) => call.url === "/lead" && call.signatureValid));
  });
});

describe("admin auth: separate session, mandatory MFA", () => {
  test("owner without MFA is blocked from admin APIs", async () => {
    const { agent } = await staffSignIn(ctx.app, { ...OWNER, enableMfa: false });
    const me = await agent.get("/api/admin/me");
    assert.equal(me.status, 200, "onboarding route works before MFA");
    const stats = await agent.get("/api/admin/stats");
    assert.equal(stats.status, 403);
    assert.equal(stats.body.error.code, "MFA_REQUIRED");
  });

  test("after TOTP setup the owner can use admin APIs; sign-in then requires the code", async () => {
    owner = await staffSignIn(ctx.app, OWNER);
    assert.equal((await owner.agent.get("/api/admin/stats")).status, 200);
    const fresh = request.agent(ctx.app);
    const first = await fresh.post("/api/admin-auth/sign-in/email").set("origin", ADMIN).send({ email: OWNER.email, password: OWNER.password });
    assert.equal(first.body.twoFactorRedirect, true);
    assert.equal((await fresh.get("/api/admin/stats")).status, 401, "no session before the second factor");
    await fresh.post("/api/admin-auth/two-factor/verify-totp").set("origin", ADMIN).send({ code: totp(owner.secret) });
    assert.equal((await fresh.get("/api/admin/stats")).status, 200);
  });

  test("MFA cannot be switched off and admin sign-up is closed", async () => {
    const disable = await owner.agent.post("/api/admin-auth/two-factor/disable").set("origin", ADMIN).send({ password: OWNER.password });
    assert.equal(disable.status, 403);
    const signUp = await request(ctx.app).post("/api/admin-auth/sign-up/email").set("origin", ADMIN).send({ email: "x@example.com", password: "whatever-long-pass", name: "x" });
    assert.equal(signUp.status, 403);
  });

  test("cross-site writes to admin APIs are rejected", async () => {
    const res = await owner.agent.post("/api/admin/media").set("origin", "https://evil.example").send({ url: "https://x.com/a.png", alt: { en: "alt text" } });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "BAD_ORIGIN");
  });

  test("invited staff must change the temporary password; admins cannot create admins", async () => {
    const invite = await owner.agent.post("/api/admin/team").set("origin", ADMIN).send({ email: "admin2@example.com", name: "Second Admin", role: "ADMIN" });
    assert.equal(invite.status, 201);
    const temp = invite.body.data.temporaryPassword;
    assert.ok(temp.length >= 20);
    const admin2 = await staffSignIn(ctx.app, { email: "admin2@example.com", password: temp });
    const blocked = await admin2.agent.get("/api/admin/stats");
    assert.equal(blocked.body.error.code, "PASSWORD_CHANGE_REQUIRED");
    const wrong = await admin2.agent.post("/api/admin/me/password").set("origin", ADMIN).send({ currentPassword: "not-the-temp-password-1", newPassword: "Admin2-New-Password-99" });
    assert.equal(wrong.status, 400, "a wrong current password is a 400, not a 500");
    assert.equal(wrong.body.error.message, "Your current password is incorrect.");
    const changed = await admin2.agent.post("/api/admin/me/password").set("origin", ADMIN).send({ currentPassword: temp, newPassword: "Admin2-New-Password-99" });
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
    assert.equal((await admin2.agent.get("/api/admin/stats")).status, 200);

    const peer = await admin2.agent.post("/api/admin/team").set("origin", ADMIN).send({ email: "admin3@example.com", name: "Third", role: "ADMIN" });
    assert.equal(peer.status, 403);
    const staffInvite = await admin2.agent.post("/api/admin/team").set("origin", ADMIN).send({ email: "staff1@example.com", name: "Staff One", role: "STAFF" });
    assert.equal(staffInvite.status, 201);
    const promote = await admin2.agent.patch(`/api/admin/team/${staffInvite.body.data.id}`).set("origin", ADMIN).send({ role: "ADMIN" });
    assert.equal(promote.status, 403, "admin cannot promote staff to admin");
  });

  test("a customer session never works on admin routes", async () => {
    customer = await signUpCustomer(ctx.app, { email: "buyer@example.com" });
    assert.equal((await customer.agent.get("/api/admin/stats")).status, 401);
  });
});

describe("agents and access (the server-side gate)", () => {
  test("admin registers a finished n8n workflow as an agent", async () => {
    const res = await owner.agent.post("/api/admin/agents").set("origin", ADMIN).send({
      slug: "faq-bot",
      name: "FAQ Bot",
      tagline: { en: "Answers questions", bn: "" },
      description: { en: "Test agent", bn: "" },
      capabilities: { en: [], bn: [] },
      useCases: { en: [], bn: [] },
      status: "published",
      availability: "available",
      n8n: { webhookPath: "webhook/faq-bot" },
      inputSchema: { type: "object", required: ["question"], properties: { question: { type: "string", minLength: 3, maxLength: 500 } }, additionalProperties: false },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    agentDoc = res.body.data;
    const publicAgent = await request(ctx.app).get("/api/content/agents/faq-bot");
    assert.equal(publicAgent.body.data.n8n, undefined, "webhook path never public");
  });

  test("a customer who has not bought the agent is refused", async () => {
    const res = await customer.agent.post("/api/agents/faq-bot/run").set("origin", FRONTEND).send({ input: { question: "Hello there" } });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "ACCESS_NONE");
  });

  let entitlementId;
  test("after admin grants access the run goes to n8n (signed) and returns the result", async () => {
    const grant = await owner.agent.post("/api/admin/entitlements").set("origin", ADMIN).send({ userId: customer.user.id, agentId: agentDoc._id, durationDays: 30 });
    assert.equal(grant.status, 201, JSON.stringify(grant.body));
    entitlementId = grant.body.data._id;
    const mine = await customer.agent.get("/api/me/agents");
    assert.equal(mine.body.data[0].state, "active");
    const run = await customer.agent.post("/api/agents/faq-bot/run").set("origin", FRONTEND).send({ input: { question: "Hello there" } });
    assert.equal(run.status, 200, JSON.stringify(run.body));
    assert.equal(run.body.data.output.reply, "Echo: Hello there");
    const call = ctx.n8n.calls.find((item) => item.url === "/webhook/faq-bot");
    assert.ok(call.signatureValid);
    assert.equal(call.payload.user.id, customer.user.id);
  });

  test("the agent's access list shows who each customer is", async () => {
    const res = await owner.agent.get(`/api/admin/entitlements?agentId=${agentDoc._id}`);
    assert.equal(res.status, 200);
    const row = res.body.data.find((item) => item._id === entitlementId);
    assert.equal(row.customer.email, customer.user.email);
  });

  test("inputs are validated against the agent's schema", async () => {
    const res = await customer.agent.post("/api/agents/faq-bot/run").set("origin", FRONTEND).send({ input: { question: "x", extra: true } });
    assert.equal(res.status, 400);
  });

  test("lock → refused, unlock → allowed, expired → refused (enforced on the server)", async () => {
    const run = () => customer.agent.post("/api/agents/faq-bot/run").set("origin", FRONTEND).send({ input: { question: "Again please" } });
    await owner.agent.post(`/api/admin/entitlements/${entitlementId}/lock`).set("origin", ADMIN).send({ reason: "Payment overdue" });
    let res = await run();
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "ACCESS_LOCKED");
    await owner.agent.post(`/api/admin/entitlements/${entitlementId}/unlock`).set("origin", ADMIN).send({});
    assert.equal((await run()).status, 200);
    const { Entitlement } = await import("../src/models/index.js");
    await Entitlement.updateOne({ _id: entitlementId }, { startsAt: new Date(Date.now() - 2 * 86_400_000) });
    await owner.agent.post(`/api/admin/entitlements/${entitlementId}/expiry`).set("origin", ADMIN).send({ expiresAt: new Date(Date.now() - 60_000).toISOString() });
    res = await run();
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "ACCESS_EXPIRED");
    const history = await owner.agent.get(`/api/admin/entitlements/${entitlementId}/history`);
    assert.deepEqual(history.body.data.map((event) => event.action).reverse(), ["grant", "lock", "unlock", "set_expiry"]);
  });

  test("manual order grants access for the paid period", async () => {
    const res = await owner.agent.post("/api/admin/orders").set("origin", ADMIN).send({ userId: customer.user.id, agentId: agentDoc._id, amount: { amount: 150000, currency: "BDT" }, method: "bkash", reference: "TX123", periodDays: 30 });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.entitlement.status, "active");
    const run = await customer.agent.post("/api/agents/faq-bot/run").set("origin", FRONTEND).send({ input: { question: "Paid now" } });
    assert.equal(run.status, 200);
  });

  test("API keys (for the future MCP server) use the same gate", async () => {
    const { ApiKey } = await import("../src/models/index.js");
    const { sha256 } = await import("../src/utils/crypto.js");
    const raw = "sk_test_customer_key_123";
    await ApiKey.create({ ownerType: "customer", ownerId: customer.user.id, name: "test", prefix: "sk_test", keyHash: sha256(raw), scopes: ["agents:run"] });
    const res = await request(ctx.app).post("/api/agents/faq-bot/run").set("authorization", `Bearer ${raw}`).send({ input: { question: "From a key" } });
    assert.equal(res.status, 200);
    const bad = await request(ctx.app).post("/api/agents/faq-bot/run").set("authorization", "Bearer sk_wrong").send({ input: { question: "From a key" } });
    assert.equal(bad.status, 401);
  });

  test("async agents finish through a signed n8n callback only", async () => {
    await owner.agent.patch(`/api/admin/agents/${agentDoc._id}`).set("origin", ADMIN).send({ runMode: "async", n8n: { webhookPath: "webhook/async-bot" } });
    const queued = await customer.agent.post("/api/agents/faq-bot/run").set("origin", FRONTEND).send({ input: { question: "Long job" } });
    assert.equal(queued.status, 202);
    const runId = queued.body.data.runId;
    const body = JSON.stringify({ runId, status: "succeeded", output: { done: true } });
    const forged = await request(ctx.app).post("/api/hooks/n8n/run-complete").set("content-type", "application/json").set("x-scorpion-timestamp", String(Math.floor(Date.now() / 1000))).set("x-scorpion-signature", "bad").send(body);
    assert.equal(forged.status, 401);
    const { signPayload } = await import("../src/services/n8n.service.js");
    const { timestamp, signature } = signPayload(body);
    const ok = await request(ctx.app).post("/api/hooks/n8n/run-complete").set("content-type", "application/json").set("x-scorpion-timestamp", String(timestamp)).set("x-scorpion-signature", signature).send(body);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const run = await customer.agent.get(`/api/me/runs/${runId}`);
    assert.equal(run.body.data.status, "succeeded");
    assert.deepEqual(run.body.data.output, { done: true });
  });

  test("suspended customers lose access immediately", async () => {
    await owner.agent.patch(`/api/admin/customers/${customer.user.id}/status`).set("origin", ADMIN).send({ status: "suspended" });
    assert.equal((await customer.agent.get("/api/me/agents")).status, 401);
  });
});

describe("admin content and leads", () => {
  test("CSV export neutralises formulas from public input", async () => {
    await request(ctx.app).post("/api/leads").send({ name: "=HYPERLINK(\"http://evil\")", email: "evil@example.com", message: "Totally normal message", consent: true, elapsedMs: 9000 });
    const csv = await owner.agent.get("/api/admin/leads/export.csv");
    assert.equal(csv.status, 200);
    assert.ok(csv.text.includes(`"'=HYPERLINK(""http://evil"")"`));
  });

  test("catalogue CRUD with draft → publish and soft delete", async () => {
    const created = await owner.agent.post("/api/admin/collections/faqs").set("origin", ADMIN).send({ question: { en: "Do you offer refunds?", bn: "" }, answer: { en: "Within 7 days.", bn: "" } });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data._id;
    let faqs = await request(ctx.app).get("/api/content/faqs");
    assert.ok(!faqs.body.data.some((faq) => faq._id === id), "draft is hidden");
    await owner.agent.patch(`/api/admin/collections/faqs/${id}`).set("origin", ADMIN).send({ status: "published" });
    faqs = await request(ctx.app).get("/api/content/faqs");
    assert.ok(faqs.body.data.some((faq) => faq._id === id));
    await owner.agent.delete(`/api/admin/collections/faqs/${id}`).set("origin", ADMIN);
    faqs = await request(ctx.app).get("/api/content/faqs");
    assert.ok(!faqs.body.data.some((faq) => faq._id === id));
  });

  test("section links reject javascript: URLs", async () => {
    const pages = await owner.agent.get("/api/admin/pages");
    const home = pages.body.data.find((page) => page.slug === "home");
    const res = await owner.agent.post(`/api/admin/pages/${home._id}/sections`).set("origin", ADMIN).send({ type: "cta", primaryCta: { label: { en: "Click" }, href: "javascript:alert(1)" } });
    assert.equal(res.status, 400);
  });

  test("content writes tell the website to refresh its cache (secret header, successful writes only)", async () => {
    const hits = [];
    const site = http.createServer((req, res) => {
      hits.push({ url: req.url, method: req.method, secret: req.headers["x-revalidate-secret"] });
      res.writeHead(200).end("{}");
    });
    await new Promise((resolve) => site.listen(0, "127.0.0.1", resolve));
    const { resetEnvCache } = await import("../src/config/env.js");
    Object.assign(process.env, { REVALIDATE_SECRET: "revalidate-secret-0123456789", FRONTEND_REVALIDATE_URL: `http://127.0.0.1:${site.address().port}` });
    resetEnvCache();
    try {
      const bad = await owner.agent.post("/api/admin/collections/faqs").set("origin", ADMIN).send({});
      assert.equal(bad.status, 400);
      await owner.agent.get("/api/admin/settings");
      await wait(800);
      assert.equal(hits.length, 0, "failed writes and reads do not revalidate");
      const saved = await owner.agent.post("/api/admin/collections/faqs").set("origin", ADMIN).send({ question: { en: "Is there a free trial?", bn: "" }, answer: { en: "Ask us.", bn: "" } });
      assert.equal(saved.status, 201, JSON.stringify(saved.body));
      await wait(800);
      assert.equal(hits.length, 1);
      assert.deepEqual(hits[0], { url: "/api/revalidate", method: "POST", secret: "revalidate-secret-0123456789" });
    } finally {
      delete process.env.REVALIDATE_SECRET;
      delete process.env.FRONTEND_REVALIDATE_URL;
      resetEnvCache();
      site.close();
    }
  });

  test("page sections: add, edit, reorder, duplicate, delete, restore", async () => {
    const admin = (method, path, body = {}) => owner.agent[method](`/api/admin${path}`).set("origin", ADMIN).send(body);
    const home = (await owner.agent.get("/api/admin/pages")).body.data.find((page) => page.slug === "home");
    const load = async () => (await owner.agent.get(`/api/admin/pages/${home._id}`)).body.data.sections;
    const before = await load();

    const added = await admin("post", `/pages/${home._id}/sections`, { type: "cta", name: "New", heading: { en: "Hi" }, status: "published" });
    assert.equal(added.status, 201, JSON.stringify(added.body));
    const id = added.body.data._id;
    const edited = await admin("put", `/pages/${home._id}/sections/${id}`, { type: "cta", name: "Edited", status: "draft" });
    assert.equal(edited.body.data.name, "Edited");
    assert.equal(edited.body.data.heading.en, "Hi", "fields that were not sent are kept");
    const copy = await admin("post", `/pages/${home._id}/sections/${id}/duplicate`);
    assert.equal(copy.body.data.name, "Edited (copy)");
    assert.notEqual(copy.body.data._id, id);

    const order = (await load()).map((section) => section._id).reverse();
    assert.equal((await admin("put", `/pages/${home._id}/sections-order`, { order })).status, 200);
    assert.deepEqual((await load()).map((section) => section._id), order);
    assert.equal((await admin("put", `/pages/${home._id}/sections-order`, { order: order.map(() => order[0]) })).status, 400);

    assert.equal((await admin("delete", `/pages/${home._id}/sections/${id}`)).status, 204);
    assert.equal((await load()).length, before.length + 1);
    const versions = (await owner.agent.get(`/api/admin/pages/${home._id}/versions`)).body.data;
    assert.equal((await admin("post", `/versions/${versions[0]._id}/restore`)).status, 200);
    assert.ok((await load()).some((section) => section._id === id), "restore brings the deleted section back");
  });

  test("catalogue search, order, duplicate slug and bad ids", async () => {
    const list = async (query = "") => (await owner.agent.get(`/api/admin/collections/services?limit=100${query}`)).body;
    const all = (await list()).items;
    const found = await list(`&q=${encodeURIComponent(all[0].title.en.slice(0, 8).toUpperCase())}`);
    assert.ok(found.items.some((item) => item._id === all[0]._id));
    assert.equal((await owner.agent.get("/api/admin/collections/testimonials?q=a")).status, 200);
    await owner.agent.post(`/api/admin/collections/services/${all[1]._id}/move`).set("origin", ADMIN).send({ direction: "up" });
    assert.deepEqual((await list()).items.slice(0, 2).map((item) => item._id), [all[1]._id, all[0]._id]);
    const empty = { en: "", bn: "" };
    const clash = await owner.agent.post("/api/admin/collections/services").set("origin", ADMIN).send({ slug: all[0].slug, title: empty, summary: empty, body: empty, features: { en: [], bn: [] } });
    assert.equal(clash.status, 409);
    assert.equal((await owner.agent.get("/api/admin/leads/not-an-id")).status, 400);
  });

  test("leads inbox, dashboard numbers, customer search and 2FA reset", async () => {
    const leads = (await owner.agent.get("/api/admin/leads?q=AYESHA")).body;
    assert.equal(leads.total, 1);
    const changed = await owner.agent.patch(`/api/admin/leads/${leads.items[0]._id}`).set("origin", ADMIN).send({ status: "CONTACTED", note: "Called" });
    assert.equal(changed.body.data.status, "CONTACTED");
    assert.equal((await owner.agent.get(`/api/admin/leads/${leads.items[0]._id}`)).body.data.activities.length, 2);
    const stats = (await owner.agent.get("/api/admin/stats")).body.data;
    assert.equal(stats.leads.total, 2);
    assert.equal(stats.leads.byDay.reduce((sum, day) => sum + day.total, 0), 2);
    assert.deepEqual(stats.leads.byStatus.find((row) => row._id === "CONTACTED"), { _id: "CONTACTED", total: 1 });
    assert.equal(stats.customers.total, 1);
    assert.equal((await owner.agent.get("/api/admin/customers?q=BUYER")).body.total, 1);
    const staff = (await owner.agent.get("/api/admin/team")).body.data.find((member) => member.email === "admin2@example.com");
    assert.equal(staff.twoFactorEnabled, true);
    assert.equal((await owner.agent.post(`/api/admin/team/${staff.id}/reset-2fa`).set("origin", ADMIN).send({})).status, 200);
    assert.equal((await owner.agent.get("/api/admin/team")).body.data.find((member) => member.id === staff.id).twoFactorEnabled, false);
    assert.equal((await owner.agent.post("/api/admin/media").set("origin", ADMIN).send({ url: "https://example.com/a.png", alt: { en: "A picture" } })).status, 201);
  });

  test("audit log records sensitive actions", async () => {
    const res = await owner.agent.get("/api/admin/audit");
    const actions = new Set(res.body.data.map((entry) => entry.action));
    for (const action of ["team.invite", "access.grant", "access.lock", "agent.create", "lead.export", "order.create"]) assert.ok(actions.has(action), action);
  });
});
