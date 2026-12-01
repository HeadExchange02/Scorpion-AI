import { Router } from "express";
import { requireCustomer } from "../middleware/auth.js";
import { agentRunLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { AgentRun } from "../models/index.js";
import { getRunForUser, runAgent } from "../services/agents.service.js";
import { listForUser } from "../services/entitlements.service.js";
import { listOrdersForUser } from "../services/payments.service.js";
import { runAgentSchema } from "../validators/public.js";

/** Signed-in customer API (website portal; API keys allowed for agent runs). */
export function customerRoutes({ customerAuth }) {
  const router = Router();
  const auth = requireCustomer(customerAuth);

  router.get("/me", auth, (req, res) => res.json({ data: req.customer }));
  router.get("/me/agents", auth, async (req, res) => res.json({ data: await listForUser(req.customer.id) }));
  router.get("/me/runs", auth, async (req, res) => {
    const runs = await AgentRun.find({ userId: req.customer.id }).sort({ createdAt: -1 }).limit(50).select("agentSlug source status error durationMs createdAt finishedAt").lean();
    res.json({ data: runs });
  });
  router.get("/me/orders", auth, async (req, res) => res.json({ data: await listOrdersForUser(req.customer.id) }));
  router.get("/me/runs/:id", auth, async (req, res) => res.json({ data: await getRunForUser(req.customer.id, req.params.id) }));

  router.post("/agents/:slug/run", requireCustomer(customerAuth, { scope: "agents:run" }), agentRunLimiter(), validate(runAgentSchema), async (req, res) => {
    const result = await runAgent({ userId: req.customer.id, slug: req.params.slug, input: req.valid.body.input, source: req.customer.via === "api_key" ? "api" : "web" });
    res.status(result.status === "queued" ? 202 : 200).json({ data: result });
  });

  return router;
}
