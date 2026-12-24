'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const portrait=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=90x160:r=12:d=3','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const landscape=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=green:s=160x90:r=12:d=10','-vf','drawbox=x=0:y=0:w=iw:h=4:color=red:t=fill,drawbox=x=0:y=ih-4:w=iw:h=4:color=blue:t=fill,drawbox=x=0:y=0:w=4:h=ih:color=yellow:t=fill,drawbox=x=iw-4:y=0:w=4:h=ih:color=white:t=fill','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const films=[{id:'11111111-1111-4111-8111-111111111111',title:'Landscape Film',movie:'landscape.webm',package_id:0,place:'Kozhikode',description:'A landscape celebration.'},{id:'22222222-2222-4222-8222-222222222222',title:'Portrait Film',movie:'portrait.webm',package_id:null,description:'A portrait celebration.'}];
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  async function open(options){
   const ctx=await browser.newContext(options);await ctx.addInitScript(()=>{Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true});let n=0;Math.random=()=>1-(++n%1000)/1000;Object.defineProperty(navigator,'share',{value:async data=>window.lastShare=data,configurable:true});});
   await ctx.route('**/*',route=>(()=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();const p=path.join(root,u.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})})());
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST'&&u.pathname.endsWith('/rpc/reel_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({like_count:2,comment_count:1,liked:false,comments:[]})});
    if(req.method()==='POST')return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?films:u.pathname.endsWith('/packages')?[{id:0,name:'Event Reel',price:1100,active:true,position:0}]:[])});
    if(u.pathname.endsWith('.webm'))return route.fulfill({status:200,headers,contentType:'video/webm',body:u.pathname.endsWith('landscape.webm')?landscape:portrait});return route.abort();
   });
   const page=await ctx.newPage();await page.goto('http://127.0.0.1:'+server.address().port+'/reels.html?reel='+films[0].id);await page.locator('.reel-theater').waitFor();await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2);await page.waitForFunction(()=>document.querySelector('.reel-like-count').textContent==='2');return {page,ctx};
  }
  async function assertActionRail(page){
   for(const blocked of [false,true]){
    const g=await page.evaluate(blocked=>{
     const surface=document.querySelector('.reel-surface'),was=surface.classList.contains('reel-needs-play');
     surface.classList.toggle('reel-needs-play',blocked);
     const bounds=e=>e.getBoundingClientRect().toJSON(),buttons=[...surface.querySelectorAll('.reel-action-stack button:not([hidden])')].map(e=>({name:e.classList[0],...bounds(e),position:getComputedStyle(e).position}));
     const result={buttons,enquire:bounds(surface.querySelector('.reel-enquire')),surface:bounds(surface)};
     surface.classList.toggle('reel-needs-play',was);return result;
    },blocked);
    assert.deepEqual(g.buttons.map(b=>b.name),['reel-like','reel-comments','reel-share','reel-play','reel-mute']);
    assert(g.buttons.every((b,i)=>b.position==='static'&&b.top>=g.surface.top&&b.bottom<=g.surface.bottom&&(!i||b.top>=g.buttons[i-1].bottom)),JSON.stringify({blocked,g}));
    assert(Math.abs(g.buttons.at(-1).bottom-g.enquire.bottom)<=8,JSON.stringify({blocked,g}));
   }
  }
  for(const [width,height] of [[390,844],[320,568],[430,932],[844,390],[568,320]]){
   const {page,ctx}=await open({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   await page.waitForFunction(()=>document.querySelector('.reel-surface.landscape-video'));if(width<height)await page.waitForFunction(()=>document.querySelector('.reel-surface').style.getPropertyValue('--landscape-film-width'));
   const geometry=()=>page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON(),v=document.querySelector('video'),a=[...document.querySelectorAll('.reel-action-stack button:not([hidden])')].map(e=>({rect:e.getBoundingClientRect().toJSON(),class:e.className}));return{video:r('video'),media:r('.reel-media'),surface:r('.reel-surface'),title:r('.reel-title'),enquire:r('.reel-enquire'),top:r('.reel-top'),actions:a,fit:getComputedStyle(v).objectFit,aspect:v.videoWidth/v.videoHeight,bar:r('.mobile-nav'),scroll:document.documentElement.scrollWidth};});
   const g=await geometry();assert.equal(g.aspect,160/90);assert.equal(g.fit,'contain');assert(Math.abs((g.video.left+g.video.right)/2-width/2)<2,JSON.stringify(g));assert(g.video.left>=0&&g.video.right<=width&&g.scroll<=width,JSON.stringify(g));
   if(width<height){
    assert(Math.abs(g.video.width/g.video.height-g.aspect)<.03,JSON.stringify(g));assert(g.video.top>=g.top.bottom-1&&g.video.bottom<=g.title.top-10,JSON.stringify(g));assert(g.video.width>=80&&g.video.height>=45,JSON.stringify(g));
    assert(g.actions.every(a=>a.rect.right<=g.video.left+1||a.rect.left>=g.video.right-1||a.rect.top>=g.video.bottom-1||a.rect.bottom<=g.video.top+1),JSON.stringify(g));
   }else{
    assert(Math.abs(g.video.width-width)<1&&Math.abs(g.video.height-height)<1&&Math.abs(g.video.top)<1,JSON.stringify(g));const fitWidth=Math.min(g.video.width,g.video.height*g.aspect),fitHeight=fitWidth/g.aspect;assert(Math.abs(fitHeight-height)<1||Math.abs(fitWidth-width)<1);
   }
   assert.deepEqual(g.actions.map(a=>a.class.split(' ')[0]),['reel-like','reel-comments','reel-share','reel-play','reel-mute']);assert(Math.abs(g.actions.at(-1).rect.bottom-g.enquire.bottom)<=2);
   assert(g.enquire.bottom<g.bar.top);const v=page.locator('.reel-media video');if(await v.evaluate(e=>e.paused))await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>document.querySelector('video').currentTime>.1);
   await page.getByRole('button',{name:'Mute',exact:true}).click();assert(await v.evaluate(e=>e.muted));
   if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'landscape-'+width+'.png')});}
   await page.locator('.reel-feed').evaluate(e=>e.scrollTop=e.scrollTop>e.clientHeight/2?0:e.clientHeight);
   await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Portrait Film'&&document.querySelector('.reel-surface').classList.contains('portrait-video'));
   assert(!(await page.locator('.reel-surface').evaluate(e=>e.classList.contains('landscape-video'))));const p=await v.boundingBox();assert(Math.abs(p.width-width)<1&&Math.abs(p.height-height)<1);assert(await v.evaluate(e=>e.muted));
   if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'portrait-'+width+'.png')});
   await ctx.close();console.log('PASS landscape phone fit/full viewport, action alignment and portrait swipe regression '+width+'×'+height);
  }
  // Rotate on the same selected non-first slide: retain identity, decoder,
  // paused/playing position and mute choice rather than jumping to another reel.
  for(const [portraitWidth,portraitHeight,landWidth,landHeight] of [[390,844,844,390],[320,568,568,320]]){
   const {page,ctx}=await open({viewport:{width:portraitWidth,height:portraitHeight},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const v=page.locator('video');await page.waitForFunction(()=>document.querySelector('.reel-surface.landscape-video')?.style.getPropertyValue('--landscape-film-width'));assert.match(await page.locator('.reel-count').textContent(),/^02/);
   if(!(await v.evaluate(e=>e.paused)))await page.getByRole('button',{name:'Pause',exact:true}).click();
   await v.evaluate(e=>e.currentTime=2);await page.waitForFunction(()=>Math.abs(document.querySelector('video').currentTime-2)<.1);
   await page.getByRole('button',{name:'Mute',exact:true}).click();await page.evaluate(()=>window.rotationVideo=document.querySelector('video'));
   const stable=async()=>{await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Landscape Film'&&window.rotationVideo===document.querySelector('video'));assert.equal(new URL(page.url()).searchParams.get('reel'),films[0].id);assert(await v.evaluate(e=>e.muted));assert.match(await page.locator('.reel-count').textContent(),/^02/)};
   await page.setViewportSize({width:landWidth,height:landHeight});await page.waitForFunction(([w,h])=>{const r=document.querySelector('.reel-media').getBoundingClientRect();return Math.abs(r.width-w)<1&&Math.abs(r.height-h)<1},[landWidth,landHeight]);await stable();assert(await v.evaluate(e=>e.paused&&Math.abs(e.currentTime-2)<.1));
   await page.setViewportSize({width:portraitWidth,height:portraitHeight});await page.waitForFunction(w=>document.querySelector('.reel-media').getBoundingClientRect().width<w-5,portraitWidth);await stable();assert(await v.evaluate(e=>e.paused&&Math.abs(e.currentTime-2)<.1));
   await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>document.querySelector('video').currentTime>2.15);const before=await v.evaluate(e=>e.currentTime);
   await page.setViewportSize({width:landWidth,height:landHeight});await page.waitForFunction(([w,h])=>{const r=document.querySelector('.reel-media').getBoundingClientRect();return Math.abs(r.width-w)<1&&Math.abs(r.height-h)<1},[landWidth,landHeight]);await stable();await page.waitForFunction(t=>document.querySelector('video').currentTime>t,before);assert(!(await v.evaluate(e=>e.paused)));
   await page.setViewportSize({width:portraitWidth,height:portraitHeight});await page.waitForFunction(w=>document.querySelector('.reel-media').getBoundingClientRect().width<w-5,portraitWidth);await stable();assert(!(await v.evaluate(e=>e.paused)));
   await page.locator('.reel-feed').evaluate(e=>e.scrollTop=0);await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Portrait Film');assert(await v.evaluate(e=>e.muted));
   await ctx.close();console.log('PASS rotate portrait/landscape twice, same non-first reel/decoder/time/audio state '+portraitWidth+'×'+portraitHeight);
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
