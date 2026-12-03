create table public.wcl_memorial_lights (
  event_year smallint not null check (event_year between 2026 and 2100),
  light_id uuid not null,
  primary key (event_year, light_id)
);
alter table public.wcl_memorial_lights enable row level security;
revoke all on public.wcl_memorial_lights from public, anon, authenticated;
grant select, insert on public.wcl_memorial_lights to anon, authenticated;
create policy "Anyone can read anonymous memorial lights" on public.wcl_memorial_lights for select to anon, authenticated using (true);
create policy "Anyone may light an anonymous memorial candle" on public.wcl_memorial_lights for insert to anon, authenticated with check (event_year = extract(year from now() at time zone 'UTC')::smallint);
comment on table public.wcl_memorial_lights is 'Anonymous symbolic memorial candles. No names, location, user identifiers or timestamps. Random per-event candle ID only.';
