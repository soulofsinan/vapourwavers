'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const video=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=90x160:r=12:d=3','-an','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const films=[{id:'11111111-1111-4111-8111-111111111111',title:'First Film',movie:'first.webm',package_id:0,place:'Local fixture'},{id:'22222222-2222-4222-8222-222222222222',title:'Second Film',movie:'second.webm',package_id:0,place:'Local fixture'}];
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
  const base='http://127.0.0.1:'+server.address().port+'/';
  async function context({width,height,touch,reduced='no-preference',forcedFallback=false}){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:reduced});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();
    if(forcedFallback&&['/glass.css','/navigation-motion.css'].includes(u.pathname))return route.fulfill({status:200,contentType:'text/css',body:fs.readFileSync(path.join(root,u.pathname),'utf8').replaceAll('@view-transition{navigation:auto}','@view-transition{navigation:none}')});
    return route.continue();
   });
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    const reply=(data,type='application/json')=>route.fulfill({status:200,headers,contentType:type,body:type==='application/json'?JSON.stringify(data):data});
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST')return reply(u.pathname.endsWith('/rpc/reel_engagement')?{like_count:0,comment_count:0,liked:false,comments:[]}:[]);
    if(u.pathname.startsWith('/rest/v1/'))return reply(u.pathname.endsWith('/reels')?films:u.pathname.endsWith('/packages')?[{id:0,name:'Studio test',price:900,active:true,position:0}]:u.pathname.endsWith('/places')?[{name:'Local fixture'}]:[]);
    if(u.pathname.endsWith('.webm'))return reply(video,'video/webm');return route.abort();
   });
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'index.html');
   await page.waitForFunction(()=>document.documentElement.dataset.vwMotionMode);
   return {page,ctx,errors};
  }
  async function checkMarker(page,name){
   await page.waitForFunction(n=>document.querySelector('.mobile-nav a[aria-current=page]')?.href.includes(n+'.html')&&document.querySelector('.mobile-nav.nav-motion-ready .nav-motion-indicator:not([hidden])'),name);
   await page.waitForTimeout(360);
   const g=await page.evaluate(()=>{const a=document.querySelector('.mobile-nav a[aria-current=page]'),m=document.querySelector('.nav-motion-indicator'),b=a.getBoundingClientRect(),r=m.getBoundingClientRect();return {b:b.toJSON(),r:r.toJSON(),pointer:getComputedStyle(m).pointerEvents,radius:getComputedStyle(m).borderRadius,linkRadius:getComputedStyle(a).borderRadius,scroll:document.documentElement.scrollWidth,w:innerWidth}});
   for(const k of ['x','y','width','height'])assert(Math.abs(g.b[k]-g.r[k])<=1.1,JSON.stringify(g));
   assert.equal(g.pointer,'none');assert.equal(g.radius,g.linkRadius);assert(g.scroll<=g.w+1,JSON.stringify(g));
  }
  async function navTo(page,name,expected,requiredMode=null){
   const link=page.locator('.mobile-nav a[href$="/'+name+'.html"]');
   await Promise.all([page.waitForURL('**/'+name+'.html'),link.click()]);
   await page.waitForFunction(()=>document.documentElement.dataset.vwMotionMode);
   const data=await page.evaluate(()=>({...document.documentElement.dataset}));
   assert.equal(data.vwMotionDirection,expected,JSON.stringify(data));
   if(requiredMode)assert.equal(data.vwMotionMode,requiredMode,JSON.stringify(data));else assert(['native','fallback'].includes(data.vwMotionMode),JSON.stringify(data));
   await checkMarker(page,name);return data.vwMotionMode;
  }
  // Full six-page native navigation on desktop, including a true browser Back action.
  {
   const {page,ctx,errors}=await context({width:1440,height:900,touch:false});await checkMarker(page,'index');const modes=[];
   for(const name of ['gallery','reels','packages','places','contact'])modes.push(await navTo(page,name,'forward'));
   await navTo(page,'packages','backward');await page.goBack();await page.waitForFunction(()=>document.documentElement.dataset.vwMotionMode&&location.pathname.endsWith('contact.html'));assert.equal(await page.locator('html').getAttribute('data-vw-motion-direction'),'forward');await checkMarker(page,'contact');
   await navTo(page,'gallery','backward');
   const watch=page.getByRole('button',{name:'Watch Second Film'});
   await watch.click();await page.waitForURL('**/reels.html?reel='+films[1].id);
   await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Second Film');
   assert.equal(new URL(page.url()).searchParams.get('reel'),films[1].id);await checkMarker(page,'reels');
   assert.deepEqual(errors,[]);console.log('Desktop transition modes:',modes.join(','));await ctx.close();
  }
  // Force the fallback without changing any production logic: standards
  // opt-in is disabled in local CSS fixture, so pagereveal gets no transition.
  for(const [width,height] of [[390,844],[820,1180]]){
   const {page,ctx,errors}=await context({width,height,touch:true,forcedFallback:true});await checkMarker(page,'index');
   await navTo(page,'reels','forward','fallback');await navTo(page,'gallery','backward','fallback');await navTo(page,'contact','forward','fallback');
   await page.goBack();await page.waitForFunction(()=>location.pathname.endsWith('gallery.html')&&document.documentElement.dataset.vwMotionMode==='fallback');assert.equal(await page.locator('html').getAttribute('data-vw-motion-direction'),'backward');await checkMarker(page,'gallery');
   assert.deepEqual(errors,[]);await ctx.close();
  }
  {
   const {page,ctx}=await context({width:390,height:844,touch:true,reduced:'reduce'});
   await page.locator('.mobile-nav a[href$="/packages.html"]').click();await page.waitForURL('**/packages.html');await page.waitForFunction(()=>document.documentElement.dataset.vwMotionMode==='none');await checkMarker(page,'packages');
   assert.equal(await page.locator('.nav-motion-indicator').evaluate(e=>e.getAnimations().length),0);assert.equal(await page.locator('main').evaluate(e=>getComputedStyle(e).animationName),'none');await ctx.close();
  }
  console.log('PASS all public pages native links and direction, Back/Forward, marker geometry, forced fallback phone/iPad, reduced motion, exact Reel deep link; silent local fixtures only.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
