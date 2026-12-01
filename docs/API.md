# Scorpion AI API (v1)

Base URL: `API_URL` (e.g. `https://api.yourdomain.com`). JSON in and out. Errors: `{ "error": { "code", "message", "details?" } }`.

## Auth
| Who | Endpoints | Cookie |
| --- | --- | --- |
| Customers | Better Auth at `/api/auth/*` (`sign-up/email`, `sign-in/email`, `sign-out`, `get-session`, `request-password-reset`, …) | `scorpion.session_token` |
| Staff | Better Auth at `/api/admin-auth/*` (`sign-in/email`, `two-factor/enable`, `two-factor/verify-totp`, `sign-out`) — sign-up, `two-factor/disable` and `delete-user` are blocked | `scorpion_admin.session_token` |

Staff must enable TOTP before any admin API works (`MFA_REQUIRED`), and invited staff must change their temporary password first (`PASSWORD_CHANGE_REQUIRED`).
Admin writes must come from `ADMIN_URL` (`BAD_ORIGIN` otherwise).

## Public
- `GET /api/health`
- `GET /api/content/settings`
- `GET /api/content/pages/:slug` (published page + published, visible sections)
- `GET /api/content/agents`, `GET /api/content/agents/:slug`
- `GET /api/content/:collection`, `GET /api/content/:collection/:slug` — collections: `services`, `pricing`, `portfolio`, `case-studies`, `testimonials`, `faqs`, `posts`
- `POST /api/leads` — `{ name, email, message, consent: true, elapsedMs, phone?, company?, service?, agentSlug?, budget?, locale?, source?, website (honeypot), captchaToken? }`

## Customer (session cookie, or `Authorization: Bearer sk_…` for agent runs)
- `GET /api/me`
- `GET /api/me/agents` → `[{ id, state: active|scheduled|expired|locked, startsAt, expiresAt, lockedReason, agent }]`
- `POST /api/agents/:slug/run` `{ input }` → `200 { runId, status: "succeeded", output }` or `202 { runId, status: "queued" }`.
  Denied with `403` and code `ACCESS_NONE | ACCESS_LOCKED | ACCESS_EXPIRED | ACCESS_SCHEDULED | ACCESS_REVOKED | AGENT_UNAVAILABLE`.
- `GET /api/me/runs`, `GET /api/me/runs/:id`
- `GET /api/me/orders` → `[{ id, agent: { slug, name }, amount, method, status, reference, periodDays, createdAt }]`

## Payments (bKash and Binance Pay, see `docs/payments-bkash.md` and `docs/payments-binance.md`)
- `GET /api/payments/config` → `{ bkash: true|false, binancePay: true|false }`
- `POST /api/payments/bkash/checkout` `{ agentSlug }` (customer session, from `FRONTEND_URL`) → `{ orderId, bkashURL }`.
  Errors: `NOT_PURCHASABLE` 409, `ALREADY_OWNED` 409, `ACCESS_ON_HOLD` 403 (locked/revoked), `PAYMENTS_DISABLED` 503.
- `GET /api/payments/bkash/callback?paymentID=&status=` (bKash redirects the browser here) → 303 to
  `FRONTEND_URL/portal/payment?result=paid|cancelled|failed|pending|unknown&agent=&order=&via=bkash`
- `POST /api/payments/binance/checkout` `{ agentSlug }` (customer session, from `FRONTEND_URL`) → `{ orderId, checkoutUrl }`. Same errors as bKash.
- `GET /api/payments/binance/return/:orderId` and `/cancel/:orderId` (Binance sends the browser here; the API queries
  Binance for the real status) → 303 to `FRONTEND_URL/portal/payment?...&via=binance`
- `POST /api/payments/binance/webhook` (Binance server-to-server, RSA-signed; bad signature → 401) →
  `{ returnCode: "SUCCESS" }`. The webhook only triggers an order query; the query decides.

## Admin (`/api/admin`, staff session + MFA; permission in brackets)
- Own account: `GET /me`, `POST /me/password`
- Team [team:write]: `GET /team`, `POST /team` (invite → one-time temp password), `PATCH /team/:id`, `POST /team/:id/revoke-sessions`, `POST /team/:id/reset-2fa` (super admin)
- Settings: `GET /settings`, `PUT /settings` [settings:write]
- Media: `GET /media`, `POST /media`, `DELETE /media/:id` [media:write]
- Pages: `GET /pages`, `GET|PUT /pages/:id`, sections `POST /pages/:id/sections`, `PUT|DELETE /pages/:id/sections/:sectionId`, `POST …/duplicate`, `PUT /pages/:id/sections-order`, versions `GET|POST /pages/:id/versions`, `POST /versions/:versionId/restore`
- Catalogue: `GET|POST /collections/:collection`, `GET|PATCH|DELETE /collections/:collection/:id`, `POST …/:id/duplicate`, `POST …/:id/move`
- Leads: `GET /leads`, `GET|PATCH|DELETE /leads/:id`, `GET /leads/export.csv` [leads:export]
- Agents [agents:write]: `GET|POST /agents`, `GET|PATCH|DELETE /agents/:id`, `POST /agents/:id/test`, `POST /agents/:id/move`, `POST /agents/:id/lock-all` [access:write], `GET /agents/:id/runs`
- Customers: `GET /customers`, `GET /customers/:id`, `PATCH /customers/:id/status` [customers:write]
- Access [access:write]: `GET|POST /entitlements` (`GET` filters by `userId` or `agentId` and adds `customer: { email, name }` to each row), `POST /entitlements/:id/lock|unlock|expiry|revoke`, `GET /entitlements/:id/history`
- Orders [orders:write]: `GET|POST /orders` (paid order can grant access for `periodDays`), `POST /orders/:id/recheck` (asks bKash or Binance Pay about a pending online order and grants access if it was paid)
- `GET /audit` [audit:read], `GET /stats`

## n8n callback
- `POST /api/hooks/n8n/run-complete` (signed, see `docs/n8n.md`)
