import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setup } from "./helpers.js";

let ctx;
before(async () => {
  ctx = await setup();
});
after(async () => ctx?.teardown());

test("migrations apply once, report status, and roll back", async () => {
  const { up, down, status } = await import("../scripts/migrate.js");
  const first = await up(ctx.db);
  assert.ok(first.includes("20261201000000-initial-indexes.js"));
  assert.ok(first.includes("20261201010000-schema-validators.js"));
  assert.ok(first.includes("20261201020000-order-payments.js"));
  assert.ok(first.includes("20261201040000-binance-uid.js"));
  assert.deepEqual(await up(ctx.db), [], "second run applies nothing");
  const indexes = await ctx.db.collection("entitlements").indexes();
  assert.ok(indexes.some((index) => index.unique && index.key.userId === 1 && index.key.agentId === 1));
  assert.ok((await status(ctx.db)).every((item) => item.appliedAt));
  assert.equal(await down(ctx.db), "20261201040000-binance-uid.js");
  assert.ok((await status(ctx.db)).some((item) => !item.appliedAt));
});
