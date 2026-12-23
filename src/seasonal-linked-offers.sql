-- Linked discount offers are separate packages. The original package and its
-- assigned reels are unchanged; deleting the original retains offer history.
-- Apply after seasonal-packages.sql.
alter table public.packages
  add column special_base_id smallint references public.packages(id) on delete set null,
  add constraint special_base_requires_special check(special_base_id is null or (special_until is not null and special_base_id<>id));
create index packages_special_base_idx on public.packages(special_base_id);

create function public.create_linked_seasonal_offer(p_base_id integer,p_name text,p_price integer,p_description text,p_days integer)
returns public.packages language plpgsql security definer set search_path='' as $$
declare base public.packages; created public.packages;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  if p_days is null or p_days not between 1 and 365 then raise exception 'Choose a duration of 1–365 days'; end if;
  -- Lock the original during validation so concurrent edits cannot change the
  -- base price or type while the offer is created.
  select * into base from public.packages where id=p_base_id and active and special_until is null for update;
  if not found then raise exception 'Select an active regular package'; end if;
  if p_price is null or p_price<0 or p_price>=base.price then raise exception 'Offer price must be lower than the original package price'; end if;
  created:=public.create_seasonal_package(p_name,p_price,p_description,p_days);
  update public.packages set special_base_id=base.id where id=created.id returning * into created;
  return created;
end $$;
revoke execute on function public.create_linked_seasonal_offer(integer,text,integer,text,integer) from public,anon,authenticated;
grant execute on function public.create_linked_seasonal_offer(integer,text,integer,text,integer) to authenticated;

-- Existing offer renewals retain their base link. Converting to regular clears
-- the link and expiry in the same atomic update to satisfy the constraint.
create or replace function public.set_package_special(p_id integer,p_days integer,p_expected_until timestamptz)
returns public.packages language plpgsql security definer set search_path='' as $$
declare changed public.packages;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  if p_days is not null and p_days not between 1 and 365 then raise exception 'Choose a duration of 1–365 days'; end if;
  update public.packages set
    special_until=case when p_days is null then null else now()+make_interval(days=>p_days) end,
    special_base_id=case when p_days is null then null else special_base_id end
    where id=p_id and special_until is not distinct from p_expected_until returning * into changed;
  if not found then raise exception 'Package expiry changed or package not found. Refresh and try again.'; end if;
  return changed;
end $$;
