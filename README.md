# Scorpion AI

AI agents platform: customers buy agents (each one an n8n workflow) and run only what they bought; admin controls
access (grant, lock, unlock, expiry) on the server. Bilingual (English / Bangla) public site and a separate admin app.

**Status:** Phase 1 (server and database) built and tested. Phase 2 (website + admin app) and Phase 3 (customer portal,
selling) are next. The MCP server is reserved for later. Full plan: [`docs/PLAN.md`](docs/PLAN.md).

```
Backend/   Express 5 + MongoDB (Mongoose) + Better Auth — REST API          (Phase 1, done)
Frontend/  Next.js public site + customer portal                             (Phase 2–3)
Admin/     Next.js admin app on admin.yourdomain.com                          (Phase 2)
MCP/       MCP server, reserved                                               (later)
docs/      PLAN.md, API.md, n8n.md
```

## Run locally

Needs Node.js 20.12 or newer. Works on Windows, macOS and Linux.

```bash
npm run setup     # installs everything and creates Backend/.env with random secrets
# open Backend/.env: set MONGODB_URI (Atlas), SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD (16+ chars)
npm run migrate   # create collections/indexes (versioned migrations)
npm run seed      # site content + first super admin (refuses weak passwords)
npm run dev       # API on http://localhost:4000/api/health
npm test          # 28 tests on an in-memory MongoDB
```

`MONGODB_DB=scorpion_ai` on the Atlas cluster.

### Database schema

Full schema (every collection, field, validator and index): [`docs/database/SCHEMA.md`](docs/database/SCHEMA.md).
To create it directly in Atlas: `mongosh "<Atlas URI>" --file docs/database/create-schema.mongosh.js` (safe to re-run),
or just run `npm run migrate`, which applies the same validators and indexes. After changing a model: `npm --prefix Backend run schema:export`.

### Database migrations

Schema changes are versioned files in `Backend/migrations/` (each exports `up` and `down`), recorded in the `_migrations` collection.

```bash
npm run migrate                          # apply pending migrations
npm run migrate:status                   # applied / pending
npm run migrate:down                     # roll back the last one
npm run migrate:create add-lead-source   # new file: migrations/<timestamp>-add-lead-source.js
``` In Atlas → Network Access, allow your current IP.

## Security model (Phase 1)

- Two separate Better Auth instances: customers (`/api/auth`) and staff (`/api/admin-auth`), different secrets, cookies and collections.
- Staff: invite-only, strong one-time temporary password, forced change on first sign-in, **TOTP 2FA mandatory** (cannot be disabled; only a super admin can reset it), role hierarchy (staff can only manage ranks below them), last-super-admin protection, sessions revoked on disable/role change.
- Agent runs: every call checks the entitlement in the database (active, started, not expired, not locked) before n8n is called; n8n URLs never reach the browser; requests to n8n and callbacks are HMAC-signed.
- Rate limits per IP (lead form, auth) and per user (agent runs); trusted client IP only (`TRUST_PROXY_HOPS` / `CLIENT_IP_HEADER`).
- Zod validation everywhere; links restricted to https/mailto/tel/relative; CSV export neutralises formulas; Helmet headers + strict CSP for the API; audit log for sensitive actions.
- Seed has no default password and refuses weak ones.

## Deploy the API (Render / Railway)

1. Atlas: create database user + allow the host's IPs; connection string → `MONGODB_URI`, `MONGODB_DB=scorpion_ai`.
2. New web service from this repo, root `Backend`, build `npm ci`, start `npm start`, health check `/api/health`.
3. Env: everything in `Backend/.env.example` with https URLs, `NODE_ENV=production`, `TRUST_PROXY_HOPS=1`, a 32+ char `N8N_SIGNING_SECRET`.
4. Run `npm run migrate` then `npm run seed` once (Render shell), sign in to the admin app, set up 2FA.
5. Recommended: put the Frontend and Admin apps in front of the API with a `/api` rewrite so each app's cookies stay on its own domain (Phase 2).
