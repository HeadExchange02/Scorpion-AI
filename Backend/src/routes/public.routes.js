import { Router } from "express";
import { pingDatabase } from "../config/db.js";
import { leadLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { verifyCaptcha } from "../services/captcha.service.js";
import { getPublicAgent, getPublicItem, getPublicPage, getSettings, listPublic, listPublicAgents } from "../services/content.service.js";
import { createLead } from "../services/leads.service.js";
import { badRequest } from "../utils/http.js";
import { clientIp, clientIpHash, userAgent } from "../utils/request.js";
import { leadSchema } from "../validators/public.js";

export function publicRoutes() {
  const router = Router();

  router.get("/health", async (_req, res) => {
    const database = await pingDatabase();
    res.status(database ? 200 : 503).json({ status: database ? "ok" : "degraded", service: "scorpion-ai-api", database: database ? "connected" : "unreachable", timestamp: new Date().toISOString() });
  });

  router.get("/content/settings", async (_req, res) => {
    const { _id, updatedBy, __v, ...settings } = await getSettings();
    void _id; void updatedBy; void __v;
    res.json({ data: settings });
  });
  router.get("/content/pages/:slug", async (req, res) => res.json({ data: await getPublicPage(req.params.slug) }));
  router.get("/content/agents", async (_req, res) => res.json({ data: await listPublicAgents() }));
  router.get("/content/agents/:slug", async (req, res) => res.json({ data: await getPublicAgent(req.params.slug) }));
  router.get("/content/:collection", async (req, res) => res.json({ data: await listPublic(req.params.collection, { featured: req.query.featured === "true" ? true : undefined }) }));
  router.get("/content/:collection/:slug", async (req, res) => res.json({ data: await getPublicItem(req.params.collection, req.params.slug) }));

  router.post("/leads", leadLimiter(), validate(leadSchema), async (req, res) => {
    const { website, elapsedMs, captchaToken, consent, ...data } = req.valid.body;
    void consent;
    // Honeypot: pretend success so bots learn nothing.
    if (website.trim()) return res.status(201).json({ data: { ok: true } });
    // Humans need a few seconds to fill the form; a missing timer counts as too fast.
    if (elapsedMs < 2500) throw badRequest("That was quick. Please take a moment and submit again.");
    if (!(await verifyCaptcha(captchaToken, clientIp(req)))) throw badRequest("Please complete the human check.");
    await createLead(data, { ipHash: clientIpHash(req), userAgent: userAgent(req) });
    res.status(201).json({ data: { ok: true, message: "Enquiry received. We will reply within one business day." } });
  });

  return router;
}
