const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const root = path.resolve(__dirname, '..');
// A real audio track is essential; browsers may allow a soundless movie to autoplay.
const bytes = execFileSync('ffmpeg', [
  '-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=black:s=64x96:r=12:d=3',
  '-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libvpx','-c:a','libopus',
  '-shortest','-f','webm','pipe:1'
]);
const contentTypes={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server = http.createServer((req,res)=>{
 const p=path.join(root,new URL(req.url,'http://local').pathname);
 if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('content-type',contentTypes[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));
});
const films=[
 {id:'35b64931-8850-451e-845c-4d769644ce79',title:'Sound check one',movie:'sound.webm',package_id:null},
 {id:'b',title:'Sound check two',movie:'sound.webm',package_id:null},
 {id:'yt',title:'YouTube sound check',youtube:'abcdefghijk',package_id:null}
];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try {
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  const base='http://127.0.0.1:'+server.address().port+'/reels.html';
  async function context(options={}){
   const ctx=await browser.newContext(options);
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.addInitScript(()=>{let n=0;Math.random=()=>++n/1000000000;window.lastShare=null;Object.defineProperty(navigator,'share',{value:async payload=>{window.lastShare=payload},configurable:true})});
   await ctx.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST'&&u.pathname.endsWith('/rpc/reel_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({like_count:0,comment_count:0,liked:false,comments:[]})});
    if(req.method()==='POST'&&u.pathname.endsWith('/rpc/gallery_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
    assert.equal(req.method(),'GET');
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?films:[])});
    if(u.pathname.endsWith('.webm'))return route.fulfill({status:200,headers,contentType:'video/webm',body:bytes});
    return route.abort();
   });
   await ctx.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({status:200,body:'test'}));
   return ctx;
  }
  async function open(ctx,id=films[0].id){
   const page=await ctx.newPage();
   await page.goto(base+'?reel='+id);await page.locator('.reel-theater').waitFor();return page;
  }
  const desktop=await context({viewport:{width:1280,height:800},reducedMotion:'no-preference'});
  const page=await open(desktop);
  const video=page.locator('.reel-media video');
  await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2);
  await page.waitForTimeout(400);
  assert.equal(await video.evaluate(v=>v.muted),false,'Fresh Chrome must never automatically mute');
  assert.equal(await video.evaluate(v=>v.loop),true);
  if(await video.evaluate(v=>v.paused)){
   assert(await page.locator('.reel-surface').evaluate(s=>s.classList.contains('reel-needs-play')));
   await page.getByRole('button',{name:'Play',exact:true}).click();
  }
  await page.waitForFunction(()=>document.querySelector('video').currentTime>.1);
  assert.equal(await video.evaluate(v=>v.muted),false);
  await page.getByRole('button',{name:'Share reel',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.lastShare.url),'https://vapourwavers.pages.dev/r/NbZJMYhQRR6EXE12lkTOeQ');
  await page.evaluate(()=>window.originalVideo=document.querySelector('.reel-media video'));
  await page.getByRole('button',{name:'Next reel',exact:true}).click();
  assert(await page.evaluate(()=>window.originalVideo===document.querySelector('.reel-media video')),'Must reuse the video element across Reels');
  await page.waitForFunction(()=>document.querySelector('video').currentTime>.1);
  assert(!await page.locator('.reel-surface').evaluate(s=>s.classList.contains('reel-needs-play')));
  assert.equal(await video.evaluate(v=>v.muted),false);
  // The page intentionally pauses hidden tabs, then resumes active playback
  // on return unless the viewer had explicitly paused.
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});
  assert(await video.evaluate(v=>v.paused));
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))});
  await page.waitForFunction(()=>!document.querySelector('video').paused);
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'))});
  assert(await video.evaluate(v=>v.paused),'Explicit pause must survive foreground refresh');
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('video').paused);
  await page.getByRole('button',{name:'Mute',exact:true}).click();
  await page.getByRole('button',{name:'Previous reel',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('video').currentTime>.1);
  assert.equal(await video.evaluate(v=>v.muted),true);
  await page.getByRole('button',{name:'Unmute',exact:true}).click();
  await page.getByRole('button',{name:'Previous reel',exact:true}).click();
  await page.locator('.reel-media iframe').waitFor();
  assert.match(await page.locator('iframe').getAttribute('src'),/autoplay=1&mute=0/);
  assert.match(await page.locator('iframe').getAttribute('src'),/loop=1&playlist=abcdefghijk/);
  await desktop.close();
  const homeCtx=await context({viewport:{width:1280,height:800},reducedMotion:'no-preference'});
  const home=await homeCtx.newPage();await home.goto(base.replace('reels.html','index.html'));
  await home.waitForFunction(()=>document.querySelector('.css-stage-preview')?.currentTime>.1);
  const preview=home.locator('.css-stage-preview');assert.equal(await preview.count(),1);assert(await preview.evaluate(v=>v.muted&&v.loop&&v.playsInline));
  await home.locator('.deck [data-slot=front]').press('ArrowRight');await home.locator('.deck [data-slot=front]').evaluate(b=>b.blur());
  await home.waitForFunction(()=>document.querySelector('[data-film="1"] .css-stage-preview')?.currentTime>.1);
  assert.equal(await preview.count(),1);
  await home.emulateMedia({reducedMotion:'reduce'});await home.waitForFunction(()=>!document.querySelector('.css-stage-preview'));
  await homeCtx.close();
  const phone=await context({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const touch=await open(phone);
  await touch.waitForFunction(()=>document.querySelector('video')?.readyState>=2);
  assert.equal(await touch.locator('video').evaluate(v=>v.muted),false);
  assert.equal(await touch.locator('video').evaluate(v=>v.autoplay),true);
  if(await touch.locator('video').evaluate(v=>v.paused))await touch.getByRole('button',{name:'Play',exact:true}).click();
  await touch.waitForFunction(()=>document.querySelector('video').currentTime>.1);
  await touch.getByRole('button',{name:'Mute',exact:true}).click();
  await touch.locator('.reel-feed').evaluate(f=>f.scrollTop=f.clientHeight);
  await touch.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Sound check two');
  assert.equal(await touch.locator('video').evaluate(v=>v.muted),true);
  await touch.waitForFunction(()=>!document.querySelector('video').paused&&document.querySelector('video').currentTime>.1);
  await touch.locator('.reel-feed').evaluate(f=>f.scrollTop=f.clientHeight*2);
  await touch.locator('iframe').waitFor();
  assert.match(await touch.locator('iframe').getAttribute('src'),/autoplay=1&mute=1/);
  const fresh=await open(phone,'yt');
  assert.match(await fresh.locator('iframe').getAttribute('src'),/autoplay=1&mute=0/);
  await phone.close();
  console.log('Reel sound: real audio track; never automatically muted, tap when blocked, subsequent reels audible, explicit mute retained, fresh view audible, reused player, foreground resume, manual pause, reduced-motion playback and YouTube loop pass.');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
