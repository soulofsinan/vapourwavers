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
   await ctx.route('**/*',route=>(()=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();const p=path.join(root,u.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})})());
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST'&&u.pathname.endsWith('/rpc/reel_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({like_count:2,comment_count:1,liked:false,comments:[]})});
    if(req.method()==='POST')return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?films:u.pathname.endsWith('/packages')?[{id:0,name:'Birthday package',price:2000,active:true,position:0}]:u.pathname.endsWith('/places')?[{name:'Calicut'}]:[])});
    if(u.pathname.endsWith('.webm'))return route.fulfill({status:200,headers,contentType:'video/webm',body:video});return route.abort();
   });
   const page=await ctx.newPage();return {page,ctx};
  }
  for(const [width,height,touch,rail] of [[1440,900,false,true],[800,600,false,true],[900,400,false,true],[1280,800,false,true],[390,844,true,false],[320,568,true,false],[844,390,true,false],[768,1024,true,true],[1024,768,true,true]].filter(v=>!process.env.PHONE_ONLY||!v[3])){
   const {page,ctx}=await open({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   for(const [name,file] of [['Home','index'],['Gallery','gallery'],['Reels','reels'],['Packages','packages'],['Places','places'],['Contact','contact']]){
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+file+'.html',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelectorAll('.mobile-nav a').length===6);
    const g=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {nav:r('.mobile-nav'),logo:r('header .logo'),main:r('main'),cta:r('header .cta'),navLinks:[...document.querySelectorAll('.mobile-nav a')].map(e=>({text:e.textContent,rect:e.getBoundingClientRect().toJSON(),active:e.getAttribute('aria-current')})),scroll:document.documentElement.scrollWidth,body:document.body.className}});
    assert.equal(g.body.includes('rail-layout'),rail,JSON.stringify(g));
    assert.equal(g.navLinks.filter(x=>x.active==='page').length,1);assert.equal(g.navLinks.find(x=>x.active==='page').text,name);
    assert.equal(g.navLinks.length,6);assert(g.scroll<=width+1,JSON.stringify({width,name,g}));
    if(rail){const radius=await page.locator('.mobile-nav').evaluate(e=>parseFloat(getComputedStyle(e).borderTopLeftRadius));assert(radius>=30);assert(g.nav.left===6&&g.nav.right===72&&g.nav.top>=86&&g.nav.bottom<=height-9,JSON.stringify(g));assert(g.logo.left===10&&g.logo.right===68,JSON.stringify({name,logo:g.logo}));assert(g.main.left>=78);if(height>=570)assert(Math.abs(g.nav.top+g.nav.height/2-height/2)<=2);assert(g.navLinks.every(l=>l.rect.width>=44&&l.rect.height>=44));if(name!=='Reels')assert(g.cta.width>=44&&g.cta.right<=width);}
    else{assert(g.nav.left>=8&&g.nav.right<=width-8&&g.nav.bottom<=height-8&&g.nav.height===58,JSON.stringify(g));assert(g.navLinks.every(l=>l.rect.width>=44&&l.rect.height>=44));assert(await page.getByRole('link',{name:name,exact:true}).first().isVisible());assert(await page.locator('.mobile-nav a span').evaluateAll(labels=>labels.every(x=>x.getBoundingClientRect().width<=1&&x.getBoundingClientRect().height<=1)));if(file!=='reels'){await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await page.waitForFunction(()=>{window.scrollTo(0,document.documentElement.scrollHeight);return document.querySelector('body>footer').getBoundingClientRect().bottom<=document.querySelector('.mobile-nav').getBoundingClientRect().top-5});await page.evaluate(()=>window.scrollTo(0,0));}}
    await page.waitForFunction(()=>document.querySelector('.mobile-nav.nav-motion-ready .nav-motion-indicator'));const marker=await page.locator('.nav-motion-indicator').boundingBox(),selected=await page.locator('.mobile-nav [aria-current=page]').boundingBox();assert(marker&&selected&&Math.abs(marker.x-selected.x)<2&&Math.abs(marker.y-selected.y)<2&&Math.abs(marker.width-selected.width)<2&&Math.abs(marker.height-selected.height)<2,JSON.stringify({marker,selected}));
    if(file==='reels'&&touch){await page.waitForFunction(()=>document.querySelector('.reel-feed'));const r=await page.locator('.reel-feed').boundingBox();assert(Math.abs(r.x-(rail?78:0))<=1);assert(Math.abs(r.width-(rail?width-78:width))<=1);assert(Math.abs(r.y+r.height-height)<=1);}
    if(process.env.VW_SCREENSHOTS&&[[1440,900],[768,1024],[390,844]].some(([w,h])=>w===width&&h===height)){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,file+'-'+width+'.png')});}
   }
   await page.locator('.mobile-nav a').first().click();await page.waitForURL('**/index.html');assert.equal(await page.locator('.mobile-nav [aria-current=page]').textContent(),'Home');
   assert.deepEqual(errors,[]);await ctx.close();
   console.log('PASS navigation '+width+'×'+height+' '+(rail?'rail':'phone dock'));
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
