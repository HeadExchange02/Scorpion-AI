# MCP server (reserved, not built yet)

This folder is reserved for the Scorpion AI MCP server (see `docs/PLAN.md`, section 7).

Goal: let customers use their purchased agents from AI assistants (e.g. Claude) through the Model Context Protocol,
with exactly the same purchase / lock / expiry rules as the website.

What Phase 1 already provides for it:
- `Backend/src/services/agents.service.js` → `runAgent({ userId, slug, input, source: "mcp" })` — the same server-side gate the website uses.
- `Backend/src/services/entitlements.service.js` → `listForUser(userId)` for a `list_my_agents` tool.
- `Agent.inputSchema` is JSON Schema, usable as an MCP tool's input schema unchanged.
- `ApiKey` model (hashed keys with scopes) and `Authorization: Bearer sk_...` support in `requireCustomer`.
- `AgentRun.source = "mcp"` for usage reporting, per-user rate limits.

Planned tools: `list_my_agents`, `run_agent` (or one tool per entitled agent), `get_run_status`; admin tools later.
Transport: Streamable HTTP at `mcp.yourdomain.com`, auth via OAuth (customer login) or per-customer API key.
