'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const video=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=90x160:r=12:d=3','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const coverA='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg',coverB='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg',coverC='cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg';
const films=[{id:'11111111-1111-4111-8111-111111111111',title:'Birthday Film',place:'Calicut',cover:coverA,cover_r2_path:coverA,movie:'first.webm',package_id:null,description:'A birthday celebration.'},{id:'22222222-2222-4222-8222-222222222222',title:'Wedding Film',place:'Other',cover:coverB,cover_r2_path:coverC,movie:'second.webm',package_id:null,description:'A beautiful celebration.'}];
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
   const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aR2sAAAAASUVORK5CYII=','base64');
   await ctx.route('https://vapourwavers-media.m-sinu2005-3.workers.dev/**',r=>r.fulfill({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:png}));
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/storage/**.jpg',r=>r.fulfill({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:png}));
   const page=await ctx.newPage();return {page,ctx};
  }
  const {page,ctx}=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const base='http://127.0.0.1:'+server.address().port, R2='https://vapourwavers-media.m-sinu2005-3.workers.dev/media/', SB='https://hcxxcqytnkdvdztnonjw.supabase.co/storage/v1/object/public/films/';
  await page.goto(base+'/gallery.html');await page.waitForFunction(()=>[...document.images].some(i=>i.src.includes('aaaaaaaa-aaaa')));
  let urls=await page.locator('img').evaluateAll(nodes=>nodes.map(i=>i.src));
  assert(urls.includes(R2+coverA));assert(urls.includes(SB+coverB));assert(!urls.includes(R2+coverB));
  assert.equal(await page.evaluate(c=>coverURL({cover:c}),coverC),SB+coverC);
  await page.goto(base+'/index.html');await page.waitForFunction(()=>Array.isArray(window.stageItems)&&window.stageItems.some(i=>i.cover?.includes('aaaaaaaa-aaaa')));
  const home=await page.evaluate(()=>window.stageItems.map(i=>i.cover));assert(home.includes(R2+coverA));assert(home.includes(SB+coverB));
  await page.goto(base+'/places.html');await page.waitForFunction(()=>[...document.images].some(i=>i.src.includes('aaaaaaaa-aaaa')));assert((await page.locator('img').evaluateAll(n=>n.map(i=>i.src))).includes(R2+coverA));
  await page.goto(base+'/reels.html?reel='+films[0].id);await page.waitForFunction(()=>document.querySelector('video[poster]')?.poster.includes('aaaaaaaa-aaaa'));assert.equal(await page.locator('video[poster]').first().getAttribute('poster'),R2+coverA);
  await ctx.close();console.log('PASS real Gallery, Home, Places, Reel poster R2 matched marker and stale/missing mirror fallback');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
