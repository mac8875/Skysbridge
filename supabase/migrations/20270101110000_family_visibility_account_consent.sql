create table private.sb_visit_consent (
 account_id uuid primary key references auth.users(id) on delete cascade,
 display_label text not null check(char_length(display_label) between 1 and 40 and display_label !~ '[[:cntrl:]]')
);
alter table private.sb_visit_consent enable row level security;
revoke all on private.sb_visit_consent from public,anon,authenticated;
create function public.sb_visit_setting(account_in uuid, action_in text, room_in text default null, session_id_in uuid default null, name_in text default null)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare u uuid:=auth.uid(); preferred text; result jsonb:='{}'; op text;
begin
 if u is null or u is distinct from account_in or (auth.jwt()->>'is_anonymous')='true' then raise exception 'Login required';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,1246));
 if action_in='disable' then
  delete from private.sb_visit_consent where account_id=u;
  delete from private.sb_visiting where visitor=u;
 elsif action_in='enable' then
  insert into private.sb_visit_consent values(u,btrim(name_in))
  on conflict(account_id) do update set display_label=excluded.display_label;
  update private.sb_visiting set label=btrim(name_in) where visitor=u;
 elsif action_in is null or action_in not in ('get','sync','leave') then raise exception 'Invalid action';
 end if;
 select display_label into preferred from private.sb_visit_consent where account_id=u;
 if action_in in ('sync','leave') or room_in is not null then
  op:=case when action_in='leave' then 'leave' when preferred is not null and action_in in ('sync','enable') then 'join' else 'read' end;
  result:=public.sb_card_visit(room_in,op,session_id_in,preferred);
 end if;
 return result||jsonb_build_object('enabled',preferred is not null,'displayLabel',preferred);
end $fn$;
revoke all on function public.sb_visit_setting(uuid,text,text,uuid,text) from public,anon;
grant execute on function public.sb_visit_setting(uuid,text,text,uuid,text) to authenticated;
