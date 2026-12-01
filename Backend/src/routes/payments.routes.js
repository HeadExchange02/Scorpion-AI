import { Router } from "express";
import { z } from "zod";
import { getEnv } from "../config/env.js";
import { requireCustomer } from "../middleware/auth.js";
import { checkoutLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { binancePayEnabled } from "../services/binance-pay.service.js";
import { bkashEnabled } from "../services/bkash.service.js";
import { handleBinanceReturn, handleBinanceWebhook, handleBkashCallback, startBinanceCheckout, startBkashCheckout } from "../services/payments.service.js";
import { forbidden } from "../utils/http.js";

const checkoutSchema = z.object({ agentSlug: z.string().trim().toLowerCase().min(1).max(120) });

function resultRedirect(res, result, via) {
  const env = getEnv();
  const target = new URL("/portal/payment", env.FRONTEND_URL);
  target.searchParams.set("result", result.outcome);
  if (result.agentSlug) target.searchParams.set("agent", result.agentSlug);
  if (result.order) target.searchParams.set("order", String(result.order._id));
  target.searchParams.set("via", via);
  res.redirect(303, target.toString());
}

/** Browser-only action: no API keys, and only from our own site. */
function assertSiteRequest(req) {
  if (req.customer.via !== "session") throw forbidden("Sign in on the website to buy an agent.");
  const origin = req.get("origin");
  if (origin && origin !== getEnv().FRONTEND_URL) throw forbidden("Cross-site request blocked.", "BAD_ORIGIN");
}

/** Online payments (bKash, Binance Pay). */
export function paymentsRoutes({ customerAuth }) {
  const router = Router();

  router.get("/payments/config", (_req, res) => res.json({ data: { bkash: bkashEnabled(), binancePay: binancePayEnabled() } }));

  router.post("/payments/bkash/checkout", requireCustomer(customerAuth), checkoutLimiter(), validate(checkoutSchema), async (req, res) => {
    assertSiteRequest(req);
    res.json({ data: await startBkashCheckout({ userId: req.customer.id, slug: req.valid.body.agentSlug }) });
  });

  /**
   * bKash sends the customer's browser here. No session is needed: the payment
   * id identifies the order and the server confirms it with bKash itself.
   */
  router.get("/payments/bkash/callback", async (req, res) => {
    const paymentId = typeof req.query.paymentID === "string" ? req.query.paymentID : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    resultRedirect(res, await handleBkashCallback({ paymentId, status }), "bkash");
  });

  router.post("/payments/binance/checkout", requireCustomer(customerAuth), checkoutLimiter(), validate(checkoutSchema), async (req, res) => {
    assertSiteRequest(req);
    res.json({ data: await startBinanceCheckout({ userId: req.customer.id, slug: req.valid.body.agentSlug }) });
  });

  /** Binance sends the customer's browser back here. The server asks Binance for the real status. */
  router.get("/payments/binance/return/:orderId", async (req, res) => {
    resultRedirect(res, await handleBinanceReturn({ orderId: req.params.orderId }), "binance");
  });
  router.get("/payments/binance/cancel/:orderId", async (req, res) => {
    resultRedirect(res, await handleBinanceReturn({ orderId: req.params.orderId, cancelled: true }), "binance");
  });

  /** Binance Pay's signed server-to-server notice (needs the raw body, kept by express.json in app.js). */
  router.post("/payments/binance/webhook", async (req, res) => {
    const result = await handleBinanceWebhook({ headers: req.headers, rawBody: req.rawBody, body: req.body });
    res.status(result.status).json(result.body);
  });

  return router;
}
