create table public.packages(
 id smallint primary key check(id between 0 and 8),
 name text not null check(length(btrim(name)) between 1 and 40),
 price integer not null check(price between 0 and 999999),
 position integer not null check(position between 0 and 8),
 reel_id uuid references public.reels(id) on delete set null
);
insert into public.packages(id,name,price,position) values
(0,'Wedding Reel',949,0),(1,'Arikkuth Kalyanam',1000,1),(2,'Bride To Be',1099,2),(3,'Baby Shower',999,3),(4,'Haldi Reel',1000,4),(5,'Mehandi Reel',899,5),(6,'Birthday Reels',999,6),(7,'Rangoli',1299,7),(8,'Groom To Be',1099,8);
alter table public.reels add column package_id smallint references public.packages(id), add column sort_order integer not null default 0;
create index reels_package_idx on public.reels(package_id);
create index packages_reel_idx on public.packages(reel_id);
create table public.homepage(
 id smallint primary key check(id=1),
 headline text not null check(headline ~ E'^[^\n]{1,18}(\n[^\n]{1,18}){3}$'),
 intro text not null check(length(btrim(intro)) between 1 and 180),
 cta text not null check(length(btrim(cta)) between 1 and 30)
);
insert into public.homepage values(1,E'Your\nMoments,\nOur\nCreativity!','We shoot and edit wedding films, event highlights and short reels on iPhone.','Explore gallery');
alter table public.packages enable row level security;
revoke all on public.packages from anon,authenticated;
grant select on public.packages to anon,authenticated;
grant update(name,price,position,reel_id) on public.packages to authenticated;
create policy "Public read" on public.packages for select to anon,authenticated using(true);
create policy "Editor update" on public.packages for update to authenticated using((select public.is_editor())) with check((select public.is_editor()));
alter table public.homepage enable row level security;
revoke all on public.homepage from anon,authenticated;
grant select on public.homepage to anon,authenticated;
grant update(headline,intro,cta) on public.homepage to authenticated;
create policy "Public read" on public.homepage for select to anon,authenticated using(true);
create policy "Editor update" on public.homepage for update to authenticated using((select public.is_editor())) with check((select public.is_editor()));
create function public.order_packages(ids integer[]) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.is_editor() then raise exception 'Editor access required'; end if;
 if ids is null or cardinality(ids)<>(select count(*) from public.packages) or
 (select count(distinct x) from unnest(ids) as x where x in(select id from public.packages))<>cardinality(ids) then
 raise exception 'The list has changed. Please refresh.';
 end if;
 update public.packages as t set position=v.idx-1 from unnest(ids) with ordinality as v(id,idx) where t.id=v.id;
end $$;
revoke execute on function public.order_packages(integer[]) from public,anon;
grant execute on function public.order_packages(integer[]) to authenticated;
create function public.order_reels(ids uuid[]) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.is_editor() then raise exception 'Editor access required'; end if;
 if ids is null or cardinality(ids)<>(select count(*) from public.reels) or
 (select count(distinct x) from unnest(ids) as x where x in(select id from public.reels))<>cardinality(ids) then
 raise exception 'The list has changed. Please refresh.';
 end if;
 update public.reels as t set sort_order=v.idx-1 from unnest(ids) with ordinality as v(id,idx) where t.id=v.id;
end $$;
revoke execute on function public.order_reels(uuid[]) from public,anon;
grant execute on function public.order_reels(uuid[]) to authenticated;
