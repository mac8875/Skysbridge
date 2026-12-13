-- LOCAL TEST STUB ONLY. A minimal, isolated copy of the Supabase pieces the candle
-- migration depends on (auth helpers, client roles, stars, memorials, family tables
-- including the production columns family_relationship / family_custom_greeting).
-- Never run against production. All data used with it is synthetic.
create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
create table auth.users (id uuid primary key, email text, is_anonymous boolean not null default false);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(coalesce(current_setting('request.jwt.claim.sub', true),
                         (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant execute on function auth.uid() to anon, authenticated;
grant execute on function auth.jwt() to anon, authenticated;

create table public.profiles (id uuid primary key references auth.users(id) on delete cascade,
  display_name text, is_admin boolean not null default false, private_greeting text);
create table public.stars (id uuid primary key default gen_random_uuid(), slug text not null unique,
  child_name text not null, created_by uuid references auth.users(id) on delete set null,
  is_public boolean not null default false);
create table public.memorials (id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade, child_name text not null,
  archived boolean not null default false, rejection_reason text,
  approved boolean not null default false, public_requested boolean not null default false,
  hidden_from_wall boolean not null default false);
create table public.memorial_family_invites (id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null default 'Skysbridge member', invited_email text not null,
  family_relationship text, family_custom_greeting text,
  created_at timestamptz not null default now(), unique (owner_user_id, invited_email));
create table public.memorial_family_members (id uuid primary key default gen_random_uuid(),
  invite_id uuid not null unique references public.memorial_family_invites(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  member_user_id uuid not null references auth.users(id) on delete cascade,
  accepted_at timestamptz not null default now(),
  check (owner_user_id <> member_user_id), unique (owner_user_id, member_user_id));
alter table public.stars enable row level security;
alter table public.memorials enable row level security;
alter table public.memorial_family_invites enable row level security;
alter table public.memorial_family_members enable row level security;
alter table public.profiles enable row level security;
