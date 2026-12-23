-- Special packages expire automatically on public reads. Existing packages,
-- reels and media stay intact. No cron or paid service required.
alter table public.packages add column special_until timestamptz;
alter policy "Public read" on public.packages using(active and (special_until is null or special_until>now()));

-- Keep special expiry writes behind explicit editor-only RPCs. The validated
-- duration is interpreted on the database clock, not a client's device.
create function public.create_seasonal_package(p_name text,p_price integer,p_description text,p_days integer)
returns public.packages language plpgsql security definer set search_path='' as $$
declare created public.packages;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  if p_days is null or p_days not between 1 and 365 then raise exception 'Choose a duration of 1–365 days'; end if;
  created:=public.create_package(p_name,p_price,p_description);
  update public.packages set special_until=now()+make_interval(days=>p_days)
    where id=created.id returning * into created;
  return created;
end $$;

create function public.set_package_special(p_id integer,p_days integer,p_expected_until timestamptz)
returns public.packages language plpgsql security definer set search_path='' as $$
declare changed public.packages;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  if p_days is not null and p_days not between 1 and 365 then raise exception 'Choose a duration of 1–365 days'; end if;
  update public.packages set special_until=case when p_days is null then null else now()+make_interval(days=>p_days) end
    where id=p_id and special_until is not distinct from p_expected_until returning * into changed;
  if not found then raise exception 'Package expiry changed or package not found. Refresh and try again.'; end if;
  return changed;
end $$;

revoke execute on function public.create_seasonal_package(text,integer,text,integer) from public,anon,authenticated;
revoke execute on function public.set_package_special(integer,integer,timestamptz) from public,anon,authenticated;
grant execute on function public.create_seasonal_package(text,integer,text,integer) to authenticated;
grant execute on function public.set_package_special(integer,integer,timestamptz) to authenticated;

-- Editors see expired packages, so explicitly reject them for new Reel uploads.
-- Existing Reel links can still be changed by an editor or safely cleared by
-- package deletion without invalidating published gallery work.
create or replace function public.require_new_reel_details()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.amount is null or new.place is null or new.package_id is null then
    raise exception 'New reels require amount, place, and package';
  end if;
  if not exists(select from public.packages p where p.id=new.package_id and p.active
      and (p.special_until is null or p.special_until>now())) then
    raise exception 'Select an active, unexpired package';
  end if;
  return new;
end $$;
