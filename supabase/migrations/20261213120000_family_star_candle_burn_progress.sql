-- Family star candles: coarse burn-down progress (builds on 20261213090000_family_star_candles.sql).
--
-- Additive only. Adds one column and one private helper, and replaces three of the
-- candle functions from the previous migration with versions that also report a
-- coarse burn step. Grants, RLS (no policies, no client grants), the revocation
-- trigger and the 24-hour lifetime are unchanged.
--
-- What the client receives per visible candle: "burn" = 0…7, an approximate step of
-- about 3 hours, computed from the SERVER clock, so it stays correct after a reload
-- and does not depend on the device clock. Never returned: lit_at, expires_at, the
-- offset, ids or exact durations.
--  * Which candles are visible is unchanged: the caller's own candle, and other
--    participants' candles only when they affirmatively chose to share them.
--  * Each (re)light draws a random offset of 0–3 h (burn_offset_seconds). Steps are
--    counted from lit_at + offset, so watching for the moment a step changes does not
--    reveal when the candle was lit; only its approximate age (about ±3 h) is visible.
--  * Changing the sharing choice keeps lit_at, expires_at and the offset.

alter table public.star_family_candles
  add column if not exists burn_offset_seconds integer not null
    default (floor(random() * 10800))::integer
    check (burn_offset_seconds between 0 and 10799);

-- Private helper: coarse burn step 0…7 for a candle lit at p_lit_at (server clock).
create or replace function public.star_candle_burn_step(p_lit_at timestamptz, p_offset integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select least(7, greatest(0,
    floor((extract(epoch from (now() - p_lit_at)) + coalesce(p_offset, 0)) / 10800)::integer));
$$;
revoke all on function public.star_candle_burn_step(timestamptz, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Read: as before, plus "burn" on each visible candle and on "mine".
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
           'title', c.owner_title,
           'burn', public.star_candle_burn_step(c.lit_at, c.burn_offset_seconds))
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
           public.star_candle_burn_step(c.lit_at, c.burn_offset_seconds) as burn,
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
             'burn', v.burn,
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
    'burn_hours', 24,
    'burn_steps', 8
  ));
end;
$$;

-- ---------------------------------------------------------------------------
-- Light / relight: as before; every relight draws a new random offset.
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
                  owner_title = excluded.owner_title, lit_at = excluded.lit_at, expires_at = excluded.expires_at,
                  burn_offset_seconds = excluded.burn_offset_seconds;
  else
    insert into public.star_family_candles as c
      (memorial_id, participant_user_id, share_with_family, owner_title_key, owner_title, lit_at, expires_at)
    values (p_memorial_id, v_uid, coalesce(p_share_with_family, false), v_key, v_title, now(), now() + interval '24 hours')
    on conflict (memorial_id, participant_user_id) where memorial_id is not null
    do update set share_with_family = excluded.share_with_family, owner_title_key = excluded.owner_title_key,
                  owner_title = excluded.owner_title, lit_at = excluded.lit_at, expires_at = excluded.expires_at,
                  burn_offset_seconds = excluded.burn_offset_seconds;
  end if;

  return public.family_star_candles(p_star_slug, p_memorial_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Sharing change: as before; keeps the original burn time and offset.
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
  v_offset integer;
begin
  v_owner := public.star_candle_owner(p_star_slug, p_memorial_id);
  if v_uid is null or not public.star_candle_member(v_owner, v_uid) then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  select c.lit_at, c.expires_at, c.burn_offset_seconds into v_lit, v_expires, v_offset
  from public.star_family_candles c
  where c.participant_user_id = v_uid and c.expires_at > now()
    and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  if v_expires is null then
    return public.family_star_candles(p_star_slug, p_memorial_id);
  end if;
  -- Reuse the validation of light_family_star_candle, then restore the original burn time and offset.
  perform public.light_family_star_candle(p_star_slug, p_memorial_id, p_share_with_family, p_title_key, p_title);
  update public.star_family_candles c set lit_at = v_lit, expires_at = v_expires, burn_offset_seconds = v_offset
  where c.participant_user_id = v_uid and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  return public.family_star_candles(p_star_slug, p_memorial_id);
end;
$$;

-- create or replace keeps the existing grants; restated here for clarity.
revoke all on function public.family_star_candles(text, uuid) from public, anon;
revoke all on function public.light_family_star_candle(text, uuid, boolean, text, text) from public, anon;
revoke all on function public.set_family_star_candle_sharing(text, uuid, boolean, text, text) from public, anon;
grant execute on function public.family_star_candles(text, uuid) to authenticated;
grant execute on function public.light_family_star_candle(text, uuid, boolean, text, text) to authenticated;
grant execute on function public.set_family_star_candle_sharing(text, uuid, boolean, text, text) to authenticated;

notify pgrst, 'reload schema';
