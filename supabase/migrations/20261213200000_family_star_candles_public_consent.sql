-- Family star candles, API v2: family-visible by default, optional public light.
-- Builds on 20261213090000_family_star_candles.sql and
-- 20261213120000_family_star_candle_burn_progress.sql.
--
-- Additive only. Adds one column (share_publicly), one check constraint, two private
-- helpers and five new RPCs with a _v2 suffix. The legacy RPCs keep their names,
-- signatures, grants and meaning; they are replaced only so that they can never set
-- or keep a public light by accident (see "Legacy clients" below).
--
-- Consent model
--  * share_with_family keeps its exact meaning. It is NEVER read as public consent.
--  * share_publicly is a separate, explicit consent that defaults to false. Every row
--    that exists when this migration runs gets false, so every candle already burning
--    stays exactly as visible as it was (private ones remain private).
--  * Invariant (check constraint): share_publicly implies share_with_family. A public
--    light is always also visible to the authorised family.
--  * New UI (v2): lighting or relighting makes the candle visible to the authorised
--    family (share_with_family = true) and public only when p_share_publicly is true.
--    Public consent can be changed without changing lit_at, expires_at or the burn offset.
--    A candle lit privately under the old UI stays private until it is relit under the
--    new UI: v2 refuses to make it public without a relight.
--
-- Legacy clients (installed APKs with the old family-candles.js)
--  * light_family_star_candle (relight) always sets share_publicly = false.
--  * set_family_star_candle_sharing(false) clears share_publicly together with family
--    sharing; set_family_star_candle_sharing(true) keeps an existing public consent but
--    never creates one. No legacy call can ever turn a light public.
--  * family_star_candles returns exactly the same shape as before.
--
-- Public projection (public_star_candle_lights_v2)
--  * Only for stars a signed-in, non-anonymous visitor can already open under the
--    existing rules: public.stars with is_public = true, or memorials that are
--    approved, public_requested, not archived, not rejected and not hidden from the wall.
--    Guests (anon role) and anonymous sessions cannot open story cards today, so they
--    always get {"lights": 0}.
--  * Counts only candles that are publicly consented, family-consented, not expired and
--    whose participant is still the owner or an accepted family member (read-time check;
--    the existing revocation trigger also deletes them).
--  * Returns only {"lights": n} with n capped at 8 (the card's maximum). No names, roles,
--    titles, ids, timestamps, burn steps or "mine". Missing, private or ineligible stars
--    give the same {"lights": 0} so the response never reveals existence or activity.
--  * Errors are never raised to the client: fail closed to 0.

do $precheck$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'star_family_candles' and column_name = 'burn_offset_seconds') then
    raise exception 'Apply 20261213120000_family_star_candle_burn_progress.sql first';
  end if;
  if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'memorials'
      and column_name in ('approved', 'public_requested', 'archived', 'rejection_reason', 'hidden_from_wall')) <> 5
     or not exists (select 1 from information_schema.columns where table_schema = 'public'
                    and table_name = 'stars' and column_name = 'is_public') then
    raise exception 'memorials visibility columns / stars.is_public are required';
  end if;
end
$precheck$;

alter table public.star_family_candles
  add column if not exists share_publicly boolean not null default false;

do $constraint$
begin
  if not exists (select 1 from pg_constraint where conname = 'star_family_candles_public_needs_family'
                 and conrelid = 'public.star_family_candles'::regclass) then
    alter table public.star_family_candles
      add constraint star_family_candles_public_needs_family check (not share_publicly or share_with_family);
  end if;
end
$constraint$;

-- The table keeps RLS enabled with no policies and no client grants.
revoke all on public.star_family_candles from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Private helper: may the public projection be shown for this star to this caller?
-- Mirrors the existing visibility rules; fails closed for every unknown case.
-- ---------------------------------------------------------------------------
create or replace function public.star_candle_publicly_visible(p_star_slug text, p_memorial_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    public.star_candle_caller() is not null
    and num_nonnulls(p_star_slug, p_memorial_id) = 1
    and case
      when p_star_slug is not null then exists (
        select 1 from public.stars s where s.slug = p_star_slug and s.is_public is true)
      else exists (
        select 1 from public.memorials m
        where m.id = p_memorial_id
          and m.approved is true and m.public_requested is true
          and m.archived is false and m.rejection_reason is null
          and m.hidden_from_wall is false)
    end, false);
$$;
revoke all on function public.star_candle_publicly_visible(text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Legacy light: unchanged behaviour, plus "never public". Every (re)light from an
-- old client clears share_publicly.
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
      (star_slug, participant_user_id, share_with_family, share_publicly, owner_title_key, owner_title, lit_at, expires_at)
    values (p_star_slug, v_uid, coalesce(p_share_with_family, false), false, v_key, v_title, now(), now() + interval '24 hours')
    on conflict (star_slug, participant_user_id) where star_slug is not null
    do update set share_with_family = excluded.share_with_family, share_publicly = false,
                  owner_title_key = excluded.owner_title_key,
                  owner_title = excluded.owner_title, lit_at = excluded.lit_at, expires_at = excluded.expires_at,
                  burn_offset_seconds = excluded.burn_offset_seconds;
  else
    insert into public.star_family_candles as c
      (memorial_id, participant_user_id, share_with_family, share_publicly, owner_title_key, owner_title, lit_at, expires_at)
    values (p_memorial_id, v_uid, coalesce(p_share_with_family, false), false, v_key, v_title, now(), now() + interval '24 hours')
    on conflict (memorial_id, participant_user_id) where memorial_id is not null
    do update set share_with_family = excluded.share_with_family, share_publicly = false,
                  owner_title_key = excluded.owner_title_key,
                  owner_title = excluded.owner_title, lit_at = excluded.lit_at, expires_at = excluded.expires_at,
                  burn_offset_seconds = excluded.burn_offset_seconds;
  end if;

  return public.family_star_candles(p_star_slug, p_memorial_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Legacy sharing change: unchanged behaviour (keeps burn time and offset). Withdrawing
-- family sharing also withdraws public consent; granting family sharing keeps an
-- existing public consent but never creates one.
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
  v_public boolean;
begin
  v_owner := public.star_candle_owner(p_star_slug, p_memorial_id);
  if v_uid is null or not public.star_candle_member(v_owner, v_uid) then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  select c.lit_at, c.expires_at, c.burn_offset_seconds, c.share_publicly
    into v_lit, v_expires, v_offset, v_public
  from public.star_family_candles c
  where c.participant_user_id = v_uid and c.expires_at > now()
    and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  if v_expires is null then
    return public.family_star_candles(p_star_slug, p_memorial_id);
  end if;
  -- Reuse the validation of light_family_star_candle, then restore the original burn time and offset.
  perform public.light_family_star_candle(p_star_slug, p_memorial_id, p_share_with_family, p_title_key, p_title);
  update public.star_family_candles c
     set lit_at = v_lit, expires_at = v_expires, burn_offset_seconds = v_offset,
         share_publicly = coalesce(v_public, false) and coalesce(p_share_with_family, false)
  where c.participant_user_id = v_uid and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  return public.family_star_candles(p_star_slug, p_memorial_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- v2 read for the owner and accepted family: the legacy payload (same authorisation,
-- same visible set, same labels and coarse burn steps) plus "api": 2 and, on the
-- caller's own candle only, "public" (their own consent). Other people's public
-- consent is never revealed, and each candle appears exactly once.
-- ---------------------------------------------------------------------------
create or replace function public.family_star_candles_v2(p_star_slug text default null, p_memorial_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.star_candle_caller();
  v_result jsonb;
  v_public boolean;
begin
  v_result := public.family_star_candles(p_star_slug, p_memorial_id);
  if v_uid is null or v_result is null or (v_result ->> 'access') is distinct from 'true' then
    return jsonb_build_object('access', false);
  end if;
  if v_result ? 'mine' then
    select c.share_publicly into v_public
    from public.star_family_candles c
    where c.participant_user_id = v_uid and c.expires_at > now()
      and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
    v_result := jsonb_set(v_result, '{mine,public}', to_jsonb(coalesce(v_public, false)));
  end if;
  return v_result || jsonb_build_object('api', 2);
end;
$$;

-- ---------------------------------------------------------------------------
-- v2 light / relight: always visible to the authorised family; public only on an
-- explicit p_share_publicly = true. Relighting starts a new 24 hours.
-- ---------------------------------------------------------------------------
create or replace function public.light_family_star_candle_v2(
  p_star_slug text default null,
  p_memorial_id uuid default null,
  p_share_publicly boolean default false,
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
begin
  -- Authorisation, title validation and the upsert are those of the legacy function
  -- (which also clears share_publicly); public consent is applied afterwards.
  perform public.light_family_star_candle(p_star_slug, p_memorial_id, true, p_title_key, p_title);
  if p_share_publicly is true then
    update public.star_family_candles c set share_publicly = true
    where c.participant_user_id = v_uid and c.expires_at > now() and c.share_with_family
      and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  end if;
  return public.family_star_candles_v2(p_star_slug, p_memorial_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- v2 public consent change (give or withdraw) for the caller's burning candle.
-- Keeps lit_at, expires_at and the burn offset. A candle that is not visible to the
-- family (lit privately under the old UI) cannot become public without a relight.
-- ---------------------------------------------------------------------------
create or replace function public.set_family_star_candle_public_v2(
  p_star_slug text default null,
  p_memorial_id uuid default null,
  p_share_publicly boolean default false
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
  v_family boolean;
begin
  v_owner := public.star_candle_owner(p_star_slug, p_memorial_id);
  if v_uid is null or not public.star_candle_member(v_owner, v_uid) then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  select c.share_with_family into v_family
  from public.star_family_candles c
  where c.participant_user_id = v_uid and c.expires_at > now()
    and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  if v_family is null then
    return public.family_star_candles_v2(p_star_slug, p_memorial_id);
  end if;
  if p_share_publicly is true and not v_family then
    raise exception 'Relight required' using errcode = '22023';
  end if;
  update public.star_family_candles c set share_publicly = (p_share_publicly is true)
  where c.participant_user_id = v_uid and c.expires_at > now()
    and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
  return public.family_star_candles_v2(p_star_slug, p_memorial_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- v2 put out: deletes the caller's own candle (family and public light at once).
-- ---------------------------------------------------------------------------
create or replace function public.extinguish_family_star_candle_v2(p_star_slug text default null, p_memorial_id uuid default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.extinguish_family_star_candle(p_star_slug, p_memorial_id);
  return public.family_star_candles_v2(p_star_slug, p_memorial_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Public projection: anonymous lights only.
-- ---------------------------------------------------------------------------
create or replace function public.public_star_candle_lights_v2(p_star_slug text default null, p_memorial_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_count integer := 0;
begin
  begin
    if public.star_candle_publicly_visible(p_star_slug, p_memorial_id) then
      v_owner := public.star_candle_owner(p_star_slug, p_memorial_id);
      if v_owner is not null then
        select count(*) into v_count
        from public.star_family_candles c
        where (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id)
          and c.expires_at > now()
          and c.share_publicly and c.share_with_family
          and public.star_candle_member(v_owner, c.participant_user_id);
      end if;
    end if;
  exception when others then
    v_count := 0;
  end;
  return jsonb_build_object('lights', least(greatest(coalesce(v_count, 0), 0), 8));
end;
$$;

-- Grants: family RPCs for signed-in accounts only (the functions re-check the caller);
-- the public projection may be called by anyone and returns 0 unless permitted.
revoke all on function public.light_family_star_candle(text, uuid, boolean, text, text) from public, anon;
revoke all on function public.set_family_star_candle_sharing(text, uuid, boolean, text, text) from public, anon;
grant execute on function public.light_family_star_candle(text, uuid, boolean, text, text) to authenticated;
grant execute on function public.set_family_star_candle_sharing(text, uuid, boolean, text, text) to authenticated;

revoke all on function public.family_star_candles_v2(text, uuid) from public, anon;
revoke all on function public.light_family_star_candle_v2(text, uuid, boolean, text, text) from public, anon;
revoke all on function public.set_family_star_candle_public_v2(text, uuid, boolean) from public, anon;
revoke all on function public.extinguish_family_star_candle_v2(text, uuid) from public, anon;
grant execute on function public.family_star_candles_v2(text, uuid) to authenticated;
grant execute on function public.light_family_star_candle_v2(text, uuid, boolean, text, text) to authenticated;
grant execute on function public.set_family_star_candle_public_v2(text, uuid, boolean) to authenticated;
grant execute on function public.extinguish_family_star_candle_v2(text, uuid) to authenticated;

revoke all on function public.public_star_candle_lights_v2(text, uuid) from public;
grant execute on function public.public_star_candle_lights_v2(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
