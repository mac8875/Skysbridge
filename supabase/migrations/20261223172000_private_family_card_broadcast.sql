-- Only private broadcasts. No presence permissions, event table or replay.
create function public.sb_live_allowed(room text)
returns boolean language sql stable security invoker set search_path = '' as $$
 select case
   when room = 'sb-live:sky' then public.family_memory_access('sky', null, false)
   when room ~ '^sb-live:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     then public.family_memory_access(null, substring(room from 9)::uuid, false)
   else false end
$$;
revoke all on function public.sb_live_allowed(text) from public, anon;
grant execute on function public.sb_live_allowed(text) to authenticated;
create policy sb_live_read on realtime.messages for select to authenticated
 using (extension = 'broadcast' and realtime.topic() = topic and public.sb_live_allowed(realtime.topic()));
create policy sb_live_send on realtime.messages for insert to authenticated
 with check (extension = 'broadcast' and realtime.topic() = topic and public.sb_live_allowed(realtime.topic()));
