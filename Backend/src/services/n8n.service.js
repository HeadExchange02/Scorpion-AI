import { getEnv } from "../config/env.js";
import { hmacSha256, safeEqual } from "../utils/crypto.js";
import { HttpError } from "../utils/http.js";

/**
 * Server-to-n8n calls. Webhook URLs and the signing secret live only here and in
 * env. Every request is signed: X-Scorpion-Signature = HMAC-SHA256(secret, `${timestamp}.${body}`).
 * In n8n, verify the signature in the first node (see docs/n8n.md).
 */

export function resolveWebhookUrl(webhookPath) {
  const env = getEnv();
  if (!webhookPath) throw new HttpError(503, "This agent is not connected to a workflow yet.", "AGENT_NOT_CONNECTED");
  if (/^https?:\/\//i.test(webhookPath)) {
    const url = new URL(webhookPath);
    if (env.isProd && url.protocol !== "https:") throw new HttpError(500, "Agent webhook must use https.", "AGENT_MISCONFIGURED");
    return url.toString();
  }
  if (!env.N8N_BASE_URL) throw new HttpError(503, "N8N_BASE_URL is not configured.", "AGENT_NOT_CONNECTED");
  return new URL(webhookPath.replace(/^\//, ""), env.N8N_BASE_URL.endsWith("/") ? env.N8N_BASE_URL : `${env.N8N_BASE_URL}/`).toString();
}

export function signPayload(body, timestamp = Math.floor(Date.now() / 1000)) {
  const secret = getEnv().N8N_SIGNING_SECRET;
  return { timestamp, signature: secret ? hmacSha256(secret, `${timestamp}.${body}`) : "" };
}

/** Verifies a signed callback from n8n (5-minute replay window). */
export function verifySignature({ body, timestamp, signature }, maxSkewSeconds = 300) {
  const secret = getEnv().N8N_SIGNING_SECRET;
  if (!secret || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > maxSkewSeconds) return false;
  return safeEqual(hmacSha256(secret, `${ts}.${body}`), signature);
}

/**
 * Calls an n8n webhook with a JSON body. Returns { status, data }.
 * Throws HttpError 504 on timeout and 502 on network failure.
 */
export async function postToN8n(url, payload, { timeoutMs = getEnv().N8N_TIMEOUT_MS, method = "POST" } = {}) {
  const body = JSON.stringify(payload);
  const { timestamp, signature } = signPayload(body);
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: { "content-type": "application/json", "x-scorpion-timestamp": String(timestamp), "x-scorpion-signature": signature },
      body: method === "GET" ? undefined : body,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") throw new HttpError(504, "The agent took too long to respond.", "UPSTREAM_TIMEOUT");
    throw new HttpError(502, "The agent service could not be reached.", "UPSTREAM_ERROR");
  }
  const text = await response.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* keep raw text */
  }
  return { status: response.status, ok: response.ok, data };
}
