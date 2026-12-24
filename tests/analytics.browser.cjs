const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.VW_PLAYWRIGHT||'playwright');
const publicHtml=`<!doctype html><body class="reels-page"><main><h1>Portfolio fixture</h1><video id="film" style="width:200px;height:160px"></video></main>
<script>window.vapour={url:location.origin,key:'public-test'};let clock=0,position=0,visible;
Object.defineProperty(performance,'now',{value:()=>clock});
window.IntersectionObserver=class {constructor(fn){this.fn=fn;} observe(){visible=this.fn;this.fn([{intersectionRatio:1}]);}disconnect(){}};
const video=document.querySelector('video');
for(const [prop,val] of Object.entries({readyState:4,paused:false,playbackRate:1,duration:20,seeking:false}))Object.defineProperty(video,prop,{value:val});
Object.defineProperty(video,'currentTime',{get(){return position}});
window.step=(dt,dtVideo=dt)=>{clock+=dt;position+=dtVideo/1000;video.dispatchEvent(new Event('timeupdate'))};
window.showFilm=id=>window.vwAnalytics.watchReel(id,video);
</script><script src="/analytics.js" type="module"></script>`;
const adminSource=fs.readFileSync('admin/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const studioSource=fs.readFileSync('admin/studio.js','utf8');
const navHandler=studioSource.slice(studioSource.indexOf("let currentView='reels',priorView='reels';"),studioSource.indexOf("$('#accountToggle').onclick=()=>"));
const admin=adminSource.replace('</body>',`<script type="module">
import {mountAnalyticsDashboard} from './analytics-dashboard.js';
const $=s=>document.querySelector(s), refreshEngagement=()=>{}, loadSeasonTheme=()=>{};
${navHandler}
$('#studio').hidden=false;$('#sessionCheck').hidden=true;showView('reels');
const rows=Array.from({length:26},(_,i)=>({visit_code:'aaaa'+String(i+1).padStart(4,'0'),arrived_at:'2026-12-24T08:00:00Z',device:'phone',os:'iPhone',browser:'Safari',referral:'Instagram',events:[{at:'2026-12-24T08:01:00Z',page:'reels',reel:'Portfolio reel'}]}));
const rpc=(_,args)=>({data:{offset:args.p_offset,snapshot:args.p_snapshot||'2026-12-24T09:00:00Z',sessions:window.noVisits?0:26,pageViews:2,reelViews:1,pages:[{page:'home',total:1},{page:'reels',total:1}],reels:[{name:'Portfolio reel',total:1}],devices:[{device:'phone',os:'iPhone',browser:'Safari',total:26}],sources:[{referral:'Instagram',total:26}],log:window.noVisits?[]:rows.slice(args.p_offset,args.p_offset+25)}});

mountAnalyticsDashboard(document.querySelector('#analytics'),{rpc});
</script></body>`);
const events=[];
const server=http.createServer((req,res)=>{
 const {pathname}=new URL(req.url,'http://local');
 if(pathname==='/rest/v1/rpc/analytics_record'){let body='';req.on('data',part=>body+=part);req.on('end',()=>{events.push(JSON.parse(body));res.end('true')});return;}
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
  const page=await browser.newPage({viewport:{width:390,height:850}});
  await page.route('https://**/*',route=>route.abort());
  const base='http://127.0.0.1:'+server.address().port,first='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',second='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  await page.goto(base+'/reels.html');
  await page.getByRole('button',{name:'Decline'}).click();
  assert.equal(events.length,0);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('vw-analytics-tab-v1')),null);
  await page.reload();
  assert.equal(await page.getByRole('button',{name:'Allow analytics'}).count(),0);
  await page.getByRole('button',{name:'Analytics settings'}).click();
  const called=page.waitForResponse('**/rpc/analytics_record');
  await page.getByRole('button',{name:'Allow analytics'}).click();
  await called;
  await page.evaluate(first=>{showFilm(first);step(350);step(350);step(350,13000);step(350);},first);
  assert.equal(events.filter(e=>e.reel_id).length,0);
  const watched=page.waitForResponse('**/rpc/analytics_record');
  await page.evaluate(second=>{showFilm(second);for(let i=0;i<11;i++)step(350);},second);
  await watched;
  await page.waitForFunction(()=>sessionStorage.getItem('vw-analytics-tab-v1'));
  assert.deepEqual(events.map(e=>e.reel_id),[null,second]);
  assert.ok(events.every(e=>Object.keys(e).length===7&&e.referral_code==='Direct'&&!e.user_agent));
  await page.getByRole('button',{name:'Analytics settings'}).click();
  await page.getByRole('button',{name:'Decline'}).click();
  await page.evaluate(first=>{showFilm(first);for(let i=0;i<11;i++)step(350);},first);
  assert.equal(events.length,2);
  await page.goto(base+'/admin/index.html');
  await page.getByRole('button',{name:'Analytics',exact:true}).click();
  await page.getByText('Opted-in sessions').waitFor();
  assert.equal(await page.locator('#reels').isVisible(),false);
  assert.deepEqual(await page.locator('nav button[aria-pressed="true"]').allTextContents(),['Analytics']);
  await page.getByText(/Visit aaaa0001/).click();
  await page.getByText('Watched · Portfolio reel').first().waitFor();
  for(const width of [320,390,1100]){
    await page.setViewportSize({width,height:850});
    assert.ok(await page.locator('#analytics').evaluate(el=>el.scrollWidth<=el.clientWidth));
    if(process.env.ARTIFACT_DIR)await page.screenshot({path:process.env.ARTIFACT_DIR+'/analytics-'+width+'.png'});
  }
  await page.getByText('1–25 of 26 visits').waitFor();
  assert.equal(await page.getByRole('button',{name:'Previous',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.getByText('26–26 of 26 visits').waitFor();
  await page.getByText(/Visit aaaa0026/).waitFor();
  assert.equal(await page.getByRole('button',{name:'Next',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Previous',exact:true}).click();
  await page.getByText('1–25 of 26 visits').waitFor();
  await page.evaluate(()=>window.noVisits=true);
  await page.getByRole('button',{name:'Refresh',exact:true}).click();
  await page.getByText('0 visits',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Next',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Gallery',exact:true}).click();
  assert.equal(await page.locator('#analytics').isVisible(),false);
  assert.equal(await page.locator('#reels').isVisible(),true);
  assert.deepEqual(await page.locator('nav button[aria-pressed="true"]').allTextContents(),['Gallery']);
  await page.getByRole('button',{name:'Seasons',exact:true}).click();
  assert.equal(await page.locator('#seasons').isVisible(),true);
  assert.equal(await page.locator('#analytics').isVisible(),false);
  assert.equal(await page.locator('#themeBackgroundFile').count(),1);
  assert.equal(await page.locator('#saveCustomTheme').count(),1);
  await page.getByRole('button',{name:'Analytics',exact:true}).click();
  await page.getByText('0 visits',{exact:true}).waitFor();
  await page.evaluate(()=>document.querySelector('#studio').hidden=true);
  await page.locator('#analyticsReport:empty').waitFor({state:'attached'});
  console.log('Analytics browser: consent, declined persistence, seek/skip excluded, meaningful local playback, dashboard and data wipe at 320/390/1100.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
