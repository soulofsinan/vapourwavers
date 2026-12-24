const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.VW_PLAYWRIGHT||'playwright');
const publicHtml=`<!doctype html><body class="reels-page"><main><div class="reel-top"></div><h1>Portfolio fixture</h1><video id="film" style="width:200px;height:160px"></video></main><footer>Vapourwavers</footer>
<script>window.vapour={url:location.origin,key:'public-test'};let clock=0,position=0;
Object.defineProperty(performance,'now',{value:()=>clock});
window.IntersectionObserver=class {constructor(fn){this.fn=fn;} observe(){this.fn([{intersectionRatio:1}]);}disconnect(){}};
const video=document.querySelector('video');
for(const [prop,val] of Object.entries({readyState:4,paused:false,playbackRate:1,duration:20,seeking:false}))Object.defineProperty(video,prop,{value:val});
Object.defineProperty(video,'currentTime',{get(){return position}});
window.step=(dt,dtVideo=dt)=>{clock+=dt;position+=dtVideo/1000;video.dispatchEvent(new Event('timeupdate'))};
window.showFilm=id=>window.vwAnalytics.watchReel(id,video);
</script><script src="/analytics.js" type="module"></script>`;
const adminSource=fs.readFileSync('admin/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const studioSource=fs.readFileSync('admin/studio.js','utf8');
const navHandler=studioSource.slice(studioSource.indexOf("let currentView='reels',priorView='reels';"),studioSource.indexOf("function previewHome()"));
const admin=adminSource.replace('</body>',`<script type="module">
import {mountAnalyticsDashboard} from './analytics-dashboard.js';
const $=s=>document.querySelector(s), refreshEngagement=()=>{},loadSeasonTheme=()=>{},refreshStorage=()=>{},refreshR2Storage=()=>{},refreshVideoInventory=()=>{},loadCopy=()=>{};
${navHandler}
$('#studio').hidden=false;$('#sessionCheck').hidden=true;$('#accountToggle').disabled=false;showView('reels');
window.periods=[];
const rpc=(name,args)=>{window.periods.push([name,args.period_code]);const count={day:1,month:10,year:100,all:1000}[args.period_code];return {data:{since:'2026-12-24',visits:count,pageViews:2*count,reelViews:count,pages:[{page:'reels',total:2*count}],reels:[{name:'Portfolio reel',total:count}],devices:[{device:'phone',total:2*count}]}};};
mountAnalyticsDashboard(document.querySelector('#analytics'),{rpc});
</script></body>`);
const events=[];
const server=http.createServer((req,res)=>{
 const {pathname}=new URL(req.url,'http://local');
 if(pathname==='/rest/v1/rpc/analytics_count'){let body='';req.on('data',part=>body+=part);req.on('end',()=>{events.push(JSON.parse(body));res.end('true')});return;}
 if(pathname==='/reels.html'){res.setHeader('Content-Type','text/html');res.end(publicHtml);return;}
 if(pathname==='/admin/index.html'){res.setHeader('Content-Type','text/html');res.end(admin);return;}
 if(!/^\/(?:admin\/)?[\w.-]+\.(css|js)$/.test(pathname)||!fs.existsSync('.'+pathname)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',pathname.endsWith('.js')?'text/javascript':'text/css');res.end(fs.readFileSync('.'+pathname));
});
(async()=>{
 let browser;
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium'});
  const base='http://127.0.0.1:'+server.address().port,first='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',second='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  for(const mode of ['decline','dnt','gpc']){
   const ctx=await browser.newContext(),page=await ctx.newPage();await page.addInitScript(mode=>{
    if(mode==='decline')sessionStorage.setItem('vw-analytics-choice-v1','deny');
    sessionStorage.setItem('vw-analytics-tab-v1','old-private-id');
    if(mode==='dnt')Object.defineProperty(navigator,'doNotTrack',{value:'1'});
    if(mode==='gpc')Object.defineProperty(navigator,'globalPrivacyControl',{value:true});
   },mode);
   await page.goto(base+'/reels.html');await page.locator('.vw-analytics-note').waitFor();
   assert.equal(await page.locator('.vw-analytics-banner').count(),0);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('vw-analytics-tab-v1')),null);
   await page.evaluate(()=>document.body.classList.add('touch-layout'));
   assert.equal(await page.locator('.reel-top .vw-analytics-inline').count(),0);
   assert.equal(await page.getByRole('button',{name:/Stats (on|off)/}).count(),0);
   await page.evaluate(first=>{showFilm(first);for(let i=0;i<11;i++)step(350);},first);
   assert.equal(events.length,0);
   await ctx.close();
  }
  const page=await browser.newPage({viewport:{width:390,height:850}});await page.route('https://**/*',route=>route.abort());
  await page.goto(base+'/reels.html');
  await page.getByRole('button',{name:'Disable anonymous counts'}).waitFor();
  for(let i=0;i<50&&events.length<2;i++)await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(events.length,2);
  await page.evaluate(()=>document.body.classList.add('touch-layout'));assert.equal(await page.locator('.reel-top .vw-analytics-inline').count(),0);
  assert.equal(await page.locator('.vw-analytics-banner').count(),0);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('vw-analytics-tab-v1')),null);
  await page.evaluate(first=>{showFilm(first);step(350);step(350);step(350,13000);step(350);},first);
  assert.equal(events.filter(e=>e.event_code==='reel').length,0);
  const watched=page.waitForResponse('**/rpc/analytics_count');
  await page.evaluate(second=>{showFilm(second);for(let i=0;i<11;i++)step(350);},second);await watched;
  assert.deepEqual(events.map(e=>e.event_code),['visit','page','reel']);
  assert.ok(events.every(e=>Object.keys(e).sort().join(',')==='device_code,event_code,page_code,reel_id'));
  await page.getByRole('button',{name:'Disable anonymous counts'}).click();
  await page.evaluate(first=>{showFilm(first);for(let i=0;i<11;i++)step(350);},first);
  assert.equal(events.length,3);
  await page.goto(base+'/admin/index.html');await page.locator('#accountToggle').click();await page.locator('[data-settings-view=analytics]').click();
  await page.getByText('Approximate visits').waitFor();
  assert.equal(await page.locator('#reels').isVisible(),false);
  assert.equal(await page.locator('.analytics-log,.analytics-pagination').count(),0);
  for(const [period,count] of [['month','10'],['year','100'],['all','1,000'],['day','1']]){
   await page.selectOption('#analyticsPeriod',period);
   await page.waitForFunction(count=>document.querySelector('.analytics-metrics strong')?.textContent===count,count);
  }
  assert.deepEqual(await page.evaluate(()=>window.periods.map(p=>p[1])),['day','month','year','all','day']);
  for(const width of [320,390,1100]){
   await page.setViewportSize({width,height:850});
   assert.ok(await page.locator('#analytics').evaluate(el=>el.scrollWidth<=el.clientWidth));
   if(process.env.ARTIFACT_DIR)await page.screenshot({path:process.env.ARTIFACT_DIR+'/aggregate-'+width+'.png'});
  }
  await page.getByRole('button',{name:'Gallery',exact:true}).click();assert.equal(await page.locator('#analytics').isVisible(),false);
  await page.locator('#analyticsReport:empty').waitFor({state:'attached'});
  console.log('Aggregate browser PASS: privacy signals and old preference, no Reel Stats control, no popup or ID, real watch threshold, four periods, no visitor log, responsive navigation.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
