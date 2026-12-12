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
