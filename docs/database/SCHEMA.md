# Scorpion AI database schema (`scorpion_ai`)

Generated from the code on 2026-12-01 by `npm run schema:export`. Every collection also has `_id` (ObjectId).
Bilingual text fields are objects `{ en, bn }`. Money is `{ amount (minor units), currency }`.

To create everything in Atlas: `mongosh "<Atlas URI>" --file docs/database/create-schema.mongosh.js` (or `npm run migrate` from the Backend).

## Collections

| Collection | Purpose | Owner |
| --- | --- | --- |
| `_migrations` | Applied migrations (npm run migrate) | migrations |
| `account` | Customer credentials (hashed password) | Better Auth (login) |
| `agentruns` | Every agent run (who, which agent, status, duration, output) | app (Mongoose) |
| `agents` | Agents = finished n8n workflows offered on the site | app (Mongoose) |
| `apikeys` | Hashed API keys (for the future MCP server / integrations) | app (Mongoose) |
| `auditlogs` | Who did what in admin / sensitive actions | app (Mongoose) |
| `casestudies` | Case studies | app (Mongoose) |
| `consents` | Privacy consent records | app (Mongoose) |
| `contentversions` | Page snapshots for restore | app (Mongoose) |
| `entitlementevents` | History of every grant / lock / unlock / expiry change | app (Mongoose) |
| `entitlements` | Which customer can use which agent (status, start, expiry) | app (Mongoose) |
| `faqs` | FAQs | app (Mongoose) |
| `leadactivities` | Lead status changes and notes | app (Mongoose) |
| `leads` | Contact form enquiries | app (Mongoose) |
| `mediaassets` | Media library (image/video URLs) | app (Mongoose) |
| `orders` | Payments (manual by admin, or bKash checkout) | app (Mongoose) |
| `pages` | Pages with embedded homepage sections | app (Mongoose) |
| `portfolioitems` | Portfolio items | app (Mongoose) |
| `posts` | Blog posts | app (Mongoose) |
| `pricingplans` | Pricing plans | app (Mongoose) |
| `rateLimit` | Customer auth rate limits | Better Auth (login) |
| `services` | Services | app (Mongoose) |
| `session` | Customer sessions | Better Auth (login) |
| `sitesettings` | Site-wide settings (single document key=site) | app (Mongoose) |
| `staff_accounts` | Staff credentials (hashed password) | Better Auth (login) |
| `staff_rate_limits` | Staff auth rate limits | Better Auth (login) |
| `staff_sessions` | Staff sessions | Better Auth (login) |
| `staff_two_factors` | Staff TOTP secrets + backup codes | Better Auth (login) |
| `staff_users` | Staff accounts | Better Auth (login) |
| `staff_verifications` | Staff verification tokens | Better Auth (login) |
| `testimonials` | Testimonials | app (Mongoose) |
| `user` | Customers | Better Auth (login) |
| `verification` | Customer email / reset tokens | Better Auth (login) |

## `_migrations`

Applied migrations (npm run migrate)

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | yes |
| `appliedAt` | date | yes |

Indexes: `{"name":1}` unique

## `account`

Customer credentials (hashed password)

| Field | Type | Required |
| --- | --- | --- |
| `accountId` | string | yes |
| `providerId` | string | yes |
| `userId` | objectId | yes |
| `password` | string | null |  |
| `accessToken` | string | null |  |
| `refreshToken` | string | null |  |
| `idToken` | string | null |  |
| `accessTokenExpiresAt` | date | null |  |
| `refreshTokenExpiresAt` | date | null |  |
| `scope` | string | null |  |
| `createdAt` | date |  |
| `updatedAt` | date |  |

Indexes: `{"userId":1}`

## `agentruns`

Every agent run (who, which agent, status, duration, output)

| Field | Type | Required |
| --- | --- | --- |
| `userId` | string | yes |
| `agentId` | objectId | yes |
| `agentSlug` | string | yes |
| `source` | string | null (web, mcp, api, admin_test) |  |
| `status` | string | null (queued, running, succeeded, failed, denied) |  |
| `input` | any |  |
| `output` | any |  |
| `error` | string | null |  |
| `httpStatus` | number | null |  |
| `durationMs` | number | null |  |
| `finishedAt` | date | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"userId":1}`, `{"agentId":1}`, `{"status":1}`, `{"userId":1,"createdAt":-1}`, `{"agentId":1,"createdAt":-1}`

## `agents`

Agents = finished n8n workflows offered on the site

| Field | Type | Required |
| --- | --- | --- |
| `slug` | string | yes |
| `name` | string | yes |
| `tagline` | object |  |
| `tagline.en` | string | null |  |
| `tagline.bn` | string | null |  |
| `description` | object |  |
| `description.en` | string | null |  |
| `description.bn` | string | null |  |
| `capabilities` | object |  |
| `capabilities.en` | array |  |
| `capabilities.bn` | array |  |
| `useCases` | object |  |
| `useCases.en` | array |  |
| `useCases.bn` | array |  |
| `category` | string | null |  |
| `icon` | string | null |  |
| `imageUrl` | string | null |  |
| `price` | object |  |
| `price.amount` | number | null |  |
| `price.currency` | string | null |  |
| `priceUsdt` | number | null |  |
| `billing` | string | null (one_time, month, year, custom) |  |
| `availability` | string | null (available, coming_soon, retired) |  |
| `status` | string | null (draft, published) |  |
| `runMode` | string | null (sync, async) |  |
| `n8n` | object |  |
| `n8n.webhookPath` | string | null |  |
| `n8n.method` | string | null (POST, GET) |  |
| `n8n.timeoutMs` | number | null |  |
| `inputSchema` | any |  |
| `seo` | object |  |
| `seo.title` | object |  |
| `seo.title.en` | string | null |  |
| `seo.title.bn` | string | null |  |
| `seo.description` | object |  |
| `seo.description.en` | string | null |  |
| `seo.description.bn` | string | null |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"availability":1}`, `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`, `{"slug":1}` unique (active docs only)

## `apikeys`

Hashed API keys (for the future MCP server / integrations)

| Field | Type | Required |
| --- | --- | --- |
| `ownerType` | string (customer, staff) | yes |
| `ownerId` | string | yes |
| `name` | string | yes |
| `prefix` | string | yes |
| `keyHash` | string | yes |
| `scopes` | array |  |
| `lastUsedAt` | date | null |  |
| `expiresAt` | date | null |  |
| `revokedAt` | date | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"ownerId":1}`, `{"keyHash":1}` unique

## `auditlogs`

Who did what in admin / sensitive actions

| Field | Type | Required |
| --- | --- | --- |
| `actorType` | string | null (staff, customer, system, public) |  |
| `actorId` | string | null |  |
| `actorEmail` | string | null |  |
| `action` | string | yes |
| `entity` | string | yes |
| `entityId` | string | null |  |
| `summary` | string | null |  |
| `ipHash` | string | null |  |
| `createdAt` | date | null |  |

Indexes: `{"actorId":1}`, `{"action":1}`, `{"createdAt":-1}`

## `casestudies`

Case studies

| Field | Type | Required |
| --- | --- | --- |
| `title` | object |  |
| `title.en` | string | null |  |
| `title.bn` | string | null |  |
| `clientName` | string | null |  |
| `challenge` | object |  |
| `challenge.en` | string | null |  |
| `challenge.bn` | string | null |  |
| `solution` | object |  |
| `solution.en` | string | null |  |
| `solution.bn` | string | null |  |
| `results` | object |  |
| `results.en` | array |  |
| `results.bn` | array |  |
| `imageUrl` | string | null |  |
| `status` | string | null (draft, published) |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `slug` | string | yes |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`, `{"slug":1}` unique (active docs only)

## `consents`

Privacy consent records

| Field | Type | Required |
| --- | --- | --- |
| `leadId` | objectId | null |  |
| `userId` | string | null |  |
| `kind` | string | yes |
| `granted` | bool | null |  |
| `policyVersion` | string | null |  |
| `createdAt` | date | null |  |

## `contentversions`

Page snapshots for restore

| Field | Type | Required |
| --- | --- | --- |
| `entity` | string | yes |
| `entityId` | objectId | yes |
| `label` | string | null |  |
| `snapshot` | any | yes |
| `createdBy` | string | null |  |
| `createdAt` | date | null |  |

Indexes: `{"entityId":1}`

## `entitlementevents`

History of every grant / lock / unlock / expiry change

| Field | Type | Required |
| --- | --- | --- |
| `entitlementId` | objectId | yes |
| `userId` | string | yes |
| `agentId` | objectId | yes |
| `action` | string (grant, lock, unlock, set_expiry, revoke, expire) | yes |
| `before` | any |  |
| `after` | any |  |
| `reason` | string | null |  |
| `actorId` | string | null |  |
| `actorEmail` | string | null |  |
| `createdAt` | date | null |  |

Indexes: `{"entitlementId":1}`, `{"userId":1}`

## `entitlements`

Which customer can use which agent (status, start, expiry)

| Field | Type | Required |
| --- | --- | --- |
| `userId` | string | yes |
| `agentId` | objectId | yes |
| `status` | string | null (active, locked, revoked) |  |
| `startsAt` | date | null |  |
| `expiresAt` | date | null |  |
| `source` | string | null (purchase, admin, trial) |  |
| `orderId` | objectId | null |  |
| `lockedReason` | string | null |  |
| `grantedBy` | string | null |  |
| `note` | string | null |  |
| `expiryNotifiedAt` | date | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"userId":1}`, `{"agentId":1}`, `{"status":1}`, `{"expiresAt":1}`, `{"userId":1,"agentId":1}` unique

## `faqs`

FAQs

| Field | Type | Required |
| --- | --- | --- |
| `question` | object |  |
| `question.en` | string | null |  |
| `question.bn` | string | null |  |
| `answer` | object |  |
| `answer.en` | string | null |  |
| `answer.bn` | string | null |  |
| `category` | string | null |  |
| `status` | string | null (draft, published) |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`

## `leadactivities`

Lead status changes and notes

| Field | Type | Required |
| --- | --- | --- |
| `leadId` | objectId | yes |
| `type` | string (status, note, system) | yes |
| `note` | string | null |  |
| `staffId` | string | null |  |
| `staffEmail` | string | null |  |
| `createdAt` | date | null |  |

Indexes: `{"leadId":1}`

## `leads`

Contact form enquiries

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | yes |
| `email` | string | yes |
| `phone` | string | null |  |
| `company` | string | null |  |
| `service` | string | null |  |
| `agentSlug` | string | null |  |
| `budget` | string | null |  |
| `message` | string | yes |
| `locale` | string | null (en, bn) |  |
| `source` | string | null |  |
| `status` | string | null (NEW, CONTACTED, QUALIFIED, PROPOSAL, NEGOTIATION, WON, LOST) |  |
| `notes` | string | null |  |
| `ownerId` | string | null |  |
| `consent` | bool | null |  |
| `consentAt` | date | null |  |
| `ipHash` | string | null |  |
| `userAgent` | string | null |  |
| `notificationStatus` | string | null (pending, sent, failed, not_configured) |  |
| `notificationDetail` | string | null |  |
| `isTest` | bool | null |  |
| `deletedAt` | date | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"ipHash":1}`, `{"deletedAt":1}`, `{"createdAt":-1}`

## `mediaassets`

Media library (image/video URLs)

| Field | Type | Required |
| --- | --- | --- |
| `url` | string | yes |
| `kind` | string | null (image, video, file) |  |
| `alt` | object |  |
| `alt.en` | string | null |  |
| `alt.bn` | string | null |  |
| `width` | number | null |  |
| `height` | number | null |  |
| `bytes` | number | null |  |
| `provider` | string | null |  |
| `providerId` | string | null |  |
| `createdBy` | string | null |  |
| `deletedAt` | date | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"deletedAt":1}`

## `orders`

Payments (manual by admin, or bKash checkout)

| Field | Type | Required |
| --- | --- | --- |
| `userId` | string | yes |
| `agentId` | objectId | yes |
| `amount` | object |  |
| `amount.amount` | number | null |  |
| `amount.currency` | string | null |  |
| `method` | string | null (manual, bkash, binance_uid, nagad, bank, card, sslcommerz, stripe, other) |  |
| `reference` | string | null |  |
| `status` | string | null (pending, paid, refunded, cancelled, failed) |  |
| `periodDays` | number | null |  |
| `note` | string | null |  |
| `recordedBy` | string | null |  |
| `gateway` | object |  |
| `gateway.provider` | string | null |  |
| `gateway.paymentId` | string | null |  |
| `gateway.invoice` | string | null |  |
| `gateway.trxId` | string | null |  |
| `gateway.transactionStatus` | string | null |  |
| `gateway.payerAccount` | string | null |  |
| `gateway.lastError` | string | null |  |
| `gateway.completedAt` | date | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"userId":1}`, `{"status":1}`, `{"gateway.paymentId":1}` unique (active docs only)

## `pages`

Pages with embedded homepage sections

| Field | Type | Required |
| --- | --- | --- |
| `title` | object |  |
| `title.en` | string | null |  |
| `title.bn` | string | null |  |
| `intro` | object |  |
| `intro.en` | string | null |  |
| `intro.bn` | string | null |  |
| `body` | object |  |
| `body.en` | string | null |  |
| `body.bn` | string | null |  |
| `seo` | object |  |
| `seo.title` | object |  |
| `seo.title.en` | string | null |  |
| `seo.title.bn` | string | null |  |
| `seo.description` | object |  |
| `seo.description.en` | string | null |  |
| `seo.description.bn` | string | null |  |
| `sections` | array of objects |  |
| `sections[].key` | string | yes |
| `sections[].type` | string (hero, problems, services, agents, workflow, work, portfolio, testimonials, caseStudies, pricing, faq, cta, richText) | yes |
| `sections[].name` | string | null |  |
| `sections[].visible` | bool | null |  |
| `sections[].status` | string | null (draft, published) |  |
| `sections[].eyebrow` | object |  |
| `sections[].eyebrow.en` | string | null |  |
| `sections[].eyebrow.bn` | string | null |  |
| `sections[].heading` | object |  |
| `sections[].heading.en` | string | null |  |
| `sections[].heading.bn` | string | null |  |
| `sections[].body` | object |  |
| `sections[].body.en` | string | null |  |
| `sections[].body.bn` | string | null |  |
| `sections[].note` | object |  |
| `sections[].note.en` | string | null |  |
| `sections[].note.bn` | string | null |  |
| `sections[].imageUrl` | string | null |  |
| `sections[].primaryCta` | object |  |
| `sections[].primaryCta.label` | object |  |
| `sections[].primaryCta.label.en` | string | null |  |
| `sections[].primaryCta.label.bn` | string | null |  |
| `sections[].primaryCta.href` | string | null |  |
| `sections[].secondaryCta` | object |  |
| `sections[].secondaryCta.label` | object |  |
| `sections[].secondaryCta.label.en` | string | null |  |
| `sections[].secondaryCta.label.bn` | string | null |  |
| `sections[].secondaryCta.href` | string | null |  |
| `sections[].items` | array |  |
| `status` | string | null (draft, published) |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `slug` | string | yes |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`, `{"slug":1}` unique (active docs only)

## `portfolioitems`

Portfolio items

| Field | Type | Required |
| --- | --- | --- |
| `title` | object |  |
| `title.en` | string | null |  |
| `title.bn` | string | null |  |
| `summary` | object |  |
| `summary.en` | string | null |  |
| `summary.bn` | string | null |  |
| `body` | object |  |
| `body.en` | string | null |  |
| `body.bn` | string | null |  |
| `kind` | string | null (client, internal, demo) |  |
| `clientName` | string | null |  |
| `tags` | array |  |
| `imageUrl` | string | null |  |
| `projectUrl` | string | null |  |
| `featured` | bool | null |  |
| `status` | string | null (draft, published) |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `slug` | string | yes |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`, `{"slug":1}` unique (active docs only)

## `posts`

Blog posts

| Field | Type | Required |
| --- | --- | --- |
| `title` | object |  |
| `title.en` | string | null |  |
| `title.bn` | string | null |  |
| `excerpt` | object |  |
| `excerpt.en` | string | null |  |
| `excerpt.bn` | string | null |  |
| `body` | object |  |
| `body.en` | string | null |  |
| `body.bn` | string | null |  |
| `coverUrl` | string | null |  |
| `tags` | array |  |
| `authorName` | string | null |  |
| `publishedAt` | date | null |  |
| `seo` | object |  |
| `seo.title` | object |  |
| `seo.title.en` | string | null |  |
| `seo.title.bn` | string | null |  |
| `seo.description` | object |  |
| `seo.description.en` | string | null |  |
| `seo.description.bn` | string | null |  |
| `status` | string | null (draft, published) |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `slug` | string | yes |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`, `{"slug":1}` unique (active docs only)

## `pricingplans`

Pricing plans

| Field | Type | Required |
| --- | --- | --- |
| `name` | object |  |
| `name.en` | string | null |  |
| `name.bn` | string | null |  |
| `description` | object |  |
| `description.en` | string | null |  |
| `description.bn` | string | null |  |
| `price` | object |  |
| `price.amount` | number | null |  |
| `price.currency` | string | null |  |
| `interval` | string | null (one_time, month, year, custom) |  |
| `features` | object |  |
| `features.en` | array |  |
| `features.bn` | array |  |
| `highlighted` | bool | null |  |
| `ctaLabel` | object |  |
| `ctaLabel.en` | string | null |  |
| `ctaLabel.bn` | string | null |  |
| `ctaHref` | string | null |  |
| `status` | string | null (draft, published) |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `slug` | string | yes |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`, `{"slug":1}` unique (active docs only)

## `rateLimit`

Customer auth rate limits

| Field | Type | Required |
| --- | --- | --- |
| `key` | string | yes |
| `count` | number |  |
| `lastRequest` | number |  |

Indexes: `{"key":1}` unique

## `services`

Services

| Field | Type | Required |
| --- | --- | --- |
| `title` | object |  |
| `title.en` | string | null |  |
| `title.bn` | string | null |  |
| `summary` | object |  |
| `summary.en` | string | null |  |
| `summary.bn` | string | null |  |
| `body` | object |  |
| `body.en` | string | null |  |
| `body.bn` | string | null |  |
| `features` | object |  |
| `features.en` | array |  |
| `features.bn` | array |  |
| `startingPrice` | object |  |
| `startingPrice.amount` | number | null |  |
| `startingPrice.currency` | string | null |  |
| `icon` | string | null |  |
| `imageUrl` | string | null |  |
| `seo` | object |  |
| `seo.title` | object |  |
| `seo.title.en` | string | null |  |
| `seo.title.bn` | string | null |  |
| `seo.description` | object |  |
| `seo.description.en` | string | null |  |
| `seo.description.bn` | string | null |  |
| `status` | string | null (draft, published) |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `slug` | string | yes |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`, `{"slug":1}` unique (active docs only)

## `session`

Customer sessions

| Field | Type | Required |
| --- | --- | --- |
| `token` | string | yes |
| `userId` | objectId | yes |
| `expiresAt` | date | yes |
| `ipAddress` | string | null |  |
| `userAgent` | string | null |  |
| `createdAt` | date |  |
| `updatedAt` | date |  |

Indexes: `{"token":1}` unique, `{"userId":1}`

## `sitesettings`

Site-wide settings (single document key=site)

| Field | Type | Required |
| --- | --- | --- |
| `key` | string | null |  |
| `brandName` | string | null |  |
| `tagline` | object |  |
| `tagline.en` | string | null |  |
| `tagline.bn` | string | null |  |
| `contactEmail` | string | null |  |
| `contactPhone` | string | null |  |
| `whatsappNumber` | string | null |  |
| `bookingUrl` | string | null |  |
| `location` | object |  |
| `location.en` | string | null |  |
| `location.bn` | string | null |  |
| `socials` | array of objects |  |
| `socials[].label` | string | null |  |
| `socials[].href` | string | null |  |
| `seo` | object |  |
| `seo.title` | object |  |
| `seo.title.en` | string | null |  |
| `seo.title.bn` | string | null |  |
| `seo.description` | object |  |
| `seo.description.en` | string | null |  |
| `seo.description.bn` | string | null |  |
| `footerNote` | object |  |
| `footerNote.en` | string | null |  |
| `footerNote.bn` | string | null |  |
| `pricingNote` | object |  |
| `pricingNote.en` | string | null |  |
| `pricingNote.bn` | string | null |  |
| `announcement` | object |  |
| `announcement.en` | string | null |  |
| `announcement.bn` | string | null |  |
| `announcementEnabled` | bool | null |  |
| `accentColor` | string | null |  |
| `binanceUid` | string | null |  |
| `binanceName` | string | null |  |
| `binanceQrUrl` | string | null |  |
| `updatedBy` | string | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"key":1}` unique

## `staff_accounts`

Staff credentials (hashed password)

| Field | Type | Required |
| --- | --- | --- |
| `accountId` | string | yes |
| `providerId` | string | yes |
| `userId` | objectId | yes |
| `password` | string | null |  |
| `accessToken` | string | null |  |
| `refreshToken` | string | null |  |
| `idToken` | string | null |  |
| `accessTokenExpiresAt` | date | null |  |
| `refreshTokenExpiresAt` | date | null |  |
| `scope` | string | null |  |
| `createdAt` | date |  |
| `updatedAt` | date |  |

Indexes: `{"userId":1}`

## `staff_rate_limits`

Staff auth rate limits

| Field | Type | Required |
| --- | --- | --- |
| `key` | string | yes |
| `count` | number |  |
| `lastRequest` | number |  |

Indexes: `{"key":1}` unique

## `staff_sessions`

Staff sessions

| Field | Type | Required |
| --- | --- | --- |
| `token` | string | yes |
| `userId` | objectId | yes |
| `expiresAt` | date | yes |
| `ipAddress` | string | null |  |
| `userAgent` | string | null |  |
| `createdAt` | date |  |
| `updatedAt` | date |  |

Indexes: `{"token":1}` unique, `{"userId":1}`

## `staff_two_factors`

Staff TOTP secrets + backup codes

| Field | Type | Required |
| --- | --- | --- |
| `secret` | string | yes |
| `backupCodes` | string | yes |
| `userId` | objectId | yes |
| `verified` | bool |  |
| `failedVerificationCount` | number |  |

Indexes: `{"secret":1}`, `{"userId":1}`

## `staff_users`

Staff accounts

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | yes |
| `email` | string | yes |
| `emailVerified` | bool | yes |
| `image` | string | null |  |
| `createdAt` | date | yes |
| `updatedAt` | date | yes |
| `role` | string (SUPER_ADMIN, ADMIN, MANAGER, STAFF) |  |
| `status` | string (active, disabled) |  |
| `mustChangePassword` | bool |  |
| `invitedBy` | string | null |  |
| `twoFactorEnabled` | bool |  |

Indexes: `{"email":1}` unique

## `staff_verifications`

Staff verification tokens

| Field | Type | Required |
| --- | --- | --- |
| `identifier` | string | yes |
| `value` | string | yes |
| `expiresAt` | date | yes |
| `createdAt` | date |  |
| `updatedAt` | date |  |

Indexes: `{"identifier":1}`

## `testimonials`

Testimonials

| Field | Type | Required |
| --- | --- | --- |
| `quote` | object |  |
| `quote.en` | string | null |  |
| `quote.bn` | string | null |  |
| `author` | string | yes |
| `role` | object |  |
| `role.en` | string | null |  |
| `role.bn` | string | null |  |
| `company` | string | null |  |
| `avatarUrl` | string | null |  |
| `verified` | bool | null |  |
| `status` | string | null (draft, published) |  |
| `position` | number | null |  |
| `deletedAt` | date | null |  |
| `createdBy` | string | null |  |
| `updatedBy` | string | null |  |
| `createdAt` | date | null |  |
| `updatedAt` | date | null |  |

Indexes: `{"status":1}`, `{"position":1}`, `{"deletedAt":1}`

## `user`

Customers

| Field | Type | Required |
| --- | --- | --- |
| `name` | string | yes |
| `email` | string | yes |
| `emailVerified` | bool | yes |
| `image` | string | null |  |
| `createdAt` | date | yes |
| `updatedAt` | date | yes |
| `phone` | string | null |  |
| `company` | string | null |  |
| `status` | string (active, suspended) |  |

Indexes: `{"email":1}` unique

## `verification`

Customer email / reset tokens

| Field | Type | Required |
| --- | --- | --- |
| `identifier` | string | yes |
| `value` | string | yes |
| `expiresAt` | date | yes |
| `createdAt` | date |  |
| `updatedAt` | date |  |

Indexes: `{"identifier":1}`
