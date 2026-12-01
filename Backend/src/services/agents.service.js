import Ajv from "ajv";
import addFormats from "ajv-formats";
import mongoose from "mongoose";
import { logger } from "../config/logger.js";
import { Agent, AgentRun } from "../models/index.js";
import { HttpError, badRequest, forbidden, notFound } from "../utils/http.js";
import { checkAccess } from "./entitlements.service.js";
import { postToN8n, resolveWebhookUrl } from "./n8n.service.js";

const ajv = new Ajv({ allErrors: true, strict: false, coerceTypes: false, useDefaults: true, removeAdditional: false });
addFormats(ajv);
const validators = new Map();

/** Checks that an admin-provided input schema is valid JSON Schema for an object. */
export function assertValidInputSchema(schema) {
  if (!schema || typeof schema !== "object" || schema.type !== "object") throw badRequest("Input schema must be a JSON Schema with type \"object\".");
  if (!ajv.validateSchema(schema)) throw badRequest(`Input schema is not valid JSON Schema: ${ajv.errorsText(ajv.errors)}`);
  if (JSON.stringify(schema).length > 20_000) throw badRequest("Input schema is too large.");
}

function validatorFor(agent) {
  const key = `${agent._id}:${new Date(agent.updatedAt ?? 0).getTime()}`;
  let validator = validators.get(key);
  if (!validator) {
    validator = ajv.compile(agent.inputSchema ?? { type: "object" });
    validators.set(key, validator);
  }
  return validator;
}

export function validateAgentInput(agent, input) {
  const data = structuredClone(input ?? {});
  if (JSON.stringify(data).length > 100_000) throw badRequest("Input is too large.");
  const validate = validatorFor(agent);
  if (!validate(data)) {
    const fields = {};
    for (const error of validate.errors ?? []) {
      const key = (error.instancePath || "/").slice(1).replace(/\//g, ".") || error.params?.missingProperty || "input";
      if (!fields[key]) fields[key] = error.message ?? "Invalid value";
    }
    throw badRequest("Please check the agent inputs.", { fields });
  }
  return data;
}

/** Public projection of an agent (never includes n8n connection details). */
export function publicAgent(agent) {
  if (!agent) return null;
  const { n8n, deletedAt, createdBy, updatedBy, __v, ...rest } = agent.toObject ? agent.toObject() : agent;
  void n8n; void deletedAt; void createdBy; void updatedBy; void __v;
  return { ...rest, id: String(rest._id) };
}

async function loadRunnableAgent(slug) {
  const agent = await Agent.findOne({ slug: String(slug).toLowerCase(), deletedAt: null }).select("+n8n.webhookPath +n8n.method +n8n.timeoutMs").lean();
  if (!agent) throw notFound("Agent not found.");
  return agent;
}

function summarizeOutput(data) {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return text.length > 200_000 ? { truncated: true, preview: text.slice(0, 200_000) } : data;
}

/**
 * THE GATE. Runs an agent for a customer if, and only if, the server-side
 * entitlement allows it right now. Used by the web API and later the MCP server.
 * @param {{ userId: string, slug: string, input: object, source?: "web"|"mcp"|"api"|"admin_test", skipAccessCheck?: boolean }} params
 */
export async function runAgent({ userId, slug, input, source = "web", skipAccessCheck = false }) {
  const agent = await loadRunnableAgent(slug);

  if (!skipAccessCheck) {
    if (agent.status !== "published" || agent.availability !== "available") throw new HttpError(403, "This agent is not available right now.", "AGENT_UNAVAILABLE");
    const access = await checkAccess(userId, agent._id);
    if (!access.allowed) {
      await AgentRun.create({ userId: String(userId), agentId: agent._id, agentSlug: agent.slug, source, status: "denied", error: access.state, finishedAt: new Date(), durationMs: 0 });
      throw forbidden(access.message, `ACCESS_${access.state.toUpperCase()}`);
    }
  }

  const cleanInput = validateAgentInput(agent, input);
  const url = resolveWebhookUrl(agent.n8n?.webhookPath);
  const run = await AgentRun.create({ userId: String(userId), agentId: agent._id, agentSlug: agent.slug, source, status: "running", input: cleanInput });
  const started = Date.now();

  try {
    const result = await postToN8n(
      url,
      { event: "agent.run", runId: String(run._id), agent: { id: String(agent._id), slug: agent.slug }, user: { id: String(userId) }, mode: agent.runMode, input: cleanInput },
      { timeoutMs: agent.n8n?.timeoutMs, method: agent.n8n?.method },
    );
    const durationMs = Date.now() - started;
    if (!result.ok) {
      await AgentRun.updateOne({ _id: run._id }, { status: "failed", httpStatus: result.status, error: `Workflow returned ${result.status}`, durationMs, finishedAt: new Date() });
      throw new HttpError(502, "The agent could not finish this request. Please try again.", "AGENT_FAILED");
    }
    if (agent.runMode === "async") {
      await AgentRun.updateOne({ _id: run._id }, { status: "queued", httpStatus: result.status, durationMs });
      return { runId: String(run._id), status: "queued", output: null };
    }
    const output = summarizeOutput(result.data);
    await AgentRun.updateOne({ _id: run._id }, { status: "succeeded", httpStatus: result.status, output, durationMs, finishedAt: new Date() });
    return { runId: String(run._id), status: "succeeded", output };
  } catch (error) {
    if (error instanceof HttpError && (error.code === "UPSTREAM_TIMEOUT" || error.code === "UPSTREAM_ERROR")) {
      await AgentRun.updateOne({ _id: run._id }, { status: "failed", error: error.code, durationMs: Date.now() - started, finishedAt: new Date() });
    }
    if (!(error instanceof HttpError)) logger.error("Agent run crashed", { err: error, runId: String(run._id) });
    throw error;
  }
}

/** Completes an async run from a signed n8n callback. */
export async function completeRun({ runId, status, output, error }) {
  if (!mongoose.isValidObjectId(runId)) throw badRequest("Invalid run id.");
  const run = await AgentRun.findById(runId);
  if (!run) throw notFound("Run not found.");
  if (["succeeded", "failed", "denied"].includes(run.status)) return run; // idempotent
  run.status = status === "failed" ? "failed" : "succeeded";
  run.output = run.status === "succeeded" ? summarizeOutput(output) : null;
  run.error = run.status === "failed" ? String(error ?? "Workflow reported a failure").slice(0, 500) : null;
  run.finishedAt = new Date();
  run.durationMs = run.finishedAt.getTime() - run.createdAt.getTime();
  await run.save();
  return run;
}

export async function getRunForUser(userId, runId) {
  if (!mongoose.isValidObjectId(runId)) throw badRequest("Invalid run id.");
  const run = await AgentRun.findOne({ _id: runId, userId: String(userId) }).lean();
  if (!run) throw notFound("Run not found.");
  return run;
}
