create extension if not exists pg_cron;
create unlogged table private.sb_visiting (
 room_key text not null, visitor uuid not null references auth.users(id) on delete cascade,
 session_key uuid not null, label text not null check(char_length(label) between 1 and 40),
 touched timestamptz not null, here boolean not null,
 primary key(room_key,visitor,session_key)
);
alter table private.sb_visiting enable row level security;
revoke all on private.sb_visiting from public,anon,authenticated;
create index sb_visiting_age on private.sb_visiting(touched);
select cron.schedule('sb-expire-visit-status','* * * * *',$job$delete from private.sb_visiting where touched <= now()-interval '15 minutes'$job$);
create function public.sb_card_visit(room_key_in text, operation text, session_in uuid, label_in text default null)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare
 u uuid:=auth.uid(); owner_id uuid; child text; relation text; t timestamptz:=clock_timestamp(); visible jsonb;
begin
 if u is null or (auth.jwt()->>'is_anonymous')='true' or session_in is null then raise exception 'Sign in required';end if;
 if operation='off' then
  delete from private.sb_visiting where room_key=room_key_in and visitor=u;
  return '{}'::jsonb;
 elsif operation='leave' then
  update private.sb_visiting set here=false,touched=t where room_key=room_key_in and visitor=u and session_key=session_in and here and touched>t-interval '25 seconds';
  return '{}'::jsonb;
 end if;
 if public.sb_live_allowed(room_key_in) is not true then raise exception 'Family access required';end if;
 if room_key_in='sb-live:sky' then
  select created_by,coalesce(nullif(child_name,''),name,'Sky') into owner_id,child from public.stars where slug='sky';
 else
  select user_id,child_name into owner_id,child from public.memorials where id=substring(room_key_in from 9)::uuid and not archived and rejection_reason is null;
 end if;
 if owner_id is null then raise exception 'Family access required';end if;
 if u<>owner_id then
  select i.family_relationship into relation from public.memorial_family_members m join public.memorial_family_invites i on i.id=m.invite_id and i.owner_user_id=m.owner_user_id where m.owner_user_id=owner_id and m.member_user_id=u and m.accepted_at is not null limit 1;
  if not found then raise exception 'Family access required';end if;
 end if;
 if operation='join' then
  if label_in is null or btrim(label_in)='' or label_in ~ '[[:cntrl:]]' then raise exception 'Name required';end if;
  insert into private.sb_visiting values(room_key_in,u,session_in,btrim(label_in),t,true)
   on conflict(room_key,visitor,session_key) do update set label=excluded.label,touched=t,here=true;
 elsif operation='beat' then
  update private.sb_visiting set touched=t where visitor=u and room_key=room_key_in and session_key=session_in and here and touched>t-interval '25 seconds';
 elsif operation is distinct from 'read' then raise exception 'Invalid request';end if;
 select coalesce(jsonb_agg(jsonb_build_object('label',label,'live',live,'mine',visitor=u) order by live desc,label),'[]'::jsonb)
 into visible from (
  select distinct on(visitor) visitor,label,(here and touched>t-interval '25 seconds') live,touched
  from private.sb_visiting v where room_key=room_key_in and touched>t-interval '15 minutes'
   and (visitor=owner_id or exists(select from public.memorial_family_members m join public.memorial_family_invites i on i.id=m.invite_id and i.owner_user_id=m.owner_user_id where m.owner_user_id=owner_id and m.member_user_id=v.visitor and m.accepted_at is not null))
  order by visitor,live desc,touched desc
 ) x;
 return jsonb_build_object('child',child,'owner',u=owner_id,'role',relation,'people',visible);
end $fn$;
revoke all on function public.sb_card_visit(text,text,uuid,text) from public,anon;
grant execute on function public.sb_card_visit(text,text,uuid,text) to authenticated;
