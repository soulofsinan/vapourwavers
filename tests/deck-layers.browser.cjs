'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const video=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=64x96:r=12:d=3','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const covers=['wedding.webp','haldi.webp','mehndi.webp'],films=Array.from({length:9},(_,i)=>({id:'film-'+i,title:'Film '+(i+1),section:'Films',cover:covers[i%3],movie:'preview.webm',sort_order:i,created_at:new Date(2026,10,i+1).toISOString(),package_id:null}));
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/index.html';let browser,rows=films;
 try{
  for(const webgl of process.env.DECK_WEBGL_ONLY==='1'?[true]:[false,true]){
   browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox',...(webgl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl'])]});
   const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.addInitScript(()=>{
    const playing=new Set(),play=HTMLMediaElement.prototype.play,pause=HTMLMediaElement.prototype.pause;
    window.previewMax=0;window.previewNow=0;
    // In the WebGL path, each frame must clear depth between layered cards
    // so a neighboring bevel cannot slice into the foreground card.
    const clear=WebGL2RenderingContext.prototype.clear;
    window.deckDepthClears=0;window.maxDeckDepthClears=0;
    WebGL2RenderingContext.prototype.clear=function(mask){
     if(this.canvas.closest?.('.deck')){
      if(mask&this.COLOR_BUFFER_BIT){window.maxDeckDepthClears=Math.max(window.maxDeckDepthClears,window.deckDepthClears);window.deckDepthClears=0}
      else if(mask===this.DEPTH_BUFFER_BIT)window.deckDepthClears++;
     }
     return clear.call(this,mask);
    };
    HTMLMediaElement.prototype.play=function(){const result=play.call(this);result?.then(()=>{if(!this.paused){playing.add(this);window.previewNow=playing.size;window.previewMax=Math.max(window.previewMax,playing.size)}},()=>{});return result};
    HTMLMediaElement.prototype.pause=function(){playing.delete(this);window.previewNow=playing.size;return pause.call(this)};
   });
   const page=await ctx.newPage();
   await ctx.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();const p=path.join(root,url.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    assert.equal(req.method(),'GET');
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?rows:[])});
    if(u.pathname.endsWith('.webm'))return route.fulfill({status:200,headers,contentType:'video/webm',body:video});
    const cover=path.basename(u.pathname);return route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/'+cover)});
   });
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const countSlots=()=>page.locator('.deck button:not([hidden]):not([data-slot="hidden"])').count();
   const front=()=>page.locator('.deck [data-slot="front"]').getAttribute('data-film');
   const waitCount=n=>page.waitForFunction(expected=>window.stageItems.length===expected, n);
   await page.goto(base);await waitCount(9);
   assert.equal(await countSlots(),7);assert.equal(await page.locator('.dots').count(),0);assert.equal(await page.locator('.transport output').getAttribute('class'),'sr-only');
   assert(await page.locator('.pause').isHidden());assert.equal(await page.locator('.transport button:not(.pause)').count(),0);
   assert.equal(await page.locator('.deck [data-slot="hidden"]:not([hidden])').count(),2);
   assert.equal(await page.locator('.deck button[tabindex="0"]:not([hidden])').count(),1);
   if(webgl){
    await page.waitForFunction(()=>document.querySelector('.deck').dataset.renderedCards==='7');
    await page.waitForFunction(()=>window.maxDeckDepthClears>=7||window.deckDepthClears>=7);
   }
   else assert.equal(await page.locator('.deck canvas').count(),0);
   for(const width of [320,390,820,1024,1280]){
    await page.setViewportSize({width,height:width===1024?1366:844});
    await page.waitForTimeout(150);
    const geom=await page.evaluate(()=>{
     const deck=document.querySelector('.deck'),nav=document.querySelector('.transport'),rect=e=>e.getBoundingClientRect().toJSON();
     return {width:innerWidth,deck:rect(deck),nav:rect(nav),intro:rect(document.querySelector('.intro')),cards:[...deck.querySelectorAll('button:not([hidden]):not([data-slot=hidden])')].map(b=>({slot:b.dataset.slot,rect:rect(b)}))};
    });
    assert(geom.cards.every(c=>c.rect.left>=-2&&c.rect.right<=width+2),JSON.stringify(geom));
    assert(geom.cards.every(c=>c.rect.bottom<=geom.nav.top+2),'Card overlaps compact control area');assert(geom.nav.height<=1,'Removed arrows must not reserve a row');
    if(width===1280)assert(geom.cards.every(c=>c.rect.right<=geom.intro.left+2),'Card overlaps adjacent hero text');
    if(!webgl){
     const bySlot=Object.fromEntries(geom.cards.map(c=>[c.slot,c.rect]));
     assert(bySlot['left-3'].left<bySlot['left-2'].left&&bySlot['left-2'].left<bySlot.left.left&&bySlot.left.left<bySlot.front.left);
     assert(bySlot['right-3'].right>bySlot['right-2'].right&&bySlot['right-2'].right>bySlot.right.right&&bySlot.right.right>bySlot.front.right);
    }
    if(process.env.VW_SCREENSHOTS&&[390,820,1280].includes(width)){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'deck-'+(webgl?'gl':'css')+'-'+width+'.png')})}
   }
   // Tests all cardinalities without manufacturing additional films or duplicates.
   for(const n of [2,3,5,6,7,9]){
    rows=films.slice(0,n);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await waitCount(n);
    assert.equal(await countSlots(),Math.min(7,n));
    if(webgl)await page.waitForFunction(v=>Number(document.querySelector('.deck').dataset.renderedCards)===v,Math.min(7,n));
   }
   await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'no-preference'});
   const swipeBefore=await front();
   await page.locator('.deck').evaluate(deck=>{
    const r=deck.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    deck.dispatchEvent(new PointerEvent('pointerdown',{isPrimary:true,pointerType:'touch',clientX:x,clientY:y,bubbles:true}));
    deck.dispatchEvent(new PointerEvent('pointerup',{isPrimary:true,pointerType:'touch',clientX:x-75,clientY:y,bubbles:true}));
   });const tapped=await front();assert.notEqual(tapped,swipeBefore);
   if(webgl){
    await page.waitForTimeout(70);
    if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'deck-gl-transition.png')});
    assert(await page.evaluate(()=>window.maxDeckDepthClears>=7),'Card compositing must clear depth between the layers');
   }
   // Tap-induced focus does not stall automatic rotation.
   assert.equal(await page.evaluate(()=>!!document.querySelector('.showcase :focus-visible')),false);
   const start=Date.now();await page.waitForFunction(old=>document.querySelector('.deck [data-slot=front]').dataset.film!==old,tapped,{timeout:14000});
   assert(Date.now()-start<13500,'Autoplay should advance after roughly nine seconds');
   await page.waitForFunction(()=>window.previewMax>=1,{},{timeout:8000});
   assert((await page.evaluate(()=>window.previewMax))<=2,'Only current and two-second lead-in may play');
   // Pause/resume and keyboard focus suppress autoplay while navigating.
   await page.keyboard.press('Tab');await page.getByRole('button',{name:'Pause motion'}).focus();await page.waitForFunction(()=>{const e=document.querySelector('.pause');return e.matches(':focus-visible')&&e.getBoundingClientRect().width>=43.9});await page.getByRole('button',{name:'Pause motion'}).press('Enter');const stopped=await front();await page.waitForTimeout(9350);assert.equal(await front(),stopped);
   await page.getByRole('button',{name:'Resume motion'}).press('Enter');
   await page.keyboard.press('Tab');await page.locator('.deck [data-slot="front"]').focus();await page.keyboard.press('ArrowRight');
   assert(await page.evaluate(()=>!!document.querySelector('.showcase :focus-visible')));
   const keyboardFront=await front();await page.waitForTimeout(9350);assert.equal(await front(),keyboardFront);
   await page.locator('.deck [data-slot="front"]').evaluate(b=>b.blur());
   await page.emulateMedia({reducedMotion:'reduce'});const staticFront=await front();await page.waitForTimeout(9350);assert.equal(await front(),staticFront);
   if(webgl){
    const stableFront=await front();
    const available=await page.evaluate(()=>{
     const canvas=document.querySelector('.stage-webgl');
     window.lossExt=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
     if(!window.lossExt)return false;
     window.lossExt.loseContext();return true;
    });
    if(available){
     await page.waitForFunction(()=>!document.querySelector('.deck').classList.contains('lit'));
     assert.equal(await page.locator('.stage-webgl').evaluate(e=>getComputedStyle(e).visibility),'hidden');
     assert.equal(await page.locator('.deck [data-slot=front]').evaluate(e=>getComputedStyle(e).opacity),'1');
     assert.equal(await front(),stableFront);
     await page.waitForTimeout(350);await page.evaluate(()=>window.lossExt.restoreContext());
     await page.waitForFunction(()=>document.querySelector('.deck').classList.contains('lit')&&document.querySelector('.deck').dataset.renderedCards==='7',undefined,{timeout:20000});
     assert.equal(await page.locator('.stage-webgl').evaluate(e=>getComputedStyle(e).visibility),'visible');
     assert.equal(await front(),stableFront);
     console.log('PASS context recovery: CSS and GPU never overdraw, selected card retained.');
    }
   }
   assert.deepEqual(errors,[]);await ctx.unrouteAll({behavior:'ignoreErrors'});await browser.close();browser=null;rows=films;
   console.log('PASS layered deck '+(webgl?'WebGL':'CSS')+': actual card counts 2–9, seven visible layers, phone/tablet/desktop geometry, 9s touch autoplay, pause, keyboard and reduced motion; bounded preview decoders.');
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
