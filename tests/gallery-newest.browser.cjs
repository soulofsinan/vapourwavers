'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 const p=(id,name,price=700)=>({id,name,price,position:id,active:true,special_until:null});
 let packages=[
  {...p(0,'Birthday Reel',2000),reel_id:'featured-base'},p(1,'Wedding Reel',4000),
  {...p(2,'Birthday Special',1200),special_base_id:0,special_event:'Eid Offer',special_until:new Date(Date.now()+86400000).toISOString(),reel_id:'featured-offer'},
  {...p(3,'Archived Birthday'),active:false},{...p(4,'Festive Special',900),special_until:new Date(Date.now()+86400000).toISOString()},p(5,'No-film package'),
  {...p(6,'Expired package'),special_until:new Date(Date.now()-1000).toISOString()}
 ];
 const films=[
  ['direct-base','Birthday assigned',0,'Calicut','Events'],['featured-base','Birthday featured',null,'Calicut','Events'],
  ['direct-offer','Offer assigned',2,'Perumanna','Events'],['featured-offer','Offer featured',null,'Calicut','Events'],
  ['wedding','Birthday word in Wedding title',1,'Calicut','Wedding'],['old','Archived birthday video',3,'Calicut','Events'],
  ['festive','Festive film',4,'Perumanna','Events'],['unassigned','Unassigned film',null,'Calicut','Events']
 ].map(([id,title,package_id,place,section],i)=>({id,title,package_id,place,section,cover:null,youtube:'abcdefghijk',sort_order:i,created_at:new Date(2026,10,i+1).toISOString()}));
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
  await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await ctx.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({status:200,body:'fixture'}));
  await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
   const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey','access-control-allow-private-network':'true'};
   if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
   assert.equal(req.method(),'GET');
   const table=u.pathname.split('/').pop();
   return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(({packages,reels:films,places:[{name:'Calicut'},{name:'Perumanna'}],site_copy:[]})[table]||[])});
  });
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'gallery.html');await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===8);
  assert.deepEqual(await page.locator('.gallery strong').allTextContents(),films.map(r=>r.title).reverse());
  assert.equal(await page.locator('#sort').inputValue(),'latest');assert(await page.locator('#gallery-active-filters').isHidden());
  await page.locator('#gallery-toggle-filters').click();assert(await page.locator('#gallery-reset').isDisabled());
  await page.locator('#sort').selectOption('studio');assert.deepEqual(await page.locator('.gallery strong').allTextContents(),films.map(r=>r.title));assert.equal(await page.locator('#gallery-active-filters').textContent(),'1');
  await page.locator('#sort').selectOption('oldest');assert.deepEqual(await page.locator('.gallery strong').allTextContents(),films.map(r=>r.title));
  await page.locator('#gallery-reset').click();assert.equal(await page.locator('#sort').inputValue(),'latest');assert.deepEqual(await page.locator('.gallery strong').allTextContents(),films.map(r=>r.title).reverse());
  assert(await page.locator('#gallery-reset').isDisabled());assert(await page.locator('#gallery-active-filters').isHidden());
  assert.deepEqual(errors,[]);
  console.log('PASS Gallery newest first default, chronological and Studio opt-in, reset and filter count.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
