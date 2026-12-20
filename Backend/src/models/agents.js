import { defineModel } from "../db/model.js";
import { PUBLISHABLE } from "./_shared.js";

/** n8n connection details. `webhookPath` is relative to N8N_BASE_URL, or a full https URL. */
const n8n = (value) => ({ webhookPath: value?.webhookPath ?? "", method: value?.method ?? "POST", timeoutMs: value?.timeoutMs ?? 30000 });

/**
 * An agent is one finished n8n workflow offered on the site.
 * - `inputSchema` is JSON Schema: it drives the customer run form, server-side input
 *   validation and (later) the MCP tool definition.
 * - `priceUsdt` is in USDT cents (500 = 5.00 USDT); 0 = not sold with Binance.
 * - Only `availability: "available"` agents can be bought or run.
 * - `n8n` is hidden: read it with `.select("+n8n")` and never send it to the browser.
 */
export const Agent = defineModel(
  "Agent",
  "agents",
  {
    slug: "text",
    ...PUBLISHABLE,
    name: "text",
    tagline: "localized",
    description: "localized",
    capabilities: "list",
    useCases: "list",
    category: "text",
    icon: "text",
    imageUrl: "text",
    price: "money",
    priceUsdt: "int",
    billing: "text",
    availability: "text",
    runMode: "text",
    n8n,
    inputSchema: "json",
    seo: "seo",
  },
  { hidden: ["n8n"] },
);

export const AgentRun = defineModel("AgentRun", "agent_runs", { userId: "text", agentId: "uuid", agentSlug: "text", source: "text", status: "text", input: "json", output: "json", error: "text", httpStatus: "int", durationMs: "int", finishedAt: "date" });
