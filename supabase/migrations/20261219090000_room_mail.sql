-- Set sb.recipient_email to the confirmed specialist account in the migration session.
-- Deploy room-mail with single-use ticket verification (verify_jwt=false).
create extension if not exists pg_net with schema extensions;
begin;
create table sb_room_private.mail_target(email text primary key);
revoke all on sb_room_private.mail_target from public,anon,authenticated;
insert into sb_room_private.mail_target values(lower(current_setting('sb.recipient_email')));
create table sb_room_private.mail_jobs(
 token uuid primary key default gen_random_uuid(),post_id uuid unique references sb_room_private.requests(post_id) on delete cascade,
 email text,created_at timestamptz default now(), state text default 'queued', request_id bigint);
alter table sb_room_private.mail_jobs enable row level security;
revoke all on sb_room_private.mail_jobs from public,anon,authenticated;
create function public.sb_delivery(ticket uuid, outcome text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare j sb_room_private.mail_jobs; payload jsonb;
begin
 if outcome is not null then
  update sb_room_private.mail_jobs set state=outcome,email=null where token=ticket and state='sending' and outcome in ('accepted','ready','config','auth','rejected','unknown');
  return '{}'::jsonb;
 end if;
 update sb_room_private.mail_jobs set state='sending' where token=ticket and state='queued' and created_at>now()-interval '5 minutes' returning * into j;
 if not found then return null; end if;
 if j.post_id is null then return '{"probe":true}'::jsonb;end if;
 select jsonb_build_object('recipient',v.email,'email',u.email,'body',r.original,'room',g.name) into payload
 from sb_room_private.requests r join public.group_posts p on p.id=r.post_id and p.user_id=r.author and p.group_id=r.room and p.body=r.original and not p.is_hidden
 join public.support_groups g on g.id=r.room and g.is_active
 join auth.users u on u.id=r.author and u.email_confirmed_at is not null and u.email=j.email
 join sb_room_private.psychologist c on c.account=r.recipient
 join auth.users v on v.id=c.account and v.email_confirmed_at is not null and lower(v.email)=(select email from sb_room_private.mail_target)
 where r.post_id=j.post_id;
 if payload is null then update sb_room_private.mail_jobs set state='cancelled',email=null where token=ticket;end if;
 return payload;
end $$;
revoke all on function public.sb_delivery(uuid,text) from public,authenticated,anon;
grant execute on function public.sb_delivery(uuid,text) to service_role;
create function sb_room_private.queue_mail(pid uuid,address text) returns void language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
 insert into sb_room_private.mail_jobs(post_id,email) values(pid,address) returning token into t;
 update sb_room_private.mail_jobs set request_id=net.http_post(url:='https://urlnadzbsccvtvijgyrs.supabase.co/functions/v1/room-mail',body:=jsonb_build_object('ticket',t),timeout_milliseconds:=30000) where token=t;
end $$;
revoke all on function sb_room_private.queue_mail(uuid,text) from public,anon,authenticated;

insert into sb_room_private.psychologist(account) select id from auth.users where email=(select email from sb_room_private.mail_target) and email_confirmed_at is not null and last_sign_in_at is not null;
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
 where exists(select from auth.users v where v.id=c.account and v.email_confirmed_at is not null and lower(v.email)=(select email from sb_room_private.mail_target))
 and not exists(select 1 from public.profiles where id=c.account and is_admin)
 and not exists(select 1 from public.group_members where user_id=c.account and status='approved');
 if action_name='state' then return '{"available":false,"inbox":false}'::jsonb;
 elsif action_name='email_state_v1' then
  return jsonb_build_object('available',specialist is not null,'inbox',coalesce(actor=specialist,false));
 elsif action_name='mine' then
  select coalesce(jsonb_object_agg(r.post_id,r.reply),'{}'::jsonb) into result
  from sb_room_private.requests r join public.group_posts p on p.id=r.post_id
  where r.author=actor and p.user_id=actor and r.room=room_key and p.group_id=r.room and not p.is_hidden
  and (room_key=any(public.sb_auto_rooms()) or exists(select 1 from public.group_members where user_id=actor and group_id=room_key and status='approved'));
  return result;
 end if;
 if specialist is null then raise insufficient_privilege; end if;
 if action_name='publish_email_v1' and actor<>specialist and length(btrim(message_text)) between 1 and 5000
 and (room_key=any(public.sb_auto_rooms()) or exists(select 1 from public.group_members m join public.support_groups g on g.id=m.group_id
 where m.user_id=actor and m.status='approved' and g.id=room_key and g.is_active and g.slug in ('newly-bereaved','fathers-space','remembering-together'))) then
  if not exists(select from auth.users where id=actor and email_confirmed_at is not null and email is not null) then raise insufficient_privilege; end if;
  if (select count(*) from sb_room_private.requests where author=actor and consent_at>now()-interval '1 hour')>=10 then raise exception 'Please try again later.';end if;
  insert into public.group_posts(group_id,user_id,body) values(room_key,actor,btrim(message_text)) returning id into new_id;
  insert into sb_room_private.requests(post_id,author,recipient,room,original) values(new_id,actor,specialist,room_key,btrim(message_text));
  perform sb_room_private.queue_mail(new_id,(select email from auth.users where id=actor and email_confirmed_at is not null));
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