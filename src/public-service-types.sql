-- Expose only labels that describe a package already visible to a visitor.
-- The editor's existing full catalog access and editor-only RPCs stay intact.
begin;
grant select(id,name) on public.service_types to anon;
create index if not exists packages_service_type_public_lookup_idx
 on public.packages(service_type_id) where active and special_merged_into is null;
create policy "Visitors read labels of public packages" on public.service_types
 for select to anon,authenticated
 using (exists (
   select 1 from public.packages p
   where p.service_type_id=service_types.id and p.active and p.special_merged_into is null
     and (p.special_price is not null or p.special_until is null or p.special_until>now())
 ));
commit;
