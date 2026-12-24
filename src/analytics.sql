-- Opt-in, first-party portfolio analytics. Apply after src/schema.sql.
begin;
create schema analytics_private;
revoke all on schema analytics_private from public,anon,authenticated;
create table analytics_private.analytics_sessions(
  id uuid primary key,
  arrived_at timestamptz not null,
  device text not null,
  os text not null,
  browser text not null,
  referral text not null
);
create index analytics_sessions_arrival on analytics_private.analytics_sessions(arrived_at);
create table analytics_private.analytics_events(
  sequence bigint generated always as identity primary key,
  session_id uuid not null references analytics_private.analytics_sessions(id) on delete cascade,
  received_at timestamptz not null,
  page text not null,
  reel_id uuid,
  unique nulls not distinct (session_id,page,reel_id)
);
create index analytics_events_received on analytics_private.analytics_events(received_at);
create table analytics_private.analytics_budget(
  singleton boolean primary key default true check(singleton),
  minute_at timestamptz not null, minute_count int not null,
  day_at date not null, day_count int not null, pruned_at timestamptz not null
);
insert into analytics_private.analytics_budget values(true,'-infinity',0,'-infinity',0,'-infinity');
alter table analytics_private.analytics_sessions enable row level security;
alter table analytics_private.analytics_events enable row level security;
alter table analytics_private.analytics_budget enable row level security;
revoke all on analytics_private.analytics_sessions,analytics_private.analytics_events,analytics_private.analytics_budget from public,anon,authenticated;

create function analytics_private.analytics_write(sid uuid,p text,rid uuid,d text,o text,b text,ref text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n timestamptz; m timestamptz; today date;
  budget analytics_private.analytics_budget%rowtype; first_seen timestamptz;
begin
  if sid is null or p is null or d is null or o is null or b is null or ref is null or
    octet_length(p)>12 or octet_length(d)>12 or octet_length(o)>12 or octet_length(b)>12 or octet_length(ref)>12 or
    p not in ('home','gallery','reels','packages','places','contact') or
    d not in ('phone','tablet','desktop','other') or
    o not in ('iPhone','iPad','Android','Windows','Mac','ChromeOS','Linux','Other') or
    b not in ('Safari','Chrome','Edge','Firefox','Samsung','In-app','Other') or
    ref not in ('Direct','Instagram','WhatsApp','Search','Other') or
    (rid is not null and (p<>'reels' or not exists(select 1 from public.reels r where r.id=rid))) then
    return false;
  end if;
  select * into budget from analytics_private.analytics_budget where singleton for update;
  n:=clock_timestamp();m:=date_trunc('minute',n);today:=(n at time zone 'Asia/Kolkata')::date;
  if budget.minute_at=m and budget.minute_count>=120 or budget.day_at=today and budget.day_count>=4000 then
    return false;
  end if;
  if budget.pruned_at<n-interval '1 hour' then
    delete from analytics_private.analytics_events where received_at<n-interval '30 days';
    delete from analytics_private.analytics_sessions where arrived_at<n-interval '30 days' and
      not exists(select 1 from analytics_private.analytics_events e where e.session_id=analytics_sessions.id);
    update analytics_private.analytics_budget set pruned_at=n where singleton;
  end if;
  select arrived_at into first_seen from analytics_private.analytics_sessions where id=sid;
  if first_seen<n-interval '24 hours' then return false; end if;
  if exists(select 1 from analytics_private.analytics_events where session_id=sid and page=p and reel_id is not distinct from rid) then
    return true;
  end if;
  if (select count(*) from analytics_private.analytics_events where session_id=sid)>=40 then return false;end if;
  insert into analytics_private.analytics_sessions values(sid,n,d,o,b,ref) on conflict do nothing;
  insert into analytics_private.analytics_events(session_id,received_at,page,reel_id) values(sid,n,p,rid);
  update analytics_private.analytics_budget set minute_at=m,minute_count=case when budget.minute_at=m then budget.minute_count+1 else 1 end,
    day_at=today,day_count=case when budget.day_at=today then budget.day_count+1 else 1 end where singleton;
  return true;
end;
$$;
create function public.analytics_record(session_id uuid,page_code text,reel_id uuid,device_code text,os_code text,browser_code text,referral_code text)
returns boolean language sql security invoker set search_path='' as $$
 select analytics_private.analytics_write(session_id,page_code,reel_id,device_code,os_code,browser_code,referral_code)
$$;

create function analytics_private.analytics_read(p_offset integer,p_snapshot timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare n timestamptz; snapshot_at timestamptz; start_ist timestamptz;
  result jsonb;
begin
  if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required' using errcode='42501';end if;
  if p_offset is null or p_offset<0 or p_offset>4000 or p_offset%25<>0 then raise exception 'Invalid visit page' using errcode='22023';end if;
  -- Coordinate with the serialized writer so no pre-cutoff event can commit later.
  perform 1 from analytics_private.analytics_budget where singleton for share;
  n:=clock_timestamp();
  start_ist:=date_trunc('day',n at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  snapshot_at:=coalesce(p_snapshot,n);
  if snapshot_at>n or snapshot_at<greatest(start_ist,n-interval '15 minutes') then raise exception 'Visit snapshot expired; refresh' using errcode='22023';end if;
  with today as materialized (
    select e.session_id,e.page,e.reel_id from analytics_private.analytics_events e where e.received_at>=start_ist and e.received_at<=snapshot_at
  ), sessions as materialized (
    select s.* from analytics_private.analytics_sessions s where exists(select 1 from today t where t.session_id=s.id)
  ), latest as (
    select s.*,row_number() over(order by s.arrived_at desc,s.id) as ordinal from sessions s order by s.arrived_at desc,s.id limit 25 offset p_offset
  )
  select jsonb_build_object(
    'sessions',(select count(*) from sessions),
    'offset',p_offset,'snapshot',snapshot_at,
    'pageViews',(select count(*) from today where reel_id is null),
    'reelViews',(select count(*) from today where reel_id is not null),
    'pages',coalesce((select jsonb_agg(to_jsonb(q)) from (select page,count(*) as total from today where reel_id is null group by page order by count(*) desc,page) q),'[]'::jsonb),
    'reels',coalesce((select jsonb_agg(to_jsonb(q)) from (select coalesce(r.title,'Removed reel') as name,count(*) as total
      from today t left join public.reels r on r.id=t.reel_id where t.reel_id is not null group by t.reel_id,r.title order by count(*) desc,name limit 12) q),'[]'::jsonb),
    'devices',coalesce((select jsonb_agg(to_jsonb(q)) from (select device,os,browser,count(*) as total from sessions group by device,os,browser order by count(*) desc,device,os,browser limit 24) q),'[]'::jsonb),
    'sources',coalesce((select jsonb_agg(to_jsonb(q)) from (select referral,count(*) as total from sessions group by referral order by count(*) desc,referral) q),'[]'::jsonb),
    'log',coalesce((select jsonb_agg(to_jsonb(q)-'ordinal' order by q.ordinal) from (select s.ordinal,left(s.id::text,8) as visit_code,s.arrived_at,s.device,s.os,s.browser,s.referral,
      (select jsonb_agg(jsonb_build_object('at',e.received_at,'page',e.page,'reel',case when e.reel_id is null then null else coalesce(r.title,'Removed reel') end) order by e.sequence)
      from analytics_private.analytics_events e left join public.reels r on r.id=e.reel_id
      where e.session_id=s.id and e.received_at>=snapshot_at-interval '30 days' and e.received_at<=snapshot_at) as events
      from latest s) q),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;
create function public.analytics_today(p_offset integer default 0,p_snapshot timestamptz default null)
returns jsonb language sql security invoker set search_path='' as $$ select analytics_private.analytics_read(p_offset,p_snapshot) $$;

-- The private schema is not on the Data API's exposed-schema list. USAGE
-- permits execution by the narrow public wrapper; it never grants table access.
grant usage on schema analytics_private to anon,authenticated;
revoke execute on function analytics_private.analytics_write(uuid,text,uuid,text,text,text,text),public.analytics_record(uuid,text,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function analytics_private.analytics_write(uuid,text,uuid,text,text,text,text),public.analytics_record(uuid,text,uuid,text,text,text,text) to anon,authenticated;
revoke execute on function analytics_private.analytics_read(integer,timestamptz),public.analytics_today(integer,timestamptz) from public,anon,authenticated;
grant execute on function analytics_private.analytics_read(integer,timestamptz),public.analytics_today(integer,timestamptz) to authenticated;
commit;
