import assert from "node:assert/strict";
import { test } from "node:test";
import { csvCell } from "../src/utils/csv.js";
import { entitlementState } from "../src/services/entitlements.service.js";
import { canManage, can } from "../src/services/permissions.js";
import { safeUrl } from "../src/validators/common.js";
import { assertStrongPassword } from "../scripts/seed.js";

test("csvCell neutralises spreadsheet formulas", () => {
  assert.equal(csvCell("=HYPERLINK(\"x\")"), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell("+1"), `"'+1"`);
  assert.equal(csvCell("-2"), `"'-2"`);
  assert.equal(csvCell("@cmd"), `"'@cmd"`);
  assert.equal(csvCell("line\nbreak"), `"line break"`);
  assert.equal(csvCell(null), `""`);
});

test("entitlementState covers every case", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const past = new Date("2026-11-01T00:00:00Z");
  const future = new Date("2027-01-01T00:00:00Z");
  assert.equal(entitlementState(null, now), "none");
  assert.equal(entitlementState({ status: "active", startsAt: past, expiresAt: null }, now), "active");
  assert.equal(entitlementState({ status: "active", startsAt: past, expiresAt: future }, now), "active");
  assert.equal(entitlementState({ status: "active", startsAt: past, expiresAt: past }, now), "expired");
  assert.equal(entitlementState({ status: "active", startsAt: future }, now), "scheduled");
  assert.equal(entitlementState({ status: "locked", startsAt: past }, now), "locked");
  assert.equal(entitlementState({ status: "revoked", startsAt: past }, now), "revoked");
});

test("role rules: admins cannot create or promote peers", () => {
  assert.equal(canManage("ADMIN", "ADMIN"), false);
  assert.equal(canManage("ADMIN", "MANAGER"), true);
  assert.equal(canManage("MANAGER", "STAFF"), true);
  assert.equal(canManage("STAFF", "STAFF"), false);
  assert.equal(canManage("SUPER_ADMIN", "SUPER_ADMIN"), true);
  assert.equal(can("STAFF", "content:publish"), false);
  assert.equal(can("MANAGER", "access:write"), true);
});

test("safeUrl blocks dangerous schemes", () => {
  const schema = safeUrl();
  for (const ok of ["", "/contact", "https://example.com", "mailto:a@b.co", "tel:+8801"]) assert.equal(schema.safeParse(ok).success, true, ok);
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.com", "http://plain.com"]) assert.equal(schema.safeParse(bad).success, false, bad);
});

test("seed refuses weak admin passwords", () => {
  assert.throws(() => assertStrongPassword(undefined));
  assert.throws(() => assertStrongPassword("Scorpion#2026"));
  assert.throws(() => assertStrongPassword("short1A!"));
  assert.doesNotThrow(() => assertStrongPassword("Correct-Horse-Battery-9"));
});
