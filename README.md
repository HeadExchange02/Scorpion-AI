# Scorpion AI

AI agents platform: customers buy agents (each one an n8n workflow) and run only what they bought; admin controls
access (grant, lock, unlock, expiry) on the server. English public website and a separate admin app.

**Status:** Phase 1 (server and database), Phase 2 (public website + admin app) and Phase 3 (customer portal, agent
run form, bKash payments) are built. The MCP server is reserved for later. Full plan: [`docs/PLAN.md`](docs/PLAN.md).

**Project log:** [`docs/PROJECT_LOG.md`](docs/PROJECT_LOG.md) records what is built in each part, what is pending, and a dated change log. Every change must add an entry there in the same commit or PR.

The public website is **English only** (decision 2026-12-01). The database keeps its `{ en, bn }` fields, and the admin
app edits the English text and leaves any Bangla text untouched, so Bangla can be added later without a migration.

```
Backend/   Express 5 + Supabase Postgres + Better Auth — REST API              (Phase 1, done)
Frontend/  Next.js public site + customer portal                           (Phase 2 + 3, done)
Admin/     Next.js admin app on admin.yourdomain.com                          (Phase 2, done)
MCP/       MCP server, reserved                                               (later)
docs/      PROJECT_LOG.md, PLAN.md, API.md, n8n.md, payments, database schema
```

## Run locally

Needs Node.js 20.12 or newer. Works on Windows, macOS and Linux.

```bash
npm run setup     # installs everything; creates Backend/.env, Frontend/.env.local, Admin/.env.local
# open Backend/.env: set DATABASE_URL (see below), SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD (16+ chars)
npm run migrate   # create tables (versioned SQL migrations)
npm run seed      # site content + first super admin (refuses weak passwords)
npm run dev       # starts Backend :4000 and Frontend http://localhost:3000 together (nodemon)
npm run dev:admin # admin app, when you need it: http://localhost:3001
npm test          # API and database tests on an in-memory Postgres
npm run build     # production build of the website and the admin app
```

`DATABASE_URL`: in [Supabase](https://supabase.com/dashboard), open the `scorpion-ai` project, press **Connect**, choose
**Session pooler** and copy the address. Replace `[YOUR-PASSWORD]` with the database password (set or reset it in
**Database Settings**; letters and numbers only avoids encoding problems). It is a secret: only in `Backend/.env`.

`npm run dev` first checks that setup is done and that ports 4000 and 3000 are free, and warns if
`DATABASE_URL` is not filled in yet. To start one part only: `npm run dev:api`,
`npm run dev:web` or `npm run dev:admin`. After `git pull`, run `npm install` (updates every part) and `npm run migrate`.
Env files (`Backend/.env`, `Frontend/.env.local`, `Admin/.env.local`) are never in git; `npm run setup` makes them from
the `.env.example` files.

### Database schema

Every table, column, rule and index: [`docs/database/SCHEMA.md`](docs/database/SCHEMA.md), generated from the migrations
with `npm run schema:export`.

Only the Backend talks to the database. Every table has row level security on with no policies, and the public Supabase
keys have no rights, so Supabase's own REST API exposes nothing. The Frontend and Admin need no Supabase key.

### Database migrations

Schema changes are numbered SQL files in `Backend/migrations/`, recorded in the `schema_migrations` table. Each runs in
one transaction. To change the schema, add the next file (for example `0004_add_lead_source.sql`), update the model in
`Backend/src/models/`, then run `npm test` (it checks that models and tables match) and `npm run schema:export`. Never
edit a file that has already been applied.

```bash
npm run migrate          # apply pending migrations
npm run migrate:status   # applied / pending
```

## Security model (Phase 1)

- Two separate Better Auth instances: customers (`/api/auth`) and staff (`/api/admin-auth`), different secrets, cookies and tables.
- Staff: invite-only, strong one-time temporary password, forced change on first sign-in, **TOTP 2FA mandatory** (cannot be disabled; only a super admin can reset it), role hierarchy (staff can only manage ranks below them), last-super-admin protection, sessions revoked on disable/role change.
- Agent runs: every call checks the entitlement in the database (active, started, not expired, not locked) before n8n is called; n8n URLs never reach the browser; requests to n8n and callbacks are HMAC-signed.
- Rate limits per IP (lead form, auth) and per user (agent runs); trusted client IP only (`TRUST_PROXY_HOPS` / `CLIENT_IP_HEADER`).
- Zod validation everywhere; links restricted to https/mailto/tel/relative; CSV export neutralises formulas; Helmet headers + strict CSP for the API; audit log for sensitive actions.
- Seed has no default password and refuses weak ones.

## Deploy the API (Render / Railway)

1. Supabase: Session pooler address with the database password → `DATABASE_URL`. No IP allow-list is needed.
2. New web service from this repo, root `Backend`, build `npm ci`, start `npm start`, health check `/api/health`.
3. Env: everything in `Backend/.env.example` with https URLs, `NODE_ENV=production`, `TRUST_PROXY_HOPS=1`, a 32+ char `N8N_SIGNING_SECRET`.
4. Run `npm run migrate` then `npm run seed` once (Render shell), sign in to the admin app, set up 2FA.
5. The browser never talks to the API host directly: the website and the admin app forward `/api/...` to it (see below).

## Website and admin app (Phase 2)

- **Frontend** (`Frontend/`, Next.js 16 App Router, Tailwind 4): 3D landing page, services, portfolio, hire (monthly plans and
  request form), contact, privacy, terms, sitemap and robots. Plans: `Frontend/lib/plans.js`. Customer login, portal and
  checkout are off until `NEXT_PUBLIC_AUTH_ENABLED=true` is set in `Frontend/.env.local`. Content comes from the API on the server and is cached; it refreshes within seconds of an admin
  save (the API calls `POST /api/revalidate` with `REVALIDATE_SECRET`) and at the latest every 5 minutes. If the API is
  down, pages show built-in fallback text instead of failing.
- **Admin** (`Admin/`, Next.js 16, Tailwind 4 + daisyUI): sign-in with mandatory TOTP (or a backup code), forced
  password change and 2FA setup on first sign-in, dashboard, leads (CRM + CSV export), pages and homepage sections
  (reorder, hide, publish, versions), every catalogue, media links, site settings, agents (n8n connection, test run,
  lock all customers), customers and access (grant, lock, unlock, set expiry, revoke, history), manual orders, team
  (invite, roles, disable, sign out everywhere, reset 2FA), audit log, own account. The sidebar follows the role's
  permissions; the API checks every permission and every lock again on the server.
- **Cookies stay separate.** Each Next app forwards only its own API paths to the backend (`API_INTERNAL_URL`):
  the website forwards `/api/auth`, `/api/me`, `/api/agents`, `/api/payments`, `/api/leads`, `/api/content`; the admin app forwards
  only `/api/admin-auth` and `/api/admin`. So the customer cookie lives on `yourdomain.com` and the staff cookie on
  `admin.yourdomain.com`, and neither app can reach the other's auth routes.

## Customer portal and payments (Phase 3)

- **Email login only**: sign up, sign in, forgot / reset password (`/signup`, `/login`, `/forgot-password`,
  `/reset-password`). Reset emails are sent by an n8n workflow if `N8N_EMAIL_WEBHOOK_URL` is set (payload
  `{ event: "customer.password_reset", to, name, url }`); otherwise the link is only logged in development.
- **My agents** (`/portal`): each bought agent with its state (active, expired, locked, starts soon), expiry date,
  days left, the lock reason, and a renew button. The list and every run are checked by the API, not the browser.
- **Run form** (`/portal/agents/<slug>`): built from the agent's `inputSchema` (text, long text, choice, number,
  yes/no, lists). Shows loading, result and error states; long-running agents are polled until done.
- **Run history** (`/portal/runs`) and **Account & orders** (`/portal/account`: profile, change password, orders).
- **bKash**: see [`docs/payments-bkash.md`](docs/payments-bkash.md). Admin **Orders** shows online orders and a
  **Re-check with bKash** button for payments that were not confirmed.
- **Binance (manual)**: see [`docs/payments-binance-uid.md`](docs/payments-binance-uid.md). Set your Binance UID in
  admin **Site settings** and a USDT price on the agent; approve each payment under **Orders**.
- After pulling: run `npm run migrate` once.

### Deploy the website and admin app (Vercel or any Node host)

1. Two projects from this repo: root `Frontend` and root `Admin`. Build `npm run build`, start `npm start` (Vercel detects Next.js).
2. Domains: Frontend on `yourdomain.com` (+ `www`), Admin on `admin.yourdomain.com`.
3. Frontend env: `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`, `API_INTERNAL_URL=https://<api host>`, `REVALIDATE_SECRET` (same as the API), optional `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
4. Admin env: `API_INTERNAL_URL=https://<api host>`, `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`.
5. API env: `FRONTEND_URL=https://yourdomain.com`, `ADMIN_URL=https://admin.yourdomain.com`, `REVALIDATE_SECRET`.
6. Client IPs for rate limits: requests now reach the API through the Next app *and* the API host's proxy, so set
   `TRUST_PROXY_HOPS` to the real number of proxies (usually 2) or use `CLIENT_IP_HEADER`. Check one lead submission in
   the logs after deploying to confirm the real visitor IP is recorded.
