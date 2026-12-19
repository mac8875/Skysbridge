begin;
create table sb_room_private.owner_choice (
 account uuid primary key references auth.users(id) on delete cascade,
 is_father boolean not null
);
alter table sb_room_private.owner_choice enable row level security;
revoke all on sb_room_private.owner_choice from public,anon,authenticated;
create function public.sb_set_owner_father(chosen boolean,initial_only boolean default true)
returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise insufficient_privilege; end if;
 if not exists(select from public.memorials where user_id=me and not archived and rejection_reason is null)
 and not exists(select from public.stars where created_by=me and slug='sky') then return false; end if;
 insert into sb_room_private.owner_choice values(me,chosen)
 on conflict(account) do update set is_father=excluded.is_father where initial_only is false;
 return (select is_father from sb_room_private.owner_choice where account=me);
end $$;
create function public.sb_auto_rooms() returns uuid[] language sql stable security definer set search_path='' as $$
 with caller as (select auth.uid() as uid),
 owners as (
 select distinct m.user_id as owner from public.memorials m
 where m.approved and not m.archived and m.rejection_reason is null
 union select s.created_by from public.stars s join public.profiles p on p.id=s.created_by where s.slug='sky' and p.is_admin
 ), rights as (
 select c.uid, exists(select from owners where owner=c.uid) as own_star,
 exists(select from public.memorial_family_members fm
 join public.memorial_family_invites i on i.id=fm.invite_id and i.owner_user_id=fm.owner_user_id
 join owners o on o.owner=fm.owner_user_id
 where fm.member_user_id=c.uid and fm.accepted_at is not null and i.family_relationship='father') as invited_father
 from caller c where c.uid is not null and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
 and not exists(select from sb_room_private.psychologist where account=c.uid)
 )
 select array(select g.id from public.support_groups g cross join rights r
 where g.is_active and not exists(select from public.group_members m where m.user_id=r.uid and m.group_id=g.id and m.status='blocked')
 and ((r.own_star and g.slug in ('newly-bereaved','remembering-together'))
 or (g.slug='fathers-space' and (r.invited_father or (r.own_star and exists(select from sb_room_private.owner_choice where account=r.uid and is_father))))));
$$;
revoke all on function public.sb_set_owner_father(boolean,boolean),public.sb_auto_rooms() from public,anon;
grant execute on function public.sb_set_owner_father(boolean,boolean),public.sb_auto_rooms() to authenticated;
alter policy "Users can leave groups" on public.group_members using ((user_id=auth.uid() and status<>'blocked') or public.is_admin());
create policy "Star access read" on public.group_posts for select to authenticated
 using (not is_hidden and group_id=any(array(select unnest(public.sb_auto_rooms()))));
create policy "Star access post" on public.group_posts for insert to authenticated
 with check (user_id=auth.uid() and group_id=any(array(select unnest(public.sb_auto_rooms()))));
CREATE OR REPLACE FUNCTION public.sb_room_support(action_name text, room_key uuid DEFAULT NULL::uuid, post_key uuid DEFAULT NULL::uuid, message_text text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); specialist uuid; new_id uuid; result jsonb;
begin
 if actor is null then raise insufficient_privilege; end if;
 select account into specialist from sb_room_private.psychologist c
 where not exists(select 1 from public.profiles where id=c.account and is_admin)
 and not exists(select 1 from public.group_members where user_id=c.account and status='approved');
 if action_name='state' then
  return jsonb_build_object('available',specialist is not null,'inbox',coalesce(actor=specialist,false));
 elsif action_name='mine' then
  select coalesce(jsonb_object_agg(r.post_id,r.reply),'{}'::jsonb) into result
  from sb_room_private.requests r join public.group_posts p on p.id=r.post_id
  where r.author=actor and p.user_id=actor and r.room=room_key and p.group_id=r.room and not p.is_hidden
  and (room_key=any(public.sb_auto_rooms()) or exists(select 1 from public.group_members where user_id=actor and group_id=room_key and status='approved'));
  return result;
 end if;
 if specialist is null then raise insufficient_privilege; end if;
 if action_name='publish' and actor<>specialist and length(btrim(message_text)) between 1 and 5000
 and (room_key=any(public.sb_auto_rooms()) or exists(select 1 from public.group_members m join public.support_groups g on g.id=m.group_id
 where m.user_id=actor and m.status='approved' and g.id=room_key and g.is_active and g.slug in ('newly-bereaved','fathers-space','remembering-together'))) then
  insert into public.group_posts(group_id,user_id,body) values(room_key,actor,btrim(message_text)) returning id into new_id;
  insert into sb_room_private.requests(post_id,author,recipient,room,original) values(new_id,actor,specialist,room_key,btrim(message_text));
  return to_jsonb(new_id);
 elsif actor=specialist and action_name='inbox' then
  select coalesce(jsonb_agg(jsonb_build_object('id',r.post_id,'body',r.original,'reply',r.reply,'date',r.consent_at) order by r.consent_at desc),'[]'::jsonb) into result
  from sb_room_private.requests r join public.group_posts p on p.id=r.post_id
  where r.recipient=actor and p.user_id=r.author and p.group_id=r.room and not p.is_hidden and p.body=r.original;
  return result;
 elsif actor=specialist and action_name='answer' and length(btrim(message_text)) between 1 and 5000 then
  update sb_room_private.requests r set reply=btrim(message_text),replied_at=now()
  from public.group_posts p where r.recipient=actor and r.post_id=post_key and r.reply is null
  and p.id=r.post_id and p.user_id=r.author and p.group_id=r.room and not p.is_hidden and p.body=r.original;
  if found then return 'true'::jsonb; end if;
 end if;
 raise insufficient_privilege;
end $function$
;
commit;