-- Only the Backend (database owner) may read or write. Supabase also serves the public schema
-- through its own REST API; row level security with no policies plus revoked grants means
-- its browser keys (roles anon and authenticated) can see and change nothing.
-- A later migration that adds a table must do the same for it (npm test checks this).

do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon, authenticated;
    alter default privileges in schema public revoke all on tables from anon, authenticated;
  end if;
end $$;
