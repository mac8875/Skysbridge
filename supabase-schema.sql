-- Sky's Bridge — complete Supabase platform foundation
-- Safe to run as a Supabase migration.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  avatar_url text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(coalesce(new.raw_user_meta_data ->> 'display_name', ''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Backfill profiles for accounts that already exist.
insert into public.profiles (id, display_name)
select u.id, nullif(coalesce(u.raw_user_meta_data ->> 'display_name', ''), '')
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Public stars / approved memorial pages
-- ---------------------------------------------------------------------------
create table if not exists public.stars (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  child_name text not null check (char_length(child_name) between 1 and 80),
  subtitle text check (subtitle is null or char_length(subtitle) <= 160),
  story text check (story is null or char_length(story) <= 5000),
  loved_by text check (loved_by is null or char_length(loved_by) <= 160),
  birth_date date,
  passing_date date,
  photo_url text,
  is_featured boolean not null default false,
  is_public boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sky is the permanent first star. The static page can continue to show him,
-- while this record prepares future dynamic loading.
insert into public.stars (
  slug, child_name, subtitle, story, loved_by, is_featured, is_public
)
values (
  'sky',
  'Sky',
  'Forever our son. Forever our light.',
  'Sky lived only a short time, but he changed our lives forever. His life taught us that love is not measured in years, but in the depth of the bond we share. After losing him, we discovered how lonely grief can become. Many parents carry their pain in silence, believing they are alone. Sky''s Bridge was created in his memory—to build bridges between families who understand this journey, to ensure that every child is remembered, and that no parent has to grieve alone. Sky is the first star on our Wall of Stars. His light became the beginning of thousands of others.',
  'Mum & Dad',
  true,
  true
)
on conflict (slug) do update set
  child_name = excluded.child_name,
  subtitle = excluded.subtitle,
  story = excluded.story,
  loved_by = excluded.loved_by,
  is_featured = true,
  is_public = true,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- Private memorial submissions awaiting review
-- ---------------------------------------------------------------------------
create table if not exists public.memorials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  child_name text not null check (char_length(child_name) between 1 and 80),
  remembrance text not null default '' check (char_length(remembrance) <= 5000),
  birth_date date,
  passing_date date,
  public_requested boolean not null default false,
  approved boolean not null default false,
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Memories left for a star
-- ---------------------------------------------------------------------------
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  star_slug text not null default 'sky' references public.stars(slug) on update cascade on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 80),
  message text not null check (char_length(message) between 1 and 800),
  approved boolean not null default false,
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Protected support groups
-- ---------------------------------------------------------------------------
create table if not exists public.support_groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.support_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'blocked')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.group_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.support_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Initial protected rooms; content remains inaccessible until membership approval.
insert into public.support_groups (slug, name, description)
values
  ('newly-bereaved', 'Newly Bereaved', 'A protected room for parents and families in the first stage of grief.'),
  ('fathers-space', 'Fathers’ Space', 'A protected room for fathers to speak openly and support one another.'),
  ('remembering-together', 'Grieving Together', 'A space for parents and other family members to share their feelings, experiences and the challenges of living with grief.')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Updated-at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'profiles_set_updated_at') then
    create trigger profiles_set_updated_at before update on public.profiles
    for each row execute procedure public.set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'stars_set_updated_at') then
    create trigger stars_set_updated_at before update on public.stars
    for each row execute procedure public.set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'memorials_set_updated_at') then
    create trigger memorials_set_updated_at before update on public.memorials
    for each row execute procedure public.set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'memories_set_updated_at') then
    create trigger memories_set_updated_at before update on public.memories
    for each row execute procedure public.set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'group_posts_set_updated_at') then
    create trigger group_posts_set_updated_at before update on public.group_posts
    for each row execute procedure public.set_updated_at();
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.stars enable row level security;
alter table public.memorials enable row level security;
alter table public.memories enable row level security;
alter table public.support_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_posts enable row level security;

-- Profiles
drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid() and is_admin = false);

-- Stars
drop policy if exists "Anyone can read public stars" on public.stars;
create policy "Anyone can read public stars"
on public.stars for select to anon, authenticated
using (is_public = true);

drop policy if exists "Admins manage stars" on public.stars;
create policy "Admins manage stars"
on public.stars for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Memorial submissions
drop policy if exists "Members can create their own memorials" on public.memorials;
create policy "Members can create their own memorials"
on public.memorials for insert to authenticated
with check (auth.uid() = user_id and approved = false);

drop policy if exists "Members can read their own memorials" on public.memorials;
create policy "Members can read their own memorials"
on public.memorials for select to authenticated
using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Anyone can read approved memorials" on public.memorials;
drop policy if exists "Guests can see anonymous active star shapes" on public.memorials;
create policy "Guests can see active wall stars with names"
on public.memorials for select to anon
using (
  archived = false
  and rejection_reason is null
  and (public_requested = false or (public_requested = true and approved = true))
);

drop policy if exists "Members can read approved memorial details" on public.memorials;
create policy "Members can read approved memorial details"
on public.memorials for select to authenticated
using ((auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and approved = true and public_requested = true and archived = false);

drop policy if exists "Members can update their own unapproved memorials" on public.memorials;
create policy "Members can update their own unapproved memorials"
on public.memorials for update to authenticated
using ((auth.uid() = user_id and approved = false) or public.is_admin())
with check ((auth.uid() = user_id and approved = false) or public.is_admin());

drop policy if exists "Members can delete their own unapproved memorials" on public.memorials;
create policy "Members can delete their own unapproved memorials"
on public.memorials for delete to authenticated
using ((auth.uid() = user_id and approved = false) or public.is_admin());

-- Memories
drop policy if exists "Members can submit memories" on public.memories;
create policy "Members can submit memories"
on public.memories for insert to authenticated
with check (auth.uid() = user_id and approved = false);

drop policy if exists "Members can read their own memories" on public.memories;
create policy "Members can read their own memories"
on public.memories for select to authenticated
using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Anyone can read approved memories" on public.memories;
create policy "Anyone can read approved memories"
on public.memories for select to anon, authenticated
using (approved = true);

drop policy if exists "Members can update their own unapproved memories" on public.memories;
create policy "Members can update their own unapproved memories"
on public.memories for update to authenticated
using ((auth.uid() = user_id and approved = false) or public.is_admin())
with check ((auth.uid() = user_id and approved = false) or public.is_admin());

drop policy if exists "Members can delete their own unapproved memories" on public.memories;
create policy "Members can delete their own unapproved memories"
on public.memories for delete to authenticated
using ((auth.uid() = user_id and approved = false) or public.is_admin());

-- Groups
drop policy if exists "Authenticated users can list active groups" on public.support_groups;
create policy "Authenticated users can list active groups"
on public.support_groups for select to authenticated
using (is_active = true or public.is_admin());

drop policy if exists "Admins manage groups" on public.support_groups;
create policy "Admins manage groups"
on public.support_groups for all to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Users can request group membership" on public.group_members;
create policy "Users can request group membership"
on public.group_members for insert to authenticated
with check (user_id = auth.uid() and role = 'member' and status = 'pending');

drop policy if exists "Users can read own membership" on public.group_members;
create policy "Users can read own membership"
on public.group_members for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Admins manage memberships" on public.group_members;
create policy "Admins manage memberships"
on public.group_members for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Users can leave groups" on public.group_members;
create policy "Users can leave groups"
on public.group_members for delete to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Approved members can read group posts" on public.group_posts;
create policy "Approved members can read group posts"
on public.group_posts for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.group_members gm
    where gm.group_id = group_posts.group_id
      and gm.user_id = auth.uid()
      and gm.status = 'approved'
  )
);

drop policy if exists "Approved members can create group posts" on public.group_posts;
create policy "Approved members can create group posts"
on public.group_posts for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.group_members gm
    where gm.group_id = group_posts.group_id
      and gm.user_id = auth.uid()
      and gm.status = 'approved'
  )
);

drop policy if exists "Authors can update own visible posts" on public.group_posts;
create policy "Authors can update own visible posts"
on public.group_posts for update to authenticated
using ((user_id = auth.uid() and is_hidden = false) or public.is_admin())
with check ((user_id = auth.uid()) or public.is_admin());

drop policy if exists "Authors can delete own posts" on public.group_posts;
create policy "Authors can delete own posts"
on public.group_posts for delete to authenticated
using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists stars_public_idx
on public.stars (is_public, is_featured desc, created_at asc);

create index if not exists memorials_public_idx
on public.memorials (approved, public_requested, created_at desc);

create index if not exists memorials_user_idx
on public.memorials (user_id, created_at desc);

create index if not exists memories_star_idx
on public.memories (star_slug, approved, created_at desc);

create index if not exists memories_user_idx
on public.memories (user_id, created_at desc);

create index if not exists group_members_user_idx
on public.group_members (user_id, status);

create index if not exists group_posts_group_idx
on public.group_posts (group_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Grants (RLS still controls access)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.stars to anon, authenticated;
revoke select on public.memorials from anon;
grant select (id, child_name, star_style, public_requested, approved) on public.memorials to anon;
grant select on public.memorials to authenticated;
grant select on public.memories to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.memorials to authenticated;
grant select, insert, update, delete on public.memories to authenticated;
grant select, insert, update, delete on public.support_groups to authenticated;
grant select, insert, update, delete on public.group_members to authenticated;
grant select, insert, update, delete on public.group_posts to authenticated;
grant select, insert, update, delete on public.stars to authenticated;

-- ---------------------------------------------------------------------------
-- v11 protected community additions
-- ---------------------------------------------------------------------------
alter table public.group_posts
  add column if not exists author_name text not null default 'Community member'
  check (char_length(author_name) between 1 and 80);

create index if not exists group_posts_group_created_idx
  on public.group_posts (group_id, created_at desc);
create index if not exists group_members_user_status_idx
  on public.group_members (user_id, status);


-- Sky's Bridge v12 admin review centre
-- Adds reviewed timestamps and permits admins to read all profiles for request attribution.

alter table public.group_members add column if not exists reviewed_at timestamptz;
alter table public.group_members add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table public.memorials add column if not exists reviewed_at timestamptz;
alter table public.memorials add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table public.memories add column if not exists reviewed_at timestamptz;
alter table public.memories add column if not exists reviewed_by uuid references auth.users(id) on delete set null;

drop policy if exists "Admins can read all profiles" on public.profiles;
create policy "Admins can read all profiles" on public.profiles for select to authenticated using (public.is_admin());

create index if not exists group_members_pending_admin_idx on public.group_members(status,joined_at);
create index if not exists memorials_pending_admin_idx on public.memorials(approved,rejection_reason,created_at);
create index if not exists memories_pending_admin_idx on public.memories(approved,rejection_reason,created_at);

-- ---------------------------------------------------------------------------
-- Sky's Bridge v15 reliable admin moderation
-- ---------------------------------------------------------------------------
-- Sky's Bridge v15: reliable admin moderation
-- Run this migration once in Supabase SQL Editor.
-- It provides a SECURITY DEFINER RPC so approved administrators can moderate
-- requests without requiring a Netlify service-role environment variable.

alter table public.group_members add column if not exists reviewed_at timestamptz;
alter table public.group_members add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table public.memorials add column if not exists reviewed_at timestamptz;
alter table public.memorials add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
alter table public.memories add column if not exists reviewed_at timestamptz;
alter table public.memories add column if not exists reviewed_by uuid references auth.users(id) on delete set null;

create or replace function public.review_community_request(
  p_request_type text,
  p_request_id text,
  p_decision text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_admin_id uuid := auth.uid();
  v_group_id uuid;
  v_user_id uuid;
  v_rows integer := 0;
  v_reason text;
begin
  if v_admin_id is null then
    raise exception 'You must be logged in.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = v_admin_id and is_admin = true
  ) then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;

  if p_decision not in ('approve', 'decline') then
    raise exception 'Invalid moderation decision.';
  end if;

  v_reason := case
    when p_decision = 'decline' then left(coalesce(nullif(trim(p_reason), ''), 'Not approved at this time.'), 500)
    else null
  end;

  if p_request_type = 'membership' then
    begin
      v_group_id := split_part(p_request_id, ':', 1)::uuid;
      v_user_id := split_part(p_request_id, ':', 2)::uuid;
    exception when others then
      raise exception 'Invalid membership request identifier.';
    end;

    update public.group_members
       set status = case when p_decision = 'approve' then 'approved' else 'blocked' end,
           reviewed_at = now(),
           reviewed_by = v_admin_id
     where group_id = v_group_id
       and user_id = v_user_id
       and status = 'pending';
    get diagnostics v_rows = row_count;

  elsif p_request_type = 'memorial' then
    update public.memorials
       set approved = (p_decision = 'approve'),
           rejection_reason = v_reason,
           reviewed_at = now(),
           reviewed_by = v_admin_id,
           updated_at = now()
     where id = p_request_id::uuid
       and approved = false
       and rejection_reason is null;
    get diagnostics v_rows = row_count;

  elsif p_request_type = 'memory' then
    update public.memories
       set approved = (p_decision = 'approve'),
           rejection_reason = v_reason,
           reviewed_at = now(),
           reviewed_by = v_admin_id,
           updated_at = now()
     where id = p_request_id::uuid
       and approved = false
       and rejection_reason is null;
    get diagnostics v_rows = row_count;

  else
    raise exception 'Unknown request type.';
  end if;

  if v_rows = 0 then
    raise exception 'This request was already reviewed or no longer exists.';
  end if;

  return jsonb_build_object(
    'ok', true,
    'requestType', p_request_type,
    'requestId', p_request_id,
    'decision', p_decision,
    'reviewedBy', v_admin_id,
    'reviewedAt', now()
  );
end;
$$;

revoke all on function public.review_community_request(text, text, text, text) from public;
grant execute on function public.review_community_request(text, text, text, text) to authenticated;

create index if not exists group_members_pending_admin_idx on public.group_members(status, joined_at);
create index if not exists memorials_pending_admin_idx on public.memorials(approved, rejection_reason, created_at);
create index if not exists memories_pending_admin_idx on public.memories(approved, rejection_reason, created_at);


-- Let each signed-in parent switch their own star between private and public.
-- Public requests always return to moderation; switching private takes effect immediately.
create or replace function public.set_memorial_visibility(p_memorial_id uuid, p_public boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  changed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Sign in is required to update this star';
  end if;

  update public.memorials
  set public_requested = p_public,
      approved = case when p_public then false else approved end,
      rejection_reason = case when p_public then null else rejection_reason end,
      updated_at = now()
  where id = p_memorial_id
    and user_id = auth.uid()
    and archived = false
    and rejection_reason is null
  returning true into changed;

  if not coalesce(changed, false) then
    raise exception 'Star not found or not available to this account';
  end if;

  return true;
end;
$$;

revoke all on function public.set_memorial_visibility(uuid, boolean) from public;
revoke all on function public.set_memorial_visibility(uuid, boolean) from anon;
grant execute on function public.set_memorial_visibility(uuid, boolean) to authenticated;
notify pgrst, 'reload schema';


-- Allow a member to invite family accounts to read their memorials and private photos.
create table if not exists public.memorial_family_invites (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null default 'Skysbridge member'
    check (char_length(owner_name) between 1 and 80),
  invited_email text not null
    check (
      char_length(invited_email) between 5 and 254
      and invited_email = lower(btrim(invited_email))
      and invited_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    ),
  created_at timestamptz not null default now(),
  constraint memorial_family_invites_owner_email_key unique (owner_user_id, invited_email)
);

create table if not exists public.memorial_family_members (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null unique
    references public.memorial_family_invites(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  member_user_id uuid not null references auth.users(id) on delete cascade,
  accepted_at timestamptz not null default now(),
  constraint memorial_family_members_not_self check (owner_user_id <> member_user_id),
  constraint memorial_family_members_owner_member_key unique (owner_user_id, member_user_id)
);

create index if not exists memorial_family_invites_owner_created_idx
  on public.memorial_family_invites (owner_user_id, created_at desc);
create index if not exists memorial_family_invites_email_idx
  on public.memorial_family_invites (invited_email);
create index if not exists memorial_family_members_member_idx
  on public.memorial_family_members (member_user_id);

alter table public.memorial_family_invites enable row level security;
alter table public.memorial_family_members enable row level security;

revoke all on public.memorial_family_invites from anon, authenticated, public;
revoke all on public.memorial_family_members from anon, authenticated, public;
grant select, insert, delete on public.memorial_family_invites to authenticated;
grant select, insert on public.memorial_family_members to authenticated;

drop policy if exists "Family invites visible to owner or invited account" on public.memorial_family_invites;
create policy "Family invites visible to owner or invited account"
on public.memorial_family_invites
for select to authenticated
using (
  owner_user_id = (select auth.uid())
  or invited_email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
);

drop policy if exists "Members can invite family accounts" on public.memorial_family_invites;
create policy "Members can invite family accounts"
on public.memorial_family_invites
for insert to authenticated
with check (
  owner_user_id = (select auth.uid())
  and invited_email <> lower(coalesce((select auth.jwt() ->> 'email'), ''))
  and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
);

drop policy if exists "Members can revoke their family invites" on public.memorial_family_invites;
create policy "Members can revoke their family invites"
on public.memorial_family_invites
for delete to authenticated
using (owner_user_id = (select auth.uid()));

drop policy if exists "Family accounts can read their accepted memberships" on public.memorial_family_members;
create policy "Family accounts can read their accepted memberships"
on public.memorial_family_members
for select to authenticated
using (
  member_user_id = (select auth.uid())
  or owner_user_id = (select auth.uid())
);

drop policy if exists "Invited accounts can accept family access" on public.memorial_family_members;
create policy "Invited accounts can accept family access"
on public.memorial_family_members
for insert to authenticated
with check (
  member_user_id = (select auth.uid())
  and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (
    select 1
    from public.memorial_family_invites i
    where i.id = memorial_family_members.invite_id
      and i.owner_user_id = memorial_family_members.owner_user_id
      and i.invited_email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  )
);

drop policy if exists "Family members can read shared memorial details" on public.memorials;
create policy "Family members can read shared memorial details"
on public.memorials
for select to authenticated
using (
  (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (
    select 1
    from public.memorial_family_members fm
    where fm.owner_user_id = memorials.user_id
      and fm.member_user_id = (select auth.uid())
  )
);

drop policy if exists "Family members can read shared memorial photos" on storage.objects;
create policy "Family members can read shared memorial photos"
on storage.objects
for select to authenticated
using (
  bucket_id = 'memorial-photos'
  and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (
    select 1
    from public.memorials m
    join public.memorial_family_members fm
      on fm.owner_user_id = m.user_id
    where m.photo_path = objects.name
      and fm.member_user_id = (select auth.uid())
      and m.archived = false
  )
);

-- Let a signed-in visitor request family access directly from a private star.
create table if not exists public.memorial_family_requests (
  id uuid primary key default gen_random_uuid(),
  memorial_id uuid not null references public.memorials(id) on delete cascade,
  requester_user_id uuid not null references auth.users(id) on delete cascade,
  requester_email text not null check (
    char_length(requester_email) between 5 and 254
    and requester_email = lower(btrim(requester_email))
    and requester_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  requester_name text not null check (char_length(requester_name) between 1 and 80),
  created_at timestamptz not null default now(),
  constraint memorial_family_requests_once_per_star unique (memorial_id, requester_user_id)
);

create index if not exists memorial_family_requests_requester_idx
  on public.memorial_family_requests (requester_user_id, created_at desc);
create index if not exists memorial_family_requests_memorial_idx
  on public.memorial_family_requests (memorial_id, created_at desc);

alter table public.memorial_family_requests enable row level security;
revoke all on public.memorial_family_requests from anon, authenticated, public;
grant select, insert, delete on public.memorial_family_requests to authenticated;

create policy memorial_family_requests_read_own_or_star_owner
on public.memorial_family_requests for select to authenticated
using (
  requester_user_id = auth.uid()
  or exists (
    select 1 from public.memorials m
    where m.id = memorial_id and m.user_id = auth.uid()
  )
);

create policy memorial_family_requests_create_for_private_star
on public.memorial_family_requests for insert to authenticated
with check (
  requester_user_id = auth.uid()
  and requester_email = lower(coalesce(auth.jwt() ->> 'email', ''))
  and exists (
    select 1 from public.memorials m
    where m.id = memorial_id
      and m.user_id <> auth.uid()
      and m.archived = false
      and m.rejection_reason is null
  )
);

create policy memorial_family_requests_delete_own_or_star_owner
on public.memorial_family_requests for delete to authenticated
using (
  requester_user_id = auth.uid()
  or exists (
    select 1 from public.memorials m
    where m.id = memorial_id and m.user_id = auth.uid()
  )
);


-- Keep memory-photo access aligned with the visibility of the star they belong to.
-- Private star photos are limited to the star owner, accepted family, and the photo uploader.
drop policy if exists "Memory photos readable when permitted" on storage.objects;

create policy "Public approved memory photos are readable"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'memory-photos'
  and exists (
    select 1
    from public.memories m
    join public.stars s on s.slug = m.star_slug
    where m.photo_path = objects.name
      and m.approved = true
      and m.archived = false
      and s.is_public = true
  )
);

create policy "Owners and accepted family can read private memory photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'memory-photos'
  and (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and (
    split_part(name, '/', 1) = auth.uid()::text
    or exists (
      select 1
      from public.memories m
      join public.stars s on s.slug = m.star_slug
      where m.photo_path = objects.name
        and m.archived = false
        and (
          s.created_by = auth.uid()
          or exists (
            select 1
            from public.memorial_family_members fm
            where fm.owner_user_id = s.created_by
              and fm.member_user_id = auth.uid()
              and fm.accepted_at is not null
          )
        )
    )
  )
);

drop policy if exists "Members can read public stars" on public.stars;
create policy "Guests can read public stars"
on public.stars for select to anon
using (is_public = true);
create policy "Members can read public stars"
on public.stars for select to authenticated
using (
  is_public = true
  and (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
);
create policy "Owners and accepted family can read private stars"
on public.stars for select to authenticated
using (
  (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and (
    created_by = auth.uid()
    or exists (
      select 1
      from public.memorial_family_members fm
      where fm.owner_user_id = stars.created_by
        and fm.member_user_id = auth.uid()
        and fm.accepted_at is not null
    )
  )
);

create policy "Family members can read shared memories"
on public.memories for select to authenticated
using (
  (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and archived = false
  and exists (
    select 1
    from public.stars s
    join public.memorial_family_members fm on fm.owner_user_id = s.created_by
    where s.slug = memories.star_slug
      and fm.member_user_id = auth.uid()
      and fm.accepted_at is not null
  )
);

drop policy if exists "Memorial photos readable when permitted" on storage.objects;
create policy "Memorial photos readable when permitted"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'memorial-photos'
  and (
    exists (
      select 1
      from public.memorials m
      where m.photo_path = objects.name
        and m.approved = true
        and m.public_requested = true
        and m.archived = false
        and m.rejection_reason is null
    )
    or (
      (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
      and split_part(name, '/', 1) = auth.uid()::text
    )
    or (
      (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
      and exists (
        select 1
        from public.memorials m
        join public.memorial_family_members fm on fm.owner_user_id = m.user_id
        where m.photo_path = objects.name
          and m.archived = false
          and fm.member_user_id = auth.uid()
          and fm.accepted_at is not null
      )
    )
  )
);


-- Remove uploader-only access to photos attached to private stars.
-- The private-star audience is exactly the star owner and accepted family.
drop policy if exists "Owners and accepted family can read private memory photos" on storage.objects;
create policy "Owners and accepted family can read private memory photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'memory-photos'
  and (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (
    select 1
    from public.memories m
    join public.stars s on s.slug = m.star_slug
    where m.photo_path = objects.name
      and m.archived = false
      and (
        s.created_by = auth.uid()
        or exists (
          select 1
          from public.memorial_family_members fm
          where fm.owner_user_id = s.created_by
            and fm.member_user_id = auth.uid()
            and fm.accepted_at is not null
        )
      )
  )
);


-- Let star owners read memories and attached photos on their own stars, including pending entries.
create policy "Owners can read memories for their stars"
on public.memories for select to authenticated
using (
  (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (
    select 1
    from public.stars s
    where s.slug = memories.star_slug
      and s.created_by = auth.uid()
  )
);


-- Migration 20261023235000_add_memories_to_all_memorial_stars.sql
-- Attach memories and their photos directly to any Wall of Stars memorial.
alter table public.memories
  add column if not exists memorial_id uuid references public.memorials(id) on delete cascade;
alter table public.memories alter column star_slug drop default;
alter table public.memories alter column star_slug drop not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'memories_exactly_one_parent'
      and conrelid = 'public.memories'::regclass
  ) then
    alter table public.memories
      add constraint memories_exactly_one_parent
      check (num_nonnulls(star_slug, memorial_id) = 1);
  end if;
end $$;

create index if not exists memories_memorial_idx
  on public.memories (memorial_id, approved, created_at desc);

-- Only approved memories attached to public stars are public.
-- Owners and accepted family retain read access to all memories on their stars.
drop policy if exists "Anyone can read approved memories" on public.memories;
create policy "Anyone can read approved memories"
on public.memories for select to anon, authenticated
using (
  approved = true
  and archived = false
  and (
    (
      memorial_id is null
      and exists (
        select 1 from public.stars s
        where s.slug = memories.star_slug and s.is_public = true
      )
    )
    or exists (
      select 1 from public.memorials m
      where m.id = memories.memorial_id
        and m.public_requested = true
        and m.approved = true
        and m.archived = false
        and m.rejection_reason is null
    )
  )
);

drop policy if exists "Family members can read shared memories" on public.memories;
create policy "Family members can read shared memories"
on public.memories for select to authenticated
using (
  (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and archived = false
  and (
    exists (
      select 1 from public.stars s
      join public.memorial_family_members fm on fm.owner_user_id = s.created_by
      where s.slug = memories.star_slug
        and fm.member_user_id = auth.uid()
        and fm.accepted_at is not null
    )
    or exists (
      select 1 from public.memorials m
      join public.memorial_family_members fm on fm.owner_user_id = m.user_id
      where m.id = memories.memorial_id
        and fm.member_user_id = auth.uid()
        and fm.accepted_at is not null
    )
  )
);

drop policy if exists "Owners can read memories for their stars" on public.memories;
create policy "Owners can read memories for their stars"
on public.memories for select to authenticated
using (
  (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and archived = false
  and (
    exists (
      select 1 from public.stars s
      where s.slug = memories.star_slug and s.created_by = auth.uid()
    )
    or exists (
      select 1 from public.memorials m
      where m.id = memories.memorial_id and m.user_id = auth.uid()
    )
  )
);

-- Public visitors may submit memories only to an approved public memorial.
-- A private memorial accepts entries only from its owner or accepted family.
drop policy if exists "Members can submit memories" on public.memories;
create policy "Members can submit memories"
on public.memories for insert to authenticated
with check (
  auth.uid() = user_id
  and approved = false
  and (
    (memorial_id is null and star_slug is not null)
    or (
      memorial_id is not null
      and star_slug is null
      and exists (
        select 1 from public.memorials m
        where m.id = memories.memorial_id
          and m.archived = false
          and m.rejection_reason is null
          and (
            (m.public_requested = true and m.approved = true)
            or m.user_id = auth.uid()
            or exists (
              select 1 from public.memorial_family_members fm
              where fm.owner_user_id = m.user_id
                and fm.member_user_id = auth.uid()
                and fm.accepted_at is not null
            )
          )
      )
    )
  )
);

-- Align memory-photo storage permissions with either kind of parent star.
drop policy if exists "Public approved memory photos are readable" on storage.objects;
create policy "Public approved memory photos are readable"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'memory-photos'
  and exists (
    select 1 from public.memories m
    where m.photo_path = objects.name
      and m.approved = true
      and m.archived = false
      and (
        exists (
          select 1 from public.stars s
          where s.slug = m.star_slug and s.is_public = true
        )
        or exists (
          select 1 from public.memorials memorial
          where memorial.id = m.memorial_id
            and memorial.public_requested = true
            and memorial.approved = true
            and memorial.archived = false
            and memorial.rejection_reason is null
        )
      )
  )
);

drop policy if exists "Owners and accepted family can read private memory photos" on storage.objects;
create policy "Owners and accepted family can read private memory photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'memory-photos'
  and (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (
    select 1 from public.memories m
    where m.photo_path = objects.name
      and m.archived = false
      and (
        exists (
          select 1 from public.stars s
          where s.slug = m.star_slug
            and (
              s.created_by = auth.uid()
              or exists (
                select 1 from public.memorial_family_members fm
                where fm.owner_user_id = s.created_by
                  and fm.member_user_id = auth.uid()
                  and fm.accepted_at is not null
              )
            )
        )
        or exists (
          select 1 from public.memorials memorial
          where memorial.id = m.memorial_id
            and (
              memorial.user_id = auth.uid()
              or exists (
                select 1 from public.memorial_family_members fm
                where fm.owner_user_id = memorial.user_id
                  and fm.member_user_id = auth.uid()
                  and fm.accepted_at is not null
              )
            )
        )
        or (
          is_admin()
          and (
            exists (
              select 1 from public.stars s
              where s.slug = m.star_slug and s.is_public = true
            )
            or exists (
              select 1 from public.memorials memorial
              where memorial.id = m.memorial_id
                and memorial.public_requested = true
                and memorial.archived = false
            )
          )
        )
      )
  )
);


-- Migration 20261023235500_keep_memory_photos_family_only.sql
-- Memory photos remain private even when their written memory is approved for a public star.
-- Only the star owner, accepted family, and authorized moderators may read them.
drop policy if exists "Public approved memory photos are readable" on storage.objects;

notify pgrst, 'reload schema';


-- Migration 20261024000100_owner_only_memory_submissions.sql
-- Only the owner of a star may submit a memory to it.
-- Family members retain read access, but their family role does not grant write access.
drop policy if exists "Members can submit memories" on public.memories;
create policy "Members can submit memories"
on public.memories for insert to authenticated
with check (
  auth.uid() = user_id
  and (auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and approved = false
  and (
    (
      memorial_id is null
      and star_slug is not null
      and exists (
        select 1
        from public.stars s
        where s.slug = memories.star_slug
          and s.created_by = auth.uid()
      )
    )
    or (
      memorial_id is not null
      and star_slug is null
      and exists (
        select 1
        from public.memorials m
        where m.id = memories.memorial_id
          and m.user_id = auth.uid()
          and m.archived = false
          and m.rejection_reason is null
      )
    )
  )
);

notify pgrst, 'reload schema';


-- Migration 20261024000200_memory_reads_follow_star_access.sql
-- Memory visibility follows the star's visibility and family access.
-- A former contributor cannot keep reading a pending memory just because they created its row.
drop policy if exists "Members can read their own memories" on public.memories;
create policy "Admins can read memories for moderation"
on public.memories for select to authenticated
using (is_admin());

notify pgrst, 'reload schema';
