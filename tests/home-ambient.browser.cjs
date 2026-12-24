'use strict';
// Real synthetic silent video playback on both CSS and WebGL stages. Every
// external URL is intercepted and no production database is read or changed.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const clip=color=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c='+color+':s=96x144:r=12:d=3','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const videos={'red.webm':clip('red'),'blue.webm':clip('blue')};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const rows=['red','blue'].map((color,i)=>({id:'film-'+i,title:color+' sample',section:'Films',cover:i?'haldi.webp':'wedding.webp',movie:color+'.webm',sort_order:i,created_at:new Date(2026,10,i+1).toISOString(),package_id:null}));
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,ctx;
 try{
  for(const webgl of process.env.AMBIENT_WEBGL_ONLY==='1'?[true]:process.env.AMBIENT_CSS_ONLY==='1'?[false]:[false,true]){
   browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox',...(webgl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl'])]});
   ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.addInitScript(()=>{
    const playing=new Set(),play=HTMLMediaElement.prototype.play,pause=HTMLMediaElement.prototype.pause,draw=CanvasRenderingContext2D.prototype.drawImage;
    const ids=new WeakMap(),load=HTMLMediaElement.prototype.load;let counter=0;
    window.preloaded=[];HTMLMediaElement.prototype.load=function(){if(this.src&&this.getAttribute('src'))window.preloaded.push({id:id(this),src:this.src,t:performance.now()});return load.call(this)};
    window.ambientFrames=[];window.previewMax=0;window.previewNow=0;window.playCalls=0;
    const id=el=>{if(!ids.has(el))ids.set(el,++counter);return ids.get(el)};
    HTMLMediaElement.prototype.play=function(){window.playCalls++;const result=play.call(this);result?.then(()=>{if(!this.paused){playing.add(this);window.previewNow=playing.size;window.previewMax=Math.max(window.previewMax,playing.size)}},()=>{});return result};
    HTMLMediaElement.prototype.pause=function(){playing.delete(this);window.previewNow=playing.size;return pause.call(this)};
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args){const result=draw.call(this,source,...args);if(this.canvas.classList.contains('home-video-backdrop'))window.ambientFrames.push({id:id(source),src:source.currentSrc||source.src,muted:source.muted,paused:source.paused,time:source.currentTime,same:playing.has(source),width:this.canvas.width,height:this.canvas.height});return result};
   });
   await ctx.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();const p=path.join(root,url.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)});});
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST'&&u.pathname.includes('/rpc/'))return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
    assert.equal(req.method(),'GET');
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?rows:[])});
    const name=path.basename(u.pathname);
    if(videos[name])return route.fulfill({status:200,headers,contentType:'video/webm',body:videos[name]});
    if(fs.existsSync(root+'/assets/'+name))return route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/'+name)});
    return route.fulfill({status:404,headers,body:''});
   });
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));if(process.env.AMBIENT_DEBUG)page.on('console',e=>console.log(e.type(),e.text()));
   await page.goto(origin+'/index.html');
   await page.evaluate(()=>[...document.querySelectorAll('button')].find(e=>e.textContent==='Decline')?.click());
   await page.waitForFunction(()=>window.stageItems?.length===2);
   if(webgl){try{await page.waitForFunction(()=>document.querySelector('.deck').classList.contains('lit'))}catch(e){console.log('WebGL setup diagnostics',await page.evaluate(()=>({ctx:!!document.createElement('canvas').getContext('webgl2'),items:window.stageItems?.length,stage:!!document.querySelector('.deck canvas')})),errors);throw e}}
   else assert.equal(await page.locator('.deck canvas').count(),0);
   const front=page.locator('.deck [data-slot=front]');
   await page.keyboard.press('Tab');await front.focus();
   await page.waitForFunction(()=>window.previewNow===1,{},{timeout:10000});
   assert.equal(await page.locator('.home-video-backdrop').count(),0);assert.equal(await page.evaluate(()=>window.ambientFrames.length),0);
   const calls=await page.evaluate(()=>window.playCalls);
   await page.waitForFunction(()=>new Set(window.preloaded.map(x=>x.src)).size===2);
   assert.equal(await page.evaluate(()=>window.previewMax),1,'Only current film plays; next is preloaded');
   await page.evaluate(()=>{document.body.dataset.videoBackdrop='on';window.dispatchEvent(new Event('sitecopychange'))});
   await page.waitForFunction(()=>window.ambientFrames.length>=3,{},{timeout:10000});
   assert.equal(await page.locator('.home-video-backdrop').count(),1);
   const backdrop=page.locator('.home-video-backdrop');
   // The same short fixture can buffer at a loop boundary. Inspect a connected
   // canvas and its computed style in one browser callback.
   await page.waitForFunction(()=>{const e=document.querySelector('.home-video-backdrop');if(!e?.isConnected)return false;const s=getComputedStyle(e);return e.inert&&e.getAttribute('aria-hidden')==='true'&&s.opacity==='0.2'&&s.pointerEvents==='none'&&s.zIndex==='-2'},{},{timeout:10000});
   const awaitStyle=(opacity,filter)=>page.waitForFunction(({opacity,filter})=>{const e=document.querySelector('.home-video-backdrop');return e?.isConnected&&getComputedStyle(e).opacity===opacity&&getComputedStyle(e).filter===filter},{opacity,filter},{timeout:10000});
   const before=await page.evaluate(()=>window.ambientFrames.at(-1));
   assert(before.muted&&!before.paused&&before.same&&Math.max(before.width,before.height)<=240);
   assert.equal(await page.evaluate(()=>window.playCalls),calls,'Turning ambient on must not start a decoder');
   await page.evaluate(()=>{document.body.style.setProperty('--video-backdrop-opacity','0.4');document.body.style.setProperty('--video-backdrop-brightness','0.2');document.body.style.setProperty('--video-backdrop-blur','0px');window.dispatchEvent(new Event('sitecopychange'))});
   await awaitStyle('0.4','blur(0px) brightness(0.2) saturate(0.82)');
   await page.evaluate(()=>{document.body.style.setProperty('--video-backdrop-opacity','0');window.dispatchEvent(new Event('sitecopychange'))});await backdrop.waitFor({state:'detached'});
   const zeroFrames=await page.evaluate(()=>window.ambientFrames.length);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.ambientFrames.length),zeroFrames);
   await page.evaluate(()=>{document.body.style.setProperty('--video-backdrop-opacity','0.25');document.body.style.setProperty('--video-backdrop-brightness','0.5');document.body.style.setProperty('--video-backdrop-blur','40px');window.dispatchEvent(new Event('sitecopychange'))});await page.waitForFunction(n=>window.ambientFrames.length>n,zeroFrames);
   await awaitStyle('0.25','blur(40px) brightness(0.5) saturate(0.82)');
   assert.equal(await page.evaluate(()=>window.playCalls),calls);

   for(const [width,height] of [[390,844],[1280,800]]){
    await page.setViewportSize({width,height});await page.keyboard.press('Tab');await front.focus();await page.waitForTimeout(400);
    await page.waitForFunction(({width,height})=>{const e=document.querySelector('.home-video-backdrop');if(!e)return false;const r=e.getBoundingClientRect();return Math.round(r.width)===width&&Math.round(r.height)===height},{width,height});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'ambient-'+(webgl?'gl':'css')+'-'+width+'.png')})}
   }
   await page.setViewportSize({width:390,height:844});await page.keyboard.press('Tab');await front.focus();
   const offCalls=await page.evaluate(()=>window.playCalls);
   await page.evaluate(()=>{document.body.dataset.videoBackdrop='off';window.dispatchEvent(new Event('sitecopychange'))});
   await backdrop.waitFor({state:'detached'});const count=await page.evaluate(()=>window.ambientFrames.length);await page.waitForTimeout(400);
   assert.equal(await page.evaluate(()=>window.ambientFrames.length),count);assert.equal(await page.evaluate(()=>window.playCalls),offCalls);
   await page.evaluate(()=>{document.body.dataset.videoBackdrop='on';window.dispatchEvent(new Event('sitecopychange'))});
   await page.waitForFunction(n=>window.ambientFrames.length>n,count);
   const beforeSwitch=await page.evaluate(()=>window.ambientFrames.at(-1));
   await page.locator('.deck [data-slot=front]').press('ArrowRight');await page.keyboard.press('Tab');await front.focus();
   await page.waitForFunction(old=>window.ambientFrames.at(-1)?.src!==old&&window.ambientFrames.at(-1)?.same,beforeSwitch.src,{timeout:10000});
   const after=await page.evaluate(()=>window.ambientFrames.at(-1));assert.notEqual(after.id,beforeSwitch.id);assert(after.muted&&!after.paused);
   assert.equal(await page.evaluate(()=>window.previewMax),1);
   // Existing pause and accessibility modes stop both hero decoder and ambient.
   await page.keyboard.press('Tab');await page.getByRole('button',{name:'Pause motion'}).focus();await page.getByRole('button',{name:'Pause motion'}).press('Enter');await backdrop.waitFor({state:'detached'});const paused=await page.evaluate(()=>window.ambientFrames.length);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.ambientFrames.length),paused);
   await page.getByRole('button',{name:'Resume motion'}).press('Enter');await page.keyboard.press('Tab');await front.focus();await page.waitForFunction(n=>window.ambientFrames.length>n,paused,{timeout:10000});
   await page.emulateMedia({reducedMotion:'reduce'});await backdrop.waitFor({state:'detached'});const reduced=await page.evaluate(()=>window.ambientFrames.length);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.ambientFrames.length),reduced);
   await page.emulateMedia({reducedMotion:'no-preference'});await page.keyboard.press('Tab');await front.focus();await page.waitForFunction(n=>window.ambientFrames.length>n,reduced,{timeout:10000});
   await page.evaluate(()=>{document.activeElement?.blur();const spacer=document.createElement('div');spacer.id='fixture-scroll-space';spacer.style.height='1400px';document.body.append(spacer);window.scrollTo({top:document.body.scrollHeight,behavior:'instant'})});await page.waitForFunction(()=>document.querySelector('.deck').getBoundingClientRect().bottom<0);await backdrop.waitFor({state:'detached'});const hidden=await page.evaluate(()=>window.ambientFrames.length);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.ambientFrames.length),hidden);
   await page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});document.querySelector('#fixture-scroll-space')?.remove()});await page.keyboard.press('Tab');await front.focus();await page.waitForFunction(n=>window.ambientFrames.length>n,hidden,{timeout:10000});
   await page.evaluate(()=>{delete document.body.dataset.videoBackdrop;window.dispatchEvent(new Event('sitecopychange'))});
   await backdrop.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>window.previewMax),1);
   assert.deepEqual(errors,[]);
   console.log('PASS Home ambient '+(webgl?'WebGL':'CSS')+': off by default, dynamic opacity/darkness/blur and zero-opacity pause, same active decoder/frame and muted state, no extra play calls, toggle, card switch, viewport, pause, reduced motion, offscreen, removal.');
   await ctx.unrouteAll({behavior:'ignoreErrors'});await browser.close();browser=null;ctx=null;
  }
 }finally{await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
