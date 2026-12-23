'use strict';
// Isolated PostgreSQL/WASM schema test. It creates only synthetic users, media
// and catalog records and never connects to the production Supabase project.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const sql=name=>fs.readFileSync(path.join(__dirname,'../src/',name),'utf8');
(async()=>{
 const db=new PGlite();
 const q=async statement=>(await db.query(statement)).rows;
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
    grant select on storage.objects to authenticated;
  `);
  await db.exec(sql('schema.sql'));
  await db.exec(sql('catalog.sql'));
  await db.exec(sql('custom-packages.sql'));
  await db.exec(sql('site-copy.sql'));
  await db.exec(sql('delete-package.sql'));
  await db.exec(sql('storage-usage.sql'));
  await db.exec(`
    insert into auth.users values
      ('00000000-0000-4000-8000-000000000001','approved@example.invalid',now()),
      ('00000000-0000-4000-8000-000000000002','unapproved@example.invalid',now());
    insert into private.editors values('approved@example.invalid');
    insert into public.reels(id,title,section,movie,cover,package_id) values
      ('00000000-0000-4000-8000-000000000009','Test reel','Test','00000000-0000-4000-8000-000000000003.mp4','00000000-0000-4000-8000-000000000004.jpg',0);
  `);
  await db.exec(sql('reel-details.sql'));
  await db.exec("set role authenticated; set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001'");
  assert.deepEqual((await q("select public.media_storage_usage() as usage"))[0].usage,{bytes_used:0,object_count:0,unknown_count:0});
  await db.exec("reset role; insert into storage.objects(bucket_id,name,metadata) values ('films','test1','{\"size\":30000000}'),('films','test2','{\"size\":554512}'),('films','test3','{}'),('other','ignored','{\"size\":999999999}'); set role authenticated");
  assert.deepEqual((await q("select public.media_storage_usage() as usage"))[0].usage,{bytes_used:30554512,object_count:3,unknown_count:1});
  await db.exec("reset role; update storage.objects set metadata='{\"size\":0}' where name='test3'; set role authenticated");
  assert.deepEqual((await q("select public.media_storage_usage() as usage"))[0].usage,{bytes_used:30554512,object_count:3,unknown_count:0});
  await db.exec("insert into public.site_copy(key,value) values('brand','Private test brand'),('contact_phone','+91 90000 00000')");
  await db.exec("insert into public.site_copy(key,value) values('brand','Updated test brand') on conflict(key) do update set value=excluded.value");
  await assert.rejects(()=>q("insert into public.site_copy(key,value) values('contact_phone','not a phone') on conflict(key) do update set value=excluded.value"));
  await assert.rejects(()=>q("insert into public.site_copy(key,value) values('brand',repeat('x',1001)) on conflict(key) do update set value=excluded.value"));
  const created=(await q("select * from public.create_package('  Custom package  ', 1500, 'Edit and delivery')"))[0];
  assert.equal(created.name,'Custom package');assert.equal(created.price,1500);assert.equal(created.id,9);assert.equal(created.description,'Edit and delivery');assert(created.active);
  const second=(await q("select * from public.create_package('Second',0,'')"))[0];assert.equal(second.id,10);assert.equal(second.position,10);
  // Legacy reels keep null details; new uploads require complete, valid details and an active package.
  assert.deepEqual((await q("select place,amount,description from public.reels"))[0],{place:null,amount:null,description:''});
  const insertReel="insert into public.reels(title,section,youtube,cover,package_id,place,amount,description) values ";
  const reelPrefix="('New reel','Event','9bZkp7q19f0','00000000-0000-4000-8000-000000000009.jpg',";
  await assert.rejects(()=>q(insertReel+reelPrefix+"9,null,1200,'')"));
  await assert.rejects(()=>q(insertReel+reelPrefix+"9,'Calicut',null,'')"));
  await assert.rejects(()=>q(insertReel+reelPrefix+"null,'Calicut',1200,'')"));
  await assert.rejects(()=>q(insertReel+reelPrefix+"9,'Calicut',-1,'')"));
  await assert.rejects(()=>q(insertReel+reelPrefix+"9,'   ',1200,'')"));
  await assert.rejects(()=>q(insertReel+reelPrefix+"9,'Calicut',1200,repeat('x',1001))"));
  await db.exec("update public.packages set active=false where id=9");
  await assert.rejects(()=>q(insertReel+reelPrefix+"9,'Calicut',1200,'')"));
  await db.exec("update public.packages set active=true where id=9");
  await db.exec(insertReel+reelPrefix+"9,'Calicut',1200,'New campaign')");
  assert.deepEqual((await q("select place,amount,description from public.reels where title='New reel'"))[0],{place:'Calicut',amount:1200,description:'New campaign'});
  await db.exec("update public.reels set place='Kozhikode',amount=1400,description='Updated' where title='New reel'");
  assert.deepEqual((await q("select place,amount,description from public.reels where title='New reel'"))[0],{place:'Kozhikode',amount:1400,description:'Updated'});
  await db.exec("delete from public.reels where title='New reel'");
  await db.exec("update public.reels set place='Kozhikode',amount=1000,description='Legacy details added' where title='Test reel'");
  // Archive a default without changing the reel's foreign key.
  await db.exec("update public.packages set active=false where id=0");
  assert.equal((await q("select package_id from public.reels"))[0].package_id,0);
  assert.equal((await q("select count(*)::int as count from public.packages"))[0].count,11);
  await db.exec("select public.order_packages(ARRAY[10,9,0,1,2,3,4,5,6,7,8])");
  assert.equal((await q("select position from public.packages where id=10"))[0].position,0);
  await assert.rejects(()=>q("select public.create_package('Invalid',-1,'')"));
  await assert.rejects(()=>q("select public.create_package('Invalid',1,repeat('x',501))"));
  await db.exec("reset role; set role anon");
  assert.equal((await q("select count(*)::int as count from public.packages"))[0].count,10);
  assert.equal((await q("select count(*)::int as count from public.reels"))[0].count,1);
  assert.equal((await q("select value from public.site_copy where key='brand'"))[0].value,'Updated test brand');
  await assert.rejects(()=>q("update public.site_copy set value='Bad' where key='brand'"));
  await assert.rejects(()=>q("select public.create_package('Bad',100,'')"));
  await assert.rejects(()=>q("delete from public.packages where id=9 returning id"));
  await assert.rejects(()=>q("select public.media_storage_usage()"));
  await db.exec("reset role; set role authenticated; set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002'");
  assert.equal((await q("select count(*)::int as count from public.packages"))[0].count,10);
  await assert.rejects(()=>q("select public.create_package('Bad',100,'')"));
  await assert.rejects(()=>q("insert into public.site_copy(key,value) values('brand','Bad') on conflict(key) do update set value=excluded.value"));
  assert.equal((await q("update public.site_copy set value='Bad' where key='brand' returning key")).length,0);
  await assert.rejects(()=>q("insert into public.packages(name,price,position,description) values('Bad',10,11,'')"));
  assert.equal((await q("update public.packages set active=false where id=9 returning id")).length,0);
  assert.equal((await q("delete from public.packages where id=9 returning id")).length,0);
  assert.equal((await q("delete from public.packages where id=0 returning id")).length,0);
  await assert.rejects(()=>q("select public.media_storage_usage()"));
  await db.exec("reset role; set role authenticated; set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001'");
  await db.exec("update public.packages set active=true where id=0");
  await db.exec("reset role; set role anon");
  assert.equal((await q("select count(*)::int as count from public.packages"))[0].count,11);
  await db.exec("reset role; set role authenticated; set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001'");
  await db.exec("update public.packages set reel_id='00000000-0000-4000-8000-000000000009' where id=0");
  const before=(await q("select * from public.reels"))[0];
  assert.deepEqual(await q("delete from public.packages where id=0 returning id"),[{id:0}]);
  const after=(await q("select * from public.reels"))[0];assert.deepEqual(after,{...before,package_id:null});
  await db.exec("update public.packages set active=false where id=9");
  assert.deepEqual(await q("delete from public.packages where id=9 returning id"),[{id:9}]);
  const remaining=await q("select id from public.packages order by position");
  await db.exec("select public.order_packages(ARRAY["+remaining.map(r=>r.id).join(',')+"])");
  await db.exec("reset role; set role anon");
  assert.equal((await q("select count(*)::int as count from public.packages"))[0].count,9);
  assert.equal((await q("select count(*)::int as count from public.reels"))[0].count,1);
  console.log('PASS isolated catalog migration: creation beyond nine, price/details validation, order, archive/restore/delete, preserved reel, editable website copy and editor-only writes and media storage usage, required/editable reel details and legacy retention.');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
