-- LifeHub Phase 2: core schema, ownership constraints, RLS, and private file bucket.
-- Apply once to the intended Supabase project after reviewing the preflight notes.
-- This migration is additive and intentionally does not drop application data.

begin;

-- -----------------------------------------------------------------------------
-- Shared updated_at trigger. SECURITY INVOKER is the default; no elevated access.
-- -----------------------------------------------------------------------------
create or replace function public.lifehub_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.lifehub_set_updated_at() from public, anon;

-- -----------------------------------------------------------------------------
-- Profiles: one row per authenticated Supabase user.
-- Profile values are display metadata only, never authorization claims.
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  github_username text,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint profiles_github_username_length check (github_username is null or char_length(github_username) <= 100),
  constraint profiles_display_name_length check (display_name is null or char_length(display_name) <= 120),
  constraint profiles_avatar_url_length check (avatar_url is null or char_length(avatar_url) <= 2048)
);

-- -----------------------------------------------------------------------------
-- Daily records.
-- Multiple entries per day are supported; record_date is not unique.
-- -----------------------------------------------------------------------------
create table if not exists public.daily_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  record_date date not null default ((pg_catalog.now() at time zone 'utc')::date),
  title text not null default '',
  content text not null default '',
  mood text,
  tags text[] not null default '{}'::text[],
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  deleted_at timestamptz,
  constraint daily_records_title_length check (char_length(title) <= 200),
  constraint daily_records_mood_length check (mood is null or char_length(mood) <= 40),
  constraint daily_records_content_size check (pg_catalog.octet_length(content) <= 1048576)
);

-- -----------------------------------------------------------------------------
-- Digital resource categories and resources.
-- Composite foreign keys prevent linking another user's category.
-- -----------------------------------------------------------------------------
create table if not exists public.resource_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  sort_order integer not null default 0,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  deleted_at timestamptz,
  constraint resource_categories_name_length check (char_length(name) between 1 and 80),
  constraint resource_categories_color_format check (color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint resource_categories_id_user_unique unique (id, user_id)
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid,
  title text not null,
  url text,
  description text not null default '',
  tags text[] not null default '{}'::text[],
  is_favorite boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  deleted_at timestamptz,
  constraint resources_title_length check (char_length(title) between 1 and 200),
  constraint resources_url_length check (url is null or char_length(url) <= 2048),
  constraint resources_url_protocol check (url is null or url ~* '^https?://'),
  constraint resources_description_size check (pg_catalog.octet_length(description) <= 524288),
  constraint resources_category_owner_fk
    foreign key (category_id, user_id)
    references public.resource_categories (id, user_id)
    on delete restrict
);

-- -----------------------------------------------------------------------------
-- Basic finance: accounts, income/expense categories, transactions.
-- Amounts are integer minor units (for CNY: fen), never floating point.
-- Composite foreign keys enforce same-user references and category type.
-- -----------------------------------------------------------------------------
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  currency text not null default 'CNY',
  opening_balance_minor bigint not null default 0,
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  deleted_at timestamptz,
  constraint accounts_name_length check (char_length(name) between 1 and 80),
  constraint accounts_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint accounts_opening_balance_safe check (opening_balance_minor between -9007199254740991 and 9007199254740991),
  constraint accounts_id_user_unique unique (id, user_id)
);

create table if not exists public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  transaction_type text not null,
  name text not null,
  icon text,
  color text not null default '#64748b',
  sort_order integer not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  deleted_at timestamptz,
  constraint finance_categories_type_check check (transaction_type in ('income', 'expense')),
  constraint finance_categories_name_length check (char_length(name) between 1 and 80),
  constraint finance_categories_color_format check (color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint finance_categories_id_user_type_unique unique (id, user_id, transaction_type)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid,
  category_id uuid,
  transaction_type text not null,
  amount_minor bigint not null,
  currency text not null default 'CNY',
  occurred_at date not null default ((pg_catalog.now() at time zone 'utc')::date),
  note text not null default '',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  deleted_at timestamptz,
  constraint transactions_type_check check (transaction_type in ('income', 'expense')),
  constraint transactions_amount_positive check (amount_minor > 0 and amount_minor <= 9007199254740991),
  constraint transactions_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint transactions_note_size check (pg_catalog.octet_length(note) <= 65536),
  constraint transactions_account_owner_fk
    foreign key (account_id, user_id)
    references public.accounts (id, user_id)
    on delete restrict,
  constraint transactions_category_owner_type_fk
    foreign key (category_id, user_id, transaction_type)
    references public.finance_categories (id, user_id, transaction_type)
    on delete restrict
);

-- -----------------------------------------------------------------------------
-- Knowledge notes. Tiptap stores structured JSON; content_text is derived by
-- the client for snippets/simple search. Never render this text with v-html.
-- -----------------------------------------------------------------------------
create table if not exists public.knowledge_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  content_json jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  content_text text not null default '',
  tags text[] not null default '{}'::text[],
  is_favorite boolean not null default false,
  is_pinned boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  deleted_at timestamptz,
  constraint knowledge_notes_title_length check (char_length(title) <= 200),
  constraint knowledge_notes_content_doc check (
    pg_catalog.jsonb_typeof(content_json) = 'object'
    and content_json ->> 'type' = 'doc'
  ),
  constraint knowledge_notes_content_size check (pg_catalog.octet_length(content_json::text) <= 2097152),
  constraint knowledge_notes_text_size check (pg_catalog.octet_length(content_text) <= 2097152)
);

-- -----------------------------------------------------------------------------
-- Attachment metadata. Actual objects live in a private Storage bucket.
-- Path convention: <user UUID>/<entity type>/<entity UUID>/<object UUID>.<ext>
-- -----------------------------------------------------------------------------
create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null,
  sha256 text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  deleted_at timestamptz,
  constraint attachments_entity_type_check check (entity_type in ('daily', 'resource', 'transaction', 'knowledge')),
  constraint attachments_file_name_length check (char_length(file_name) between 1 and 255),
  constraint attachments_mime_type_length check (char_length(mime_type) between 1 and 150),
  constraint attachments_size_limit check (size_bytes > 0 and size_bytes <= 10485760),
  constraint attachments_sha256_format check (sha256 is null or sha256 ~ '^[0-9a-fA-F]{64}$'),
  constraint attachments_owner_path check (pg_catalog.split_part(storage_path, '/', 1) = user_id::text)
);

-- -----------------------------------------------------------------------------
-- Indexes for user-scoped access and common list/search operations.
-- -----------------------------------------------------------------------------
create index if not exists daily_records_user_date_idx
  on public.daily_records (user_id, record_date desc)
  where deleted_at is null;
create index if not exists resource_categories_user_sort_idx
  on public.resource_categories (user_id, sort_order, name)
  where deleted_at is null;
create index if not exists resources_user_updated_idx
  on public.resources (user_id, updated_at desc)
  where deleted_at is null;
create index if not exists resource_categories_user_name_active_unique
  on public.resource_categories (user_id, name)
  where deleted_at is null;
create index if not exists resources_tags_gin_idx on public.resources using gin (tags);
create index if not exists accounts_user_sort_idx
  on public.accounts (user_id, sort_order, name)
  where deleted_at is null;
create index if not exists finance_categories_user_type_sort_idx
  on public.finance_categories (user_id, transaction_type, sort_order, name)
  where deleted_at is null;
create index if not exists finance_categories_user_type_name_active_unique
  on public.finance_categories (user_id, transaction_type, name)
  where deleted_at is null;
create index if not exists transactions_user_date_idx
  on public.transactions (user_id, occurred_at desc, created_at desc)
  where deleted_at is null;
create index if not exists knowledge_notes_user_updated_idx
  on public.knowledge_notes (user_id, updated_at desc)
  where deleted_at is null;
create index if not exists knowledge_notes_tags_gin_idx on public.knowledge_notes using gin (tags);
create index if not exists attachments_user_entity_idx
  on public.attachments (user_id, entity_type, entity_id)
  where deleted_at is null;

-- -----------------------------------------------------------------------------
-- updated_at triggers. DROP + CREATE makes this migration safely re-runnable.
-- -----------------------------------------------------------------------------
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'daily_records', 'resource_categories', 'resources',
    'accounts', 'finance_categories', 'transactions', 'knowledge_notes', 'attachments'
  ] loop
    execute format('drop trigger if exists %I on public.%I', table_name || '_set_updated_at', table_name);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.lifehub_set_updated_at()',
      table_name || '_set_updated_at', table_name
    );
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- RLS: every exposed business table is protected by auth.uid() ownership.
-- Soft-deleted rows remain readable by their owner for safe sync/restore workflows.
-- UPDATE has both USING and WITH CHECK, preventing owner reassignment.
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.daily_records enable row level security;
alter table public.resource_categories enable row level security;
alter table public.resources enable row level security;
alter table public.accounts enable row level security;
alter table public.finance_categories enable row level security;
alter table public.transactions enable row level security;
alter table public.knowledge_notes enable row level security;
alter table public.attachments enable row level security;

do $$
declare
  table_name text;
  owner_column text;
begin
  foreach table_name in array array[
    'daily_records', 'resource_categories', 'resources', 'accounts',
    'finance_categories', 'transactions', 'knowledge_notes', 'attachments'
  ] loop
    owner_column := 'user_id';
    execute format('drop policy if exists %I on public.%I', table_name || '_select_own', table_name);
    execute format('drop policy if exists %I on public.%I', table_name || '_insert_own', table_name);
    execute format('drop policy if exists %I on public.%I', table_name || '_update_own', table_name);
    execute format('drop policy if exists %I on public.%I', table_name || '_delete_own', table_name);

    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = %I)',
      table_name || '_select_own', table_name, owner_column
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = %I)',
      table_name || '_insert_own', table_name, owner_column
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)',
      table_name || '_update_own', table_name, owner_column, owner_column
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = %I)',
      table_name || '_delete_own', table_name, owner_column
    );
  end loop;
end;
$$;

-- profiles uses id as its owner column. Profiles are not soft-deleted.
drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Grants and RLS are separate security layers. Existing Supabase projects may
-- grant broad default privileges to anon/authenticated on newly created public
-- tables (sometimes including TRUNCATE/REFERENCES/TRIGGER). Revoke those inherited
-- privileges explicitly before granting only the minimum authenticated operations.
revoke all on table
  public.profiles,
  public.daily_records,
  public.resource_categories,
  public.resources,
  public.accounts,
  public.finance_categories,
  public.transactions,
  public.knowledge_notes,
  public.attachments
  from anon, authenticated, public;

grant usage on schema public to authenticated;
grant execute on function public.lifehub_set_updated_at() to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on
  public.daily_records,
  public.resource_categories,
  public.resources,
  public.accounts,
  public.finance_categories,
  public.transactions,
  public.knowledge_notes,
  public.attachments
  to authenticated;

-- -----------------------------------------------------------------------------
-- Private attachment bucket. Uploads are limited to 10 MiB and a conservative
-- allowlist. Adjust this list deliberately if new file types are required.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lifehub-private',
  'lifehub-private',
  false,
  10485760,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf', 'text/plain', 'text/markdown',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]::text[]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage policies are independent from business-table policies.
drop policy if exists lifehub_private_select_own on storage.objects;
drop policy if exists lifehub_private_insert_own on storage.objects;
drop policy if exists lifehub_private_update_own on storage.objects;
drop policy if exists lifehub_private_delete_own on storage.objects;

create policy lifehub_private_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'lifehub-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy lifehub_private_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'lifehub-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy lifehub_private_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'lifehub-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'lifehub-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy lifehub_private_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'lifehub-private'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
