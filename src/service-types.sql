-- Reusable custom service types. Existing packages remain unclassified;
-- existing campaigns remain applicable to all service types.
begin;
create table public.service_types (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(name) between 1 and 60 and name=btrim(name) and name !~ '[[:cntrl:]]')
);
create unique index service_types_name_idx on public.service_types(lower(name));
insert into public.service_types(id,name) values
 ('00000000-0000-4000-8000-000000000101','Shoot + Edit'),
 ('00000000-0000-4000-8000-000000000102','Editing Only'),
 ('00000000-0000-4000-8000-000000000103','Shoot Only');
alter table public.service_types enable row level security;
revoke all on public.service_types from public,anon,authenticated;
grant select on public.service_types to authenticated;
create policy "Editors read service types" on public.service_types for select to authenticated using((select public.is_editor()));
alter table public.packages add column service_type_id uuid references public.service_types(id) on delete restrict;
alter table public.offer_campaigns add column service_type_id uuid references public.service_types(id) on delete restrict;
grant update(service_type_id) on public.packages to authenticated;
create function campaign_private.create_service_type(p_name text)
returns public.service_types language plpgsql security definer set search_path='' as $$
declare clean text:=regexp_replace(btrim(coalesce(p_name,'')),'[[:space:]]+',' ','g'); r public.service_types;
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required'; end if;
 clean:=btrim(clean);
 if length(clean) not between 1 and 60 or clean ~ '[[:cntrl:]]' then raise exception 'Enter a service type of 1–60 characters'; end if;
 perform pg_catalog.pg_advisory_xact_lock(627340119);
 select * into r from public.service_types where lower(name)=lower(clean);
 if found then return r; end if;
 if (select count(*) from public.service_types)>=100 then raise exception 'Service type limit reached (100)'; end if;
 insert into public.service_types(name) values(clean) returning * into r;
 return r;
end $$;
create function public.create_service_type(p_name text)
returns public.service_types language sql security invoker set search_path='' as $$
 select * from campaign_private.create_service_type(p_name)
$$;
revoke execute on function campaign_private.create_service_type(text),public.create_service_type(text) from public,anon,authenticated;
grant execute on function campaign_private.create_service_type(text),public.create_service_type(text) to authenticated;

-- Validate both sides, including direct editor updates of a package.
-- The locked campaign row serializes link changes and campaign type changes.
create function campaign_private.package_service_compatible()
returns trigger language plpgsql security definer set search_path='' as $$
declare required_type uuid;
begin
 if new.special_campaign_id is not null then
  select service_type_id into required_type from public.offer_campaigns where id=new.special_campaign_id for share;
  if required_type is not null and required_type is distinct from new.service_type_id then
   raise exception 'This campaign requires a different service type. End the linked offer before changing the package service type.';
  end if;
 end if;
 return new;
end $$;
create trigger package_service_compatible before insert or update of service_type_id,special_campaign_id
 on public.packages for each row execute function campaign_private.package_service_compatible();
create function campaign_private.campaign_service_compatible()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.service_type_id is not null and exists(
  select 1 from public.packages where special_campaign_id=new.id and service_type_id is distinct from new.service_type_id
 ) then raise exception 'Linked packages use a different service type. End their linked offers before changing the campaign service type.'; end if;
 return new;
end $$;
create trigger campaign_service_compatible before update of service_type_id
 on public.offer_campaigns for each row execute function campaign_private.campaign_service_compatible();
revoke execute on function campaign_private.package_service_compatible(),campaign_private.campaign_service_compatible() from public,anon,authenticated;

-- New package creation is atomic, with prior create_package API unchanged.
create function campaign_private.create_package_typed(p_name text,p_price integer,p_description text,p_service_type uuid)
returns public.packages language plpgsql security definer set search_path='' as $$
declare r public.packages;
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required'; end if;
 r:=public.create_package(p_name,p_price,p_description);
 update public.packages set service_type_id=p_service_type where id=r.id returning * into r;
 return r;
end $$;
create function public.create_package_typed(p_name text,p_price integer,p_description text,p_service_type uuid)
returns public.packages language sql security invoker set search_path='' as $$
 select * from campaign_private.create_package_typed(p_name,p_price,p_description,p_service_type)
$$;
revoke execute on function campaign_private.create_package_typed(text,integer,text,uuid),public.create_package_typed(text,integer,text,uuid) from public,anon,authenticated;
grant execute on function campaign_private.create_package_typed(text,integer,text,uuid),public.create_package_typed(text,integer,text,uuid) to authenticated;
-- Preserve the old RPC for older clients; a typed save updates atomically and
-- uses the same optimistic timestamp guard and shared package expiry cascade.
create function campaign_private.save_offer_campaign_typed(p_id uuid,p_name text,p_days integer,p_expected_updated_at timestamptz,p_service_type uuid)
returns public.offer_campaigns language plpgsql security definer set search_path='' as $$
declare r public.offer_campaigns;
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required'; end if;
 r:=campaign_private.save_offer_campaign(p_id,p_name,p_days,p_expected_updated_at);
 update public.offer_campaigns set service_type_id=p_service_type where id=r.id returning * into r;
 return r;
end $$;
create function public.save_offer_campaign_typed(p_id uuid,p_name text,p_days integer,p_expected_updated_at timestamptz,p_service_type uuid)
returns public.offer_campaigns language sql security invoker set search_path='' as $$
 select * from campaign_private.save_offer_campaign_typed(p_id,p_name,p_days,p_expected_updated_at,p_service_type)
$$;
revoke execute on function campaign_private.save_offer_campaign_typed(uuid,text,integer,timestamptz,uuid),public.save_offer_campaign_typed(uuid,text,integer,timestamptz,uuid) from public,anon,authenticated;
grant execute on function campaign_private.save_offer_campaign_typed(uuid,text,integer,timestamptz,uuid),public.save_offer_campaign_typed(uuid,text,integer,timestamptz,uuid) to authenticated;
commit;
