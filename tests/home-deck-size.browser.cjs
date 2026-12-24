'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const video=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=64x96:r=12:d=3','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const covers=['wedding.webp','haldi.webp','mehndi.webp'],films=Array.from({length:9},(_,i)=>({id:'film-'+i,title:'Film '+(i+1),section:'Films',cover:covers[i%3],movie:'preview.webm',sort_order:i,created_at:new Date(2026,10,i+1).toISOString(),package_id:null}));
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/index.html';let browser,rows=films,setting=[];
 try{
  for(const webgl of process.env.DECK_WEBGL_ONLY==='1'?[true]:process.env.DECK_CSS_ONLY==='1'?[false]:[false,true]){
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
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?rows:u.pathname.endsWith('/site_copy')?setting:[])});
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
   for(const width of process.env.DECK_SIZE_QUICK==='1'?[320,390,1280]:[320,390,820,1024,1280]){
    await page.setViewportSize({width,height:width===1024?1366:844});
    const sizes=[];
    for(const size of [70,100,110,200,300]){
     setting=[{key:'home_deck_size',value:String(size)}];
     await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
     await page.waitForFunction(n=>document.querySelector('.deck').dataset.homeDeckSize===String(n),size);
     if(webgl)await page.waitForFunction(n=>document.querySelector('.deck').dataset.renderedHomeDeckSize===String(n)&&document.querySelector('.deck').classList.contains('lit'),size,{timeout:25000});
     await page.waitForTimeout(250);
     const geom=await page.evaluate(()=>{
      const deck=document.querySelector('.deck'),rect=e=>e.getBoundingClientRect().toJSON(),rail=document.body.classList.contains('rail-layout')?document.querySelector('.mobile-nav').getBoundingClientRect().right:0;
      return{width:innerWidth,rail,deck:rect(deck),nav:rect(document.querySelector('.transport')),intro:rect(document.querySelector('.intro')),doc:document.documentElement.scrollWidth,cards:[...deck.querySelectorAll('button:not([hidden]):not([data-slot=hidden])')].map(b=>({slot:b.dataset.slot,rect:rect(b)}))};
     });
     if(!webgl)assert(geom.cards.every(c=>c.rect.left>=geom.rail-2&&c.rect.right<=width+2),JSON.stringify({size,...geom}));
     if(!webgl)assert(geom.cards.every(c=>c.rect.bottom<=geom.nav.top+2),JSON.stringify({size,...geom}));
     if(!webgl&&width===1280&&size<=110)assert(geom.cards.every(c=>c.rect.right<=geom.intro.left+2),'Card overlaps adjacent hero text '+JSON.stringify({size,...geom}));
     assert(geom.doc<=width+1);if(!webgl&&size>110)assert(geom.cards.every(c=>c.rect.bottom<=geom.intro.top+2),'Expanded deck overlaps text');
     const bySlot=Object.fromEntries(geom.cards.map(c=>[c.slot,c.rect]));
     if(!webgl)assert(bySlot['left-3'].left<bySlot.left.left&&bySlot.left.left<bySlot.front.left,JSON.stringify({size,width,bySlot}));
     if(!webgl)assert(bySlot['right-3'].right>bySlot.right.right&&bySlot.right.right>bySlot.front.right,JSON.stringify({size,width,bySlot}));
     sizes.push(bySlot.front.width);
     if(webgl){assert(geom.deck.left>=geom.rail-2&&geom.deck.right<=width+2);assert.equal(await page.locator('.deck').getAttribute('data-rendered-cards'),'7');}
     if(process.env.VW_SCREENSHOTS&&[390,1280].includes(width)&&[100,300].includes(size)){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'deck-'+(webgl?'gl':'css')+'-'+width+'-'+size+'.png')})}
    }
    assert(sizes[0]<sizes[1]&&sizes[1]<sizes[2]&&sizes[2]<sizes[3]&&sizes[3]<sizes[4],JSON.stringify({width,sizes}));
   }
   // Separate saved sizes apply immediately when the viewport changes,
   // without a refresh or extra database write. Legacy-only rows still inherit.
   setting=[{key:'home_deck_size',value:'100'},{key:'home_deck_size_mobile',value:'300'}];
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   for(const [width,height,profile,size] of [[390,844,'mobile','300'],[1280,844,'desktop','100'],[820,1000,'desktop','100'],[320,640,'mobile','300']]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(({profile,size})=>{const d=document.querySelector('.deck');return d.dataset.homeDeckProfile===profile&&d.dataset.homeDeckSize===size},{profile,size});
    if(webgl)await page.waitForFunction(size=>document.querySelector('.deck').dataset.renderedHomeDeckSize===size,size,{timeout:25000});
   }
   setting=[{key:'home_deck_size',value:'200'}];await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForFunction(()=>document.querySelector('.deck').dataset.homeDeckSize==='200');
   setting=[{key:'home_deck_size',value:'not-a-number'}];await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForFunction(()=>document.querySelector('.deck').dataset.homeDeckSize==='100');
   assert.deepEqual(errors,[]);await ctx.unrouteAll({behavior:'ignoreErrors'});await browser.close();browser=null;setting=[];
   console.log('PASS '+(webgl?'WebGL':'CSS')+' size 70/100/110/200/300 at 5 viewport widths, real card geometry, fit, invalid setting fallback');
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
