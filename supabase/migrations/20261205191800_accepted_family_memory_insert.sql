create policy "Accepted family can submit memories" on public.memories for insert to authenticated with check (
  auth.uid() = user_id and (auth.jwt()->>'is_anonymous') is distinct from 'true'
  and approved = false and archived = false and status = 'pending'
  and rejection_reason is null and reviewed_at is null and reviewed_by is null
  and (photo_path is null or split_part(photo_path,'/',1) = auth.uid()::text)
  and (
    (memorial_id is null and star_slug is not null and exists (
      select 1 from public.stars s join public.memorial_family_members fm on fm.owner_user_id=s.created_by
      where s.slug=memories.star_slug and fm.member_user_id=auth.uid() and fm.accepted_at is not null
    ))
    or (memorial_id is not null and star_slug is null and exists (
      select 1 from public.memorials m join public.memorial_family_members fm on fm.owner_user_id=m.user_id
      where m.id=memories.memorial_id and not m.archived and m.rejection_reason is null
      and fm.member_user_id=auth.uid() and fm.accepted_at is not null
    ))
  )
);
