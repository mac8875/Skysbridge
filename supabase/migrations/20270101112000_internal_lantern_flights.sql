create table public.lantern_flights (
 flight uuid primary key, day date not null, member boolean not null, regions text[] not null
);
alter table public.lantern_flights enable row level security;
revoke all on public.lantern_flights from public,anon,authenticated;
create function public.record_lantern_flight(f uuid, places text[]) returns void language plpgsql security definer set search_path='' as $$
begin
 if f is null or coalesce(cardinality(places),0) not between 1 and 100 or array_ndims(places)<>1 or exists(select from unnest(places) c where c is null or c !~ '^[A-Z]{2}$') then raise exception 'invalid flight'; end if;
 insert into public.lantern_flights values(f,(now() at time zone 'Asia/Dubai')::date,auth.uid() is not null,places) on conflict do nothing;
end $$;
revoke all on function public.record_lantern_flight(uuid,text[]) from public;
grant execute on function public.record_lantern_flight(uuid,text[]) to anon,authenticated;
create function public.admin_lantern_summary() returns jsonb language plpgsql security definer set search_path='' as $$
declare d date := (now() at time zone 'Asia/Dubai')::date;
begin
 if public.current_user_is_admin() is not true then raise exception 'admin only'; end if;
 return (with counts as (select c,count(*) n,count(*) filter(where day=d) today,count(*) filter(where day=d-1) yesterday,count(*) filter(where day>=date_trunc('month',d::timestamp)) month_n,count(*) filter(where member) members from public.lantern_flights cross join lateral unnest(regions) c group by c)
 select coalesce(jsonb_agg(to_jsonb(counts) order by n desc,c),'[]'::jsonb) from counts);
end $$;
revoke all on function public.admin_lantern_summary() from public,anon;
grant execute on function public.admin_lantern_summary() to authenticated;