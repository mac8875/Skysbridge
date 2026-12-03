alter table public.wcl_memorial_lights add column country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$');
comment on column public.wcl_memorial_lights.country_code is 'Optional country only, determined locally with explicit consent; no GPS coordinates.';
create view public.wcl_country_counts with (security_invoker=true) as select event_year,country_code,count(*)::bigint as candle_count from public.wcl_memorial_lights group by event_year,country_code;
revoke all on public.wcl_country_counts from public, anon, authenticated;
grant select on public.wcl_country_counts to anon, authenticated;
