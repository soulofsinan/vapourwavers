'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const files=['index','gallery','reels','packages','places','contact'];
const inline=file=>fs.readFileSync(path.join(root,file+'.html'),'utf8').match(/<script>\(function\(\)\{var root=document.documentElement[\s\S]*?<\/script>/)?.[0];
assert(inline('index'));assert(files.every(f=>inline(f)===inline('index')));
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const custom={name:'Fixture',background:'#ffffff',background2:'#ddff66',accent:'#224400',button:'#6688ff',effect:'sparkles',greeting:'Custom safe theme',backgroundImage:'',backgroundOverlay:78,videoBackdrop:false};
const key='vw.theme.visual.v1';
const snapshot=theme=>[{key:'season_theme',value:theme},...(theme==='custom'?[{key:'season_custom',value:JSON.stringify(custom)}]:[])];
const gap=()=>{let release;const promise=new Promise(r=>release=r);return{promise,release}};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  for(const [width,height,touch] of [[390,844,true],[1440,900,false]]){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   let copyGate=null,apiGate=null,theme='christmas',fail=false,reads=0;
   await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();if(u.pathname.endsWith('/copy.js')&&copyGate)await copyGate.promise;const p=path.join(root,u.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(u.pathname.endsWith('/site_copy')){reads++;const gate=apiGate,rows=snapshot(theme);if(gate)await gate.promise;return route.fulfill({status:fail?503:200,headers,contentType:'application/json',body:JSON.stringify(rows)})}
    return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
   });
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const visual=()=>page.evaluate(()=>({theme:document.body.dataset.seasonTheme,pending:document.documentElement.hasAttribute('data-vw-theme-pending'),visible:getComputedStyle(document.body).visibility,custom:document.body.dataset.seasonCustomized,root:getComputedStyle(document.documentElement).backgroundColor,cache:JSON.parse(localStorage.getItem('vw.theme.visual.v1')||'null'),copy:!!window.siteCopy}));
   const waitTheme=async value=>{await page.waitForFunction(t=>document.body?.dataset.seasonTheme===t&&!document.documentElement.hasAttribute('data-vw-theme-pending'),value)};
   // Cold fetch is intentionally held: observe before it can paint any defaults.
   apiGate=gap();await page.goto(origin+'/index.html',{waitUntil:'commit'});await page.waitForFunction(()=>document.body&&document.documentElement.hasAttribute('data-vw-theme-pending'));assert.equal((await visual()).visible,'hidden');apiGate.release();apiGate=null;await waitTheme('christmas');assert.equal((await visual()).cache.season,'christmas');assert.equal(await page.locator('.season-motion').getAttribute('data-theme'),'snow');assert.equal(await page.locator('.season-banner').count(),0);
   // With deferred copy script held, the first parsed/paintable body already
   // uses cached colors. Network failure preserves that known-good cache.
   const cached=(await visual()).cache;copyGate=gap();apiGate=gap();fail=true;await page.goto(origin+'/gallery.html',{waitUntil:'commit'});await page.waitForFunction(()=>document.body?.dataset.seasonTheme==='christmas'&&document.querySelector('header'));
   const warm=await visual();assert.equal(warm.pending,false);assert.equal(warm.visible,'visible');assert.equal(warm.copy,false);assert.deepEqual(warm.cache,cached);assert.equal(warm.root,'rgb(43, 24, 47)');
   copyGate.release();copyGate=null;await page.waitForFunction(()=>!!window.siteCopy);apiGate.release();apiGate=null;await page.waitForTimeout(150);assert.equal((await visual()).theme,'christmas');assert.deepEqual((await visual()).cache,cached);
   // Live selection refresh updates cached palette; new page paints toned
   // custom colors even before its deferred script or new request.
   fail=false;theme='custom';await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await waitTheme('custom');await page.waitForFunction(()=>JSON.parse(localStorage.getItem('vw.theme.visual.v1')).season==='custom');const customCache=(await visual()).cache;
   copyGate=gap();apiGate=gap();await page.goto(origin+'/packages.html',{waitUntil:'commit'});await page.waitForFunction(()=>document.body?.dataset.seasonTheme==='custom'&&document.querySelector('header'));const customWarm=await visual();assert.equal(customWarm.copy,false);assert.equal(customWarm.visible,'visible');assert.equal(customWarm.custom,'true');assert.equal(await page.locator('body').evaluate(b=>b.style.getPropertyValue('--custom-background')),customCache.colors.background);
   copyGate.release();copyGate=null;apiGate.release();apiGate=null;await waitTheme('custom');await page.waitForFunction(at=>JSON.parse(localStorage.getItem('vw.theme.visual.v1')).at>at,customCache.at);
   // A malformed cache never applies untrusted CSS; local admin marker also
   // invalidates a formerly valid snapshot. A slow request can't blank UI.
   await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({v:1,at:Date.now(),season:'custom',preset:'custom',custom:{},colors:{background:'url(evil)'},color:'#222222'})),key);
   fail=false;theme='new-year';apiGate=gap();await page.goto(origin+'/contact.html',{waitUntil:'commit'});await page.waitForFunction(()=>document.body&&document.documentElement.hasAttribute('data-vw-theme-pending'));assert.equal((await visual()).visible,'hidden');await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-vw-theme-pending'),null,{timeout:1800});assert.equal((await visual()).visible,'visible');apiGate.release();apiGate=null;await waitTheme('new-year');assert.equal((await visual()).cache.season,'new-year');assert.equal(await page.locator('.season-year').textContent(),'2027');
   await page.evaluate(()=>localStorage.setItem('vw.season.changed',String(Date.now()+10)));
   theme='default';apiGate=gap();await page.goto(origin+'/places.html',{waitUntil:'commit'});await page.waitForFunction(()=>document.body&&document.documentElement.hasAttribute('data-vw-theme-pending'));apiGate.release();apiGate=null;await waitTheme('default');await page.waitForFunction(()=>JSON.parse(localStorage.getItem('vw.theme.visual.v1')).season==='default');assert.equal(await page.locator('.season-motion').count(),0);
   assert(reads>=5);assert.deepEqual(errors,[]);await ctx.close();console.log('PASS cold/warm theme first paint, change, error/cache, malformed, timeout, marker '+width+'×'+height);
  }
  const ctx=await browser.newContext();await ctx.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw Error('Storage denied')}});Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true})});await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',route=>route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'[]'}));await ctx.route('**/*',route=>{const h=new URL(route.request().url()).hostname;return h==='127.0.0.1'?route.continue():h==='hcxxcqytnkdvdztnonjw.supabase.co'?route.fallback():route.abort()});
  const page=await ctx.newPage();await page.goto(origin+'/index.html',{waitUntil:'commit'});await page.waitForFunction(()=>document.body&&!document.documentElement.hasAttribute('data-vw-theme-pending'),null,{timeout:3000});assert.equal(await page.locator('body').evaluate(e=>getComputedStyle(e).visibility),'visible');await ctx.close();console.log('PASS disabled storage and failed network safely reveal fallback');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
