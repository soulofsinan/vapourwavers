-- Delete catalog packages without deleting any published reels or media.
-- Apply once after catalog.sql and custom-packages.sql.
alter table public.reels
  drop constraint reels_package_id_fkey,
  add constraint reels_package_id_fkey foreign key(package_id)
    references public.packages(id) on delete set null;

-- RLS remains the authority for who may delete catalog records.
grant delete on public.packages to authenticated;
create policy "Editor deletes packages" on public.packages
  for delete to authenticated using((select public.is_editor()));
