-- Apply after src/in-place-specials.sql. Expose public only in the Data API.
begin;
create schema booking_private;
revoke all on schema booking_private from public,anon,authenticated;
grant usage on schema booking_private to anon,authenticated;
create table booking_private.requests(
 id uuid primary key, created_at timestamptz not null, updated_at timestamptz not null,
 name text not null, phone text not null, package_id integer not null, package_name text not null,
 price_rupees integer not null, advance_paise integer, offer_until timestamptz, offer_event text,
 shoot_at timestamptz not null, notes text not null, status text not null default 'new'
 check(status in ('new','contacted','confirmed','closed'))
);
create index booking_recent on booking_private.requests(created_at desc,id desc);
create index booking_phone_recent on booking_private.requests(phone,created_at desc);
create table booking_private.budget(
 singleton boolean primary key check(singleton), minute_at timestamptz not null, minute_count integer not null,
 day_at date not null, day_count integer not null, pruned_at timestamptz not null
);
insert into booking_private.budget values(true,'-infinity',0,'-infinity',0,'-infinity');
alter table booking_private.requests enable row level security;
alter table booking_private.budget enable row level security;
revoke all on all tables in schema booking_private from public,anon,authenticated;

create function booking_private.submit_request(p_id uuid,p_name text,p_phone text,p_package integer,
 p_day date,p_time time without time zone,p_notes text,p_quote integer,p_offer_until timestamptz,p_confirmed boolean)
returns text language plpgsql security definer set search_path='' as $$
declare n timestamptz; m timestamptz; today date; d timestamptz; phone_clean text;
 b booking_private.budget%rowtype; pkg public.packages%rowtype; price integer; deadline timestamptz;
begin
 if p_id is null or p_confirmed is distinct from true or p_name is null or octet_length(p_name)>240
    or length(btrim(p_name)) not between 2 and 80 or p_name ~ '[[:cntrl:]]'
    or p_phone is null or length(p_phone)>32 or p_phone !~ '^[+0-9 ()-]+$'
    or p_package is null or p_day is null or not isfinite(p_day)
    or p_time is null or p_time >= time '24:00' or extract(second from p_time)<>0
    or p_quote is null or octet_length(coalesce(p_notes,''))>2000 or length(coalesce(p_notes,''))>500 then
  return 'invalid';
 end if;
 phone_clean:=regexp_replace(p_phone,'[ ()-]','','g');
 if phone_clean ~ '^[6-9][0-9]{9}$' then phone_clean:='+91'||phone_clean; end if;
 if phone_clean !~ '^\+[1-9][0-9]{9,14}$' then return 'invalid'; end if;
 d:=(p_day+p_time) at time zone 'Asia/Kolkata';
 -- Serialize budget, duplicate retries and per-phone quotas.
 select * into b from booking_private.budget where singleton for update;
 n:=clock_timestamp(); m:=date_trunc('minute',n); today:=(n at time zone 'Asia/Kolkata')::date;
 if exists(select 1 from booking_private.requests where id=p_id) then return 'accepted'; end if;
 if d<=n or p_day>today+366 then return 'invalid_date'; end if;
 if (b.minute_at=m and b.minute_count>=8) or (b.day_at=today and b.day_count>=120) then return 'busy'; end if;
 if b.pruned_at<n-interval '1 day' then
  delete from booking_private.requests where shoot_at<n and status<>'confirmed' and (
    (status='closed' and updated_at<n-interval '90 days') or
    (status in ('new','contacted') and created_at<n-interval '365 days')
  );
  update booking_private.budget set pruned_at=n where singleton;
 end if;
 if (select count(*) from booking_private.requests where phone=phone_clean and created_at>n-interval '24 hours')>=3
    or (select count(*) from booking_private.requests)>=4000 then return 'busy'; end if;
 select * into pkg from public.packages where id=p_package and active and special_merged_into is null
  and (special_price is not null or special_until is null or special_until>n) for share;
 if not found then return 'quote_changed'; end if;
 deadline:=case when pkg.special_until>n then pkg.special_until else null end;
 price:=case when deadline is not null and pkg.special_price is not null then pkg.special_price else pkg.price end;
 if p_quote<>price or p_offer_until is distinct from deadline then return 'quote_changed'; end if;
 insert into booking_private.requests (id,created_at,updated_at,name,phone,package_id,package_name,price_rupees,
    advance_paise,offer_until,offer_event,shoot_at,notes)
 values(p_id,n,n,btrim(p_name),phone_clean,p_package,pkg.name,price,case when deadline is not null then price*10 end,
    deadline,case when deadline is not null then pkg.special_event end,d,btrim(coalesce(p_notes,'')));
 update booking_private.budget set minute_at=m,minute_count=case when b.minute_at=m then b.minute_count+1 else 1 end,
  day_at=today,day_count=case when b.day_at=today then b.day_count+1 else 1 end where singleton;
 return 'accepted';
end;
$$;

create function booking_private.list_requests(p_before timestamptz,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required' using errcode='42501'; end if;
 if (p_before is null) <> (p_id is null) then raise exception 'Invalid cursor' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by created_at desc,id desc) from
  (select * from booking_private.requests where p_before is null or (created_at,id)<(p_before,p_id)
   order by created_at desc,id desc limit 26) r),'[]'::jsonb);
end;
$$;

create function booking_private.change_status(p_id uuid,p_expected text,p_next text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required' using errcode='42501'; end if;
 if p_id is null or not coalesce((p_expected='new' and p_next in ('contacted','confirmed','closed'))
  or (p_expected='contacted' and p_next in ('confirmed','closed'))
  or (p_expected='confirmed' and p_next='closed'),false) then return false; end if;
 update booking_private.requests set status=p_next,updated_at=clock_timestamp() where id=p_id and status=p_expected;
 return found;
end;
$$;

create function public.submit_booking_request(p_id uuid,p_name text,p_phone text,p_package integer,
 p_day date,p_time time without time zone,p_notes text,p_quote integer,p_offer_until timestamptz,p_confirmed boolean)
returns text language sql security invoker set search_path='' as $$
 select booking_private.submit_request(p_id,p_name,p_phone,p_package,p_day,p_time,p_notes,p_quote,p_offer_until,p_confirmed)
$$;
create function public.list_booking_requests(p_before timestamptz default null,p_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$ select booking_private.list_requests(p_before,p_id) $$;
create function public.set_booking_request_status(p_id uuid,p_expected text,p_next text)
returns boolean language sql security invoker set search_path='' as $$ select booking_private.change_status(p_id,p_expected,p_next) $$;
revoke execute on all functions in schema booking_private from public,anon,authenticated;
revoke execute on function public.submit_booking_request(uuid,text,text,integer,date,time without time zone,text,integer,timestamptz,boolean),
 public.list_booking_requests(timestamptz,uuid),public.set_booking_request_status(uuid,text,text) from public,anon,authenticated;
grant execute on function public.submit_booking_request(uuid,text,text,integer,date,time without time zone,text,integer,timestamptz,boolean),
 booking_private.submit_request(uuid,text,text,integer,date,time without time zone,text,integer,timestamptz,boolean) to anon,authenticated;
grant execute on function public.list_booking_requests(timestamptz,uuid),public.set_booking_request_status(uuid,text,text),
 booking_private.list_requests(timestamptz,uuid),booking_private.change_status(uuid,text,text) to authenticated;
commit;
