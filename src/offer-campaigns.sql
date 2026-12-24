-- Reusable offer campaigns; package price remains the normal price.
begin;
create schema campaign_private;
revoke all on schema campaign_private from public,anon,authenticated;
grant usage on schema campaign_private to authenticated;
create table public.offer_campaigns (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(name) between 1 and 80 and name=btrim(name)),
 ends_at timestamptz not null,
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.offer_campaigns enable row level security;
revoke all on public.offer_campaigns from public,anon,authenticated;
grant select on public.offer_campaigns to authenticated;
create policy "Editors read campaigns" on public.offer_campaigns for select to authenticated using(public.is_editor());
alter table public.packages add column special_campaign_id uuid references public.offer_campaigns(id) on delete restrict;
create index packages_special_campaign_idx on public.packages(special_campaign_id) where special_campaign_id is not null;
alter table public.packages add constraint packages_campaign_offer check(special_campaign_id is null or (special_price is not null and special_original_price is null));
-- Writes must go through the coordinated RPCs.
revoke update(special_event) on public.packages from authenticated;
create function campaign_private.save_offer_campaign(p_id uuid,p_name text,p_days integer,p_expected_updated_at timestamptz)
returns public.offer_campaigns language plpgsql security definer set search_path='' as $$
declare c public.offer_campaigns; clean_name text:=regexp_replace(coalesce(p_name,''),'^[[:space:]]+|[[:space:]]+$','','g');
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required'; end if;
 if length(clean_name) not between 1 and 80 or clean_name ~ '[[:cntrl:]]' then raise exception 'Campaign name must be 1–80 characters'; end if;
 if p_days is not null and p_days not between 1 and 365 then raise exception 'Choose 1–365 days'; end if;
 if p_id is null then
  if p_days is null then raise exception 'Choose a campaign duration'; end if;
  insert into public.offer_campaigns(name,ends_at) values(clean_name,now()+make_interval(days=>p_days)) returning * into c;
 else
  update public.offer_campaigns set name=clean_name,ends_at=case when p_days is null then ends_at else now()+make_interval(days=>p_days) end,updated_at=clock_timestamp() where id=p_id and updated_at=p_expected_updated_at returning * into c;
  if not found then raise exception 'Campaign changed elsewhere; refresh and retry'; end if;
  update public.packages set special_event=c.name,special_until=c.ends_at where special_campaign_id=c.id;
 end if;
 return c;
end $$;
create function campaign_private.end_offer_campaign(p_id uuid,p_expected_updated_at timestamptz,p_expected_count integer)
returns public.offer_campaigns language plpgsql security definer set search_path='' as $$
declare c public.offer_campaigns;
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required'; end if;
 select * into c from public.offer_campaigns where id=p_id and updated_at=p_expected_updated_at for update;
 if not found or (select count(*) from public.packages where special_campaign_id=p_id)<>p_expected_count then raise exception 'Campaign changed elsewhere; refresh and retry'; end if;
 update public.offer_campaigns set ends_at=least(ends_at,now()),updated_at=clock_timestamp() where id=p_id returning * into c;
 update public.packages set special_until=c.ends_at where special_campaign_id=c.id;
 return c;
end $$;
create function campaign_private.set_package_campaign(p_id integer,p_campaign uuid,p_price integer,p_expected_campaign uuid,p_expected_until timestamptz,p_expected_price integer,p_expected_offer integer)
returns public.packages language plpgsql security definer set search_path='' as $$
declare c public.offer_campaigns; changed public.packages;
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required'; end if;
 -- Lock old and new campaign in stable order before touching package.
 perform 1 from public.offer_campaigns where id in (p_campaign,p_expected_campaign) order by id for update;
 if p_campaign is not null then
  select * into c from public.offer_campaigns where id=p_campaign and ends_at>now();
  if not found then raise exception 'Select an active campaign'; end if;
  if p_price is null or p_price<0 or p_price>=p_expected_price then raise exception 'Choose a lower offer price'; end if;
 end if;
 update public.packages set special_campaign_id=p_campaign,special_price=case when p_campaign is null then null else p_price end,
 special_until=c.ends_at,special_event=c.name,special_base_id=null,special_original_price=null
 where id=p_id and active and special_merged_into is null and (special_until is null or special_price is not null)
 and price=p_expected_price and special_price is not distinct from p_expected_offer and special_until is not distinct from p_expected_until
 and special_campaign_id is not distinct from p_expected_campaign returning * into changed;
 if not found then raise exception 'Package changed elsewhere; refresh and retry'; end if;
 return changed;
end $$;
create or replace function public.set_package_offer(p_id integer,p_price integer,p_days integer,p_event text,p_expected_until timestamptz,p_expected_price integer,p_expected_offer integer)
returns public.packages language plpgsql security definer set search_path='' as $$
declare changed public.packages; clean_event text;
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required'; end if;
 clean_event:=nullif(regexp_replace(coalesce(p_event,''),'^[[:space:]]+|[[:space:]]+$','','g'),'');
 if length(clean_event)>80 then raise exception 'Event name must be 80 characters or fewer'; end if;
 if p_days is not null and (p_days not between 1 and 365 or p_price is null or p_price<0 or p_price>=p_expected_price) then
  raise exception 'Choose a lower offer price and 1–365 days'; end if;
 update public.packages set special_price=case when p_days is null then null else p_price end,
 special_until=case when p_days is null then null else now()+make_interval(days=>p_days) end,
 special_event=case when p_days is null then null else clean_event end,special_base_id=null,special_original_price=null
 where id=p_id and special_campaign_id is null and active and special_merged_into is null and (special_until is null or special_price is not null)
 and price=p_expected_price and special_price is not distinct from p_expected_offer and special_until is not distinct from p_expected_until
 returning * into changed;
 if not found then raise exception 'Package changed elsewhere; refresh and retry'; end if;
 return changed;
end $$;
revoke execute on function public.set_package_offer(integer,integer,integer,text,timestamptz,integer,integer) from public,anon,authenticated;
grant execute on function public.set_package_offer(integer,integer,integer,text,timestamptz,integer,integer) to authenticated;

-- Expose only a SECURITY INVOKER wrapper; the privileged implementation is not in the Data API schema.
create function public.save_offer_campaign(p_id uuid,p_name text,p_days integer,p_expected_updated_at timestamptz)
returns public.offer_campaigns language sql security invoker set search_path='' as $$
 select * from campaign_private.save_offer_campaign(p_id,p_name,p_days,p_expected_updated_at)
$$;
revoke execute on function campaign_private.save_offer_campaign(uuid,text,integer,timestamptz) from public,anon,authenticated;
grant execute on function campaign_private.save_offer_campaign(uuid,text,integer,timestamptz) to authenticated;

-- Expose only a SECURITY INVOKER wrapper; the privileged implementation is not in the Data API schema.
create function public.end_offer_campaign(p_id uuid,p_expected_updated_at timestamptz,p_expected_count integer)
returns public.offer_campaigns language sql security invoker set search_path='' as $$
 select * from campaign_private.end_offer_campaign(p_id,p_expected_updated_at,p_expected_count)
$$;
revoke execute on function campaign_private.end_offer_campaign(uuid,timestamptz,integer) from public,anon,authenticated;
grant execute on function campaign_private.end_offer_campaign(uuid,timestamptz,integer) to authenticated;

-- Expose only a SECURITY INVOKER wrapper; the privileged implementation is not in the Data API schema.
create function public.set_package_campaign(p_id integer,p_campaign uuid,p_price integer,p_expected_campaign uuid,p_expected_until timestamptz,p_expected_price integer,p_expected_offer integer)
returns public.packages language sql security invoker set search_path='' as $$
 select * from campaign_private.set_package_campaign(p_id,p_campaign,p_price,p_expected_campaign,p_expected_until,p_expected_price,p_expected_offer)
$$;
revoke execute on function campaign_private.set_package_campaign(integer,uuid,integer,uuid,timestamptz,integer,integer) from public,anon,authenticated;
grant execute on function campaign_private.set_package_campaign(integer,uuid,integer,uuid,timestamptz,integer,integer) to authenticated;
revoke execute on function public.save_offer_campaign(uuid,text,integer,timestamptz) from public,anon,authenticated;
grant execute on function public.save_offer_campaign(uuid,text,integer,timestamptz) to authenticated;
revoke execute on function public.end_offer_campaign(uuid,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.end_offer_campaign(uuid,timestamptz,integer) to authenticated;
revoke execute on function public.set_package_campaign(integer,uuid,integer,uuid,timestamptz,integer,integer) from public,anon,authenticated;
grant execute on function public.set_package_campaign(integer,uuid,integer,uuid,timestamptz,integer,integer) to authenticated;
commit;
