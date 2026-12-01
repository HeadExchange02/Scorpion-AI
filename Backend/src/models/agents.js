import mongoose from "mongoose";
import { Localized, LocalizedList, Money, Schema, Seo } from "./_shared.js";

const model = (name, schema) => mongoose.models[name] ?? mongoose.model(name, schema);

/**
 * An agent is one finished n8n workflow offered on the site.
 * `inputSchema` is JSON Schema: it drives the customer run form, server-side
 * input validation and (later) the MCP tool definition.
 */
const AgentSchema = new Schema(
  {
    slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    name: { type: String, required: true, trim: true },
    tagline: { type: Localized, default: () => ({}) },
    description: { type: Localized, default: () => ({}) },
    capabilities: { type: LocalizedList, default: () => ({}) },
    useCases: { type: LocalizedList, default: () => ({}) },
    category: { type: String, default: "general" },
    icon: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    price: { type: Money, default: () => ({}) },
    /** Binance Pay price in USDT cents (500 = 5.00 USDT). 0 = not sold with Binance Pay. */
    priceUsdt: { type: Number, default: 0, min: 0 },
    billing: { type: String, enum: ["one_time", "month", "year", "custom"], default: "month" },
    /** Public availability label. Only `available` agents can be bought/run. */
    availability: { type: String, enum: ["available", "coming_soon", "retired"], default: "coming_soon", index: true },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    runMode: { type: String, enum: ["sync", "async"], default: "sync" },
    n8n: {
      /** Path relative to N8N_BASE_URL, or a full https URL. Never sent to the browser. */
      webhookPath: { type: String, default: "", select: false },
      method: { type: String, enum: ["POST", "GET"], default: "POST", select: false },
      timeoutMs: { type: Number, default: 30000, min: 1000, max: 300000, select: false },
    },
    inputSchema: { type: Schema.Types.Mixed, default: () => ({ type: "object", properties: {}, additionalProperties: false }) },
    seo: { type: Seo, default: () => ({}) },
    position: { type: Number, default: 0, index: true },
    deletedAt: { type: Date, default: null, index: true },
    createdBy: { type: String, default: null },
    updatedBy: { type: String, default: null },
  },
  { timestamps: true },
);
AgentSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { deletedAt: null } });

const AgentRunSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    agentId: { type: Schema.Types.ObjectId, ref: "Agent", required: true, index: true },
    agentSlug: { type: String, required: true },
    source: { type: String, enum: ["web", "mcp", "api", "admin_test"], default: "web" },
    status: { type: String, enum: ["queued", "running", "succeeded", "failed", "denied"], default: "running", index: true },
    input: { type: Schema.Types.Mixed, default: null },
    output: { type: Schema.Types.Mixed, default: null },
    error: { type: String, default: null },
    httpStatus: { type: Number, default: null },
    durationMs: { type: Number, default: null },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
AgentRunSchema.index({ userId: 1, createdAt: -1 });
AgentRunSchema.index({ agentId: 1, createdAt: -1 });

export const Agent = model("Agent", AgentSchema);
export const AgentRun = model("AgentRun", AgentRunSchema);
