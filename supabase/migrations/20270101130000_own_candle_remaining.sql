CREATE OR REPLACE FUNCTION public.family_star_candles_v2(p_star_slug text DEFAULT NULL::text, p_memorial_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := public.star_candle_caller();
  v_result jsonb;
  v_public boolean;
  seconds_left integer;
begin
  v_result := public.family_star_candles(p_star_slug, p_memorial_id);
  if v_uid is null or v_result is null or (v_result ->> 'access') is distinct from 'true' then
    return jsonb_build_object('access', false);
  end if;
  if v_result ? 'mine' then
    select c.share_publicly, least(86400, greatest(0,ceil(extract(epoch from (c.expires_at - now())))::integer))
    into v_public, seconds_left
    from public.star_family_candles c
    where c.participant_user_id = v_uid and c.expires_at > now()
      and (c.star_slug = p_star_slug or c.memorial_id = p_memorial_id);
    if seconds_left is not null then
      v_result := jsonb_set(v_result, '{mine,seconds_left}', to_jsonb(seconds_left));
    end if;
    v_result := jsonb_set(v_result, '{mine,public}', to_jsonb(coalesce(v_public, false)));
  end if;
  return v_result || jsonb_build_object('api', 2);
end;
$function$
;
