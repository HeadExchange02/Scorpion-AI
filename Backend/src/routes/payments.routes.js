import { Router } from "express";
import { z } from "zod";
import { getEnv } from "../config/env.js";
import { requireCustomer } from "../middleware/auth.js";
import { checkoutLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { bkashEnabled } from "../services/bkash.service.js";
import { handleBkashCallback, startBkashCheckout } from "../services/payments.service.js";
import { forbidden } from "../utils/http.js";

const checkoutSchema = z.object({ agentSlug: z.string().trim().toLowerCase().min(1).max(120) });

/** Online payments (bKash). */
export function paymentsRoutes({ customerAuth }) {
  const router = Router();

  router.get("/payments/config", (_req, res) => res.json({ data: { bkash: bkashEnabled() } }));

  router.post("/payments/bkash/checkout", requireCustomer(customerAuth), checkoutLimiter(), validate(checkoutSchema), async (req, res) => {
    const env = getEnv();
    // Browser-only action: no API keys, and only from our own site.
    if (req.customer.via !== "session") throw forbidden("Sign in on the website to buy an agent.");
    const origin = req.get("origin");
    if (origin && origin !== env.FRONTEND_URL) throw forbidden("Cross-site request blocked.", "BAD_ORIGIN");
    res.json({ data: await startBkashCheckout({ userId: req.customer.id, slug: req.valid.body.agentSlug }) });
  });

  /**
   * bKash sends the customer's browser here. No session is needed: the payment
   * id identifies the order and the server confirms it with bKash itself.
   */
  router.get("/payments/bkash/callback", async (req, res) => {
    const env = getEnv();
    const paymentId = typeof req.query.paymentID === "string" ? req.query.paymentID : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const result = await handleBkashCallback({ paymentId, status });
    const target = new URL("/portal/payment", env.FRONTEND_URL);
    target.searchParams.set("result", result.outcome);
    if (result.agentSlug) target.searchParams.set("agent", result.agentSlug);
    if (result.order) target.searchParams.set("order", String(result.order._id));
    res.redirect(303, target.toString());
  });

  return router;
}
