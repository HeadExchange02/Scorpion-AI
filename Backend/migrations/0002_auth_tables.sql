-- Login tables for the two separate Better Auth instances: customers (website) and staff (admin app).
-- Column names are Better Auth's own camelCase names. Passwords are stored hashed (accounts.password).

create table public.customer_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null,
  image text,
  phone text,
  company text,
  status text check (status in ('active','suspended')),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public.customer_sessions (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references public.customer_users(id) on delete cascade,
  token text not null unique,
  "expiresAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null
);
create index customer_sessions_user on public.customer_sessions ("userId");

create table public.customer_accounts (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references public.customer_users(id) on delete cascade,
  "accountId" text not null,
  "providerId" text not null,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null
);
create index customer_accounts_user on public.customer_accounts ("userId");

create table public.customer_verifications (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index customer_verifications_identifier on public.customer_verifications (identifier);

create table public.customer_rate_limits (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  count integer not null,
  "lastRequest" bigint not null
);

create table public.staff_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null,
  image text,
  "twoFactorEnabled" boolean,
  role text not null check (role in ('SUPER_ADMIN','ADMIN','MANAGER','STAFF')),
  status text check (status in ('active','disabled')),
  "mustChangePassword" boolean,
  "invitedBy" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public.staff_sessions (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references public.staff_users(id) on delete cascade,
  token text not null unique,
  "expiresAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null
);
create index staff_sessions_user on public.staff_sessions ("userId");

create table public.staff_accounts (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references public.staff_users(id) on delete cascade,
  "accountId" text not null,
  "providerId" text not null,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null
);
create index staff_accounts_user on public.staff_accounts ("userId");

create table public.staff_verifications (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index staff_verifications_identifier on public.staff_verifications (identifier);

create table public.staff_rate_limits (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  count integer not null,
  "lastRequest" bigint not null
);

create table public.staff_two_factors (
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references public.staff_users(id) on delete cascade,
  secret text not null,
  "backupCodes" text not null,
  verified boolean,
  "failedVerificationCount" integer,
  "lockedUntil" timestamptz
);
create index staff_two_factors_secret on public.staff_two_factors (secret);
create index staff_two_factors_user on public.staff_two_factors ("userId");
