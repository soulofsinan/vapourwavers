'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const video=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=90x160:r=12:d=3','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const films=[{id:'11111111-1111-4111-8111-111111111111',title:'Birthday Film',movie:'first.webm',package_id:null,description:'A birthday celebration.'},{id:'22222222-2222-4222-8222-222222222222',title:'Wedding Film',movie:'second.webm',package_id:null,description:'A beautiful celebration.'}];
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser,themeCopy=[];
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
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?films:u.pathname.endsWith('/packages')?[{id:0,name:'Birthday package',price:2000,active:true,position:0}]:u.pathname.endsWith('/places')?[{name:'Calicut'}]:u.pathname.endsWith('/site_copy')?themeCopy:[])});
    if(u.pathname.endsWith('.webm'))return route.fulfill({status:200,headers,contentType:'video/webm',body:video});return route.abort();
   });
   const page=await ctx.newPage();return {page,ctx};
  }
  const custom={name:'Bright custom',background:'#ffffff',background2:'#eeff66',accent:'#005500',button:'#3355ee',greeting:'',effect:'none'};
  for(const [width,height,touch,rail] of [[1440,900,false,true],[768,1024,true,true],[390,844,true,false],[320,568,true,false]]){
   const {page,ctx}=await open({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
   for(const theme of ['default','christmas','new-year','custom']){
    themeCopy=[{key:'season_theme',value:theme},...(theme==='custom'?[{key:'season_custom',value:JSON.stringify(custom)}]:[])];
    await page.goto('http://127.0.0.1:'+server.address().port+'/reels.html');
    await page.waitForFunction(t=>document.body.dataset.seasonTheme===t,theme);
    await page.waitForFunction(()=>document.querySelectorAll('.mobile-nav a').length===6);
    const g=await page.evaluate(()=>{const n=document.querySelector('.mobile-nav'),active=n.querySelector('[aria-current=page]'),s=getComputedStyle(n),a=getComputedStyle(active),rect=n.getBoundingClientRect();return {back:s.backdropFilter,background:s.backgroundImage,material:s.backgroundColor,color:s.color,activeColor:a.color,activeBG:getComputedStyle(n.querySelector('.nav-motion-indicator')||active).backgroundImage,r:rect.toJSON(),links:[...n.querySelectorAll('a')].map(e=>e.getBoundingClientRect().toJSON()),scroll:document.documentElement.scrollWidth};});
    assert(g.back.includes('blur(24px)')&&g.back.includes('saturate(1.45)'),JSON.stringify(g));
    assert(g.background.includes('gradient')&&/rgba|color\(srgb/.test(g.material)&&g.material.includes('0.65'),JSON.stringify(g));
    assert(g.activeBG.includes('gradient'));assert.equal(g.activeColor,'rgb(255, 232, 250)');
    assert(g.links.every(r=>r.width>=44&&r.height>=44));assert(g.scroll<=width);
    if(rail)assert(g.r.left===6&&g.r.right===72&&g.r.top>=86&&g.r.bottom<height);else assert(g.r.bottom<=height-8&&g.r.left>=8&&g.r.right<=width-8&&g.r.height===58);
    if(process.env.VW_SCREENSHOTS&&width!==320){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,theme+'-'+width+'.png')});}
   }
   await ctx.close();console.log('PASS Liquid Glass all themes '+width+'×'+height);
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
