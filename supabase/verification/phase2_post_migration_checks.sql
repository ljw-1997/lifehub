-- Read-only checks to run in Supabase SQL Editor after the Phase 2 migration.

-- 1) Expected public tables and RLS state. Every row must show rls_enabled = true.
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as force_rls_enabled
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'profiles', 'daily_records', 'resource_categories', 'resources',
    'accounts', 'finance_categories', 'transactions', 'knowledge_notes', 'attachments'
  )
order by c.relname;

-- 2) Policies: business tables have SELECT/INSERT/UPDATE/DELETE; profiles has SELECT/INSERT/UPDATE.
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in (
    'profiles', 'daily_records', 'resource_categories', 'resources',
    'accounts', 'finance_categories', 'transactions', 'knowledge_notes', 'attachments'
  )
order by tablename, cmd, policyname;

-- 3) Private bucket configuration. public must be false and size limit 10 MiB.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'lifehub-private';

-- 4) Storage policies for the private bucket.
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname like 'lifehub_private_%'
order by cmd, policyname;


-- 5) Anon must have no table privileges. Authenticated gets only the intended
-- CRUD permissions, while profiles intentionally has no DELETE permission.
select
  t.table_name,
  has_table_privilege('anon', format('public.%I', t.table_name), 'SELECT') as anon_select,
  has_table_privilege('anon', format('public.%I', t.table_name), 'INSERT') as anon_insert,
  has_table_privilege('anon', format('public.%I', t.table_name), 'UPDATE') as anon_update,
  has_table_privilege('anon', format('public.%I', t.table_name), 'DELETE') as anon_delete,
  has_table_privilege('authenticated', format('public.%I', t.table_name), 'SELECT') as authenticated_select,
  has_table_privilege('authenticated', format('public.%I', t.table_name), 'INSERT') as authenticated_insert,
  has_table_privilege('authenticated', format('public.%I', t.table_name), 'UPDATE') as authenticated_update,
  has_table_privilege('authenticated', format('public.%I', t.table_name), 'DELETE') as authenticated_delete,
  has_table_privilege('authenticated', format('public.%I', t.table_name), 'TRUNCATE') as authenticated_truncate
from unnest(array[
  'profiles', 'daily_records', 'resource_categories', 'resources',
  'accounts', 'finance_categories', 'transactions', 'knowledge_notes', 'attachments'
]) as t(table_name)
order by t.table_name;

-- 6) Review every Storage policy, not only LifeHub policies. PostgreSQL combines
-- permissive policies with OR; a pre-existing broad policy can widen access.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;
