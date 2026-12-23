-- Add a variable-size catalog without deleting packages or their published reels.
-- Apply once after schema.sql and catalog.sql. Existing packages remain active.
alter table public.packages
  drop constraint packages_id_check,
  drop constraint packages_position_check,
  add constraint packages_id_nonnegative check(id >= 0),
  add constraint packages_position_nonnegative check(position >= 0),
  add column active boolean not null default true,
  add column description text not null default '' check(length(description) <= 500);

create sequence public.packages_id_seq as smallint minvalue 1 start with 9
  owned by public.packages.id;
select pg_catalog.setval('public.packages_id_seq', greatest(8, coalesce(max(id), 8)), true)
from public.packages;
alter table public.packages alter column id set default nextval('public.packages_id_seq');

-- Archived packages stay linked to their reels, but disappear for public visitors.
alter policy "Public read" on public.packages using(active);
create policy "Editor reads archived" on public.packages
  for select to authenticated using((select public.is_editor()));
grant update(description,active) on public.packages to authenticated;
grant insert(name,price,position,description) on public.packages to authenticated;
grant usage on sequence public.packages_id_seq to authenticated;
create policy "Editor creates packages" on public.packages
  for insert to authenticated with check((select public.is_editor()));

-- Use the sequence for stable IDs and serialize package creation for clear order.
create function public.create_package(p_name text, p_price integer, p_description text)
returns public.packages language plpgsql security invoker set search_path='' as $$
declare created public.packages;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(627340118);
  insert into public.packages(name,price,position,description)
  values(btrim(p_name),p_price,(select coalesce(max(position),-1)+1 from public.packages),coalesce(btrim(p_description),''))
  returning * into created;
  return created;
end $$;
revoke execute on function public.create_package(text,integer,text) from public,anon;
grant execute on function public.create_package(text,integer,text) to authenticated;
