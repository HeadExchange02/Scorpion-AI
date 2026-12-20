# Scorpion AI — full build plan

Status: plan only, no code yet. Last updated 2026-12-01.
This plan brings together three files: the code review (`code-review.md`), the port plan (`port-plan.md`), and Maisha's agent plan.
The current zip (Next.js + TypeScript + Postgres) is used as a **reference for design, content and features**. It is
rebuilt on Maisha's stack (`ai-agent-web-app-builder` SKILL.md).

---

## 1. Product in one paragraph

Scorpion AI sells AI agents built as n8n workflows. Maisha builds one workflow at a time; when it is finished, she
registers it in the admin panel and it appears on the site. Customers sign in and only see and run the agents they have bought.
Admin can lock, unlock or set an expiry date for any customer's agent at any time. Locks are enforced on the server.
The public site is bilingual (English/Bangla), with a lead form, pricing, portfolio and blog. Admin lives on its own
subdomain, with its own session and mandatory MFA.

## 2. Stack and layout

| Layer | Choice |
| --- | --- |
| Frontend (public site + customer portal) | Next.js App Router, JavaScript/JSX, Tailwind, HeroUI *or* daisyUI (to confirm), Lucide, Recharts |
| Admin | Separate Next.js app (JSX), same UI library |
| Backend | Node.js + Express, REST, Zod validation |
| Database | Supabase Postgres (moved from MongoDB Atlas on 2026-12-20) |
| Auth | Better Auth (two separate instances: customer and admin), 2FA plugin |
| Agents | n8n workflows, called only by the Backend |
| MCP | Reserved `MCP/` service (section 7), built later |
| Hosting | Vercel (Frontend, Admin), Render/Railway/VPS (Backend), Supabase (database) |

```
scorpion-ai/
├── Backend/      Express API + Postgres + Better Auth + n8n service    → api.yourdomain.com
├── Frontend/     Public site + customer portal                        → yourdomain.com
├── Admin/        Admin panel, separate session, MFA required          → admin.yourdomain.com
├── MCP/          Reserved: MCP server (placeholder README only until section 7)
├── docs/         Plan, API reference, Bangla owner guide, runbooks
├── .env.example
└── package.json  root: `npm run dev` starts Backend + Frontend + Admin
```

Deviation from the SKILL.md: it shows only Frontend/ + Backend/. `Admin/` is added to keep the admin subdomain and session
fully separate, and `MCP/` is reserved for later.

---

## 3. Phase 1 — Server and database (Backend only)

Goal: a complete, secured, tested API and database that the later phases plug into. No website UI in this phase.
It can be tested with Postman/curl and a small test suite.

### 3.1 Scaffold
- Root `package.json`, `Backend/` (`src/config`, `models`, `controllers`, `routes`, `middleware`, `services`, `validators`, `utils`, `app.js`, `server.js`).
- Env loading with validation (the app refuses to start if a required secret is missing). Logger, CORS allow-list for the three domains, Helmet, graceful shutdown.
- `GET /api/health` (checks the database).

### 3.2 Database (models in `Backend/src/models`)
| Area | Models |
| --- | --- |
| CMS | `SiteSettings`, `Page` (with embedded homepage `sections`), `ContentVersion`, `MediaAsset` |
| Catalogue | `Service`, `PricingPlan`, `PortfolioItem`, `CaseStudy`, `Testimonial`, `Faq`, `Post` |
| Agents | `Agent` (public info + `n8n: { webhookPath, method, timeoutMs }`, `inputSchema` as JSON Schema, `status: draft/live/retired`, price), `AgentRun` (user, agent, source `web/mcp/api`, status, duration, error) |
| Access | `Entitlement` `{ user, agent, status: active/locked, startsAt, expiresAt, source: purchase/admin, grantedBy, note }`, `EntitlementEvent` (history of every grant, lock, unlock and expiry change) |
| Customers | `Customer` (profile on top of the Better Auth user), `Order` (manual for now: who paid, amount, method, reference) |
| CRM | `Lead`, `LeadActivity`, `Consent` |
| Admin/system | `StaffProfile` (role SUPER_ADMIN/ADMIN/MANAGER/STAFF), `AuditLog`, `ApiKey` (hashed, scopes, owner, used later by MCP) |

Rules: bilingual fields stored as `{ en, bn }`; money as integer minor units + currency; `status` + `deletedAt`
(soft delete) on content; timestamps everywhere; indexes on slugs, `Entitlement(user, agent)` (unique), `Lead.createdAt`, `AgentRun(user, createdAt)`.

### 3.3 Auth and security
- **Customer auth** (Better Auth, cookie on `yourdomain.com` / `api`): sign-up, login, email verification, password reset.
- **Admin auth**: a separate Better Auth instance, with its own cookie name. The cookie is set only on the admin host and is never valid on customer routes (and the reverse).
  MFA (TOTP) is **mandatory**: a staff session without completed MFA can only reach the MFA setup and verify endpoints.
  Invites only, forced password change on first login, strong random temporary passwords. Turning off MFA is not allowed; resetting it requires a super admin.
- Roles and permissions middleware (`requireCustomer`, `requireStaff(permission)`), last-super-admin protection.
- Rate limits: login, lead form, and agent runs, keyed on the host's trusted client IP (not a spoofable header). Captcha (Turnstile) on the lead form and sign-up.
- Seed script (`npm run seed`): one run, inside a transaction, and it **refuses to run without a strong `SEED_ADMIN_PASSWORD`**. No default password anywhere.
- Fixes all findings from `code-review.md`: default password, forced change, 2FA removal, CSV formula injection, redirect loop, open image proxy, role escalation, webhook secret, and fragile seed.

### 3.4 The agent gate (core of the product)
`POST /api/agents/:slug/run`:
1. Customer session required.
2. Check `Entitlement`: it must exist, be `active`, have `startsAt ≤ now`, and not be past `expiresAt`. Otherwise return **403**, logged. This check runs on every call; nothing is cached in the browser.
3. Validate the input against the agent's `inputSchema` (Zod/Ajv).
4. Call n8n from the server with a secret header (`X-Scorpion-Signature` HMAC) and a timeout. n8n URLs and keys stay in Backend env only.
5. Save an `AgentRun` record and return the result (or a run id for long jobs; see section 4.3).

All of this lives in `services/agents.service.js` and `services/entitlements.service.js` as plain functions that take
`(userId, input)`, not Express objects, so the MCP server can call the same gate later.

### 3.5 REST API (v1)
- Public: `GET /api/content/*` (settings, pages, sections, catalogue, posts; published only), `POST /api/leads`.
- Customer: `GET /api/me`, `GET /api/me/agents` (entitled agents + status/expiry), `POST /api/agents/:slug/run`, `GET /api/me/runs`.
- Admin (`/api/admin/*`, admin session + MFA): CRUD for all content and catalogue, sections with versions and restore, media, settings,
  leads (status, notes, safe CSV export), customers, **entitlements (grant / lock / unlock / set expiry / revoke)**,
  agents (register a finished n8n workflow, test-run it, set it live), orders, team, audit log, dashboard stats.
- n8n callback: `POST /api/hooks/n8n/run-complete` (signed) for long-running agents.

### 3.6 Done when
- Seed runs on a fresh database; every endpoint above works.
- Tests pass for the auth, entitlement gate (active / locked / expired / not bought), roles, lead form and CSV export.
- A dummy n8n workflow can be registered and run through the gate; a locked user gets 403.
- Backend deployed to Render/Railway with Supabase, plus an API reference in `docs/`.

---

## 4. Phase 2 — Public website and admin app

Goal: the site people see, plus the panel Maisha uses to run it. Both talk only to the Phase 1 API.

### 4.1 Frontend: public site (`yourdomain.com`)
Port the current design and content to JSX: home (built from CMS sections), agents list and detail, solutions,
services, how it works, portfolio, case studies, pricing, about, blog, contact, privacy, terms, 404, sitemap, robots.
English only (decided 2026-12-01: no Bangla pages, no `/bn/` routes; `bn` fields stay in the database for later), a lead
form with optional captcha (Cloudflare Turnstile), SEO metadata, and caching that is refreshed when admin publishes.

### 4.2 Admin app (`admin.yourdomain.com`)
Login → mandatory MFA → dashboard (KPIs, charts). Leads inbox, homepage section editor (add/reorder/hide/duplicate,
draft→publish, versions), page and SEO editor, catalogue editors, media library (Cloudinary signed uploads), settings, team
and roles, audit log. `noindex`, its own session, never linked from the public site.

Built (Phase 2): the media library stores https links with alt text; Cloudinary signed uploads are left for later.
UI: daisyUI in the admin app; the public site keeps its own design CSS.

### 4.3 Done when
- The public site matches the current design (English), and the lead form reaches the admin inbox and n8n.
- Admin can change content and see it live without a deploy; MFA cannot be skipped.
- Both apps deployed to Vercel on their domains.

---

## 5. Phase 3 — Customers, agents and selling

Goal: customers can buy and use agents, and Maisha can add each finished n8n workflow one at a time.

### 5.1 Customer portal (in Frontend)
Sign up, log in, "My agents" (status, expiry date, "locked" message), a run screen for each agent (form generated from
`inputSchema`, with loading/result/error states), run history, and account settings.

### 5.2 Admin: agents and access
- **Add agent flow:** paste the n8n webhook path → define the inputs → test run → set price and description (EN/BN) → publish.
  No code or deploy is needed for a new agent.
- **Access screen:** per customer and per agent, with grant, lock, unlock, set or extend expiry, and revoke, plus history. Bulk lock for an agent (e.g. if a workflow breaks).
- **Orders:** record manual payments; granting access from an order.
- Automatic expiry: a daily job marks expired entitlements and can email the customer before expiry.

### 5.3 Payments (to confirm)
Start with manual granting after payment. Online payment (bKash / SSLCommerz / Stripe) can come later. A successful
payment webhook creates the `Order` and `Entitlement` automatically.

### 5.4 Long-running agents
If a workflow takes longer than about 30 s: the Backend returns a run id, n8n calls the signed callback when it is done, and the portal
shows progress (polling or SSE).

### 5.5 Done when
- The first real n8n agent is live; a customer who bought it can run it; locked and expired customers are refused by the server.
- Usage per customer and agent is visible in admin. Launch checklist done (backups, restore drill, test data removed, CSP, monitoring).

---

## 6. Order of n8n agents

For each new workflow: Maisha finishes and tests it in n8n → registers it in admin (draft) → test-runs it through
the gate → sets price and description → publishes → grants it to customers. This repeats for every agent, and the site code does not change.

---

## 7. Reserved: MCP server (build later)

Goal: let customers (and later Maisha) use Scorpion agents from AI assistants like Claude through MCP, with
**the same purchase, lock and expiry rules**.

### 7.1 Planned design
- `MCP/` service (Node, official MCP SDK, Streamable HTTP transport) at `mcp.yourdomain.com`.
- **Auth:** OAuth through the Backend's customer login, or a per-customer `ApiKey` with scopes. Admin tools need an admin key plus MFA-backed session.
- **Customer tools:** `list_my_agents`, `run_agent` (or one tool per entitled agent, using the agent's `inputSchema` directly as the tool's input schema), `get_run_status`.
- **Admin tools (later):** `list_leads`, `grant_access`, `lock_access`, `set_expiry`, `agent_usage`.
- Every call goes through the same `entitlements.service` and `agents.service` used by the website, and is logged as `AgentRun.source = "mcp"`.

### 7.2 What Phase 1 already prepares (so MCP is easy later)
- Business logic lives in plain service functions, not in Express route code.
- `Agent.inputSchema` is stored as JSON Schema, the same format MCP tools use.
- The `ApiKey` model with scopes, and `AgentRun.source`.
- Rate limits and audit logging are per user, not per web session.
- An empty `MCP/` folder with a README describing this section.

---

## 8. Open questions (needed before Phase 1 starts)

1. Code location: should I create a new private GitHub repo?
2. Database: decided 2026-12-20, Supabase project `scorpion-ai`.
3. UI library: HeroUI or daisyUI? → daisyUI for the admin app (Phase 2).
4. Bangla: separate `/bn/...` addresses for Google, or keep the language cookie? → English-only site for now (2026-12-01).
5. Payments: manual granting first, or a gateway in the first version?
6. Customer login: email + password only, or also Google / phone OTP?
7. Agent use: a form on the site that returns a result, or agents that run in the background (WhatsApp, email…), or both?
