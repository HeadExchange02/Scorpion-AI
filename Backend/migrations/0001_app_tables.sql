-- Scorpion AI: application tables (Supabase Postgres).
-- Bilingual text is jsonb {"en","bn"}; money is jsonb {"amount" (minor units), "currency"}.

create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null default 'site' unique,
  brand_name text not null default 'Scorpion AI',
  tagline jsonb not null default '{"en":"","bn":""}',
  contact_email text not null default '',
  contact_phone text not null default '',
  whatsapp_number text not null default '',
  booking_url text not null default '',
  location jsonb not null default '{"en":"","bn":""}',
  socials jsonb not null default '[]',
  seo jsonb not null default '{"title":{"en":"","bn":""},"description":{"en":"","bn":""}}',
  footer_note jsonb not null default '{"en":"","bn":""}',
  pricing_note jsonb not null default '{"en":"","bn":""}',
  announcement jsonb not null default '{"en":"","bn":""}',
  announcement_enabled boolean not null default false,
  accent_color text not null default '#7c5cff',
  binance_uid text not null default '',
  binance_name text not null default '',
  binance_qr_url text not null default '',
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  title jsonb not null default '{"en":"","bn":""}',
  intro jsonb not null default '{"en":"","bn":""}',
  body jsonb not null default '{"en":"","bn":""}',
  seo jsonb not null default '{"title":{"en":"","bn":""},"description":{"en":"","bn":""}}',
  sections jsonb not null default '[]' check (jsonb_typeof(sections) = 'array'),
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.content_versions (
  id uuid primary key default gen_random_uuid(),
  entity text not null,
  entity_id uuid not null,
  label text not null default '',
  snapshot jsonb not null,
  created_by text,
  created_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  kind text not null default 'image' check (kind in ('image','video','file')),
  alt jsonb not null default '{"en":"","bn":""}',
  width integer,
  height integer,
  bytes integer,
  provider text not null default 'url',
  provider_id text,
  created_by text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  title jsonb not null default '{"en":"","bn":""}',
  summary jsonb not null default '{"en":"","bn":""}',
  body jsonb not null default '{"en":"","bn":""}',
  features jsonb not null default '{"en":[],"bn":[]}',
  starting_price jsonb not null default '{"amount":0,"currency":"BDT"}' check ((starting_price->>'amount')::numeric >= 0),
  icon text not null default '',
  image_url text not null default '',
  seo jsonb not null default '{"title":{"en":"","bn":""},"description":{"en":"","bn":""}}',
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pricing_plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  name jsonb not null default '{"en":"","bn":""}',
  description jsonb not null default '{"en":"","bn":""}',
  price jsonb not null default '{"amount":0,"currency":"BDT"}' check ((price->>'amount')::numeric >= 0),
  "interval" text not null default 'month' check ("interval" in ('one_time','month','year','custom')),
  features jsonb not null default '{"en":[],"bn":[]}',
  highlighted boolean not null default false,
  cta_label jsonb not null default '{"en":"","bn":""}',
  cta_href text not null default '/contact',
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  title jsonb not null default '{"en":"","bn":""}',
  summary jsonb not null default '{"en":"","bn":""}',
  body jsonb not null default '{"en":"","bn":""}',
  kind text not null default 'demo' check (kind in ('client','internal','demo')),
  client_name text not null default '',
  tags text[] not null default '{}',
  image_url text not null default '',
  project_url text not null default '',
  featured boolean not null default false,
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.case_studies (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  title jsonb not null default '{"en":"","bn":""}',
  client_name text not null default '',
  challenge jsonb not null default '{"en":"","bn":""}',
  solution jsonb not null default '{"en":"","bn":""}',
  results jsonb not null default '{"en":[],"bn":[]}',
  image_url text not null default '',
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  quote jsonb not null default '{"en":"","bn":""}',
  author text not null,
  role jsonb not null default '{"en":"","bn":""}',
  company text not null default '',
  avatar_url text not null default '',
  verified boolean not null default false,
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  question jsonb not null default '{"en":"","bn":""}',
  answer jsonb not null default '{"en":"","bn":""}',
  category text not null default 'general',
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  title jsonb not null default '{"en":"","bn":""}',
  excerpt jsonb not null default '{"en":"","bn":""}',
  body jsonb not null default '{"en":"","bn":""}',
  cover_url text not null default '',
  tags text[] not null default '{}',
  author_name text not null default 'Scorpion AI',
  published_at timestamptz,
  seo jsonb not null default '{"title":{"en":"","bn":""},"description":{"en":"","bn":""}}',
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'draft' check (status in ('draft','published')),
  position integer not null default 0,
  name text not null,
  tagline jsonb not null default '{"en":"","bn":""}',
  description jsonb not null default '{"en":"","bn":""}',
  capabilities jsonb not null default '{"en":[],"bn":[]}',
  use_cases jsonb not null default '{"en":[],"bn":[]}',
  category text not null default 'general',
  icon text not null default '',
  image_url text not null default '',
  price jsonb not null default '{"amount":0,"currency":"BDT"}' check ((price->>'amount')::numeric >= 0),
  price_usdt integer not null default 0 check (price_usdt >= 0),
  billing text not null default 'month' check (billing in ('one_time','month','year','custom')),
  availability text not null default 'coming_soon' check (availability in ('available','coming_soon','retired')),
  run_mode text not null default 'sync' check (run_mode in ('sync','async')),
  n8n jsonb not null default '{"webhookPath":"","method":"POST","timeoutMs":30000}',
  input_schema jsonb not null default '{"type":"object","properties":{},"additionalProperties":false}',
  seo jsonb not null default '{"title":{"en":"","bn":""},"description":{"en":"","bn":""}}',
  deleted_at timestamptz,
  created_by text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- user_id is text because admin test runs are stored as "staff:<id>".
create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  agent_id uuid not null references public.agents(id),
  agent_slug text not null,
  source text not null default 'web' check (source in ('web','mcp','api','admin_test')),
  status text not null default 'running' check (status in ('queued','running','succeeded','failed','denied')),
  input jsonb,
  output jsonb,
  error text,
  http_status integer,
  duration_ms integer,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  agent_id uuid not null references public.agents(id),
  amount jsonb not null default '{"amount":0,"currency":"BDT"}' check ((amount->>'amount')::numeric >= 0),
  method text not null default 'manual' check (method in ('manual','bkash','binance_uid','nagad','bank','card','sslcommerz','stripe','other')),
  reference text not null default '',
  status text not null default 'paid' check (status in ('pending','paid','refunded','cancelled','failed')),
  period_days integer,
  note text not null default '',
  recorded_by text,
  gateway jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  agent_id uuid not null references public.agents(id),
  status text not null default 'active' check (status in ('active','locked','revoked')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  source text not null default 'admin' check (source in ('purchase','admin','trial')),
  order_id uuid references public.orders(id),
  locked_reason text not null default '',
  granted_by text,
  note text not null default '',
  expiry_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, agent_id)
);

create table public.entitlement_events (
  id uuid primary key default gen_random_uuid(),
  entitlement_id uuid not null references public.entitlements(id),
  user_id text not null,
  agent_id uuid not null references public.agents(id),
  action text not null check (action in ('grant','lock','unlock','set_expiry','revoke','expire')),
  before jsonb,
  after jsonb,
  reason text not null default '',
  actor_id text,
  actor_email text,
  created_at timestamptz not null default now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 120),
  email text not null check (char_length(email) <= 200),
  phone text not null default '',
  company text not null default '',
  service text not null default '',
  agent_slug text not null default '',
  budget text not null default '',
  message text not null check (char_length(message) <= 4000),
  locale text not null default 'en' check (locale in ('en','bn')),
  source text not null default 'contact',
  status text not null default 'NEW' check (status in ('NEW','CONTACTED','QUALIFIED','PROPOSAL','NEGOTIATION','WON','LOST')),
  notes text not null default '',
  owner_id text,
  consent boolean not null default false,
  consent_at timestamptz,
  ip_hash text,
  user_agent text not null default '',
  notification_status text not null default 'pending' check (notification_status in ('pending','sent','failed','not_configured')),
  notification_detail text not null default '',
  is_test boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  type text not null check (type in ('status','note','system')),
  note text not null default '',
  staff_id text,
  staff_email text,
  created_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete cascade,
  user_id text,
  kind text not null,
  granted boolean not null default true,
  policy_version text not null default '2026-12',
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null default 'staff' check (actor_type in ('staff','customer','system','public')),
  actor_id text,
  actor_email text,
  action text not null,
  entity text not null,
  entity_id text,
  summary text not null default '' check (char_length(summary) <= 400),
  ip_hash text,
  created_at timestamptz not null default now()
);

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null check (owner_type in ('customer','staff')),
  owner_id text not null,
  name text not null check (char_length(name) <= 80),
  prefix text not null,
  key_hash text not null unique,
  scopes text[] not null default '{agents:run}',
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A slug is unique among items that are not archived.
create unique index pages_slug_live on public.pages (slug) where deleted_at is null;
create unique index services_slug_live on public.services (slug) where deleted_at is null;
create unique index pricing_plans_slug_live on public.pricing_plans (slug) where deleted_at is null;
create unique index portfolio_items_slug_live on public.portfolio_items (slug) where deleted_at is null;
create unique index case_studies_slug_live on public.case_studies (slug) where deleted_at is null;
create unique index posts_slug_live on public.posts (slug) where deleted_at is null;
create unique index agents_slug_live on public.agents (slug) where deleted_at is null;
create unique index orders_gateway_payment on public.orders ((gateway->>'paymentId')) where gateway->>'paymentId' is not null;

create index content_versions_entity on public.content_versions (entity_id, created_at desc);
create index agent_runs_user on public.agent_runs (user_id, created_at desc);
create index agent_runs_agent on public.agent_runs (agent_id, created_at desc);
create index orders_user on public.orders (user_id, created_at desc);
create index orders_agent on public.orders (agent_id);
create index entitlements_agent on public.entitlements (agent_id);
create index entitlements_order on public.entitlements (order_id);
create index entitlements_expiry on public.entitlements (expires_at) where status = 'active';
create index entitlement_events_entitlement on public.entitlement_events (entitlement_id, created_at desc);
create index entitlement_events_agent on public.entitlement_events (agent_id);
create index leads_created on public.leads (created_at desc);
create index leads_status on public.leads (status);
create index lead_activities_lead on public.lead_activities (lead_id, created_at desc);
create index consents_lead on public.consents (lead_id);
create index audit_logs_created on public.audit_logs (created_at desc);
create index audit_logs_action on public.audit_logs (action);
create index api_keys_owner on public.api_keys (owner_id);
