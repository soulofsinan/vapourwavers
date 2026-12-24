'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
// Synthetic silent color-only fixture; no remote media.
const video=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=90x160:r=12:d=3','-an','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const films=[{id:'11111111-1111-4111-8111-111111111111',title:'First Film',movie:'first.webm',package_id:null},{id:'22222222-2222-4222-8222-222222222222',title:'Second Film',movie:'second.webm',package_id:null}];
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
  for(const [width,height,touch,reduced] of [[390,844,true,'no-preference'],[1024,1366,true,'reduce'],[1440,900,false,'no-preference']]){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:reduced});
   const liked=new Set(),writes=[];
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    const reply=(data,type='application/json')=>route.fulfill({status:200,headers,contentType:type,body:type==='application/json'?JSON.stringify(data):data});
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST'){
     const body=req.postDataJSON(),id=body.p_reel_id;
     if(u.pathname.endsWith('/rpc/reel_engagement'))return reply({like_count:liked.has(id)?1:0,comment_count:0,liked:liked.has(id),comments:[]});
     if(u.pathname.endsWith('/rpc/set_reel_like')){writes.push(body);if(body.p_liked)liked.add(id);else liked.delete(id);return reply({like_count:liked.has(id)?1:0,liked:liked.has(id)})}
     return reply([]);
    }
    if(u.pathname.startsWith('/rest/v1/'))return reply(u.pathname.endsWith('/reels')?films:[]);
    if(u.pathname.endsWith('.webm'))return reply(video,'video/webm');return route.abort();
   });
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/reels.html?reel='+films[0].id);
   await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2&&!document.querySelector('.reel-like').disabled);
   const player=page.locator('.reel-media video'),point=async()=>{const b=await player.boundingBox();return [Math.round(b.x+b.width*.43),Math.round(b.y+b.height*.37)]};
   const tap=async()=>{const [x,y]=await point();if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y)};
   const double=async()=>{const [x,y]=await point();if(touch){await page.touchscreen.tap(x,y);await page.touchscreen.tap(x,y)}else await page.mouse.dblclick(x,y,{delay:35})};
   if(await player.evaluate(v=>v.paused))await page.getByRole('button',{name:'Play',exact:true}).click();
   await page.waitForFunction(()=>!document.querySelector('video').paused);
   // Single tap still pauses/plays and does not write.
   await tap();await page.waitForFunction(()=>document.querySelector('video').paused);assert.equal(writes.length,0);
   await tap();await page.waitForFunction(()=>!document.querySelector('video').paused);await page.waitForTimeout(330);assert.equal(writes.length,0);
   await double();await page.waitForFunction(()=>document.querySelector('.reel-like').getAttribute('aria-pressed')==='true');
   assert.equal(writes.length,1);assert.equal(writes[0].p_liked,true);assert.equal(writes[0].p_reel_id,films[0].id);
   assert(await page.locator('.reel-double-heart').isVisible());
   if(reduced==='reduce')assert.equal(await page.locator('.reel-double-heart').evaluate(e=>getComputedStyle(e).animationName),'none');
   await page.waitForTimeout(750);assert(await page.locator('.reel-double-heart').isHidden());assert(!await player.evaluate(v=>v.paused));
   await double();await page.waitForTimeout(350);assert.equal(writes.length,1);assert.equal(await page.locator('.reel-like-count').textContent(),'1');
   assert(!await player.evaluate(v=>v.paused));
   // The explicit heart remains a toggle, and a double tap while paused leaves the clip paused.
   await page.getByRole('button',{name:'Unlike reel'}).click();await page.waitForFunction(()=>document.querySelector('.reel-like-count').textContent==='0');
   await page.getByRole('button',{name:'Pause',exact:true}).click();assert(await player.evaluate(v=>v.paused));
   await double();await page.waitForFunction(()=>document.querySelector('.reel-like-count').textContent==='1');await page.waitForTimeout(350);
   assert(await player.evaluate(v=>v.paused));assert.equal(writes.length,3);
   // A real vertical drag on touch or desktop never invokes like. Touch scroll
   // is native; use CDP touch events rather than dispatching DOM scroll directly.
   const [x,y]=await point();
   if(touch){
    const cdp=await ctx.newCDPSession(page),box=await player.boundingBox();
    const firstIndex=await page.locator('.reel-feed').evaluate(e=>Math.round(e.scrollTop/e.clientHeight));
    const startY=Math.round(box.y+box.height*(firstIndex===0?.74:.18)),endY=Math.round(box.y+box.height*(firstIndex===0?.15:.78));
    const swipeX=Math.round(box.x+box.width*.35);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:swipeX,y:startY}]});
    for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:swipeX,y:Math.round(startY+(endY-startY)*i/10)}]});await page.waitForTimeout(20);}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else{await page.mouse.move(x,y+100);await page.mouse.down();await page.mouse.move(x,y-100,{steps:8});await page.mouse.up()}
   await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Second Film',{},{timeout:10000});
   await page.waitForTimeout(350);assert.equal(writes.length,3);
   assert.equal(await page.locator('.reel-like-count').textContent(),'0');assert.deepEqual(errors,[]);
   await ctx.close();
  }
  console.log('PASS real touch double tap at iPhone/iPad sizes, desktop double-click, idempotent liked state, count, single play/pause, paused double tap, reduced-motion heart, and native swipe without liking; all local synthetic.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
