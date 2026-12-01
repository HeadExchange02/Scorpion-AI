import express, { Router } from "express";
import { completeRun } from "../services/agents.service.js";
import { verifySignature } from "../services/n8n.service.js";
import { unauthorized } from "../utils/http.js";

/** Signed callbacks from n8n (raw body needed for the HMAC check). */
export function hooksRoutes() {
  const router = Router();
  router.post("/n8n/run-complete", express.raw({ type: "application/json", limit: "1mb" }), async (req, res) => {
    const body = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
    const ok = verifySignature({ body, timestamp: req.get("x-scorpion-timestamp"), signature: req.get("x-scorpion-signature") });
    if (!ok) throw unauthorized("Invalid signature.");
    const payload = JSON.parse(body || "{}");
    const run = await completeRun({ runId: payload.runId, status: payload.status, output: payload.output, error: payload.error });
    res.json({ data: { ok: true, runId: String(run._id), status: run.status } });
  });
  return router;
}
