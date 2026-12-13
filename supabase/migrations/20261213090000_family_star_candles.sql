-- Family star candles: one personal candle per participant and star (Sky's star in
-- public.stars or a personal star in public.memorials).
--
-- Additive only. It creates one new table, four RPC functions, one private helper
-- and one revocation trigger. No existing table, column, policy or grant is changed.
--
-- Security model
--  * The table has RLS enabled, NO policies and NO grants for anon/authenticated:
--    clients can never read or write rows directly. All access goes through the
--    SECURITY DEFINER functions below, which check the caller on every call.
--  * Who may take part: the star's owner (stars.created_by / memorials.user_id) or an
--    account with an accepted row in memorial_family_members for that owner. This is
--    the same model as public.family_memory_access. There is no admin bypass and no
--    hard-coded account: Sky's card is authorised through stars.created_by.
--  * The participant is always auth.uid(); no function accepts another user's id.
--  * The star owner is resolved on the server from the slug / memorial id.
--  * A candle is visible to the owner and accepted family ONLY when its participant
--    has affirmatively chosen to share it (share_with_family = true). Otherwise it is
--    visible to the participant alone.
--  * Labels are never typed by family members. For a family member the label is the
--    relationship / personal greeting the owner set on their invite
--    (memorial_family_invites.family_relationship / family_custom_greeting), read at
--    request time. The owner, who has no invite, may confirm a title for themselves
--    (a relationship key from the existing list, or a short personal title).
--  * Access is re-checked at read time: when a membership is removed, that person can
--    no longer read or light candles and their candle disappears at once. A trigger
--    also deletes their candles for that owner's stars.
--  * Responses contain no user ids, e-mail addresses, names, timestamps, counts or history.
--  * Candles burn for 24 hours. Extinguishing deletes the row; expired rows are never
--    returned and are purged whenever a candle for the same star is lit.

do $precheck$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'memorial_family_invites' and column_name = 'family_relationship')
     or not exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'memorial_family_invites' and column_name = 'family_custom_greeting') then
    raise exception 'memorial_family_invites.family_relationship / family_custom_greeting are required';
  end if;
end
$precheck$;

create table if not exists public.star_family_candles (
  id uuid primary key default gen_random_uuid(),
  star_slug text references public.stars(slug) on update cascade on delete cascade,
  memorial_id uuid references public.memorials(id) on delete cascade,
  participant_user_id uuid not null references auth.users(id) on delete cascade,
  share_with_family boolean not null default false,
  -- Only ever set for the star owner's own candle (enforced in the functions).
  owner_title_key text check (owner_title_key is null or owner_title_key ~ '^[a-z_]{2,32}$'),
  owner_title text check (owner_title is null or char_length(owner_title) between 1 and 40),
  lit_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  constraint star_family_candles_one_target check (num_nonnulls(star_slug, memorial_id) = 1),
  constraint star_family_candles_one_title check (owner_title_key is null or owner_title is null),
  constraint star_family_candles_expiry check (expires_at > lit_at)
);

create unique index if not exists star_family_candles_one_per_star_slug
  on public.star_family_candles (star_slug, participant_user_id) where star_slug is not null;
create unique index if not exists star_family_candles_one_per_memorial
  on public.star_family_candles (memorial_id, participant_user_id) where memorial_id is not null;
create index if not exists star_family_candles_participant_idx
  on public.star_family_candles (participant_user_id);

alter table public.star_family_candles enable row level security;
revoke all on public.star_family_candles from public, anon, authenticated;
-- Intentionally no policies: direct table access is denied for every client role.

-- ---------------------------------------------------------------------------
-- Private helper: the owner of a star, or null when the star does not exist or is
-- not eligible (archived / rejected memorial). Not executable by any client role.
-- ---------------------------------------------------------------------------
create or replace function public.star_candle_owner(p_star_slug text, p_memorial_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when num_nonnulls(p_star_slug, p_memorial_id) <> 1 then null
    when p_star_slug is not null then
      (select s.created_by from public.stars s where s.slug = p_star_slug)
    else
      (select m.user_id from public.memorials m
        where m.id = p_memorial_id and not m.archived and m.rejection_reason is null)
  end;
$$;
revoke all on function public.star_candle_owner(text, uuid) from public, anon, authenticated;

-- Private helper: may p_user take part in the candles of a star owned by p_owner?
create or replace function public.star_candle_member(p_owner uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_owner is not null and p_user is not null and (
    p_user = p_owner
    or exists (
      select 1 from public.memorial_family_members f
      where f.owner_user_id = p_owner
        and f.member_user_id = p_user
        and f.accepted_at is not null
    )
  );
$$;
revoke all on function public.star_candle_member(uuid, uuid) from public, anon, authenticated;

-- Private helper: the caller, only when signed in with a real (non-anonymous) account.
create or replace function public.star_candle_caller()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is not null
     and coalesce(auth.jwt() ->> 'is_anonymous', 'false') is distinct from 'true'
     and coalesce(auth.jwt() ->> 'role', '') = 'authenticated'
    then auth.uid()
  end;
$$;
revoke all on function public.star_candle_caller() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Read the candles of one star for the caller.
-- Returns {"access": false} for every caller who is not the owner or accepted family,
-- and for stars that do not exist, so the response never reveals whether a star exists.
-- ---------------------------------------------------------------------------
create or replace function public.family_star_candles(p_star_slug text default null, p_memorial_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.star_candle_caller();
  v_owner uuid;
  v_invite_key text;
  v_invite_title text;
  v_mine jsonb;
  v_candles jsonb;
begin
  v_owner := public.star_candle_owner(p_star_slug, p_memorial_id);
  if v_uid is null or not public.star_candle_member(v_owner, v_uid) then
    return jsonb_build_object('access', false);
  end if;

  -- The label the owner gave this family member (never another person's).
  if v_uid <> v_owner then
    select nullif(i.family_relationship, 'other'), nullif(btrim(i.family_custom_greeting), '')
      into v_invite_key, v_invite_title
    from public.memorial_family_members f
    join public.memorial_family_invites i on i.id = f.invite_id
    where f.owner_user_id = v_owner and f.member_user_id = v_uid and f.accepted_at is not null;
  end if;

  select jsonb_build_object(
           'shared', c.share_with_family,
           'title_key', c.owner_title_key,
           'title', c.owner_title)
    into v_mine
  from public.star_family_candles c
  where c.participant_user_id = v_uid
    and c.expires_at > now()
    and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);

  with visible as (
    select c.id,
           c.participant_user_id = v_uid as mine,
           c.share_with_family,
           c.participant_user_id = v_owner as by_owner,
           c.owner_title_key,
           c.owner_title,
           nullif(i.family_relationship, 'other') as invite_key,
           nullif(btrim(i.family_custom_greeting), '') as invite_title
    from public.star_family_candles c
    left join public.memorial_family_members f
      on f.owner_user_id = v_owner and f.member_user_id = c.participant_user_id and f.accepted_at is not null
    left join public.memorial_family_invites i on i.id = f.invite_id
    where (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id)
      and c.expires_at > now()
      and (c.participant_user_id = v_owner or f.id is not null)       -- membership still valid
      and (c.participant_user_id = v_uid or c.share_with_family)      -- consent to share
  )
  select coalesce(jsonb_agg(
           jsonb_strip_nulls(jsonb_build_object(
             'mine', v.mine,
             'label_key', case when not v.share_with_family then null
                               when v.by_owner then v.owner_title_key
                               when v.invite_title is null then v.invite_key end,
             'label', case when not v.share_with_family then null
                           when v.by_owner then v.owner_title
                           else v.invite_title end
           )) order by v.id), '[]'::jsonb)
    into v_candles
  from visible v;

  return jsonb_strip_nulls(jsonb_build_object(
    'access', true,
    'is_owner', v_uid = v_owner,
    'invite_label_key', case when v_invite_title is null then v_invite_key end,
    'invite_label', v_invite_title,
    'mine', v_mine,
    'candles', v_candles,
    'burn_hours', 24
  ));
end;
$$;

-- ---------------------------------------------------------------------------
-- Light (or relight) the caller's own candle for 24 hours, with the caller's
-- sharing choice. Relighting keeps a single candle per participant and star.
-- ---------------------------------------------------------------------------
create or replace function public.light_family_star_candle(
  p_star_slug text default null,
  p_memorial_id uuid default null,
  p_share_with_family boolean default false,
  p_title_key text default null,
  p_title text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.star_candle_caller();
  v_owner uuid;
  v_key text := nullif(btrim(coalesce(p_title_key, '')), '');
  v_title text := nullif(btrim(regexp_replace(coalesce(p_title, ''), '[[:cntrl:]]', '', 'g')), '');
begin
  v_owner := public.star_candle_owner(p_star_slug, p_memorial_id);
  if v_uid is null or not public.star_candle_member(v_owner, v_uid) then
    raise exception 'Not permitted' using errcode = '42501';
  end if;

  if v_uid <> v_owner then
    -- Family members never supply a label; theirs comes from the owner's invite.
    v_key := null; v_title := null;
  elsif not coalesce(p_share_with_family, false) then
    v_key := null; v_title := null;
  else
    if v_key is not null and v_title is not null then v_title := null; end if;
    if v_key is not null and v_key not in (
      'mother','father','grandmother','grandfather','greatgrandmother','greatgrandfather','sister','brother',
      'aunt','uncle','greataunt','greatuncle','female_cousin','male_cousin','godmother','godfather',
      'stepmother','stepfather','halfsister','halfbrother','stepsister','stepbrother','fostermother','fosterfather',
      'female_friend','male_friend','mommy','daddy','granny','granddad','little_sister','little_brother',
      'big_sister','big_brother','twin_sister','twin_brother','best_female_friend','best_male_friend'
    ) then
      raise exception 'Unknown title' using errcode = '22023';
    end if;
    if v_title is not null and char_length(v_title) > 40 then
      raise exception 'Title too long' using errcode = '22023';
    end if;
  end if;

  -- Minimal retention: expired candles of this star are removed.
  delete from public.star_family_candles c
  where (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id) and c.expires_at <= now();

  if p_star_slug is not null then
    insert into public.star_family_candles as c
      (star_slug, participant_user_id, share_with_family, owner_title_key, owner_title, lit_at, expires_at)
    values (p_star_slug, v_uid, coalesce(p_share_with_family, false), v_key, v_title, now(), now() + interval '24 hours')
    on conflict (star_slug, participant_user_id) where star_slug is not null
    do update set share_with_family = excluded.share_with_family, owner_title_key = excluded.owner_title_key,
                  owner_title = excluded.owner_title, lit_at = excluded.lit_at, expires_at = excluded.expires_at;
  else
    insert into public.star_family_candles as c
      (memorial_id, participant_user_id, share_with_family, owner_title_key, owner_title, lit_at, expires_at)
    values (p_memorial_id, v_uid, coalesce(p_share_with_family, false), v_key, v_title, now(), now() + interval '24 hours')
    on conflict (memorial_id, participant_user_id) where memorial_id is not null
    do update set share_with_family = excluded.share_with_family, owner_title_key = excluded.owner_title_key,
                  owner_title = excluded.owner_title, lit_at = excluded.lit_at, expires_at = excluded.expires_at;
  end if;

  return public.family_star_candles(p_star_slug, p_memorial_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Change (or withdraw) the sharing consent of the caller's burning candle without
-- relighting it. Withdrawing takes effect immediately for every other viewer.
-- ---------------------------------------------------------------------------
create or replace function public.set_family_star_candle_sharing(
  p_star_slug text default null,
  p_memorial_id uuid default null,
  p_share_with_family boolean default false,
  p_title_key text default null,
  p_title text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.star_candle_caller();
  v_owner uuid;
  v_expires timestamptz;
  v_lit timestamptz;
begin
  v_owner := public.star_candle_owner(p_star_slug, p_memorial_id);
  if v_uid is null or not public.star_candle_member(v_owner, v_uid) then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  select c.lit_at, c.expires_at into v_lit, v_expires
  from public.star_family_candles c
  where c.participant_user_id = v_uid and c.expires_at > now()
    and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  if v_expires is null then
    return public.family_star_candles(p_star_slug, p_memorial_id);
  end if;
  -- Reuse the validation of light_family_star_candle, then restore the original burn time.
  perform public.light_family_star_candle(p_star_slug, p_memorial_id, p_share_with_family, p_title_key, p_title);
  update public.star_family_candles c set lit_at = v_lit, expires_at = v_expires
  where c.participant_user_id = v_uid and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  return public.family_star_candles(p_star_slug, p_memorial_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Put out the caller's own candle (deletes it; nothing is kept).
-- ---------------------------------------------------------------------------
create or replace function public.extinguish_family_star_candle(p_star_slug text default null, p_memorial_id uuid default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.star_candle_caller();
begin
  if v_uid is null or num_nonnulls(p_star_slug, p_memorial_id) <> 1 then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  delete from public.star_family_candles c
  where c.participant_user_id = v_uid
    and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  return public.family_star_candles(p_star_slug, p_memorial_id);
end;
$$;

revoke all on function public.family_star_candles(text, uuid) from public, anon;
revoke all on function public.light_family_star_candle(text, uuid, boolean, text, text) from public, anon;
revoke all on function public.set_family_star_candle_sharing(text, uuid, boolean, text, text) from public, anon;
revoke all on function public.extinguish_family_star_candle(text, uuid) from public, anon;
grant execute on function public.family_star_candles(text, uuid) to authenticated;
grant execute on function public.light_family_star_candle(text, uuid, boolean, text, text) to authenticated;
grant execute on function public.set_family_star_candle_sharing(text, uuid, boolean, text, text) to authenticated;
grant execute on function public.extinguish_family_star_candle(text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Revocation: when an accepted membership is removed (directly or through the
-- invite being deleted), that person's candles on the owner's stars are deleted.
-- ---------------------------------------------------------------------------
create or replace function public.star_family_candles_on_member_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.star_family_candles c
  where c.participant_user_id = old.member_user_id
    and (
      c.star_slug in (select s.slug from public.stars s where s.created_by = old.owner_user_id)
      or c.memorial_id in (select m.id from public.memorials m where m.user_id = old.owner_user_id)
    );
  return old;
end;
$$;
revoke all on function public.star_family_candles_on_member_removed() from public, anon, authenticated;

drop trigger if exists star_family_candles_member_removed on public.memorial_family_members;
create trigger star_family_candles_member_removed
after delete on public.memorial_family_members
for each row execute function public.star_family_candles_on_member_removed();

notify pgrst, 'reload schema';
