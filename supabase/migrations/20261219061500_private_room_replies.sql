begin;
create schema sb_room_private;
revoke all on schema sb_room_private from public, anon, authenticated;
-- Only a separately verified, non-member professional account can be assigned.
create table sb_room_private.psychologist (
 singleton boolean primary key default true check(singleton),
 account uuid unique not null references auth.users(id) on delete cascade
);
create table sb_room_private.requests (
 post_id uuid primary key references public.group_posts(id) on delete cascade,
 author uuid not null references auth.users(id) on delete cascade,
 recipient uuid not null references auth.users(id) on delete cascade,
 room uuid not null references public.support_groups(id) on delete cascade,
 original text not null, consent_at timestamptz not null default now(),
 reply text, replied_at timestamptz, check(author<>recipient)
);
revoke all on all tables in schema sb_room_private from public, anon, authenticated;
alter table sb_room_private.psychologist enable row level security;
alter table sb_room_private.requests enable row level security;
create function public.sb_room_support(action_name text,room_key uuid default null,post_key uuid default null,message_text text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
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
  and exists(select 1 from public.group_members where user_id=actor and group_id=room_key and status='approved');
  return result;
 end if;
 if specialist is null then raise insufficient_privilege; end if;
 if action_name='publish' and actor<>specialist and length(btrim(message_text)) between 1 and 5000
 and exists(select 1 from public.group_members m join public.support_groups g on g.id=m.group_id
 where m.user_id=actor and m.status='approved' and g.id=room_key and g.is_active and g.slug in ('newly-bereaved','fathers-space','remembering-together')) then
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
end $$;
revoke all on function public.sb_room_support(text,uuid,uuid,text) from public,anon;
grant execute on function public.sb_room_support(text,uuid,uuid,text) to authenticated;
commit;