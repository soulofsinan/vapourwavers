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
  async function context({width,height,touch,reduced='no-preference'}){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:reduced});
   await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true});
    window.__navAnimations=[];const original=Element.prototype.animate;
    Element.prototype.animate=function(frames,options){
     if(this.classList.contains('nav-liquid-sheen')||this.classList.contains('nav-motion-indicator'))window.__navAnimations.push({className:this.className,frames,options});
     return original.call(this,frames,options);
    };
   });
   await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();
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
   return {page,ctx,errors};
  }
  async function staticPage(page,name){
   await page.waitForFunction(n=>document.querySelector('.mobile-nav a[aria-current=page]')?.href.endsWith(n+'.html'),name);
   const g=await page.evaluate(()=>{
    const nav=document.querySelector('.mobile-nav'),active=nav.querySelector('[aria-current=page]'),main=document.querySelector('main');
    const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch{return []}});
    const auto=rules.some(r=>r.cssText.includes('@view-transition')&&/navigation:\s*auto/.test(r.cssText));
    const entries=[main,...document.querySelectorAll('.inside,.intro h1>span,.gallery button,body:not(.index) h1')];
    return {auto,activeCount:nav.querySelectorAll('[aria-current=page]').length,old:document.querySelectorAll('.nav-motion-indicator,.nav-liquid-sheen').length,
     script:!!document.querySelector('script[src*="navigation-motion"]'),motionEvents:window.__navAnimations.length,
     navAnimated:nav.getAnimations({subtree:true}).length,entryAnimations:entries.filter(Boolean).map(e=>getComputedStyle(e).animationName),bg:getComputedStyle(active).backgroundImage,
     radius:parseFloat(getComputedStyle(nav).borderTopLeftRadius),scroll:document.documentElement.scrollWidth,w:innerWidth};
   });
   assert(!g.auto&&!g.old&&!g.script&&!g.motionEvents&&!g.navAnimated,JSON.stringify(g));
   assert.equal(g.activeCount,1);assert(g.entryAnimations.every(a=>a==='none'),JSON.stringify(g));assert(g.bg.includes('gradient')&&g.radius>=20&&g.scroll<=g.w+1,JSON.stringify(g));
  }
  for(const [width,height,touch,reduced] of [[1440,900,false,'no-preference'],[390,844,true,'no-preference'],[820,1180,true,'no-preference'],[390,844,true,'reduce']]){
   const {page,ctx,errors}=await context({width,height,touch,reduced});await staticPage(page,'index');
   for(const name of ['gallery','reels','packages','places','contact','index']){
    await Promise.all([page.waitForURL('**/'+name+'.html'),page.locator('.mobile-nav a[href$="/'+name+'.html"]').click()]);
    await staticPage(page,name);
   }
   await page.goBack();await staticPage(page,'contact');await page.goForward();await staticPage(page,'index');
   await Promise.all([page.waitForURL('**/gallery.html'),page.locator('.mobile-nav a[href$="/gallery.html"]').click()]);
   await page.getByRole('button',{name:'Watch Second Film'}).click();await page.waitForURL('**/reels.html?reel='+films[1].id);
   await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Second Film');await staticPage(page,'reels');
   assert.deepEqual(errors,[]);await ctx.close();console.log('PASS static glass navigation, all routes, Back/Forward and Reel deep-link '+width+'×'+height+' '+reduced);
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
