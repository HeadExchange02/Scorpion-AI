# Connecting an n8n workflow as an agent

1. **Build and test the workflow in n8n.** Start it with a **Webhook** node (method POST, response mode "When last node finishes" for normal agents, or "Immediately" for long jobs).
2. **Verify the signature** in the first step (Code node). The API sends:
   - `x-scorpion-timestamp`: unix seconds
   - `x-scorpion-signature`: `HMAC-SHA256(N8N_SIGNING_SECRET, "<timestamp>.<raw JSON body>")` as hex
   Reject the request if the signature does not match or the timestamp is older than 5 minutes.
3. **Request body** your workflow receives:
   ```json
   { "event": "agent.run", "runId": "…", "agent": { "id": "…", "slug": "faq-bot" }, "user": { "id": "…" }, "mode": "sync", "input": { …validated against the agent's inputSchema… } }
   ```
   The customer's access has already been checked by the API. n8n never needs to check it.
4. **Respond** with JSON. For `sync` agents the response body is returned to the customer as `output`.
5. **Long jobs (`async` agents):** respond `202` immediately, then when finished `POST {API_URL}/api/hooks/n8n/run-complete`
   with body `{ "runId": "…", "status": "succeeded" | "failed", "output": {…}, "error": "…" }`, signed the same way
   (`x-scorpion-timestamp`, `x-scorpion-signature`).
6. **Register it in admin** (`POST /api/admin/agents`): slug, name, description (EN/BN), price, `n8n.webhookPath`
   (path relative to `N8N_BASE_URL`, or a full https URL), `inputSchema` (JSON Schema, type object), `runMode`.
   Keep `status: "draft"` → **Test** (`POST /api/admin/agents/:id/test`) → set `status: "published"`, `availability: "available"`.
7. **Grant customers access** (`POST /api/admin/orders` for a paid order, or `POST /api/admin/entitlements`).

Webhook URLs and the signing secret live only in the Backend; the browser never sees them.

Lead notifications: set `N8N_LEAD_WEBHOOK_URL`; each new lead is POSTed (signed the same way) as `{ event: "lead.created", lead: {…}, notifyTo }`.
