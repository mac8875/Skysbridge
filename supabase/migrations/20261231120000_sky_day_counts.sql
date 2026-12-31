create table public.sky_day_counts(
 country text primary key check(country ~ '^[A-Z]{2}$'),
 total bigint not null check(total>0)
);
alter table public.sky_day_counts enable row level security;
revoke all on public.sky_day_counts from public,anon,authenticated;
grant select on public.sky_day_counts to anon,authenticated;
create policy sky_day_read on public.sky_day_counts for select to anon,authenticated using(true);
create function public.sky_day_launch(p_country text,p_count integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if now() < timestamptz '2027-02-08 10:00Z' or now() >= timestamptz '2027-02-10 12:00Z' then
   raise exception 'event closed';
 end if;
 if p_country is null or p_country not in ('AD','AE','AF','AG','AI','AL','AM','AO','AQ','AR','AS','AT','AU','AW','AX','AZ','BA','BB','BD','BE','BF','BG','BH','BI','BJ','BL','BM','BN','BO','BQ','BR','BS','BT','BW','BY','BZ','CA','CC','CD','CF','CG','CH','CI','CK','CL','CM','CN','CO','CR','CU','CV','CW','CX','CY','CZ','DE','DJ','DK','DM','DO','DZ','EC','EE','EG','EH','ER','ES','ET','FI','FJ','FK','FM','FO','FR','GA','GB','GD','GE','GF','GG','GH','GI','GL','GM','GN','GP','GQ','GR','GS','GT','GU','GW','GY','HK','HN','HR','HT','HU','ID','IE','IL','IM','IN','IO','IQ','IR','IS','IT','JE','JM','JO','JP','KE','KG','KH','KI','KM','KN','KP','KR','KW','KY','KZ','LA','LB','LC','LI','LK','LR','LS','LT','LU','LV','LY','MA','MC','MD','ME','MF','MG','MH','MK','ML','MM','MN','MO','MP','MQ','MR','MS','MT','MU','MV','MW','MX','MY','MZ','NA','NC','NE','NF','NG','NI','NL','NO','NP','NR','NU','NZ','OM','PA','PE','PF','PG','PH','PK','PL','PM','PN','PR','PS','PT','PW','PY','QA','RE','RO','RS','RU','RW','SA','SB','SC','SD','SE','SG','SH','SI','SJ','SK','SL','SM','SN','SO','SR','SS','ST','SV','SX','SY','SZ','TC','TD','TF','TG','TH','TJ','TK','TL','TM','TN','TO','TR','TT','TV','TW','TZ','UA','UG','UM','US','UY','UZ','VA','VC','VE','VG','VI','VN','VU','WF','WS','YE','YT','ZA','ZM','ZW') or p_count is null or p_count not between 1 and 100 then
   raise exception 'invalid count or region';
 end if;
 insert into public.sky_day_counts as counts(country,total) values(p_country,p_count)
 on conflict(country) do update set total=counts.total+excluded.total;
end $$;
revoke execute on function public.sky_day_launch(text,integer) from public;
grant execute on function public.sky_day_launch(text,integer) to anon,authenticated;
