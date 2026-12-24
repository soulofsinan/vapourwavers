-- Add typed contact requests after booking-request-delete.sql. Existing requests remain bookings.
begin;
alter table booking_private.requests
 add column request_kind text not null default 'booking' check(request_kind in ('booking','talk','callback')),
 alter column package_id drop not null, alter column package_name drop not null,
 alter column price_rupees drop not null, alter column shoot_at drop not null;
alter table booking_private.requests add constraint request_payload_shape check(
 (request_kind='booking' and package_id is not null and package_name is not null and price_rupees is not null and shoot_at is not null)
 or (request_kind in ('talk','callback') and package_id is null and package_name is null and price_rupees is null and shoot_at is null
 and advance_paise is null and offer_until is null and offer_event is null)
);
create or replace function booking_private.submit_request(p_id uuid,p_name text,p_phone text,p_package integer,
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
  delete from booking_private.requests where coalesce(shoot_at,created_at)<n and status<>'confirmed' and (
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

create function booking_private.submit_lead(p_id uuid,p_kind text,p_name text,p_phone text,p_notes text,p_confirmed boolean)
returns text language plpgsql security definer set search_path='' as $$
declare n timestamptz; m timestamptz; today date; phone_clean text; b booking_private.budget%rowtype;
begin
 if p_id is null or p_kind is null or p_kind not in ('talk','callback') or p_confirmed is distinct from true
 or p_name is null or octet_length(p_name)>240 or length(btrim(p_name)) not between 2 and 80 or p_name ~ '[[:cntrl:]]'
 or p_phone is null or length(p_phone)>32 or p_phone !~ '^[+0-9 ()-]+$'
 or octet_length(coalesce(p_notes,''))>2000 or length(coalesce(p_notes,''))>500 then return 'invalid'; end if;
 phone_clean:=regexp_replace(p_phone,'[ ()-]','','g');
 if phone_clean ~ '^[6-9][0-9]{9}$' then phone_clean:='+91'||phone_clean;end if;
 if phone_clean !~ '^\+[1-9][0-9]{9,14}$' then return 'invalid';end if;
 select * into b from booking_private.budget where singleton for update;
 n:=clock_timestamp();m:=date_trunc('minute',n);today:=(n at time zone 'Asia/Kolkata')::date;
 if exists(select 1 from booking_private.requests where id=p_id) then return 'accepted';end if;
 if (b.minute_at=m and b.minute_count>=8) or (b.day_at=today and b.day_count>=120) then return 'busy';end if;
 if b.pruned_at<n-interval '1 day' then
  delete from booking_private.requests where coalesce(shoot_at,created_at)<n and status<>'confirmed' and (
    (status='closed' and updated_at<n-interval '90 days') or
    (status in ('new','contacted') and created_at<n-interval '365 days'));
  update booking_private.budget set pruned_at=n where singleton;
 end if;
 if (select count(*) from booking_private.requests where phone=phone_clean and created_at>n-interval '24 hours')>=3
 or (select count(*) from booking_private.requests)>=4000 then return 'busy';end if;
 insert into booking_private.requests(id,created_at,updated_at,name,phone,notes,request_kind)
 values(p_id,n,n,btrim(p_name),phone_clean,btrim(coalesce(p_notes,'')),p_kind);
 update booking_private.budget set minute_at=m,minute_count=case when b.minute_at=m then b.minute_count+1 else 1 end,
 day_at=today,day_count=case when b.day_at=today then b.day_count+1 else 1 end where singleton;
 return 'accepted';
end;
$$;
create function public.submit_contact_request(p_id uuid,p_kind text,p_name text,p_phone text,p_notes text,p_confirmed boolean)
returns text language sql security invoker set search_path='' as $$
 select booking_private.submit_lead(p_id,p_kind,p_name,p_phone,p_notes,p_confirmed)
$$;
revoke execute on function booking_private.submit_lead(uuid,text,text,text,text,boolean),public.submit_contact_request(uuid,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function booking_private.submit_lead(uuid,text,text,text,text,boolean),public.submit_contact_request(uuid,text,text,text,text,boolean) to anon,authenticated;
commit;
