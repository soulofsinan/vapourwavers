'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const video=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=90x160:r=12:d=3','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const films=[{id:'11111111-1111-4111-8111-111111111111',title:'Birthday Film',movie:'first.webm',package_id:null,description:'A birthday celebration.'},{id:'22222222-2222-4222-8222-222222222222',title:'Wedding Film',movie:'second.webm',package_id:null,description:'A beautiful celebration.'}];
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  async function open(options){
   const ctx=await browser.newContext(options);await ctx.addInitScript(()=>{Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true});Object.defineProperty(navigator,'share',{value:async data=>window.lastShare=data,configurable:true});});
   await ctx.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST'&&u.pathname.endsWith('/rpc/reel_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({like_count:2,comment_count:1,liked:false,comments:[]})});
    if(req.method()==='POST')return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?films:[])});
    if(u.pathname.endsWith('.webm'))return route.fulfill({status:200,headers,contentType:'video/webm',body:video});return route.abort();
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
  const {page,ctx}=await open({viewport:{width:2048,height:1152},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const [width,height] of [[2048,1152],[1440,900],[1280,800],[1024,768],[800,600],[900,400]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(100);
   const g=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {v:r('.reel-media'),nav:r('.mobile-nav'),a:r('.reel-action-stack'),n:r('.reel-nav'),info:r('.reel-overlay'),seek:r('.reel-progress'),scroll:document.documentElement.scrollWidth,body:document.body.className}});
   assert(!g.body.includes('touch-layout'),JSON.stringify(g));
   assert(g.v.top>=0&&g.v.bottom<=height+1&&g.v.left>=g.nav.right&&g.v.right<g.n.left,JSON.stringify(g));
   assert(g.v.height>=height-27||g.v.width>=width-254,JSON.stringify(g));
   assert(Math.abs(g.v.width/g.v.height-9/16)<.02);
   assert(g.scroll<=width);assert(g.n.right<=width);assert(await page.locator('.reel-progress').isHidden());
   assert(g.info.left>=g.v.left-1&&g.info.right<=g.v.right+1&&g.info.bottom<=g.v.bottom+1,JSON.stringify(g));
   await assertActionRail(page);
   assert(await page.locator('.reel-share').isVisible());assert(await page.locator('.reel-like').isVisible());assert(await page.locator('.reel-comments').isVisible());assert(await page.locator('.reel-nav').isVisible());
   if(process.env.VW_SCREENSHOTS&&height>=560){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'reels-'+width+'.png')});}
  }
  await page.setViewportSize({width:1440,height:900});
  assert.equal(await page.locator('.reel-title').textContent(),'Birthday Film');
  const v=page.locator('.reel-media video');assert.equal(await v.evaluate(e=>e.muted),false);assert.equal(await v.evaluate(e=>e.loop),true);
  if(await v.evaluate(e=>e.paused))await page.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('video').currentTime>.1);
  await page.getByRole('button',{name:'Next reel',exact:true}).click();assert.equal(await page.locator('.reel-title').textContent(),'Wedding Film');
  await page.keyboard.press('ArrowUp');assert.equal(await page.locator('.reel-title').textContent(),'Birthday Film');
  const rect=await page.locator('.reel-media').boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.wheel(0,500);
  await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Wedding Film');
  await page.getByRole('button',{name:'Share reel',exact:true}).click();assert(await page.evaluate(()=>!!window.lastShare?.url));
  await page.getByRole('button',{name:'Open comments'}).click();assert(await page.locator('.engagement-dialog').isVisible());await page.getByRole('button',{name:'Close comments'}).click();
  await page.getByRole('button',{name:'Mute',exact:true}).click();
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.body.classList.contains('touch-layout'));
  assert.equal(await page.locator('.reel-title').textContent(),'Wedding Film');assert(await v.evaluate(e=>e.muted));assert(await page.locator('.reel-nav').isHidden());
  await page.setViewportSize({width:1440,height:900});await page.waitForFunction(()=>!document.body.classList.contains('touch-layout'));
  assert.equal(await page.locator('.reel-title').textContent(),'Wedding Film');assert(await v.evaluate(e=>e.muted));assert(await page.locator('.reel-nav').isVisible());
  assert.deepEqual(errors,[]);await ctx.close();
  for(const [width,height] of [[390,844],[320,568],[844,390],[1024,1366],[1366,1024]]){
   const {page,ctx}=await open({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const g=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return{v:r('.reel-surface'),bar:r('.mobile-nav'),feed:r('.reel-feed'),body:document.body.className}});
   assert(g.body.includes('touch-layout'));const tablet=width>=740&&height>=600;assert.equal(g.body.includes('rail-layout'),tablet);assert.equal(g.feed.bottom,height);if(tablet){assert.equal(g.bar.left,6);assert.equal(g.bar.right,72);assert(g.bar.bottom<height);assert(Math.abs(g.v.width/g.v.height-9/16)<.01);assert(Math.abs((g.v.left+g.v.right)/2-(78+(width-78)/2))<2);assert(g.v.height>=height-115);const actions=await page.locator('.reel-action-stack').boundingBox();assert(actions.x>=g.v.right+5&&actions.x+actions.width<=width);}else{assert.equal(Math.round(g.v.width),width);assert.equal(Math.round(g.v.left),0);assert(g.bar.left>=8&&g.bar.right<=width-8);assert(g.bar.bottom<=height-8);assert.equal(g.bar.height,58);const info=await page.locator('.reel-overlay').boundingBox();assert(Math.abs(info.y+info.height-height)<=1);const enquire=await page.locator('.reel-enquire').boundingBox();assert(enquire.y+enquire.height<=g.bar.top-5);assert(await page.getByRole('link',{name:'Reels',exact:true}).isVisible());assert(await page.locator('.mobile-nav a').evaluateAll(links=>links.every(a=>a.getBoundingClientRect().width>=44&&a.getBoundingClientRect().height>=44)));}assert(await page.locator('.reel-nav').isHidden());assert(await page.locator('.reel-progress').isHidden());if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'touch-'+width+'.png')});}
   await assertActionRail(page);
   await page.locator('.reel-feed').evaluate(e=>e.scrollTop=e.scrollTop>e.clientHeight/2?0:e.clientHeight);
   await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Wedding Film');
   await ctx.close();
  }
  console.log('PASS full-height desktop Reels 6 viewport sizes, side nav, scrolling, keyboard, arrows, sound preference and sharing; 5 phone/iPad layouts retain native swipe feed.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
