-- Places are an editor-managed, publicly readable catalog. All price information
-- comes from packages; the legacy reels.amount column is deliberately untouched.
create table public.places(
  name text primary key check(length(name) between 1 and 120 and
    name=regexp_replace(name,'^[[:space:]]+|[[:space:]]+$','','g')),
  created_at timestamptz not null default now()
);
create unique index places_name_ci_idx on public.places(lower(name));
alter table public.places enable row level security;
revoke all on public.places from public,anon,authenticated;
grant select on public.places to anon,authenticated;
create policy "Public reads places" on public.places for select to anon,authenticated using(true);

-- Backfill only the actual recorded names, choosing the earliest spelling when
-- case/leading/trailing whitespace variants exist. Blank legacy values stay
-- unknown. Leave every other reel field, including amount, unchanged.
insert into public.places(name)
select distinct on(lower(normalized)) normalized
  from (
    select regexp_replace(place,'^[[:space:]]+|[[:space:]]+$','','g') as normalized,created_at,id
      from public.reels where place is not null
  ) r
  where normalized<>''
  order by lower(normalized),created_at,id;

update public.reels r set place=p.name
  from public.places p
  where lower(regexp_replace(r.place,'^[[:space:]]+|[[:space:]]+$','','g'))=lower(p.name)
    and r.place is distinct from p.name;
update public.reels set place=null where place is not null and regexp_replace(place,'^[[:space:]]+|[[:space:]]+$','','g')='';
alter table public.reels add constraint reels_catalog_place_fkey foreign key(place) references public.places(name);

create function public.register_place(p_name text)
returns public.places language plpgsql security definer set search_path='' as $$
declare canonical text; registered public.places;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  canonical:=regexp_replace(coalesce(p_name,''),'^[[:space:]]+|[[:space:]]+$','','g');
  if length(canonical) not between 1 and 120 then raise exception 'Enter a place of 1–120 characters'; end if;
  insert into public.places(name) values(canonical)
    on conflict(lower(name)) do update set name=places.name returning * into registered;
  return registered;
end $$;
revoke execute on function public.register_place(text) from public,anon,authenticated;
grant execute on function public.register_place(text) to authenticated;

-- The place is registered in the same transaction as a successful new/changed
-- reel, with canonical spelling from the first matching catalog record.
create function public.canonical_reel_place()
returns trigger language plpgsql security invoker set search_path='' as $$
declare registered public.places;
begin
  if new.place is null then return new; end if;
  if tg_op='UPDATE' and new.place is not distinct from old.place then return new; end if;
  registered:=public.register_place(new.place);
  new.place:=registered.name;
  return new;
end $$;
revoke execute on function public.canonical_reel_place() from public,anon,authenticated;
create trigger canonical_reel_place
  before insert or update of place on public.reels
  for each row execute function public.canonical_reel_place();

-- New Reel uploads no longer require a separate price; the package is the
-- sole pricing source. Legacy unassigned reels can still be edited safely.
create or replace function public.require_new_reel_details()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.place is null or new.package_id is null then
    raise exception 'New reels require place and package';
  end if;
  if not exists(select from public.packages p where p.id=new.package_id and p.active
      and (p.special_until is null or p.special_until>now())) then
    raise exception 'Select an active, unexpired package';
  end if;
  return new;
end $$;

-- Optional event/reason for a time-limited offer, independent of its package name.
alter table public.packages add column special_event text
  check(special_event is null or (
    special_until is not null and length(special_event) between 1 and 80 and
    special_event=regexp_replace(special_event,'^[[:space:]]+|[[:space:]]+$','','g')
  ));
grant update(special_event) on public.packages to authenticated;

-- Keep previously deployed RPC signatures while adding atomic event-aware variants.
create function public.create_seasonal_package(p_name text,p_price integer,p_description text,p_days integer,p_event text)
returns public.packages language plpgsql security definer set search_path='' as $$
declare created public.packages; clean_event text;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  clean_event:=nullif(regexp_replace(coalesce(p_event,''),'^[[:space:]]+|[[:space:]]+$','','g'),'');
  if length(clean_event)>80 then raise exception 'Event name must be 80 characters or fewer'; end if;
  created:=public.create_seasonal_package(p_name,p_price,p_description,p_days);
  update public.packages set special_event=clean_event where id=created.id returning * into created;
  return created;
end $$;
create function public.create_linked_seasonal_offer(p_base_id integer,p_name text,p_price integer,p_description text,p_days integer,p_event text)
returns public.packages language plpgsql security definer set search_path='' as $$
declare created public.packages; clean_event text;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  clean_event:=nullif(regexp_replace(coalesce(p_event,''),'^[[:space:]]+|[[:space:]]+$','','g'),'');
  if length(clean_event)>80 then raise exception 'Event name must be 80 characters or fewer'; end if;
  created:=public.create_linked_seasonal_offer(p_base_id,p_name,p_price,p_description,p_days);
  update public.packages set special_event=clean_event where id=created.id returning * into created;
  return created;
end $$;
revoke execute on function public.create_seasonal_package(text,integer,text,integer,text) from public,anon,authenticated;
revoke execute on function public.create_linked_seasonal_offer(integer,text,integer,text,integer,text) from public,anon,authenticated;
grant execute on function public.create_seasonal_package(text,integer,text,integer,text) to authenticated;
grant execute on function public.create_linked_seasonal_offer(integer,text,integer,text,integer,text) to authenticated;

create or replace function public.set_package_special(p_id integer,p_days integer,p_expected_until timestamptz)
returns public.packages language plpgsql security definer set search_path='' as $$
declare changed public.packages;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  if p_days is not null and p_days not between 1 and 365 then raise exception 'Choose a duration of 1–365 days'; end if;
  update public.packages set
    special_until=case when p_days is null then null else now()+make_interval(days=>p_days) end,
    special_base_id=case when p_days is null then null else special_base_id end,
    special_event=case when p_days is null then null else special_event end
    where id=p_id and special_until is not distinct from p_expected_until returning * into changed;
  if not found then raise exception 'Package expiry changed or package not found. Refresh and try again.'; end if;
  return changed;
end $$;
