-- A sale belongs to the original package. price always means the regular price.
alter table public.packages add column special_price integer,
  add column special_merged_into integer;
alter table public.packages add constraint packages_in_place_sale check(
  special_price is null or (special_base_id is null and special_until is not null and special_price>=0 and special_price<price)
), add constraint packages_merged_hidden check(special_merged_into is null or (not active and special_merged_into<>id));

-- Convert earlier standalone discounts with a known original price.
update public.packages set price=special_original_price,special_price=price,special_original_price=null
where special_base_id is null and special_original_price is not null and special_until is not null;
-- Do not silently discard competing or invalid active promotions.
do $$ begin
 if exists(select 1 from public.packages o join public.packages b on b.id=o.special_base_id
 where o.active and o.special_until>now() and (not b.active or o.price>=b.price or b.special_price is not null))
 or exists(select 1 from public.packages where active and special_base_id is not null and special_until>now()
 group by special_base_id having count(*)>1) then
  raise exception 'Conflicting active linked offers; resolve before migrating';
 end if;
end $$;
-- Move an active linked offer onto its original, preserving the original ID,
-- normal price, deadline, name, description and any existing reel relationship.
with chosen as (
 select distinct on (special_base_id) * from public.packages
 where active and special_base_id is not null and special_until>now()
 order by special_base_id,special_until desc,id desc
)
update public.packages p set special_price=c.price,special_until=c.special_until,special_event=c.special_event
from chosen c where p.id=c.special_base_id and p.active and c.price<p.price and p.special_price is null;
-- Preserve old duplicate records as hidden history and reassign their reels.
update public.reels r set package_id=p.special_base_id
from public.packages p where r.package_id=p.id and p.special_base_id is not null;
update public.packages set active=false,special_merged_into=special_base_id
where special_base_id is not null;
alter policy "Public read" on public.packages using(active and special_merged_into is null and
 (special_price is not null or special_until is null or special_until>now()));

create or replace function public.require_new_reel_details()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.place is null or new.package_id is null then raise exception 'New reels require place and package'; end if;
 if not exists(select from public.packages p where p.id=new.package_id and p.active and p.special_merged_into is null
 and (p.special_price is not null or p.special_until is null or p.special_until>now())) then raise exception 'Select an active package'; end if;
 return new;
end $$;

-- Editor-only, atomic update; uses the server clock and optimistic concurrency.
create function public.set_package_offer(p_id integer,p_price integer,p_days integer,p_event text,p_expected_until timestamptz,p_expected_price integer,p_expected_offer integer)
returns public.packages language plpgsql security definer set search_path='' as $$
declare changed public.packages; clean_event text;
begin
 if not public.is_editor() then raise exception 'Editor access required'; end if;
 clean_event:=nullif(regexp_replace(coalesce(p_event,''),'^[[:space:]]+|[[:space:]]+$','','g'),'');
 if length(clean_event)>80 then raise exception 'Event name must be 80 characters or fewer'; end if;
 if p_days is not null and (p_days not between 1 and 365 or p_price is null or p_price<0 or p_price>=p_expected_price) then
  raise exception 'Choose a lower offer price and 1–365 days'; end if;
 update public.packages set special_price=case when p_days is null then null else p_price end,
 special_until=case when p_days is null then null else now()+make_interval(days=>p_days) end,
 special_event=case when p_days is null then null else clean_event end,special_base_id=null,special_original_price=null
 where id=p_id and active and special_merged_into is null and (special_until is null or special_price is not null)
 and price=p_expected_price and special_price is not distinct from p_expected_offer and special_until is not distinct from p_expected_until
 returning * into changed;
 if not found then raise exception 'Package changed elsewhere; refresh and retry'; end if;
 return changed;
end $$;
revoke execute on function public.set_package_offer(integer,integer,integer,text,timestamptz,integer,integer) from public,anon,authenticated;
grant execute on function public.set_package_offer(integer,integer,integer,text,timestamptz,integer,integer) to authenticated;
-- Retire creation of duplicate linked packages and legacy expiry writes.
revoke execute on function public.create_linked_seasonal_offer(integer,text,integer,text,integer) from authenticated;
revoke execute on function public.create_linked_seasonal_offer(integer,text,integer,text,integer,text) from authenticated;
revoke execute on function public.set_package_special(integer,integer,timestamptz) from authenticated;
