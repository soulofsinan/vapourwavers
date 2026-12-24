'use strict';
// Real synthetic silent video playback on both CSS and WebGL stages. Every
// external URL is intercepted and no production database is read or changed.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const clip=color=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c='+color+':s=96x144:r=12:d=12','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const videos={'red.webm':clip('red'),'blue.webm':clip('blue')};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const rows=['red','blue'].map((color,i)=>({id:'film-'+i,title:color+' sample',section:'Films',cover:i?'haldi.webp':'wedding.webp',movie:color+'.webm',sort_order:i,created_at:new Date(2026,10,i+1).toISOString(),package_id:null}));
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,ctx;
 try{
  for(const webgl of process.env.TIMING_WEBGL_ONLY==='1'?[true]:process.env.TIMING_CSS_ONLY==='1'?[false]:[false,true]){
   browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox',...(webgl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl'])]});
   ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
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
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/index.html');
   await page.waitForFunction(()=>window.stageItems?.length===2);
   if(webgl)await page.waitForFunction(()=>document.querySelector('.deck').classList.contains('lit'));
   await page.keyboard.press('Tab');await page.locator('.deck [data-slot=front]').focus();
   await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>window.previewNow===1,undefined,{timeout:20000});
   const initial=await page.locator('.deck [data-slot=front]').getAttribute('data-film');
   const initialFilm=await page.evaluate(i=>window.stageItems[Number(i)].movie,initial);
   await page.evaluate(()=>{document.body.dataset.videoBackdrop='on';window.dispatchEvent(new Event('sitecopychange'))});
   await page.waitForFunction(()=>window.ambientFrames.length>0);
   await page.locator('.deck [data-slot=front]').evaluate(b=>b.blur());
   const start=await page.evaluate(()=>performance.now());
   await page.waitForFunction(()=>window.previewNow===2&&document.querySelector('.deck').dataset.preRoll!==undefined,undefined,{timeout:14000});
   const lead=await page.evaluate(()=>({t:performance.now(),index:document.querySelector('.deck').dataset.preRoll,front:document.querySelector('.deck [data-slot=front]').dataset.film,source:window.ambientFrames.at(-1)?.src}));
   assert.equal(lead.front,initial);assert.equal(lead.source,initialFilm);
   const nextIndex=lead.index;
   if(!webgl)assert(await page.locator('[data-film="'+nextIndex+'"] video').evaluate(v=>!v.paused));
   await page.waitForFunction(i=>document.querySelector('.deck [data-slot=front]').dataset.film===i,nextIndex,{timeout:8000});
   const promoted=await page.evaluate(()=>performance.now());
   await page.waitForFunction(()=>window.previewNow===1&&window.ambientFrames.at(-1)?.src!==window.stageItems[Number(document.querySelector('.deck [data-slot=front]').dataset.film==='0'?'1':'0')].movie);
   assert.equal(await page.evaluate(()=>window.previewMax),2);
   const offset=await page.evaluate(()=>window.ambientFrames.at(-1).time);
   const expected=await page.evaluate(i=>window.stageItems[Number(i)].movie,nextIndex);assert.equal(await page.evaluate(()=>window.ambientFrames.at(-1).src),expected);
   console.log((webgl?'WebGL':'CSS')+' lead elapsed '+Math.round(promoted-lead.t)+'ms; lead-in offset '+offset.toFixed(2)+' seconds; initial wait '+Math.round(lead.t-start)+'ms');
   assert(promoted-lead.t>=900&&promoted-lead.t<=4000,'Lead-in should be about 2 seconds');
   assert(offset>=1&&offset<5,'Promoted video must continue rather than restarting');
   await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>window.previewNow===0);assert.deepEqual(errors,[]);
   await ctx.unrouteAll({behavior:'ignoreErrors'});await ctx.close();ctx=null;await browser.close();browser=null;
  }
 }finally{await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
