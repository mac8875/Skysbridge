begin;

-- New forms tell families that the display name is public when they create
-- the star. Legacy rows retain their previous visibility during review.
alter table public.memorials
  add column public_name_confirmed boolean not null default false;

-- Guests retain their existing column grants: only the star's identity,
-- symbol and moderation flags. Signed-in access to details is independent.
alter policy "Guests can see active wall stars with names"
  on public.memorials
  using (
    not hidden_from_wall
    and not archived
    and rejection_reason is null
    and (public_name_confirmed or not public_requested or approved)
  );

commit;
