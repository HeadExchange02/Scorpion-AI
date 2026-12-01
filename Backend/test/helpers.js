import { createHmac } from "node:crypto";
import http from "node:http";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";

export const FRONTEND = "http://localhost:3000";
export const ADMIN = "http://localhost:3001";
export const SIGNING_SECRET = "test-signing-secret-0123456789-abcdefghij";

/** Fake n8n webhook server that records calls and verifies our signature. */
export async function startFakeN8n() {
  const calls = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const ts = req.headers["x-scorpion-timestamp"];
      const expected = createHmac("sha256", SIGNING_SECRET).update(`${ts}.${body}`).digest("hex");
      const signatureValid = expected === req.headers["x-scorpion-signature"];
      const payload = body ? JSON.parse(body) : null;
      calls.push({ url: req.url, payload, signatureValid });
      if (req.url.includes("fail")) return res.writeHead(500).end("boom");
      if (req.url.includes("async")) return res.writeHead(202, { "content-type": "application/json" }).end('{"accepted":true}');
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ reply: `Echo: ${payload?.input?.question ?? ""}` }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, calls, url: `http://127.0.0.1:${server.address().port}/` };
}

/**
 * Fake bKash Tokenized Checkout. `bkash.mode` changes how execute answers:
 *  "ok" | "mismatch" (wrong amount) | "execute-error" (execute fails, query says Completed) | "unpaid"
 */
export const BKASH_CREDS = { BKASH_APP_KEY: "test-app-key", BKASH_APP_SECRET: "test-app-secret", BKASH_USERNAME: "test-user", BKASH_PASSWORD: "test-pass" };
export async function startFakeBkash() {
  const state = { mode: "ok", payments: new Map(), calls: [], tokensIssued: 0 };
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const data = body ? JSON.parse(body) : {};
      const path = req.url.replace(/^\/checkout/, "");
      state.calls.push({ path, data, headers: req.headers });
      const send = (json, status = 200) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(json));
      if (path === "/token/grant") {
        if (req.headers.username !== BKASH_CREDS.BKASH_USERNAME || req.headers.password !== BKASH_CREDS.BKASH_PASSWORD || data.app_secret !== BKASH_CREDS.BKASH_APP_SECRET) return send({ statusCode: "2001", statusMessage: "Invalid credentials" });
        state.tokensIssued += 1;
        return send({ statusCode: "0000", id_token: `token-${state.tokensIssued}`, expires_in: 3600, refresh_token: "r" });
      }
      if (!String(req.headers.authorization ?? "").startsWith("token-") || req.headers["x-app-key"] !== BKASH_CREDS.BKASH_APP_KEY) return send({ statusCode: "9999", statusMessage: "Unauthorized" }, 401);
      if (path === "/create") {
        const paymentID = `PAY${state.payments.size + 1}${Date.now()}`;
        state.payments.set(paymentID, { ...data, executed: false });
        return send({ statusCode: "0000", statusMessage: "Successful", paymentID, bkashURL: `https://sandbox.example/pay?paymentID=${paymentID}`, amount: data.amount, intent: "sale", merchantInvoiceNumber: data.merchantInvoiceNumber });
      }
      const payment = state.payments.get(data.paymentID);
      if (!payment) return send({ statusCode: "2056", statusMessage: "Invalid Payment ID" });
      const completed = (p) => ({ statusCode: "0000", statusMessage: "Successful", paymentID: data.paymentID, trxID: `TRX${data.paymentID.slice(3, 9)}`, transactionStatus: "Completed", amount: state.mode === "mismatch" ? "1.00" : p.amount, currency: "BDT", merchantInvoiceNumber: p.merchantInvoiceNumber, customerMsisdn: "01770618575" });
      if (path === "/execute") {
        if (state.mode === "execute-error") {
          payment.executed = true;
          return send({ statusCode: "2117", statusMessage: "Payment execution already been called before" });
        }
        if (state.mode === "unpaid") return send({ statusCode: "2062", statusMessage: "The payment has already been completed or failed" });
        payment.executed = true;
        return send(completed(payment));
      }
      if (path === "/payment/status") {
        if (state.mode === "unpaid") return send({ statusCode: "0000", transactionStatus: "Initiated", paymentID: data.paymentID, amount: payment.amount });
        if (payment.executed) return send(completed(payment));
        return send({ statusCode: "0000", transactionStatus: "Initiated", paymentID: data.paymentID, amount: payment.amount });
      }
      send({ statusCode: "404" }, 404);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, state, url: `http://127.0.0.1:${server.address().port}/checkout` };
}

export async function setup() {
  const mongo = await MongoMemoryServer.create();
  const n8n = await startFakeN8n();
  const bkash = await startFakeBkash();
  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGODB_URI: mongo.getUri(),
    MONGODB_DB: "scorpion_test",
    API_URL: "http://localhost:4000",
    FRONTEND_URL: FRONTEND,
    ADMIN_URL: ADMIN,
    CUSTOMER_AUTH_SECRET: "customer-secret-for-tests-only-0123456789",
    ADMIN_AUTH_SECRET: "admin-secret-for-tests-only-0123456789abc",
    N8N_BASE_URL: n8n.url,
    N8N_SIGNING_SECRET: SIGNING_SECRET,
    N8N_LEAD_WEBHOOK_URL: `${n8n.url}lead`,
    BKASH_BASE_URL: bkash.url,
    ...BKASH_CREDS,
  });
  const { resetEnvCache } = await import("../src/config/env.js");
  resetEnvCache();
  const { connectDatabase } = await import("../src/config/db.js");
  const { createAdminAuth, createCustomerAuth } = await import("../src/auth/index.js");
  const { createApp } = await import("../src/app.js");
  const db = await connectDatabase();
  // Run every test under the production $jsonSchema validators from docs/database.
  const { buildSpec } = await import("../scripts/export-schema.js");
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
  for (const c of buildSpec().collections) {
    const options = { validator: c.validator, validationLevel: "moderate", validationAction: "error" };
    if (existing.has(c.name)) await db.command({ collMod: c.name, ...options });
    else await db.createCollection(c.name, options).catch((error) => (error.codeName === "NamespaceExists" ? db.command({ collMod: c.name, ...options }) : Promise.reject(error)));
    for (const index of c.indexes) await db.collection(c.name).createIndex(index.key, index.options);
  }
  const customerAuth = createCustomerAuth(db);
  const adminAuth = createAdminAuth(db);
  const app = createApp({ customerAuth, adminAuth });
  return {
    app,
    db,
    customerAuth,
    adminAuth,
    n8n,
    bkash,
    async teardown() {
      await mongoose.disconnect();
      await mongo.stop();
      n8n.server.close();
      bkash.server.close();
    },
  };
}

/* ---------------------------------- TOTP ---------------------------------- */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(secret) {
  let bits = "";
  for (const char of secret.replace(/=+$/, "").toUpperCase()) {
    const index = B32.indexOf(char);
    if (index >= 0) bits += index.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totp(secret, time = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30000)));
  const digest = createHmac("sha1", base32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const code = ((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3];
  return String(code % 1_000_000).padStart(6, "0");
}

/* ------------------------------- user flows ------------------------------- */

export async function signUpCustomer(app, { email, password = "customer-pass-123", name = "Test Customer" }) {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/sign-up/email").set("origin", FRONTEND).send({ email, password, name });
  if (res.status !== 200) throw new Error(`sign-up failed ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user };
}

/** Signs a staff member in; enables TOTP if `enableMfa` and not yet enabled. Returns { agent, secret }. */
export async function staffSignIn(app, { email, password, secret, enableMfa = true }) {
  const agent = request.agent(app);
  const res = await agent.post("/api/admin-auth/sign-in/email").set("origin", ADMIN).send({ email, password });
  if (res.status !== 200) return { agent, res };
  if (res.body.twoFactorRedirect) {
    const verify = await agent.post("/api/admin-auth/two-factor/verify-totp").set("origin", ADMIN).send({ code: totp(secret) });
    if (verify.status !== 200) throw new Error(`verify-totp failed ${verify.status} ${JSON.stringify(verify.body)}`);
    return { agent, secret, res: verify };
  }
  if (!enableMfa) return { agent, res };
  const enable = await agent.post("/api/admin-auth/two-factor/enable").set("origin", ADMIN).send({ password });
  if (enable.status !== 200) throw new Error(`2fa enable failed ${enable.status} ${JSON.stringify(enable.body)}`);
  const newSecret = new URL(enable.body.totpURI).searchParams.get("secret");
  const verify = await agent.post("/api/admin-auth/two-factor/verify-totp").set("origin", ADMIN).send({ code: totp(newSecret) });
  if (verify.status !== 200) throw new Error(`verify-totp (setup) failed ${verify.status} ${JSON.stringify(verify.body)}`);
  return { agent, secret: newSecret, res: verify };
}
