import { createHmac, createPublicKey, randomBytes, verify as verifySignature } from "node:crypto";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { HttpError } from "../utils/http.js";

/**
 * Binance Pay merchant API. Credentials come only from env.
 *
 * Flow: create order (customer is sent to checkoutUrl) -> Binance posts a signed
 * webhook and/or sends the customer back to our return URL -> we always ask
 * Binance for the order status (order query) on the server and only trust that
 * answer, never the browser and never the webhook body on its own.
 *
 * Request signing: HMAC-SHA512 (uppercase hex) of
 *   timestamp + "\n" + nonce + "\n" + body + "\n"
 * with the secret key, sent with the API key in BinancePay-Certificate-SN.
 * Webhook signing: RSA-SHA256 (base64) of the same layout, verified with the
 * public key from Binance's certificate API.
 */

const CERT_TTL_MS = 12 * 60 * 60 * 1000;
/** An unknown serial refreshes the list at most this often (stops forged webhooks hammering Binance). */
const CERT_MIN_REFRESH_MS = 5 * 60 * 1000;
let certCache = null; // { keys: Map<serial, KeyObject>, loadedAt, expiresAt }

export function binancePayEnabled() {
  return getEnv().binancePayEnabled;
}

/** Test helper / key rotation. */
export function resetBinanceCertificates() {
  certCache = null;
}

function nonce() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  return Array.from(randomBytes(32), (byte) => alphabet[byte % alphabet.length]).join("");
}

/** Signature for an outgoing request. Exported for tests. */
export function signRequest(timestamp, nonceValue, body, secret) {
  return createHmac("sha512", secret).update(`${timestamp}\n${nonceValue}\n${body}\n`).digest("hex").toUpperCase();
}

function errorText(data) {
  return String(data?.errorMessage ?? data?.message ?? data?.code ?? "Unknown Binance Pay error").slice(0, 300);
}

async function post(path, payload) {
  const env = getEnv();
  if (!env.binancePayEnabled) throw new HttpError(503, "Binance Pay is not set up yet. Please contact us to buy.", "PAYMENTS_DISABLED");
  const body = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const nonceValue = nonce();
  let response;
  try {
    response = await fetch(`${env.BINANCE_PAY_BASE_URL.replace(/\/$/, "")}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "BinancePay-Timestamp": timestamp,
        "BinancePay-Nonce": nonceValue,
        "BinancePay-Certificate-SN": env.BINANCE_PAY_API_KEY,
        "BinancePay-Signature": signRequest(timestamp, nonceValue, body, env.BINANCE_PAY_SECRET_KEY),
      },
      body,
      signal: AbortSignal.timeout(env.BINANCE_PAY_TIMEOUT_MS),
      redirect: "error",
    });
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    throw new HttpError(timeout ? 504 : 502, timeout ? "Binance Pay took too long to respond." : "Binance Pay could not be reached.", timeout ? "BINANCE_TIMEOUT" : "BINANCE_UNREACHABLE");
  }
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { errorMessage: text.slice(0, 200) };
  }
  if (!response.ok || data.status !== "SUCCESS") {
    logger.warn("Binance Pay API error", { path, status: response.status, code: data.code, message: data.errorMessage });
    throw new HttpError(502, `Binance Pay returned an error: ${errorText(data)}`, "BINANCE_ERROR", { binance: errorText(data) });
  }
  return data.data ?? {};
}

/** Formats integer minor units (USDT cents) as the decimal string Binance expects. */
export function toBinanceAmount(minor) {
  return (Number(minor) / 100).toFixed(2);
}

/** Creates an order. Returns { prepayId, checkoutUrl }. */
export async function createOrder({ merchantTradeNo, amountMinor, currency, goodsName, description, returnUrl, cancelUrl, webhookUrl }) {
  const data = await post("/binancepay/openapi/v3/order", {
    env: { terminalType: "WEB" },
    merchantTradeNo,
    orderAmount: toBinanceAmount(amountMinor),
    currency,
    description: String(description).slice(0, 256),
    goodsDetails: [{ goodsType: "02", goodsCategory: "Z000", referenceGoodsId: merchantTradeNo, goodsName: String(goodsName).slice(0, 256) }],
    returnUrl,
    cancelUrl,
    webhookUrl,
    // Close unpaid orders after one hour.
    orderExpireTime: Date.now() + 60 * 60 * 1000,
  });
  const checkoutUrl = data.checkoutUrl ?? data.universalUrl;
  if (!data.prepayId || !checkoutUrl) throw new HttpError(502, "Binance Pay could not start the payment.", "BINANCE_CREATE_FAILED");
  return { prepayId: String(data.prepayId), checkoutUrl };
}

const FINAL_UNPAID = new Set(["CANCELED", "EXPIRED", "ERROR"]);

/**
 * Normalised order-query answer, in the same shape the bKash service returns,
 * so the shared settle logic can treat both gateways alike.
 */
export async function queryOrder(merchantTradeNo) {
  const data = await post("/binancepay/openapi/v2/order/query", { merchantTradeNo });
  const status = String(data.status ?? "");
  return {
    ok: true,
    completed: status === "PAID",
    final: status === "PAID" || FINAL_UNPAID.has(status),
    cancelled: status === "CANCELED" || status === "EXPIRED",
    transactionStatus: status,
    trxId: data.transactionId ? String(data.transactionId) : null,
    amount: data.orderAmount ?? null,
    currency: data.currency ?? null,
    invoice: data.merchantTradeNo ?? null,
    payerAccount: data.openUserId ? String(data.openUserId) : "",
    message: status ? `Binance Pay status: ${status}` : "No status from Binance Pay",
  };
}

/* ------------------------------ webhooks ------------------------------ */

function toKey(certPublic) {
  const value = String(certPublic ?? "").trim();
  const pem = value.includes("BEGIN") ? value : `-----BEGIN PUBLIC KEY-----\n${value.match(/.{1,64}/g)?.join("\n") ?? ""}\n-----END PUBLIC KEY-----`;
  return createPublicKey(pem);
}

async function loadCertificates() {
  const keys = new Map();
  for (const path of ["/binancepay/openapi/certificates-new", "/binancepay/openapi/certificates"]) {
    try {
      const list = await post(path, {});
      for (const item of Array.isArray(list) ? list : []) {
        if (item?.certSerial && item?.certPublic) {
          try {
            keys.set(String(item.certSerial), toKey(item.certPublic));
          } catch (error) {
            logger.warn("Binance Pay certificate could not be read", { serial: item.certSerial, err: error });
          }
        }
      }
    } catch (error) {
      logger.warn("Binance Pay certificates could not be loaded", { path, err: error });
    }
  }
  certCache = { keys, loadedAt: Date.now(), expiresAt: Date.now() + CERT_TTL_MS };
  return keys;
}

async function publicKeyFor(serial) {
  const fresh = certCache && certCache.expiresAt > Date.now();
  if (fresh && certCache.keys.has(serial)) return certCache.keys.get(serial);
  if (fresh && Date.now() - certCache.loadedAt < CERT_MIN_REFRESH_MS) return null;
  // Unknown serial (Binance rotated keys) or stale cache: refresh.
  const keys = await loadCertificates();
  return keys.get(serial) ?? null;
}

const header = (headers, name) => {
  const value = headers[name.toLowerCase()];
  return typeof value === "string" ? value : "";
};

/**
 * Verifies a webhook's RSA signature against Binance's published certificate.
 * Uses the new certificate headers when present (never falls back to the old
 * ones if the new signature fails).
 */
export async function verifyWebhook(headers, rawBody) {
  if (typeof rawBody !== "string" || !rawBody) return false;
  const timestamp = header(headers, "BinancePay-Timestamp");
  const nonceValue = header(headers, "BinancePay-Nonce");
  const useNew = Boolean(header(headers, "BinancePay-Signature-New"));
  const signature = header(headers, useNew ? "BinancePay-Signature-New" : "BinancePay-Signature");
  const serial = header(headers, useNew ? "BinancePay-Certificate-SN-New" : "BinancePay-Certificate-SN");
  if (!timestamp || !nonceValue || !signature || !serial) return false;
  const key = await publicKeyFor(serial);
  if (!key) return false;
  try {
    return verifySignature("RSA-SHA256", Buffer.from(`${timestamp}\n${nonceValue}\n${rawBody}\n`), key, Buffer.from(signature, "base64"));
  } catch {
    return false;
  }
}
