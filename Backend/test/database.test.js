import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { setup } from "./helpers.js";

let ctx;
let models;
before(async () => {
  ctx = await setup();
  models = await import("../src/models/index.js");
});
after(async () => ctx?.teardown());

const rows = async (sql, params) => (await ctx.db.query(sql, params)).rows;

describe("tables", () => {
  test("migrations apply once and are recorded", async () => {
    const { status, up } = await import("../scripts/migrate.js");
    assert.deepEqual(await up(ctx.db), [], "second run applies nothing");
    const list = await status(ctx.db);
    assert.ok(list.length >= 3 && list.every((item) => item.appliedAt));
  });

  test("every model matches its table, column for column", async () => {
    const snake = (name) => name.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
    const all = Object.values(models).filter((value) => value?.tableName);
    assert.equal(all.length, 21);
    for (const model of all) {
      const columns = (await rows("select column_name from information_schema.columns where table_schema = 'public' and table_name = $1", [model.tableName])).map((row) => row.column_name);
      assert.deepEqual(columns.sort(), ["id", ...Object.keys(model.fields).map(snake)].sort(), model.tableName);
    }
  });

  test("row level security is on everywhere and there are no public policies", async () => {
    assert.deepEqual(await rows("select tablename from pg_tables where schemaname = 'public' and not rowsecurity"), []);
    assert.deepEqual(await rows("select policyname from pg_policies where schemaname = 'public'"), []);
  });
});

describe("data layer", () => {
  test("values are never read as SQL, and unknown fields are refused", async () => {
    const nasty = "x'); drop table public.leads; --";
    const lead = await models.Lead.create({ name: nasty, email: "a@example.com", message: "Hello there friend", isAdmin: true });
    assert.equal((await models.Lead.findOne({ name: nasty }).lean())._id, lead._id);
    assert.equal(await models.Lead.countDocuments({ name: { $contains: "DROP TABLE" } }), 1, "search ignores case");
    assert.equal(await models.Lead.countDocuments({ name: { $contains: "%" } }), 0, "% is a normal character");
    assert.throws(() => models.Lead.column('name" = name; --'), /Unknown field/);
    await assert.rejects(async () => models.Lead.find({ email: undefined }), /undefined/);
  });

  test("the database refuses values that are not allowed", async () => {
    await assert.rejects(models.Lead.create({ name: "A", email: "a@example.com", message: "Hello", status: "HACKED" }), { code: "23514" });
    await models.Service.create({ slug: "same", title: { en: "One" } });
    await assert.rejects(models.Service.create({ slug: "same" }), { code: "23505" });
    assert.equal(await models.Service.createIfMissing({ slug: "same" }), false);
  });

  test("seed fills the blank settings row but never overwrites saved settings", async () => {
    const { getSettings } = await import("../src/services/content.service.js");
    const { seedContent } = await import("../scripts/seed.js");
    const seed = (email) => seedContent({ siteSettings: [{ contactEmail: email }] });
    assert.equal((await getSettings()).contactEmail, "");
    assert.equal((await seed("one@example.com")).settings, 1);
    assert.equal((await seed("two@example.com")).settings, 0);
    assert.equal((await getSettings()).contactEmail, "one@example.com");
  });

  test("an archived slug can be used again", async () => {
    const first = await models.Faq.create({ question: { en: "Q" } });
    assert.deepEqual(first.question, { en: "Q", bn: "" }, "missing Bangla is filled in");
    const old = await models.Service.create({ slug: "reuse" });
    await models.Service.updateOne({ _id: old._id }, { deletedAt: new Date() });
    assert.equal(await models.Service.createIfMissing({ slug: "reuse" }), true);
  });

  test("two requests racing to finish one order: only one wins", async () => {
    const agent = await models.Agent.create({ slug: "race", name: "Race" });
    assert.equal((await models.Agent.findById(agent._id).lean()).n8n, undefined, "n8n details are hidden by default");
    const order = await models.Order.create({ userId: "u1", agentId: agent._id, status: "pending", gateway: { provider: "bkash" } });
    const results = await Promise.all([1, 2, 3].map((n) => models.Order.findOneAndUpdate({ _id: order._id, status: "pending" }, { status: "paid", "gateway.trxId": `T${n}` })));
    const winners = results.filter(Boolean);
    assert.equal(winners.length, 1);
    assert.equal(winners[0].gateway.provider, "bkash", "other gateway keys are kept");
  });
});
