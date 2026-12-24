-- Replace visitor-level collection with bounded, first-party daily aggregates.
-- Run after the v42 analytics migration; no legacy records are modified or deleted.
begin;
revoke execute on function public.analytics_record(uuid,text,uuid,text,text,text,text),analytics_private.analytics_write(uuid,text,uuid,text,text,text,text) from public,anon,authenticated;
revoke execute on function public.analytics_today(integer,timestamptz),analytics_private.analytics_read(integer,timestamptz) from public,anon,authenticated;

create schema aggregate_private;
revoke all on schema aggregate_private from public,anon,authenticated;
create table aggregate_private.daily_analytics(
 period_code text not null check(period_code in ('day','month','year','all')),
 period_start date not null,
 event_code text not null,
 page_code text not null,
 reel_id uuid,
 device_code text not null,
 count bigint not null,
 unique nulls not distinct (period_code,period_start,event_code,page_code,reel_id,device_code)
);
create table aggregate_private.analytics_budget(
 singleton boolean primary key default true check(singleton),
 minute_at timestamptz not null,minute_count integer not null,
 day_at date not null,day_count integer not null,started_on date
);
insert into aggregate_private.analytics_budget values(true,'-infinity',0,'-infinity',0,null);
alter table aggregate_private.daily_analytics enable row level security;
alter table aggregate_private.analytics_budget enable row level security;
revoke all on aggregate_private.daily_analytics,aggregate_private.analytics_budget from public,anon,authenticated;

create function aggregate_private.record_count(event_name text,page_name text,reel uuid,device_name text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n timestamptz;m timestamptz;today date;month_start date;year_start date;budget aggregate_private.analytics_budget%rowtype;
begin
 if event_name is null or page_name is null or device_name is null or
    octet_length(event_name)>12 or octet_length(page_name)>12 or octet_length(device_name)>12 or
    event_name not in ('visit','page','reel') or
    page_name not in ('home','gallery','reels','packages','places','contact') or
    device_name not in ('phone','tablet','desktop','other') or
    (event_name='reel' and (page_name<>'reels' or reel is null or not exists(select 1 from public.reels r where r.id=reel))) or
    (event_name<>'reel' and reel is not null) then return false;end if;
 select * into budget from aggregate_private.analytics_budget where singleton for update;
 n:=clock_timestamp();m:=date_trunc('minute',n);today:=(n at time zone 'Asia/Kolkata')::date;month_start:=date_trunc('month',today)::date;year_start:=date_trunc('year',today)::date;
 if budget.minute_at=m and budget.minute_count>=120 or budget.day_at=today and budget.day_count>=4000 then return false;end if;
 if budget.day_at<>today then
  delete from aggregate_private.daily_analytics where
   period_code='day' and period_start<>today or
   period_code='month' and period_start<>month_start or
   period_code='year' and period_start<>year_start;
  -- Retain totals but stop retaining removed reel IDs.
  insert into aggregate_private.daily_analytics(period_code,period_start,event_code,page_code,reel_id,device_code,count)
  select period_code,period_start,event_code,page_code,null,device_code,sum(count)
  from aggregate_private.daily_analytics a where a.reel_id is not null and not exists(select 1 from public.reels r where r.id=a.reel_id)
  group by period_code,period_start,event_code,page_code,device_code
  on conflict(period_code,period_start,event_code,page_code,reel_id,device_code)
   do update set count=daily_analytics.count+excluded.count;
  delete from aggregate_private.daily_analytics a where a.reel_id is not null and not exists(select 1 from public.reels r where r.id=a.reel_id);
 end if;
 insert into aggregate_private.daily_analytics(period_code,period_start,event_code,page_code,reel_id,device_code,count)
 select p.code,p.start,event_name,page_name,reel,device_name,1
 from (values ('day',today),('month',month_start),('year',year_start),('all',date '0001-01-01')) p(code,start)
 on conflict(period_code,period_start,event_code,page_code,reel_id,device_code) do update set count=daily_analytics.count+1;
 update aggregate_private.analytics_budget set minute_at=m,minute_count=case when budget.minute_at=m then budget.minute_count+1 else 1 end,
 day_at=today,day_count=case when budget.day_at=today then budget.day_count+1 else 1 end,started_on=coalesce(budget.started_on,today) where singleton;
 return true;
end;
$$;
create function public.analytics_count(event_code text,page_code text,reel_id uuid,device_code text)
returns boolean language sql security invoker set search_path='' as $$
 select aggregate_private.record_count(event_code,page_code,reel_id,device_code)
$$;
create function aggregate_private.analytics_report(period text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare today date:=(clock_timestamp() at time zone 'Asia/Kolkata')::date;selected_start date;result jsonb;
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required' using errcode='42501';end if;
 if period is null or period not in ('day','month','year','all') then raise exception 'Invalid analytics period' using errcode='22023';end if;
 selected_start:=case period when 'day' then today when 'month' then date_trunc('month',today)::date when 'year' then date_trunc('year',today)::date else date '0001-01-01' end;
 with items as materialized (select * from aggregate_private.daily_analytics a where a.period_code=period and a.period_start=selected_start)
 select jsonb_build_object(
  'since',(select started_on from aggregate_private.analytics_budget where singleton),
  'visits',coalesce((select sum(count) from items where event_code='visit'),0),
  'pageViews',coalesce((select sum(count) from items where event_code='page'),0),
  'reelViews',coalesce((select sum(count) from items where event_code='reel'),0),
  'pages',coalesce((select jsonb_agg(to_jsonb(q)) from (select page_code as page,sum(count) as total from items where event_code='page' group by page_code order by sum(count) desc,page_code) q),'[]'::jsonb),
  'reels',coalesce((select jsonb_agg(to_jsonb(q)) from (select coalesce(r.title,'Removed reel') as name,sum(i.count) as total from items i left join public.reels r on r.id=i.reel_id where i.event_code='reel' group by r.id,r.title order by sum(i.count) desc,name limit 12) q),'[]'::jsonb),
  'devices',coalesce((select jsonb_agg(to_jsonb(q)) from (select device_code as device,sum(count) as total from items where event_code='page' group by device_code order by sum(count) desc,device_code) q),'[]'::jsonb)
 ) into result;
 return result;
end;
$$;
create function public.analytics_aggregate(period_code text default 'day')
returns jsonb language sql security invoker set search_path='' as $$ select aggregate_private.analytics_report(period_code) $$;
grant usage on schema aggregate_private to anon,authenticated;
revoke execute on function aggregate_private.record_count(text,text,uuid,text),public.analytics_count(text,text,uuid,text) from public,anon,authenticated;
grant execute on function aggregate_private.record_count(text,text,uuid,text),public.analytics_count(text,text,uuid,text) to anon,authenticated;
revoke execute on function aggregate_private.analytics_report(text),public.analytics_aggregate(text) from public,anon,authenticated;
grant execute on function aggregate_private.analytics_report(text),public.analytics_aggregate(text) to authenticated;
commit;
