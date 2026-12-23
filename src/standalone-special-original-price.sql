-- Optional actual previous amount for a standalone special. No existing
-- values are invented: all offers initially retain NULL unless explicitly set.
alter table public.packages add column special_original_price integer
  check(special_original_price is null or (
    special_until is not null and special_base_id is null and
    special_original_price>price and special_original_price<=999999
  ));
grant update(special_original_price) on public.packages to authenticated;

-- Preserve older RPC signatures. Create the standalone offer and its genuine
-- previous price in one transaction so invalid amounts cannot leave a draft.
create function public.create_seasonal_package(
  p_name text,p_price integer,p_description text,p_days integer,p_event text,p_original_price integer
)
returns public.packages language plpgsql security definer set search_path='' as $$
declare created public.packages;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  if p_original_price is not null and (p_price is null or p_original_price<=p_price or p_original_price>999999) then
    raise exception 'Original price must be higher than the offer amount and at most 999999';
  end if;
  created:=public.create_seasonal_package(p_name,p_price,p_description,p_days,p_event);
  update public.packages set special_original_price=p_original_price where id=created.id returning * into created;
  return created;
end $$;
revoke execute on function public.create_seasonal_package(text,integer,text,integer,text,integer) from public,anon,authenticated;
grant execute on function public.create_seasonal_package(text,integer,text,integer,text,integer) to authenticated;

create or replace function public.set_package_special(p_id integer,p_days integer,p_expected_until timestamptz)
returns public.packages language plpgsql security definer set search_path='' as $$
declare changed public.packages;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  if p_days is not null and p_days not between 1 and 365 then raise exception 'Choose a duration of 1–365 days'; end if;
  update public.packages set
    special_until=case when p_days is null then null else now()+make_interval(days=>p_days) end,
    special_base_id=case when p_days is null then null else special_base_id end,
    special_event=case when p_days is null then null else special_event end,
    special_original_price=case when p_days is null then null else special_original_price end
    where id=p_id and special_until is not distinct from p_expected_until returning * into changed;
  if not found then raise exception 'Package expiry changed or package not found. Refresh and try again.'; end if;
  return changed;
end $$;
