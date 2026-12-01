import { Router } from "express";
import mongoose from "mongoose";
import { validate } from "../../middleware/validate.js";
import { Agent, AgentRun, Entitlement } from "../../models/index.js";
import { assertValidInputSchema, runAgent } from "../../services/agents.service.js";
import { audit } from "../../services/audit.service.js";
import { adminMove, assertCanPublish } from "../../services/content.service.js";
import { lockAllForAgent } from "../../services/entitlements.service.js";
import { can } from "../../services/permissions.js";
import { badRequest, notFound } from "../../utils/http.js";
import { agentSchema, agentTestSchema, moveSchema, reasonSchema } from "../../validators/admin.js";
import { updateSchema } from "../../validators/common.js";

const N8N_FIELDS = "+n8n.webhookPath +n8n.method +n8n.timeoutMs";

/** Admin: register finished n8n workflows as agents, test them, publish them. */
export function agentsRoutes({ staff }) {
  const router = Router();

  async function load(id) {
    if (!mongoose.isValidObjectId(id)) throw badRequest("Invalid agent id.");
    const agent = await Agent.findOne({ _id: id, deletedAt: null }).select(N8N_FIELDS);
    if (!agent) throw notFound("Agent not found.");
    return agent;
  }

  router.get("/agents", staff("content:read"), async (_req, res) => {
    const agents = await Agent.find({ deletedAt: null }).sort({ position: 1 }).lean();
    const counts = await Entitlement.aggregate([{ $match: { status: "active" } }, { $group: { _id: "$agentId", total: { $sum: 1 } } }]);
    const byAgent = Object.fromEntries(counts.map((row) => [String(row._id), row.total]));
    res.json({ data: agents.map((agent) => ({ ...agent, activeCustomers: byAgent[String(agent._id)] ?? 0 })) });
  });

  router.get("/agents/:id", staff("content:read"), async (req, res) => {
    const agent = await load(req.params.id);
    const data = agent.toObject();
    if (!can(req.staff.role, "agents:write")) delete data.n8n; // only agent managers see connection details
    res.json({ data });
  });

  router.post("/agents", staff("agents:write"), validate(agentSchema), async (req, res) => {
    const data = req.valid.body;
    if (data.inputSchema) assertValidInputSchema(data.inputSchema);
    assertCanPublish((permission) => can(req.staff.role, permission), data, null);
    const last = await Agent.findOne({ deletedAt: null }).sort({ position: -1 }).select("position").lean();
    const agent = await Agent.create({ ...data, position: data.position ?? (last?.position ?? -1) + 1, createdBy: req.staff.email, updatedBy: req.staff.email });
    await audit({ actor: req.staff, action: "agent.create", entity: "agent", entityId: agent._id, summary: `Agent "${agent.name}" registered (${agent.status}, ${agent.availability})` });
    res.status(201).json({ data: agent });
  });

  router.patch("/agents/:id", staff("agents:write"), validate(updateSchema(agentSchema)), async (req, res) => {
    const agent = await load(req.params.id);
    const data = req.valid.body;
    if (data.inputSchema) assertValidInputSchema(data.inputSchema);
    assertCanPublish((permission) => can(req.staff.role, permission), data, agent);
    if (data.n8n) data.n8n = { ...agent.n8n?.toObject?.(), ...data.n8n };
    agent.set({ ...data, updatedBy: req.staff.email });
    await agent.save();
    await audit({ actor: req.staff, action: "agent.update", entity: "agent", entityId: agent._id, summary: `Agent "${agent.name}" updated (${agent.status}, ${agent.availability})` });
    res.json({ data: agent });
  });

  router.post("/agents/:id/move", staff("agents:write"), validate(moveSchema), async (req, res) => {
    await adminMove(Agent, req.params.id, req.valid.body.direction);
    res.json({ data: { ok: true } });
  });

  /** Test-run the workflow from admin before publishing (skips the customer access check). */
  router.post("/agents/:id/test", staff("agents:write"), validate(agentTestSchema), async (req, res) => {
    const agent = await load(req.params.id);
    const result = await runAgent({ userId: `staff:${req.staff.id}`, slug: agent.slug, input: req.valid.body.input, source: "admin_test", skipAccessCheck: true });
    await audit({ actor: req.staff, action: "agent.test", entity: "agent", entityId: agent._id, summary: `Test run of "${agent.name}": ${result.status}` });
    res.json({ data: result });
  });

  /** Emergency: lock every customer's access to this agent (e.g. workflow broken). */
  router.post("/agents/:id/lock-all", staff("access:write"), validate(reasonSchema), async (req, res) => {
    const agent = await load(req.params.id);
    const count = await lockAllForAgent(agent._id, { reason: req.valid.body.reason || "Agent paused by admin", actor: req.staff });
    res.json({ data: { locked: count } });
  });

  router.get("/agents/:id/runs", staff("customers:read"), async (req, res) => res.json({ data: await AgentRun.find({ agentId: req.params.id }).sort({ createdAt: -1 }).limit(100).select("-input -output").lean() }));

  router.delete("/agents/:id", staff("agents:write"), async (req, res) => {
    const agent = await load(req.params.id);
    agent.set({ deletedAt: new Date(), status: "draft", availability: "retired", updatedBy: req.staff.email });
    await agent.save();
    await lockAllForAgent(agent._id, { reason: "Agent retired", actor: req.staff });
    await audit({ actor: req.staff, action: "agent.delete", entity: "agent", entityId: agent._id, summary: `Agent "${agent.name}" retired and archived` });
    res.status(204).end();
  });

  return router;
}
