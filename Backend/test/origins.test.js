import { test } from "node:test";
import assert from "node:assert/strict";
import { trustedOriginsFor } from "../src/auth/index.js";

test("production trusts only the configured origin", () => {
  assert.deepEqual(trustedOriginsFor("https://www.example.com", { isProd: true }), ["https://www.example.com"]);
});

test("development also trusts localhost and 127.0.0.1 on the same port", () => {
  assert.deepEqual(trustedOriginsFor("http://localhost:3000"), ["http://localhost:3000", "http://127.0.0.1:3000"]);
  assert.deepEqual(trustedOriginsFor("http://127.0.0.1:3001"), ["http://127.0.0.1:3001", "http://localhost:3001"]);
});

test("development leaves other hosts alone", () => {
  assert.deepEqual(trustedOriginsFor("https://admin.example.com"), ["https://admin.example.com"]);
});
