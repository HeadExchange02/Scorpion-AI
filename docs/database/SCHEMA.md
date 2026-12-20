# Scorpion AI database (Supabase Postgres)

Generated from `Backend/migrations/*.sql` by `npm run schema:export`. Do not edit by hand.

- Bilingual text is jsonb `{ en, bn }`. Money is jsonb `{ amount (minor units), currency }`.
- Row level security is on for every table with no policies: only the Backend can read or write.
- In the code, `starts_at` is `startsAt` and `id` is `_id` (see `Backend/src/db/model.js`).
- `customer_*` and `staff_*` belong to Better Auth and keep its camelCase column names.

| Table | Purpose |
| --- | --- |
| [agent_runs](#agent_runs) | Every agent run (who, which agent, status, duration, output) |
| [agents](#agents) | Agents = finished n8n workflows offered on the site |
| [api_keys](#api_keys) | Hashed API keys (for the future MCP server / integrations) |
| [audit_logs](#audit_logs) | Who did what in admin / sensitive actions |
| [case_studies](#case_studies) | Case studies |
| [consents](#consents) | Privacy consent records |
| [content_versions](#content_versions) | Page snapshots for restore |
| [customer_accounts](#customer_accounts) | Customer credentials (hashed password) |
| [customer_rate_limits](#customer_rate_limits) | Customer login rate limits |
| [customer_sessions](#customer_sessions) | Customer sessions |
| [customer_users](#customer_users) | Customers |
| [customer_verifications](#customer_verifications) | Customer email / reset tokens |
| [entitlement_events](#entitlement_events) | History of every grant / lock / unlock / expiry change |
| [entitlements](#entitlements) | Which customer can use which agent (status, start, expiry) |
| [faqs](#faqs) | FAQs |
| [lead_activities](#lead_activities) | Lead status changes and notes |
| [leads](#leads) | Hire / contact form enquiries |
| [media_assets](#media_assets) | Media library (image / video URLs) |
| [orders](#orders) | Payments (manual by admin, bKash checkout, Binance UID) |
| [pages](#pages) | Pages with their homepage sections |
| [portfolio_items](#portfolio_items) | Portfolio items |
| [posts](#posts) | Blog posts |
| [pricing_plans](#pricing_plans) | Pricing plans |
| [services](#services) | Services |
| [site_settings](#site_settings) | Site-wide settings (one row, key = site) |
| [staff_accounts](#staff_accounts) | Staff credentials (hashed password) |
| [staff_rate_limits](#staff_rate_limits) | Staff login rate limits |
| [staff_sessions](#staff_sessions) | Staff sessions |
| [staff_two_factors](#staff_two_factors) | Staff 2FA secrets and backup codes |
| [staff_users](#staff_users) | Staff accounts |
| [staff_verifications](#staff_verifications) | Staff verification tokens |
| [testimonials](#testimonials) | Testimonials |

## agent_runs

Every agent run (who, which agent, status, duration, output)

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| user_id | text | yes |  |
| agent_id | uuid | yes |  |
| agent_slug | text | yes |  |
| source | text | yes | `'web'` |
| status | text | yes | `'running'` |
| input | jsonb |  |  |
| output | jsonb |  |  |
| error | text |  |  |
| http_status | integer |  |  |
| duration_ms | integer |  |  |
| finished_at | timestamptz |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((source = ANY (ARRAY['web'::text, 'mcp'::text, 'api'::text, 'admin_test'::text])))`
- `CHECK ((status = ANY (ARRAY['queued'::text, 'running'::text, 'succeeded'::text, 'failed'::text, 'denied'::text])))`
- `FOREIGN KEY (agent_id) REFERENCES agents(id)`
- `INDEX (agent_id, created_at DESC)`
- `INDEX (user_id, created_at DESC)`

## agents

Agents = finished n8n workflows offered on the site

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| slug | text | yes |  |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| name | text | yes |  |
| tagline | jsonb | yes | `'{"bn": "", "en": ""}'` |
| description | jsonb | yes | `'{"bn": "", "en": ""}'` |
| capabilities | jsonb | yes | `'{"bn": [], "en": []}'` |
| use_cases | jsonb | yes | `'{"bn": [], "en": []}'` |
| category | text | yes | `'general'` |
| icon | text | yes | `''` |
| image_url | text | yes | `''` |
| price | jsonb | yes | `'{"amount": 0, "currency": "BDT"}'` |
| price_usdt | integer | yes | `0` |
| billing | text | yes | `'month'` |
| availability | text | yes | `'coming_soon'` |
| run_mode | text | yes | `'sync'` |
| n8n | jsonb | yes | `'{"method": "POST", "timeoutMs": 30000, "webhookPath": ""}'` |
| input_schema | jsonb | yes | `'{"type": "object", "properties": {}, "additionalProperties": false}'` |
| seo | jsonb | yes | `'{"title": {"bn": "", "en": ""}, "description": {"bn": "", "en": ""}}'` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((((price ->> 'amount'::text))::numeric >= (0)::numeric))`
- `CHECK ((availability = ANY (ARRAY['available'::text, 'coming_soon'::text, 'retired'::text])))`
- `CHECK ((billing = ANY (ARRAY['one_time'::text, 'month'::text, 'year'::text, 'custom'::text])))`
- `CHECK ((price_usdt >= 0))`
- `CHECK ((run_mode = ANY (ARRAY['sync'::text, 'async'::text])))`
- `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))`
- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`
- `UNIQUE INDEX (slug) WHERE (deleted_at IS NULL)`

## api_keys

Hashed API keys (for the future MCP server / integrations)

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| owner_type | text | yes |  |
| owner_id | text | yes |  |
| name | text | yes |  |
| prefix | text | yes |  |
| key_hash | text | yes |  |
| scopes | text[] | yes | `'{agents:run}'` |
| last_used_at | timestamptz |  |  |
| expires_at | timestamptz |  |  |
| revoked_at | timestamptz |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((char_length(name) <= 80))`
- `CHECK ((owner_type = ANY (ARRAY['customer'::text, 'staff'::text])))`
- `UNIQUE (key_hash)`
- `INDEX (owner_id)`

## audit_logs

Who did what in admin / sensitive actions

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| actor_type | text | yes | `'staff'` |
| actor_id | text |  |  |
| actor_email | text |  |  |
| action | text | yes |  |
| entity | text | yes |  |
| entity_id | text |  |  |
| summary | text | yes | `''` |
| ip_hash | text |  |  |
| created_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((actor_type = ANY (ARRAY['staff'::text, 'customer'::text, 'system'::text, 'public'::text])))`
- `CHECK ((char_length(summary) <= 400))`
- `INDEX (action)`
- `INDEX (created_at DESC)`

## case_studies

Case studies

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| slug | text | yes |  |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| title | jsonb | yes | `'{"bn": "", "en": ""}'` |
| client_name | text | yes | `''` |
| challenge | jsonb | yes | `'{"bn": "", "en": ""}'` |
| solution | jsonb | yes | `'{"bn": "", "en": ""}'` |
| results | jsonb | yes | `'{"bn": [], "en": []}'` |
| image_url | text | yes | `''` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))`
- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`
- `UNIQUE INDEX (slug) WHERE (deleted_at IS NULL)`

## consents

Privacy consent records

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| lead_id | uuid |  |  |
| user_id | text |  |  |
| kind | text | yes |  |
| granted | boolean | yes | `true` |
| policy_version | text | yes | `'2026-12'` |
| created_at | timestamptz | yes | `now()` |

Rules and indexes:

- `FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE`
- `INDEX (lead_id)`

## content_versions

Page snapshots for restore

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| entity | text | yes |  |
| entity_id | uuid | yes |  |
| label | text | yes | `''` |
| snapshot | jsonb | yes |  |
| created_by | text |  |  |
| created_at | timestamptz | yes | `now()` |

Rules and indexes:

- `INDEX (entity_id, created_at DESC)`

## customer_accounts

Customer credentials (hashed password)

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| userId | uuid | yes |  |
| accountId | text | yes |  |
| providerId | text | yes |  |
| accessToken | text |  |  |
| refreshToken | text |  |  |
| idToken | text |  |  |
| accessTokenExpiresAt | timestamptz |  |  |
| refreshTokenExpiresAt | timestamptz |  |  |
| scope | text |  |  |
| password | text |  |  |
| createdAt | timestamptz | yes | `now()` |
| updatedAt | timestamptz | yes |  |

Rules and indexes:

- `FOREIGN KEY ("userId") REFERENCES customer_users(id) ON DELETE CASCADE`
- `INDEX ("userId")`

## customer_rate_limits

Customer login rate limits

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| key | text | yes |  |
| count | integer | yes |  |
| lastRequest | bigint | yes |  |

Rules and indexes:

- `UNIQUE (key)`

## customer_sessions

Customer sessions

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| userId | uuid | yes |  |
| token | text | yes |  |
| expiresAt | timestamptz | yes |  |
| ipAddress | text |  |  |
| userAgent | text |  |  |
| createdAt | timestamptz | yes | `now()` |
| updatedAt | timestamptz | yes |  |

Rules and indexes:

- `FOREIGN KEY ("userId") REFERENCES customer_users(id) ON DELETE CASCADE`
- `UNIQUE (token)`
- `INDEX ("userId")`

## customer_users

Customers

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| name | text | yes |  |
| email | text | yes |  |
| emailVerified | boolean | yes |  |
| image | text |  |  |
| phone | text |  |  |
| company | text |  |  |
| status | text |  |  |
| createdAt | timestamptz | yes | `now()` |
| updatedAt | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((status = ANY (ARRAY['active'::text, 'suspended'::text])))`
- `UNIQUE (email)`

## customer_verifications

Customer email / reset tokens

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| identifier | text | yes |  |
| value | text | yes |  |
| expiresAt | timestamptz | yes |  |
| createdAt | timestamptz | yes | `now()` |
| updatedAt | timestamptz | yes | `now()` |

Rules and indexes:

- `INDEX (identifier)`

## entitlement_events

History of every grant / lock / unlock / expiry change

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| entitlement_id | uuid | yes |  |
| user_id | text | yes |  |
| agent_id | uuid | yes |  |
| action | text | yes |  |
| before | jsonb |  |  |
| after | jsonb |  |  |
| reason | text | yes | `''` |
| actor_id | text |  |  |
| actor_email | text |  |  |
| created_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((action = ANY (ARRAY['grant'::text, 'lock'::text, 'unlock'::text, 'set_expiry'::text, 'revoke'::text, 'expire'::text])))`
- `FOREIGN KEY (agent_id) REFERENCES agents(id)`
- `FOREIGN KEY (entitlement_id) REFERENCES entitlements(id)`
- `INDEX (agent_id)`
- `INDEX (entitlement_id, created_at DESC)`

## entitlements

Which customer can use which agent (status, start, expiry)

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| user_id | text | yes |  |
| agent_id | uuid | yes |  |
| status | text | yes | `'active'` |
| starts_at | timestamptz | yes | `now()` |
| expires_at | timestamptz |  |  |
| source | text | yes | `'admin'` |
| order_id | uuid |  |  |
| locked_reason | text | yes | `''` |
| granted_by | text |  |  |
| note | text | yes | `''` |
| expiry_notified_at | timestamptz |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((source = ANY (ARRAY['purchase'::text, 'admin'::text, 'trial'::text])))`
- `CHECK ((status = ANY (ARRAY['active'::text, 'locked'::text, 'revoked'::text])))`
- `FOREIGN KEY (agent_id) REFERENCES agents(id)`
- `FOREIGN KEY (order_id) REFERENCES orders(id)`
- `UNIQUE (user_id, agent_id)`
- `INDEX (agent_id)`
- `INDEX (expires_at) WHERE (status = 'active'::text)`
- `INDEX (order_id)`

## faqs

FAQs

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| question | jsonb | yes | `'{"bn": "", "en": ""}'` |
| answer | jsonb | yes | `'{"bn": "", "en": ""}'` |
| category | text | yes | `'general'` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`

## lead_activities

Lead status changes and notes

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| lead_id | uuid | yes |  |
| type | text | yes |  |
| note | text | yes | `''` |
| staff_id | text |  |  |
| staff_email | text |  |  |
| created_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((type = ANY (ARRAY['status'::text, 'note'::text, 'system'::text])))`
- `FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE`
- `INDEX (lead_id, created_at DESC)`

## leads

Hire / contact form enquiries

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| name | text | yes |  |
| email | text | yes |  |
| phone | text | yes | `''` |
| company | text | yes | `''` |
| service | text | yes | `''` |
| agent_slug | text | yes | `''` |
| budget | text | yes | `''` |
| message | text | yes |  |
| locale | text | yes | `'en'` |
| source | text | yes | `'contact'` |
| status | text | yes | `'NEW'` |
| notes | text | yes | `''` |
| owner_id | text |  |  |
| consent | boolean | yes | `false` |
| consent_at | timestamptz |  |  |
| ip_hash | text |  |  |
| user_agent | text | yes | `''` |
| notification_status | text | yes | `'pending'` |
| notification_detail | text | yes | `''` |
| is_test | boolean | yes | `false` |
| deleted_at | timestamptz |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((char_length(email) <= 200))`
- `CHECK ((char_length(message) <= 4000))`
- `CHECK ((char_length(name) <= 120))`
- `CHECK ((locale = ANY (ARRAY['en'::text, 'bn'::text])))`
- `CHECK ((notification_status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text, 'not_configured'::text])))`
- `CHECK ((status = ANY (ARRAY['NEW'::text, 'CONTACTED'::text, 'QUALIFIED'::text, 'PROPOSAL'::text, 'NEGOTIATION'::text, 'WON'::text, 'LOST'::text])))`
- `INDEX (created_at DESC)`
- `INDEX (status)`

## media_assets

Media library (image / video URLs)

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| url | text | yes |  |
| kind | text | yes | `'image'` |
| alt | jsonb | yes | `'{"bn": "", "en": ""}'` |
| width | integer |  |  |
| height | integer |  |  |
| bytes | integer |  |  |
| provider | text | yes | `'url'` |
| provider_id | text |  |  |
| created_by | text |  |  |
| deleted_at | timestamptz |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((kind = ANY (ARRAY['image'::text, 'video'::text, 'file'::text])))`

## orders

Payments (manual by admin, bKash checkout, Binance UID)

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| user_id | text | yes |  |
| agent_id | uuid | yes |  |
| amount | jsonb | yes | `'{"amount": 0, "currency": "BDT"}'` |
| method | text | yes | `'manual'` |
| reference | text | yes | `''` |
| status | text | yes | `'paid'` |
| period_days | integer |  |  |
| note | text | yes | `''` |
| recorded_by | text |  |  |
| gateway | jsonb |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((((amount ->> 'amount'::text))::numeric >= (0)::numeric))`
- `CHECK ((method = ANY (ARRAY['manual'::text, 'bkash'::text, 'binance_uid'::text, 'nagad'::text, 'bank'::text, 'card'::text, 'sslcommerz'::text, 'stripe'::text, 'other'::text])))`
- `CHECK ((status = ANY (ARRAY['pending'::text, 'paid'::text, 'refunded'::text, 'cancelled'::text, 'failed'::text])))`
- `FOREIGN KEY (agent_id) REFERENCES agents(id)`
- `INDEX (agent_id)`
- `UNIQUE INDEX (((gateway ->> 'paymentId'::text))) WHERE ((gateway ->> 'paymentId'::text) IS NOT NULL)`
- `INDEX (user_id, created_at DESC)`

## pages

Pages with their homepage sections

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| slug | text | yes |  |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| title | jsonb | yes | `'{"bn": "", "en": ""}'` |
| intro | jsonb | yes | `'{"bn": "", "en": ""}'` |
| body | jsonb | yes | `'{"bn": "", "en": ""}'` |
| seo | jsonb | yes | `'{"title": {"bn": "", "en": ""}, "description": {"bn": "", "en": ""}}'` |
| sections | jsonb | yes | `'[]'` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((jsonb_typeof(sections) = 'array'::text))`
- `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))`
- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`
- `UNIQUE INDEX (slug) WHERE (deleted_at IS NULL)`

## portfolio_items

Portfolio items

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| slug | text | yes |  |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| title | jsonb | yes | `'{"bn": "", "en": ""}'` |
| summary | jsonb | yes | `'{"bn": "", "en": ""}'` |
| body | jsonb | yes | `'{"bn": "", "en": ""}'` |
| kind | text | yes | `'demo'` |
| client_name | text | yes | `''` |
| tags | text[] | yes | `'{}'` |
| image_url | text | yes | `''` |
| project_url | text | yes | `''` |
| featured | boolean | yes | `false` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((kind = ANY (ARRAY['client'::text, 'internal'::text, 'demo'::text])))`
- `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))`
- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`
- `UNIQUE INDEX (slug) WHERE (deleted_at IS NULL)`

## posts

Blog posts

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| slug | text | yes |  |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| title | jsonb | yes | `'{"bn": "", "en": ""}'` |
| excerpt | jsonb | yes | `'{"bn": "", "en": ""}'` |
| body | jsonb | yes | `'{"bn": "", "en": ""}'` |
| cover_url | text | yes | `''` |
| tags | text[] | yes | `'{}'` |
| author_name | text | yes | `'Scorpion AI'` |
| published_at | timestamptz |  |  |
| seo | jsonb | yes | `'{"title": {"bn": "", "en": ""}, "description": {"bn": "", "en": ""}}'` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))`
- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`
- `UNIQUE INDEX (slug) WHERE (deleted_at IS NULL)`

## pricing_plans

Pricing plans

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| slug | text | yes |  |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| name | jsonb | yes | `'{"bn": "", "en": ""}'` |
| description | jsonb | yes | `'{"bn": "", "en": ""}'` |
| price | jsonb | yes | `'{"amount": 0, "currency": "BDT"}'` |
| interval | text | yes | `'month'` |
| features | jsonb | yes | `'{"bn": [], "en": []}'` |
| highlighted | boolean | yes | `false` |
| cta_label | jsonb | yes | `'{"bn": "", "en": ""}'` |
| cta_href | text | yes | `'/contact'` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK (("interval" = ANY (ARRAY['one_time'::text, 'month'::text, 'year'::text, 'custom'::text])))`
- `CHECK ((((price ->> 'amount'::text))::numeric >= (0)::numeric))`
- `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))`
- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`
- `UNIQUE INDEX (slug) WHERE (deleted_at IS NULL)`

## services

Services

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| slug | text | yes |  |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| title | jsonb | yes | `'{"bn": "", "en": ""}'` |
| summary | jsonb | yes | `'{"bn": "", "en": ""}'` |
| body | jsonb | yes | `'{"bn": "", "en": ""}'` |
| features | jsonb | yes | `'{"bn": [], "en": []}'` |
| starting_price | jsonb | yes | `'{"amount": 0, "currency": "BDT"}'` |
| icon | text | yes | `''` |
| image_url | text | yes | `''` |
| seo | jsonb | yes | `'{"title": {"bn": "", "en": ""}, "description": {"bn": "", "en": ""}}'` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((((starting_price ->> 'amount'::text))::numeric >= (0)::numeric))`
- `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))`
- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`
- `UNIQUE INDEX (slug) WHERE (deleted_at IS NULL)`

## site_settings

Site-wide settings (one row, key = site)

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| key | text | yes | `'site'` |
| brand_name | text | yes | `'Scorpion AI'` |
| tagline | jsonb | yes | `'{"bn": "", "en": ""}'` |
| contact_email | text | yes | `''` |
| contact_phone | text | yes | `''` |
| whatsapp_number | text | yes | `''` |
| booking_url | text | yes | `''` |
| location | jsonb | yes | `'{"bn": "", "en": ""}'` |
| socials | jsonb | yes | `'[]'` |
| seo | jsonb | yes | `'{"title": {"bn": "", "en": ""}, "description": {"bn": "", "en": ""}}'` |
| footer_note | jsonb | yes | `'{"bn": "", "en": ""}'` |
| pricing_note | jsonb | yes | `'{"bn": "", "en": ""}'` |
| announcement | jsonb | yes | `'{"bn": "", "en": ""}'` |
| announcement_enabled | boolean | yes | `false` |
| accent_color | text | yes | `'#7c5cff'` |
| binance_uid | text | yes | `''` |
| binance_name | text | yes | `''` |
| binance_qr_url | text | yes | `''` |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `UNIQUE (key)`

## staff_accounts

Staff credentials (hashed password)

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| userId | uuid | yes |  |
| accountId | text | yes |  |
| providerId | text | yes |  |
| accessToken | text |  |  |
| refreshToken | text |  |  |
| idToken | text |  |  |
| accessTokenExpiresAt | timestamptz |  |  |
| refreshTokenExpiresAt | timestamptz |  |  |
| scope | text |  |  |
| password | text |  |  |
| createdAt | timestamptz | yes | `now()` |
| updatedAt | timestamptz | yes |  |

Rules and indexes:

- `FOREIGN KEY ("userId") REFERENCES staff_users(id) ON DELETE CASCADE`
- `INDEX ("userId")`

## staff_rate_limits

Staff login rate limits

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| key | text | yes |  |
| count | integer | yes |  |
| lastRequest | bigint | yes |  |

Rules and indexes:

- `UNIQUE (key)`

## staff_sessions

Staff sessions

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| userId | uuid | yes |  |
| token | text | yes |  |
| expiresAt | timestamptz | yes |  |
| ipAddress | text |  |  |
| userAgent | text |  |  |
| createdAt | timestamptz | yes | `now()` |
| updatedAt | timestamptz | yes |  |

Rules and indexes:

- `FOREIGN KEY ("userId") REFERENCES staff_users(id) ON DELETE CASCADE`
- `UNIQUE (token)`
- `INDEX ("userId")`

## staff_two_factors

Staff 2FA secrets and backup codes

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| userId | uuid | yes |  |
| secret | text | yes |  |
| backupCodes | text | yes |  |
| verified | boolean |  |  |
| failedVerificationCount | integer |  |  |
| lockedUntil | timestamptz |  |  |

Rules and indexes:

- `FOREIGN KEY ("userId") REFERENCES staff_users(id) ON DELETE CASCADE`
- `INDEX (secret)`
- `INDEX ("userId")`

## staff_users

Staff accounts

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| name | text | yes |  |
| email | text | yes |  |
| emailVerified | boolean | yes |  |
| image | text |  |  |
| twoFactorEnabled | boolean |  |  |
| role | text | yes |  |
| status | text |  |  |
| mustChangePassword | boolean |  |  |
| invitedBy | text |  |  |
| createdAt | timestamptz | yes | `now()` |
| updatedAt | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((role = ANY (ARRAY['SUPER_ADMIN'::text, 'ADMIN'::text, 'MANAGER'::text, 'STAFF'::text])))`
- `CHECK ((status = ANY (ARRAY['active'::text, 'disabled'::text])))`
- `UNIQUE (email)`

## staff_verifications

Staff verification tokens

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| identifier | text | yes |  |
| value | text | yes |  |
| expiresAt | timestamptz | yes |  |
| createdAt | timestamptz | yes | `now()` |
| updatedAt | timestamptz | yes | `now()` |

Rules and indexes:

- `INDEX (identifier)`

## testimonials

Testimonials

| Column | Type | Required | Default |
| --- | --- | --- | --- |
| id | uuid | yes | `gen_random_uuid()` |
| status | text | yes | `'draft'` |
| position | integer | yes | `0` |
| quote | jsonb | yes | `'{"bn": "", "en": ""}'` |
| author | text | yes |  |
| role | jsonb | yes | `'{"bn": "", "en": ""}'` |
| company | text | yes | `''` |
| avatar_url | text | yes | `''` |
| verified | boolean | yes | `false` |
| deleted_at | timestamptz |  |  |
| created_by | text |  |  |
| updated_by | text |  |  |
| created_at | timestamptz | yes | `now()` |
| updated_at | timestamptz | yes | `now()` |

Rules and indexes:

- `CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))`
