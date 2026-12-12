-- Direct family memories: new submissions stay private; legacy approved rows unchanged.
create or replace function public.family_memory_access(p_star_slug text, p_memorial_id uuid, p_owner_only boolean default false)
returns boolean language sql stable security invoker set search_path = '' as $$
select auth.uid() is not null
 and (auth.jwt()->>'is_anonymous') is distinct from 'true'
 and num_nonnulls(p_star_slug,p_memorial_id)=1
 and (
 exists (select 1 from public.stars s where s.slug=p_star_slug and
   (s.created_by=auth.uid() or (not p_owner_only and exists (
    select 1 from public.memorial_family_members f where f.owner_user_id=s.created_by and f.member_user_id=auth.uid() and f.accepted_at is not null))))
 or exists (select 1 from public.memorials m where m.id=p_memorial_id and not m.archived and m.rejection_reason is null and
   (m.user_id=auth.uid() or (not p_owner_only and exists (
    select 1 from public.memorial_family_members f where f.owner_user_id=m.user_id and f.member_user_id=auth.uid() and f.accepted_at is not null))))
 );
$$;
revoke all on function public.family_memory_access(text,uuid,boolean) from public, anon;
grant execute on function public.family_memory_access(text,uuid,boolean) to authenticated;
create or replace function public.guard_family_memory()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if tg_op='INSERT' then
  if auth.uid() is not null then
   if new.user_id is distinct from auth.uid() or not public.family_memory_access(new.star_slug,new.memorial_id,false)
      or new.archived or new.rejection_reason is not null or new.reviewed_at is not null or new.reviewed_by is not null
      or (new.photo_path is not null and split_part(new.photo_path,'/',1)<>auth.uid()::text)
   then raise exception 'Only the owner or accepted family may save a memory' using errcode='42501'; end if;
   new.status := 'family_direct'; new.approved := true;
  end if;
  return new;
 elsif tg_op='UPDATE' then
  if old.status='family_direct' or new.status='family_direct' then
   raise exception 'Private family memories cannot be moderated or edited' using errcode='42501';
  end if;
  if auth.uid() is not null and (new.user_id is distinct from old.user_id or new.star_slug is distinct from old.star_slug
    or new.memorial_id is distinct from old.memorial_id or new.photo_path is distinct from old.photo_path)
  then raise exception 'Memory ownership and photo cannot be changed' using errcode='42501'; end if;
  return new;
 elsif tg_op='DELETE' then
  if old.status='family_direct' and auth.uid() is not null and pg_trigger_depth()=1
    and not (public.family_memory_access(old.star_slug,old.memorial_id,true) or
      (old.user_id=auth.uid() and public.family_memory_access(old.star_slug,old.memorial_id,false)))
  then raise exception 'Only owner or accepted author may delete private memory' using errcode='42501'; end if;
  return old;
 end if;
 return null;
end; $$;
revoke all on function public.guard_family_memory() from public, anon, authenticated;
create trigger guard_family_memory before insert or update or delete on public.memories for each row execute function public.guard_family_memory();
drop policy "Accepted family can submit memories" on public.memories;
drop policy "Members can submit memories" on public.memories;
create policy "Direct family memory insert" on public.memories for insert to authenticated with check (
 user_id=auth.uid() and public.family_memory_access(star_slug,memorial_id,false)
 and status='family_direct' and approved and not archived and rejection_reason is null and reviewed_at is null and reviewed_by is null
 and (photo_path is null or split_part(photo_path,'/',1)=auth.uid()::text));
-- Restrictive policy intersects every permissive SELECT policy, including public/admin paths.
create policy "Private direct memories restricted" on public.memories as restrictive for select to authenticated
using (status is distinct from 'family_direct' or public.family_memory_access(star_slug,memorial_id,false));
drop policy "Members can delete their own unapproved memories" on public.memories;
create policy "Memory owners and accepted authors can delete" on public.memories for delete to authenticated using (
 public.family_memory_access(star_slug,memorial_id,true)
 or (user_id=auth.uid() and public.family_memory_access(star_slug,memorial_id,false))
 or (status is distinct from 'family_direct' and public.is_admin()));
drop policy "Members can update their own unapproved memories" on public.memories;
create policy "Legacy memory moderation and edits" on public.memories for update to authenticated
using (status is distinct from 'family_direct' and (public.is_admin() or (user_id=auth.uid() and not approved and public.family_memory_access(star_slug,memorial_id,false))))
with check (status is distinct from 'family_direct' and (public.is_admin() or (user_id=auth.uid() and not approved and public.family_memory_access(star_slug,memorial_id,false))));
-- Even a direct database grant to anon must not reveal private family rows.
create policy "No direct memories for anon" on public.memories as restrictive for select to anon
using (status is distinct from 'family_direct');

-- Transactional smoke tests: use existing account identifiers only internally.
-- All temporary rows and session changes are rolled back in the test subtransaction.
do $test$
declare
 owner_id uuid; family_id uuid; stranger_id uuid; mid uuid; owner_mem uuid; family_mem uuid;
 x uuid; affected integer; visible boolean; blocked boolean;
 parent_slug text; parent_id uuid;
begin
 select created_by into owner_id from public.stars where slug='sky';
 select member_user_id into family_id from public.memorial_family_members
  where owner_user_id=owner_id and accepted_at is not null and member_user_id<>owner_id limit 1;
 select u.id into stranger_id from auth.users u
 where u.id<>owner_id and not coalesce(u.is_anonymous,false)
 and not exists(select 1 from public.memorial_family_members f where f.owner_user_id=owner_id and f.member_user_id=u.id and f.accepted_at is not null)
 order by (exists(select 1 from public.profiles p where p.id=u.id and p.is_admin)) desc limit 1;
 select id into mid from public.memorials where user_id=owner_id and not archived and rejection_reason is null limit 1;
 if owner_id is null or family_id is null or stranger_id is null then raise exception 'Missing release test account roles'; end if;
 begin
  for i in 1..2 loop
   if i=1 then parent_slug:='sky'; parent_id:=null; else
    if mid is null then continue; end if;
    parent_slug:=null; parent_id:=mid;
   end if;
   execute 'set local role authenticated';
   perform set_config('request.jwt.claim.sub',owner_id::text,true);
   perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','is_anonymous',false)::text,true);
   if not public.family_memory_access(parent_slug,parent_id,true) then raise exception 'Owner access failed'; end if;
   insert into public.memories(star_slug,memorial_id,user_id,author_name,message) values(parent_slug,parent_id,owner_id,'Release test','Temporary transaction test') returning id into owner_mem;
   select exists(select 1 from public.memories where id=owner_mem and status='family_direct' and approved) into visible;
   if not visible then raise exception 'Owner direct save failed'; end if;
   perform set_config('request.jwt.claim.sub',family_id::text,true);
   perform set_config('request.jwt.claims',jsonb_build_object('sub',family_id,'role','authenticated','is_anonymous',false)::text,true);
   if not public.family_memory_access(parent_slug,parent_id,false) or public.family_memory_access(parent_slug,parent_id,true) then raise exception 'Family permissions failed'; end if;
   select exists(select 1 from public.memories where id=owner_mem) into visible;
   if not visible then raise exception 'Family read failed'; end if;
   insert into public.memories(star_slug,memorial_id,user_id,author_name,message) values(parent_slug,parent_id,family_id,'Release test','Temporary transaction test') returning id into family_mem;
   delete from public.memories where id=owner_mem;
   get diagnostics affected=row_count;
   if affected<>0 then raise exception 'Family deleted owner memory'; end if;
   perform set_config('request.jwt.claim.sub',stranger_id::text,true);
   perform set_config('request.jwt.claims',jsonb_build_object('sub',stranger_id,'role','authenticated','is_anonymous',false)::text,true);
   if public.family_memory_access(parent_slug,parent_id,false) then raise exception 'Stranger allowed'; end if;
   select exists(select 1 from public.memories where id in (owner_mem,family_mem)) into visible;
   if visible then raise exception 'Stranger read private memories'; end if;
   blocked:=false;
   begin
    insert into public.memories(star_slug,memorial_id,user_id,author_name,message) values(parent_slug,parent_id,stranger_id,'Release test','Must fail');
   exception when insufficient_privilege then blocked:=true; end;
   if not blocked then raise exception 'Stranger insert was not blocked'; end if;
   perform set_config('request.jwt.claim.sub',owner_id::text,true);
   perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','is_anonymous',true)::text,true);
   if public.family_memory_access(parent_slug,parent_id,false) then raise exception 'Anonymous access allowed'; end if;
   select exists(select 1 from public.memories where id in (owner_mem,family_mem)) into visible;
   if visible then raise exception 'Anonymous read private memories'; end if;
   blocked:=false;
   begin
    insert into public.memories(star_slug,memorial_id,user_id,author_name,message) values(parent_slug,parent_id,owner_id,'Release test','Must fail');
   exception when insufficient_privilege then blocked:=true; end;
   if not blocked then raise exception 'Anonymous insert was not blocked'; end if;
   perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','is_anonymous',false)::text,true);
   delete from public.memories where id=family_mem;
   get diagnostics affected=row_count;
   if affected<>1 then raise exception 'Owner could not delete family memory'; end if;
   delete from public.memories where id=owner_mem;
   get diagnostics affected=row_count;
   if affected<>1 then raise exception 'Owner could not delete own memory'; end if;
   execute 'reset role';
  end loop;
  raise sqlstate 'ZX001' using message='Rollback release test rows';
 exception when sqlstate 'ZX001' then null;
 end;
end $test$;
