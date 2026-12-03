grant delete on public.wcl_memorial_lights to authenticated;
create policy "Administrators can remove memorial test candles" on public.wcl_memorial_lights for delete to authenticated using ((select public.is_admin()));
