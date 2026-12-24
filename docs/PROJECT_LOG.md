# Scorpion AI: project log

> **Rule:** every change to this project (code, schema, docs, settings that live in the repo) must add a dated entry to
> the [Change log](#change-log) below, and update the matching part's section if its status changed, **in the same
> commit or pull request**. Newest entry first. Never write secrets, keys, passwords, connection strings or payment
> account IDs (such as the Binance UID) in this file.

Last full review: 2026-12-01.

## Overview

Scorpion AI is an AI agents platform. Each agent is an n8n workflow. Customers buy agents and can run only the ones
they bought. The admin can grant, lock, unlock or set an expiry on any customer's access at any time, and every check
happens on the server.

| Folder | Part | Stack |
| --- | --- | --- |
| `Backend/` | Backend API + database | Node.js (ESM), Express 5, Supabase Postgres (`pg`), Better Auth, Zod |
| `Frontend/` | Public website + customer portal | Next.js 16 (App Router), Tailwind 4, custom CSS |
| `Admin/` | Admin app (`admin.yourdomain.com`) | Next.js 16, Tailwind 4 + daisyUI |
| `MCP/` | MCP server | Reserved, not built |
| `docs/` | Plan, API, n8n, payments, database schema, this log | Markdown |
| `scripts/` | Root setup and pre-dev checks | Node.js |

Database: Supabase Postgres, project `scorpion-ai` (region Mumbai, free plan). MongoDB Atlas is no longer used.

### How to run (Node.js 20.12+)

```bash
npm run setup     # installs all parts; creates Backend/.env, Frontend/.env.local, Admin/.env.local
# edit Backend/.env: DATABASE_URL (Supabase > Connect > Session pooler), SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD (16+ chars)
npm run migrate   # tables, rules, indexes
npm run seed      # site content + first super admin
npm run dev       # Backend :4000 and Frontend :3000 together (nodemon); admin: npm run dev:admin
npm test          # Backend tests on in-memory Postgres
```

One part only: `npm run dev:api`, `npm run dev:web`, `npm run dev:admin`. After `git pull`: `npm install` then
`npm run migrate`. Full details are in the [README](../README.md).

### Other docs

- [`PLAN.md`](PLAN.md): full plan (3 phases + MCP reserved)
- [`API.md`](API.md): REST endpoints
- [`n8n.md`](n8n.md): how to connect an n8n workflow as an agent
- [`payments-bkash.md`](payments-bkash.md), [`payments-binance-uid.md`](payments-binance-uid.md): payment setup and test checklists
- [`database/SCHEMA.md`](database/SCHEMA.md): every table, column, rule and index

## Where things stand (summary)

| Part | Status |
| --- | --- |
| Backend API | Built (Phase 1 + 3), tested in CI |
| Database | Moved to Supabase 2026-12-20; connected and seeded 2026-12-21 |
| Public website | Redesigned 2026-12-20 (3D landing, services, portfolio, hire), English only |
| Admin app | Built (Phase 2), browser-checked 2026-12-01 |
| Customer portal | Built (Phase 3), **switched off** since 2026-12-20 |
| Payments: bKash | Built; **not yet tested against the live bKash sandbox** |
| Payments: Binance manual (UID) | Built and merged (PR #5) |
| Payments: Binance Pay merchant API | PR #4, **open, not merged on purpose** |
| n8n agents | Gate + signing built; **no real workflow connected yet** |
| MCP server | Reserved |
| Hosting / domains | **Not decided yet** |

---

## Backend API

**What is built**
- Express 5 REST API with two separate Better Auth instances: customers at `/api/auth`, staff at `/api/admin-auth`
  (different secrets, cookies and tables).
- Staff security: invite-only, one-time temporary password with forced change, mandatory TOTP 2FA (cannot be turned
  off; only a super admin can reset it), role hierarchy, last-super-admin protection, sessions revoked on disable or
  role change.
- Agent access gate: every run checks the entitlement (active, started, not expired, not locked) before n8n is called.
- Admin routes: content, agents, customers and access, orders, leads (CRM + CSV export), team, audit log, settings.
- Customer routes: profile, my agents, runs, orders. Public routes: content, leads form.
- Rate limits per IP and per user, Zod validation, Helmet + strict CSP, CSV formula protection, audit log.
- Revalidation webhook: after an admin save the API tells the website to refresh (`REVALIDATE_SECRET`).
- Root scripts so a fresh clone runs with `npm run dev` (port and `DATABASE_URL` checks before start, Windows-safe tests).

**Key files**: `Backend/src/app.js`, `server.js`, `auth/index.js`, `routes/` (public, customer,
payments, hooks, `admin/*`), `services/` (agents, entitlements, n8n, payments, bkash, audit, permissions…),
`middleware/`, `validators/`, `config/env.js`, `Backend/test/`, `.github/workflows/ci.yml`.

**Pending / needs Maisha**
- Hosting choice for the API (Render or Railway are documented in the README) and the `api.` domain.
- Production env values in the host (`DATABASE_URL`, auth secrets, `REVALIDATE_SECRET`, `TRUST_PROXY_HOPS`).
- Optional: Turnstile captcha key (`TURNSTILE_SECRET_KEY`).

## Database (Supabase Postgres)

**What is built**
- 32 tables: 21 for the app (agents, agent_runs, api_keys, audit_logs, case_studies, consents, content_versions,
  entitlements, entitlement_events, faqs, leads, lead_activities, media_assets, orders, pages, portfolio_items, posts,
  pricing_plans, services, site_settings, testimonials) and 11 for login (`customer_*`, `staff_*`, Better Auth), plus
  `schema_migrations`.
- Only the Backend can reach the data: row level security is on everywhere with no policies, and Supabase's public keys
  have no rights. The "RLS enabled, no policy" notes in the Supabase advisor are therefore expected.
- Allowed values, unique slugs, one access record per customer and agent, and links between tables are enforced by the
  database itself.
- Versioned SQL migrations in `Backend/migrations/`; the small data layer is `Backend/src/db/model.js`.
- Content fields keep `{ en, bn }` so Bangla can be added later without a migration.

**Key files**: `Backend/src/db/model.js`, `Backend/src/models/`, `Backend/migrations/`, `Backend/scripts/` (seed, migrate,
schema export), `docs/database/SCHEMA.md`.

**Pending / needs Maisha**
- First admin sign-in and 2FA setup (`npm run dev:admin`).
- Plan prices still show "Quoted monthly" (`Frontend/lib/plans.js`).
- Nothing was copied from MongoDB Atlas (it refused connections from this PC). If it holds leads or edited content worth
  keeping, export it before deleting the cluster.
- The Supabase free plan pauses a project after a period without use and has no daily backups; decide on the paid plan
  before launch.

## Public website (English only)

**What is built**
- **Redesign 2026-12-20**: black, white and neon green from the supplied logo; a live 3D scroll film (three.js) on the
  landing page. Main pages: landing, services, portfolio, hire (monthly plans + request form, no login).
- The landing page layout is now in code. The admin "homepage sections" no longer change it; agents, services,
  portfolio and FAQs still come from the admin. Plans are in `Frontend/lib/plans.js` (no prices set yet).
- `/agents` and `/pricing` redirect to `/hire`. Solutions, how it works, case studies, about and blog still open by URL
  but are not in the menu or sitemap.
- Customer accounts are **off**: login, signup and portal redirect to `/hire` and buy buttons are hidden. Set
  `NEXT_PUBLIC_AUTH_ENABLED=true` in `Frontend/.env.local` to bring them back.
- Content comes from the API and refreshes within seconds of an admin save (at most 5 minutes). If the API is down,
  pages show the seed catalogue (`Frontend/lib/fallback-catalog.json`).
- Design polish (PR #5): empty, loading and error states, portfolio panels.
- Decision 2026-12-01: English only, no Bangla pages.

**Key files**: `Frontend/app/(site)/`, `Frontend/components/site/`, `Frontend/lib/`, `Frontend/app/api/revalidate/`.

**Pending / needs Maisha**: domain (`yourdomain.com`), hosting (Vercel or any Node host), Frontend env values.
Image uploads (Cloudinary) were deferred; media are links for now.

## Admin app (admin subdomain, mandatory MFA)

**What is built**
- Separate Next.js app for `admin.yourdomain.com` with its own staff session cookie; it only forwards
  `/api/admin-auth` and `/api/admin` to the API.
- Sign-in with mandatory TOTP (or backup code), forced password change and 2FA setup on first sign-in.
- Screens: dashboard, leads, pages and homepage sections (reorder, hide, publish, versions), catalogues, media links,
  site settings (incl. Binance manual payment details), agents (n8n connection, test run, USDT price, lock all),
  customers and access (grant, lock, unlock, set expiry, revoke, history), orders (manual orders, bKash re-check,
  Binance approve/reject), team, audit log, own account.
- PR #3: wrong password or wrong 2FA code now shows an error instead of a 500 / wrong redirect.

**Key files**: `Admin/app/(panel)/*`, `Admin/app/login`, `Admin/app/setup`, `Admin/components/`, `Admin/lib/`.

**Pending / needs Maisha**
- Domain `admin.yourdomain.com` and hosting.
- Known gap: the admin agent form defaults the price currency to USD, but bKash buy needs BDT. Set BDT on agents
  sold with bKash.

## Customer portal

**What is built**
- Email + password only: sign up, sign in, forgot / reset password (`/signup`, `/login`, `/forgot-password`,
  `/reset-password`). No Google or phone login (decision 2026-12-01).
- `/portal` (my agents with state, expiry, days left, lock reason, renew), `/portal/agents/<slug>` (run form built
  from the agent's `inputSchema`, async runs are polled), `/portal/runs` (history), `/portal/account` (profile,
  password, orders), `/portal/payment` (payment result).

**Key files**: `Frontend/app/(site)/portal/`, `Frontend/components/portal/`, `Backend/src/routes/customer.routes.js`.

**Pending / needs Maisha**: reset emails need `N8N_EMAIL_WEBHOOK_URL` (an n8n email workflow); without it the link is
only logged in development.

## Payments

### bKash (Tokenized Checkout)
- **Built** (PR #2): checkout creates a pending Order, callback is verified with bKash on the server, paid order
  creates or renews the entitlement (month 30 days, year 365 days, one-time for life). Admin **Re-check with bKash**.
- **Files**: `Backend/src/services/bkash.service.js`, `payments.service.js`, `routes/payments.routes.js`,
  `docs/payments-bkash.md`.
- **Pending**: Maisha's bKash sandbox `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`
  (API env only). Not yet tested against the real sandbox (the cloud network blocks bka.sh); run the checklist in
  `docs/payments-bkash.md`.

### Binance manual payment (chosen option)
- **Built** (PR #5): customer sends USDT to Maisha's Binance UID, types the Binance order ID, admin approves or
  rejects under **Orders**. UID, name and QR are set in admin **Site settings** (not in code); USDT price is per agent.
- **Files**: `Backend/migrations/20261201040000-binance-uid.js`, `Backend/test/binance-uid.test.js`,
  `docs/payments-binance-uid.md`.
- **Pending**: fill in the Binance details in Site settings and USDT prices on agents; run `npm run migrate` on the
  live DB if not done.

### Binance Pay merchant API (not merged)
- PR #4 (branch `claude/project-thread-5918nr`), **open on purpose**: Maisha chose manual payment for now. USDT only,
  `priceUsdt` field, `BINANCE_PAY_BASE_URL` has no default. Never tested against real Binance.

## n8n agent integration

**What is built**
- Backend calls n8n webhooks with HMAC-SHA256 signed requests (`N8N_SIGNING_SECRET`); async agents report back to
  `POST /api/hooks/n8n/run-complete` (also signed). n8n URLs never reach the browser.
- Agent records hold `n8n.webhookPath`, `inputSchema`, `runMode`; admin can test-run a draft agent.
- Lead notifications (`N8N_LEAD_WEBHOOK_URL`) and password reset emails (`N8N_EMAIL_WEBHOOK_URL`).

**Key files**: `Backend/src/services/n8n.service.js`, `agents.service.js`, `routes/hooks.routes.js`, `docs/n8n.md`.

**Plan**: Maisha builds n8n workflows one by one; each is added to the site as an agent only after it is fully built.

**Pending / needs Maisha**: n8n base URL, email and lead webhook URLs, a signing secret (32+ chars). No real agent
workflow connected yet.

## MCP server (reserved)

Not built. `MCP/README.md` describes the plan: tools `list_my_agents`, `run_agent`, `get_run_status`, using the same
server-side gate (`runAgent` with `source: "mcp"`), the `ApiKey` model and Bearer keys already in the Backend.

---

## Change log

Newest first. Format: `YYYY-MM-DD · Part(s) · what changed (PR / commit)`.

- **2026-12-24** · Deploy · Render Blueprint (`render.yaml`, branch `deploy/render`): API, website and Admin as
  free web services in Singapore, secrets generated by Render, `DATABASE_URL` set by the owner in the Render dashboard.
  Services reach each other by their public onrender.com addresses. Checked live: API connected to Supabase, website
  shows database content, lead form reaches the API and is rate limited per visitor, Admin sign-in path works.
  Render does not deploy on push yet (GitHub not connected to Render).
- **2026-12-21** · Admin, Database · Admin sign-in failed because `SEED_ADMIN_EMAIL` was changed after seeding; the
  super admin's email now matches it, and `npm run seed` warns when they differ. Admin restyled to the website look
  (black and Scorpion green, Jost, logo, pill buttons); the logo loads before sign-in.
- **2026-12-21** · Website, Database · Contact email changed to the owner's Gmail (site settings, privacy and terms,
  seed and fallback content); one shared `REVALIDATE_SECRET` set locally so admin saves refresh the site at once. New
  hire requests stay in the Admin leads inbox only (no email alert, owner's choice).
- **2026-12-21** · Database, Backend · Connected the Backend to Supabase and seeded content and the first super admin;
  hire form checked end to end with one test lead. `npm run seed` now fills the blank settings row the API creates on
  first read, and never overwrites saved settings (60 tests pass).
- **2026-12-20** · Database, Backend, Root scripts, Docs · Moved from MongoDB Atlas to Supabase Postgres: new
  `scorpion-ai` project with all tables and row level security, SQL migrations, data layer on `pg` in place of
  Mongoose, Better Auth on Postgres (`customer_*` and `staff_*` tables), `DATABASE_URL` replaces `MONGODB_URI` /
  `MONGODB_DB`; tests run on in-memory Postgres (59 pass). Removed `migrate:down`, `migrate:create` and the mongosh
  export. Site banner text no longer mentions online payment.
- **2026-12-20** · Website, Root scripts · New black/white/green design from the logo with a 3D landing film; new
  `/hire` page with monthly plans and a no-login request form; new services and portfolio pages; customer login, portal
  and online checkout switched off behind `NEXT_PUBLIC_AUTH_ENABLED`; `npm run dev` now starts Backend + Frontend only,
  both through nodemon (admin: `npm run dev:admin`). Added three and daisyUI to the Frontend.
- **2026-12-01** · Docs · Added this project log (`docs/PROJECT_LOG.md`) and a link to it in the README.
- **2026-12-01** · Root scripts, Backend, Admin · Fresh clone runs with `npm run dev`: root `migrate:*`, `dev:web`,
  `dev:admin` scripts, port + MongoDB check before dev, Windows-safe Backend test script; includes the PR #3 admin
  fix (commit `2205fc3`, pushed to main).
- **2026-12-01** · Admin · Show errors instead of a 500 / wrong redirect on wrong password or 2FA code (PR #3, merged).
- **2026-12-01** · Payments, Website, Admin, Database · Manual Binance payment to the UID in Site settings, admin
  approve/reject; frontend design finish (Binance buy flow, empty/loading/error states, portfolio panels, admin
  payment review); migration `binance-uid` (PR #5, merged).
- **2026-12-01** · Payments · Binance Pay merchant API as an option (PR #4, **open, not merged**: manual payment
  chosen instead).
- **2026-12-01** · Customer portal, Payments, Backend · Phase 3: customer portal, email login, agent run form, bKash
  checkout + admin re-check, migration `order-payments` (PR #2, merged).
- **2026-12-01** · Website, Admin, Backend · Phase 2: public website (English only) and admin app, revalidation
  webhook (PR #1, merged).
- **2026-12-01** · Database · Full MongoDB schema export with validators (`docs/database/`) and versioned migrations
  (commits `e3dd89a`, `9de2779`).
- **2026-12-01** · Backend, Root scripts · One-command local setup with clear startup errors; nodemon dev server
  (commits `801d45d`, `9cc9912`).
- **2026-12-01** · Backend, Database · Phase 1: Express + MongoDB backend, customer/admin auth with MFA, agent access
  gate, CI tests (commit `657903c`).
