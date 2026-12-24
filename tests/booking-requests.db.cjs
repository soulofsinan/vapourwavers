'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const sql=name=>fs.readFileSync(path.join(__dirname,'../src/',name),'utf8');
(async()=>{
 const db=new PGlite(),q=async(s,values)=>(await db.query(s,values)).rows[0]?.v;
 try{
  await db.exec(`
   create role anon;
   create role authenticated;
   create schema auth;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create schema storage;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
   alter table storage.objects enable row level security;
   grant usage on schema public to anon,authenticated;
   grant usage on schema storage to authenticated;
   grant select on storage.objects to authenticated;`);
  for(const s of ['schema.sql','catalog.sql','custom-packages.sql','reel-details.sql','seasonal-packages.sql','seasonal-linked-offers.sql','places-and-package-pricing.sql','standalone-special-original-price.sql','in-place-specials.sql','booking-requests.sql','booking-request-delete.sql','booking-contact-leads.sql'])await db.exec(sql(s));
  const editor='00000000-0000-4000-8000-000000000001',outsider='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000009';
  await db.exec(`insert into auth.users values ('${editor}','editor@example.invalid',now()),('${outsider}','other@example.invalid',now());
    insert into private.editors values('editor@example.invalid');
    update public.packages set special_price=899,special_until='2098-01-01T00:00:00Z',special_event='Synthetic launch' where id=0;
    set role anon`);
  const submit=(change={})=>{const a={id,name:'Example Buyer',phone:'99876 54321',pkg:0,time:'10:30',notes:'synthetic note',quote:899,until:'2098-01-01T00:00:00Z',confirmed:true,...change};
   return q("select public.submit_booking_request($1,$2,$3,$4,(now() at time zone 'Asia/Kolkata')::date+1,$5,$6,$7,$8,$9) v",
    [a.id,a.name,a.phone,a.pkg,a.time,a.notes,a.quote,a.until,a.confirmed]);};
  assert.equal(await submit({quote:1}),'quote_changed'); assert.equal(await submit({until:null}),'quote_changed');
  assert.equal(await submit({phone:'javascript:alert(1)'}),'invalid'); assert.equal(await submit({confirmed:false}),'invalid');
  assert.equal(await submit({time:'24:00'}),'invalid'); assert.equal(await submit({notes:'x'.repeat(501)}),'invalid');
  assert.equal(await submit(),'accepted');assert.equal(await submit(),'accepted');
  assert.equal(await submit({id:'00000000-0000-4000-8000-000000000010'}),'accepted');
  assert.equal(await submit({id:'00000000-0000-4000-8000-000000000011'}),'accepted');
  assert.equal(await submit({id:'00000000-0000-4000-8000-000000000012'}),'busy');
  await assert.rejects(()=>q('select * from booking_private.requests'),/permission denied/i);
  await assert.rejects(()=>q('select public.list_booking_requests()'),/permission denied/i);
  await assert.rejects(()=>q("select public.delete_booking_request($1,'new')",[id]),/permission denied/i);
  await db.exec("reset role; set role authenticated; set request.jwt.claim.sub='"+outsider+"'");
  await assert.rejects(()=>q('select public.list_booking_requests()'),/Editor access required/);
  await assert.rejects(()=>q("select public.delete_booking_request($1,'new')",[id]),/Editor access required/);
  await assert.rejects(()=>q("select public.set_booking_request_status($1,'new','confirmed')",[id]),/Editor access required/);
  await db.exec("set request.jwt.claim.sub='"+editor+"'");
  let [top]=await q('select public.list_booking_requests() v');
  assert.equal(top.name,'Example Buyer');assert.equal(top.phone,'+919987654321');assert.equal(top.price_rupees,899);
  assert.equal(top.advance_paise,8990);assert.equal(top.offer_event,'Synthetic launch');assert.match(top.shoot_at,/05:00:00/);
  assert.equal((await q('select public.list_booking_requests($1,$2) v',[top.created_at,top.id])).length,2);
  assert.equal(await q("select public.set_booking_request_status($1,'new','contacted') v",[id]),true);
  assert.equal(await q("select public.set_booking_request_status($1,'new','confirmed') v",[id]),false);
  assert.equal(await q("select public.set_booking_request_status($1,'contacted','confirmed') v",[id]),true);
  assert.equal(await q("select public.set_booking_request_status($1,'confirmed','closed') v",[id]),true);
  assert.equal(await q("select public.set_booking_request_status($1,'closed','new') v",[id]),false);
  await assert.rejects(()=>q("update booking_private.requests set name='changed'"),/permission denied/i);
  await assert.rejects(()=>q("delete from booking_private.requests where id=$1",[id]),/permission denied/i);
  assert.equal(await q("select public.delete_booking_request($1,'new') v",[id]),false);
  assert.equal(await q("select public.delete_booking_request($1,'closed') v",[id]),true);
  assert.equal(await q("select public.delete_booking_request($1,'closed') v",[id]),false);
  assert.equal((await q('select public.list_booking_requests() v')).some(row=>row.id===id),false);
  await db.exec("reset role; update public.packages set special_until=now()-interval '2 hours' where id=0; set role anon");
  const expired={id:'00000000-0000-4000-8000-000000000013',phone:'8876543210'};
  assert.equal(await submit(expired),'quote_changed');
  assert.equal(await submit({...expired,quote:949,until:null}),'accepted');
  await db.exec("reset role; update booking_private.budget set pruned_at='-infinity'");
  await db.exec(`insert into booking_private.requests(id,created_at,updated_at,name,phone,package_id,package_name,price_rupees,shoot_at,notes,status)
    select id::uuid,now()-interval '370 days',now()-interval '370 days','Synthetic','+918888888888',0,'Sample',949,shoot_at,'',status from
    (values ('00000000-0000-4000-8000-000000000020',now()+interval '1 day','new'),
    ('00000000-0000-4000-8000-000000000021',now()-interval '1 day','confirmed'),
    ('00000000-0000-4000-8000-000000000022',now()-interval '1 day','new'),
    ('00000000-0000-4000-8000-000000000023',now()-interval '1 day','closed'),
    ('00000000-0000-4000-8000-000000000024',now()+interval '1 day','closed')) as fixture(id,shoot_at,status);set role anon`);
  assert.equal(await submit({id:'00000000-0000-4000-8000-000000000014',phone:'8876543211',quote:949,until:null}),'accepted');
  await db.exec('reset role');
  const kept=await q("select array_agg(right(id::text,2) order by id) v from booking_private.requests where name='Synthetic'");
  assert.deepEqual(kept,['20','21','24']);
  await db.exec("update booking_private.budget set minute_count=0,day_count=0;set role anon");
  const lead=(id,kind,phone,consent=true)=>q('select public.submit_contact_request($1,$2,$3,$4,$5,$6) v',[id,kind,'Synthetic Lead',phone,'note',consent]);
  const lid='00000000-0000-4000-8000-000000000031',cid='00000000-0000-4000-8000-000000000032';
  assert.equal(await lead(lid,'booking','9987654321'),'invalid');
  assert.equal(await lead(lid,'talk','9987654321',false),'invalid');
  assert.equal(await lead(lid,'talk','9987654321'),'accepted'); // two existing bookings share this quota
  assert.equal(await lead(lid,'talk','9987654321'),'accepted');
  assert.equal(await lead(cid,'callback','9987654321'),'busy');
  assert.equal(await lead(cid,'callback','9987654322'),'accepted');
  await assert.rejects(()=>q('select public.list_booking_requests()'),/permission denied/i);
  await db.exec("reset role;set role authenticated;set request.jwt.claim.sub='"+editor+"'");
  const typed=await q('select public.list_booking_requests() v');
  assert.equal(typed.find(row=>row.id===lid).request_kind,'talk');
  assert.equal(typed.find(row=>row.id===cid).request_kind,'callback');
  assert.equal(typed.find(row=>row.id===cid).shoot_at,null);
  assert.equal(typed.find(row=>row.id===cid).price_rupees,null);
  assert.ok(typed.some(row=>row.request_kind==='booking'&&row.package_name));
  assert.equal(await q("select public.set_booking_request_status($1,'new','contacted') v",[lid]),true);
  assert.equal(await q("select public.delete_booking_request($1,'contacted') v",[lid]),true);
  console.log('Booking SQL: public submit, private rows, editor gate, offer snapshots/expiry, idempotency, rates, pagination, status CAS.');
 }finally{await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
