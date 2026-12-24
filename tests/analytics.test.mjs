import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {deviceCategory,entryVisit,trackingDisabled} from '../analytics.js';
test('only coarse device categories, entry approximation and explicit privacy choices',()=>{
 assert.equal(deviceCategory('Mozilla (Macintosh; Intel Mac OS X) Safari',5),'tablet');
 assert.equal(deviceCategory('Mozilla iPhone CriOS/120'),'phone');
 assert.equal(deviceCategory('Mozilla Android Mobile Instagram'),'phone');
 assert.equal(deviceCategory('Mozilla Windows NT 10.0'),'desktop');
 assert.equal(entryVisit('https://instagram.com/path?private=1','https://vapour.test'),true);
 assert.equal(entryVisit('https://vapour.test/gallery.html','https://vapour.test'),false);
 assert.equal(entryVisit('','https://vapour.test'),true);
 assert.equal(trackingDisabled({},'deny'),true);
 assert.equal(trackingDisabled({globalPrivacyControl:true},'allow'),true);
 assert.equal(trackingDisabled({doNotTrack:'1'},'allow'),true);
 assert.equal(trackingDisabled({},null,'yes'),true);
 assert.equal(trackingDisabled({},null),false);
});
test('real SQL: legacy RPCs revoked, data preserved; validated aggregate-only rollups and editor gate',async()=>{
 if(!process.env.VW_PGLITE)throw Error('Set VW_PGLITE to local PGlite module.');
 const {PGlite}=await import(process.env.VW_PGLITE),db=new PGlite();
 try{
  const reel='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',old='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create function public.is_editor() returns boolean language sql as $$ select auth.uid()='11111111-1111-4111-8111-111111111111'::uuid $$;
    create table public.reels(id uuid primary key,title text); insert into public.reels values('${reel}','Demo reel');`);
  await db.exec(await readFile(new URL('../src/analytics.sql',import.meta.url),'utf-8'));
  await db.exec('set role anon');
  await db.query("select public.analytics_record($1,'home',null,'phone','iPhone','Safari','Direct')",[old]);
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../src/aggregate-analytics.sql',import.meta.url),'utf-8'));
  const count=async(event,page='home',rid=null,device='phone')=>(await db.query('select public.analytics_count($1,$2,$3,$4) ok',[event,page,rid,device])).rows[0].ok;
  const report=async(period='day')=>(await db.query('select public.analytics_aggregate($1) data',[period])).rows[0].data;
  await db.exec('set role anon');
  await assert.rejects(db.query("select public.analytics_record($1,'home',null,'phone','iPhone','Safari','Direct')",[old]),/permission denied/);
  await assert.rejects(db.query("select analytics_private.analytics_write($1,'home',null,'phone','iPhone','Safari','Direct')",[old]),/permission denied/);
  await assert.rejects(db.query('select * from aggregate_private.daily_analytics'),/permission denied/);
  await assert.rejects(report(),/permission denied/);
  assert.equal(await count('visit'),true);assert.equal(await count('page'),true);
  assert.equal(await count('page','gallery',null,'desktop'),true);
  assert.equal(await count('reel','reels',reel),true);
  assert.equal(await count('page','home',reel),false);
  assert.equal(await count('reel','home',reel),false);
  assert.equal(await count('reel','reels',old),false);
  assert.equal(await count('page','https://evil.test'),false);
  assert.equal(await count('page','home',null,'iPhone 13 Pro'),false);
  await db.exec('reset role;set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false)");
  await assert.rejects(report(),/Editor access required/);
  await db.query("select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false)");
  await assert.rejects(db.query('select public.analytics_today()'),/permission denied/);
  for(const p of ['day','month','year','all']){
    const data=await report(p);assert.deepEqual([data.visits,data.pageViews,data.reelViews],[1,2,1]);
    assert.equal(data.pages.length,2);assert.equal(data.devices.length,2);
    assert.equal(data.reels[0].name,'Demo reel');
    assert.ok(!('log' in data));assert.ok(!JSON.stringify(data).includes(old));
  }
  await assert.rejects(report('private'),/Invalid analytics period/);
  await db.exec('reset role');
  assert.equal(Number((await db.query('select count(*) n from analytics_private.analytics_sessions')).rows[0].n),1);
  assert.equal(Number((await db.query('select count(*) n from analytics_private.analytics_events')).rows[0].n),1);
  // Simulate earlier calendar buckets and a deleted reel. Current page report
  // excludes old days; lifetime remains. The first accepted event of a new day
  // prunes obsolete buckets and consolidates removed reel IDs without loss.
  await db.exec(`insert into aggregate_private.daily_analytics values
    ('day',date '2000-01-01','page','home',null,'phone',8),
    ('month',date '2000-01-01','page','home',null,'phone',8),
    ('year',date '2000-01-01','page','home',null,'phone',8);
    update aggregate_private.daily_analytics set count=count+8 where period_code='all' and event_code='page' and page_code='home';
    update aggregate_private.analytics_budget set day_at=date '2000-01-01',minute_at='-infinity';
    delete from public.reels where id='${reel}';`);
  await db.exec('set role authenticated');
  assert.equal((await report('day')).pageViews,2);
  assert.equal((await report('all')).pageViews,10);
  await db.exec('reset role');
  assert.equal(await count('page','contact'),true);
  assert.equal(Number((await db.query("select count(*) n from aggregate_private.daily_analytics where period_start='2000-01-01'")).rows[0].n),0);
  assert.equal(Number((await db.query('select count(*) n from aggregate_private.daily_analytics where reel_id is not null')).rows[0].n),0);
  await db.exec('set role authenticated');
  assert.equal((await report('all')).pageViews,11);
  assert.equal((await report('year')).pageViews,3);
  assert.equal((await report('month')).pageViews,3);
  assert.equal((await report('day')).reels[0].name,'Removed reel');
  await db.exec("reset role; update aggregate_private.analytics_budget set minute_count=120,minute_at=date_trunc('minute',clock_timestamp())");
  assert.equal(await count('page'),false);
 }finally{await db.close();}
});
