'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const sql=name=>fs.readFileSync(path.join(__dirname,'../src/',name),'utf8');
(async()=>{
 const db=new PGlite(),q=async(s)=>(await db.query(s)).rows;
 const r1='00000000-0000-4000-8000-000000000009',r2='00000000-0000-4000-8000-000000000010';
 const t1='11111111-1111-4111-8111-111111111111',t2='22222222-2222-4222-8222-222222222222';
 const editor='00000000-0000-4000-8000-000000000001',ordinary='00000000-0000-4000-8000-000000000002';
 const role=async(name,uid='')=>db.exec("reset role;set role "+name+";set request.jwt.claim.sub='"+uid+"'");
 const data=async(fn,args)=>(await q("select public."+fn+"("+args+") as result"))[0].result;
 const engagement=(r,t)=>data('reel_engagement',"'"+r+"','"+t+"'");
 const toggle=(r,t,state)=>data('set_reel_like',"'"+r+"','"+t+"',"+state);
 const comment=(r,t,name,body)=>data('submit_reel_comment',"'"+r+"','"+t+"',"+name+","+body);
 try{
  await db.exec(`
    create role anon;create role authenticated;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
    alter table storage.objects enable row level security;
    grant usage on schema public to anon,authenticated;
  `);
  for(const migration of ['schema.sql','catalog.sql','custom-packages.sql','site-copy.sql','delete-package.sql','storage-usage.sql','reel-details.sql','reel-engagement.sql'])await db.exec(sql(migration));
  await db.exec(`
   insert into auth.users values ('${editor}','approved@example.invalid',now()),('${ordinary}','visitor@example.invalid',now());
   insert into private.editors values('approved@example.invalid');
   insert into public.reels(id,title,section,youtube,cover,package_id,place,amount) values
    ('${r1}','One','Films','9bZkp7q19f0','00000000-0000-4000-8000-000000000004.jpg',0,'Calicut',100),
    ('${r2}','Two','Films','9bZkp7q19f0','00000000-0000-4000-8000-000000000005.jpg',1,'Calicut',200);
  `);
  await role('anon');
  assert.deepEqual(await engagement(r1,t1),{liked:false,like_count:0,comment_count:0,comments:[]});
  assert.deepEqual(await toggle(r1,t1,true),{liked:true,like_count:1});
  assert.deepEqual(await toggle(r1,t1,true),{liked:true,like_count:1});
  assert.deepEqual(await toggle(r1,t2,true),{liked:true,like_count:2});
  assert.equal((await engagement(r1,t2)).liked,true);
  assert.deepEqual(await toggle(r1,t1,false),{liked:false,like_count:1});
  assert.deepEqual(await toggle(r1,t1,false),{liked:false,like_count:1});
  assert.equal((await engagement(r1,t1)).liked,false);
  await assert.rejects(()=>toggle(r1,t1,'null'));
  await assert.rejects(()=>engagement(r1,'00000000-0000-0000-0000-000000000000'));
  await assert.rejects(()=>engagement(t2,t1));
  assert.deepEqual(await comment(r1,t1,"' Alice '","' Nice edit! '"),{status:'published'});
  assert.deepEqual(await comment(r1,t2,'null',"'Wonderful'"),{status:'published'});
  assert.equal((await engagement(r1,t1)).comment_count,2);
  assert.equal((await engagement(r1,t1)).comments.length,2);
  await assert.rejects(()=>comment(r1,t1,"''","'  '"));
  await assert.rejects(()=>comment(r1,t1,"repeat('x',61)","'valid'"));
  await assert.rejects(()=>comment(r1,t1,"''","repeat('x',501)"));
  await assert.rejects(()=>q('select * from public.reel_comments'));
  await assert.rejects(()=>q('select * from private.reel_likes'));
  await assert.rejects(()=>q("delete from public.reel_comments"));
  await assert.rejects(()=>data('reset_reel_likes',"'"+r1+"'"));
  await role('authenticated',ordinary);
  assert.equal((await q('select id,name,body,status from public.reel_comments')).length,0);
  assert.equal((await q("delete from public.reel_comments returning id")).length,0);
  await assert.rejects(()=>data('reset_reel_likes',"'"+r1+"'"));
  await assert.rejects(()=>q('select browser_token from public.reel_comments'));
  await assert.rejects(()=>q("insert into public.reel_comments(reel_id,browser_token,body,status) values ('"+r1+"','"+t1+"','bad','approved')"));
  await role('authenticated',editor);
  const rows=await q('select id,reel_id,name,body,status from public.reel_comments order by name');
  assert.equal(rows.length,2);assert.equal(rows[1].name,'Alice');assert.equal(rows[1].body,'Nice edit!');
  assert(rows.every(r=>r.status==='approved'));
  await assert.rejects(()=>q('select browser_token from public.reel_comments'));
  await assert.rejects(()=>q("update public.reel_comments set body='bad'"));
  await assert.rejects(()=>q("update public.reel_comments set status='bad'"));
  await assert.rejects(()=>q("update public.reel_comments set status='approved'"));
  await role('anon');
  const view=await engagement(r1,t1);assert.equal(view.comment_count,2);assert.equal(view.comments.length,2);
  assert(view.comments.some(c=>c.name==='Anonymous'));assert(view.comments.some(c=>c.name==='Alice'));
  assert(view.comments.every(c=>Object.keys(c).sort().join(',')==='body,created_at,id,name'));
  const gallery=await q("select * from public.gallery_engagement(array['"+r1+"','"+r2+"','"+r1+"']::uuid[]) order by reel_id");
  assert.deepEqual(gallery,[{reel_id:r1,like_count:1,comment_count:2},{reel_id:r2,like_count:0,comment_count:0}]);
  await assert.rejects(()=>q("select * from public.gallery_engagement(array_fill('"+r1+"'::uuid,array[101]))"));
  await assert.rejects(()=>q("select * from public.gallery_engagement(array[null::uuid])"));
  await toggle(r2,t1,true);
  await role('authenticated',editor);assert.deepEqual(await data('reset_reel_likes',"'"+r1+"'"),{like_count:0});
  await role('anon');assert.equal((await engagement(r1,t2)).like_count,0);assert.equal((await engagement(r1,t2)).liked,false);
  assert.equal((await engagement(r1,t1)).comment_count,2);assert.equal((await engagement(r2,t1)).like_count,1);
  await role('authenticated',editor);await db.exec("delete from public.reel_comments where name='Alice'");
  await role('anon');assert.equal((await engagement(r1,t1)).comment_count,1);
  await toggle(r1,t2,true);
  // Per-token rate controls; idempotent likes don't count as mutations.
  for(let i=0;i<4;i++)await comment(r1,t1,"''","'Reply "+i+"'");
  await assert.rejects(()=>comment(r2,t1,"''","'Over token quota'"),/Too many interactions/);
  await db.exec("reset role; insert into private.engagement_events(kind,reel_id,browser_token) select 'comment','"+r2+"',gen_random_uuid() from generate_series(1,20)");
  await role('anon');await assert.rejects(()=>comment(r2,t2,"''","'Over reel quota'"),/Too many interactions/);
  await db.exec("reset role; insert into private.engagement_events(kind,reel_id,browser_token) select 'comment','"+r2+"',gen_random_uuid() from generate_series(1,80)");
  await role('anon');await assert.rejects(()=>comment(r1,t2,"''","'Over global quota'"),/Too many interactions/);
  // Old events are pruned and don't consume the rolling window.
  await db.exec("reset role;update private.engagement_events set created_at=now()-interval '2 hours'");
  await role('anon');await comment(r1,t1,"''","'New window'");
  await db.exec("reset role");
  assert.equal((await q('select count(*)::int as n from private.engagement_events'))[0].n,1);
  // Bound the public list, but show a complete approved count.
  await db.exec("insert into public.reel_comments(reel_id,browser_token,name,body,status) select '"+r1+"','"+t1+"','Test','Approved '||i,'approved' from generate_series(1,105) i");
  await role('anon');const large=await engagement(r1,t1);assert.equal(large.comment_count,111);assert.equal(large.comments.length,100);
  await role('authenticated',editor);await db.exec("delete from public.reel_comments where name='Test'");
  // Removing the reel cleans all private engagement automatically.
  await db.exec("delete from public.reels where id='"+r1+"'");
  await db.exec("reset role");
  assert.equal((await q("select count(*)::int as n from private.reel_likes where reel_id='"+r1+"'"))[0].n,0);
  assert.equal((await q("select count(*)::int as n from public.reel_comments where reel_id='"+r1+"'"))[0].n,0);
  assert.equal((await q("select count(*)::int as n from private.engagement_events where reel_id='"+r1+"'"))[0].n,0);
  console.log('PASS isolated engagement SQL: idempotent likes, instant public comments and anonymous privacy, editor-only deletion/reset, bounded aggregate/list, token/reel/global quotas, rolling expiry and cascade.');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
