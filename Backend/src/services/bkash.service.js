import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { HttpError } from "../utils/http.js";

/**
 * bKash Tokenized Checkout (v1.2.0-beta). Credentials come only from env.
 *
 * Flow: grant token -> create payment (customer is sent to bkashURL) ->
 * bKash redirects to our callback -> we call execute on the server and only
 * trust the result of execute (or query), never the callback's query string.
 */

let cachedToken = null; // { value, expiresAt }

export function bkashEnabled() {
  return getEnv().bkashEnabled;
}

/** Test helper / credential rotation. */
export function resetBkashToken() {
  cachedToken = null;
}

async function post(path, body, headers) {
  const env = getEnv();
  const url = `${env.BKASH_BASE_URL.replace(/\/$/, "")}${path}`;
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(env.BKASH_TIMEOUT_MS),
      redirect: "error",
    });
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    throw new HttpError(timeout ? 504 : 502, timeout ? "bKash took too long to respond." : "bKash could not be reached.", timeout ? "BKASH_TIMEOUT" : "BKASH_UNREACHABLE");
  }
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { statusMessage: text.slice(0, 200) };
  }
  if (!response.ok) {
    logger.warn("bKash HTTP error", { path, status: response.status, message: data.statusMessage ?? data.errorMessage ?? data.message });
    throw new HttpError(502, "bKash returned an error.", "BKASH_ERROR", { bkash: errorText(data) });
  }
  return data;
}

function errorText(data) {
  return String(data?.statusMessage ?? data?.errorMessage ?? data?.message ?? "Unknown bKash error").slice(0, 300);
}

async function token() {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;
  const env = getEnv();
  if (!env.bkashEnabled) throw new HttpError(503, "Online payment is not set up yet. Please contact us to buy.", "PAYMENTS_DISABLED");
  const data = await post("/token/grant", { app_key: env.BKASH_APP_KEY, app_secret: env.BKASH_APP_SECRET }, { username: env.BKASH_USERNAME, password: env.BKASH_PASSWORD });
  if (!data.id_token) {
    logger.warn("bKash token grant failed", { message: errorText(data) });
    throw new HttpError(502, "bKash login failed. Check the bKash credentials.", "BKASH_AUTH_FAILED");
  }
  // Tokens last ~1 hour; renew a few minutes early.
  const seconds = Number(data.expires_in) || 3600;
  cachedToken = { value: data.id_token, expiresAt: Date.now() + Math.max(60, seconds - 300) * 1000 };
  return cachedToken.value;
}

async function authed(path, body) {
  const env = getEnv();
  return post(path, body, { authorization: await token(), "x-app-key": env.BKASH_APP_KEY });
}

/** Formats integer minor units (poisha) as the decimal string bKash expects. */
export function toBkashAmount(minor) {
  return (Number(minor) / 100).toFixed(2);
}

/** Creates a payment. Returns { paymentId, bkashURL }. */
export async function createPayment({ amountMinor, invoice, payerReference, callbackURL }) {
  const data = await authed("/create", {
    mode: "0011",
    payerReference: String(payerReference).slice(0, 50) || "customer",
    callbackURL,
    amount: toBkashAmount(amountMinor),
    currency: "BDT",
    intent: "sale",
    merchantInvoiceNumber: invoice,
  });
  if (data.statusCode !== "0000" || !data.paymentID || !data.bkashURL) {
    throw new HttpError(502, `bKash could not start the payment: ${errorText(data)}`, "BKASH_CREATE_FAILED");
  }
  return { paymentId: data.paymentID, bkashURL: data.bkashURL };
}

/** Normalised view of an execute / query response. */
function result(data) {
  return {
    ok: data.statusCode === "0000",
    completed: data.statusCode === "0000" && data.transactionStatus === "Completed",
    transactionStatus: data.transactionStatus ?? "",
    trxId: data.trxID ?? null,
    amount: data.amount ?? null,
    currency: data.currency ?? null,
    invoice: data.merchantInvoiceNumber ?? null,
    payerAccount: data.customerMsisdn ?? data.payerAccount ?? "",
    message: errorText(data),
  };
}

export async function executePayment(paymentId) {
  return result(await authed("/execute", { paymentID: paymentId }));
}

export async function queryPayment(paymentId) {
  return result(await authed("/payment/status", { paymentID: paymentId }));
}
