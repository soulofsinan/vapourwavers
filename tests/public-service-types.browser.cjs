'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const built='00000000-0000-4000-8000-000000000101',custom='22222222-4444-4000-8000-000000000001',unused='33333333-4444-4000-8000-000000000001';
const long='Documentary Production and Premium Custom Color Grading';
const serviceTypes=[{id:built,name:'Shoot + Edit'},{id:custom,name:long}];
const now=Date.now(),until=new Date(now+4*86400000).toISOString(),packages=[
 {id:10,name:'Birthday Reel',price:2000,special_price:1200,special_until:until,special_event:'New Year Special',service_type_id:built,active:true,position:0,reel_id:'film-10'},
 {id:11,name:'Color Workshop Reel',price:1900,special_until:null,service_type_id:custom,active:true,position:1,reel_id:'film-11'},
 {id:12,name:'Untyped Legacy Reel',price:999,special_until:null,service_type_id:null,active:true,position:2,reel_id:'film-12'}
];
const films=packages.map((p,i)=>({id:p.reel_id,title:'Film '+p.id,package_id:p.id,section:'Events',cover:'test.webp',youtube:'abcdefghijk',sort_order:i,created_at:new Date(now-i*1000).toISOString()}));
(async()=>{
 let browser,ctx;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  const webgl=process.env.SERVICE_WEBGL==='1';
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox',...(webgl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl'])]});
  ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await ctx.addInitScript(()=>{Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true});const draw=CanvasRenderingContext2D.prototype.fillText;window.servicePaint=[];window.posterText=[];CanvasRenderingContext2D.prototype.fillText=function(t,...args){if(this.fillStyle==='#efb8e6')window.servicePaint.push(String(t));window.posterText.push(String(t));return draw.call(this,t,...args)}});
  let scopedReads=0,failLabels=false;
  await ctx.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();const p=path.join(root,url.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
  await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
   const req=route.request(),url=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
   if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
   if(req.method()==='POST'&&url.pathname.endsWith('/rpc/gallery_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
   if(req.method()==='POST'&&url.pathname.endsWith('/rpc/reel_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:'{"like_count":2,"liked":false,"comment_count":0,"comments":[]}'});
   assert.equal(req.method(),'GET');
   if(url.pathname.startsWith('/rest/v1/')){
    const table=url.pathname.split('/').pop();let data=[];
    if(table==='packages')data=packages;
    else if(table==='reels')data=films;
    else if(table==='service_types'){assert.equal(url.searchParams.get('select'),'id,name');scopedReads++;if(failLabels)return route.fulfill({status:503,headers,body:'unavailable'});data=serviceTypes}
    else if(table==='homepage')data=[{id:1,headline:'Your\nMoments\nOur\nCreativity!',intro:'Service test',cta:'See gallery'}];
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(data)});
   }
   return route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/wedding.webp')});
  });
  await ctx.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({status:200,body:'fixture'}));
  const errors=[],page=async name=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/'+name);return p};
  if(webgl){
   const home=await page('index.html');await home.waitForFunction(()=>document.querySelector('.deck')?.classList.contains('lit')&&window.stageItems.length===3);
   await home.waitForFunction(()=>window.servicePaint.join(' ').includes('Shoot + Edit')&&window.servicePaint.join(' ').includes('Documentary Production'),{},{timeout:20000});
   assert.deepEqual(errors,[]);console.log('PASS WebGL stage actual painted service labels.');return;
  }
  const pricing=await page('packages.html');await pricing.locator('.package-service-type').first().waitFor({state:'visible'});
  const row=name=>pricing.locator('.package-row').filter({has:pricing.locator('.package-name',{hasText:name})});
  assert.equal(await row('Birthday Reel').locator('.package-service-type').textContent(),'Shoot + Edit');
  assert.equal(await row('Color Workshop Reel').locator('.package-service-type').textContent(),long);
  assert.equal(await row('Untyped Legacy Reel').locator('.package-service-type').count(),0);
  assert.equal(await pricing.locator('.package-catalog-terms:visible').count(),1);
  assert.equal(await row('Birthday Reel').locator('del').textContent(),'₹2,000');
  for(const width of [320,390,820,1100,1536]){
   await pricing.setViewportSize({width,height:844});
   assert(await pricing.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   for(const r of [row('Birthday Reel'),row('Color Workshop Reel')]){
    const label=await r.locator('.package-service-type').boundingBox(),name=await r.locator('.package-name').boundingBox(),price=await r.locator('.package-price').boundingBox(),box=await r.boundingBox();
    assert(label.y+label.height<=name.y+1&&label.y+label.height<=price.y+1&&label.x>=box.x-1&&label.x+label.width<=box.x+box.width+1);
   }
   if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await pricing.locator('.package-catalog').screenshot({path:path.join(process.env.VW_SCREENSHOTS,'service-packages-'+width+'.png')})}
  }
  await pricing.locator('.package-share-trigger').click();await pricing.waitForFunction(()=>document.querySelector('.package-poster').naturalWidth>0);
  const poster=(await pricing.evaluate(()=>window.posterText)).join(' ');
  assert(poster.includes('Shoot + Edit'));assert(poster.includes(long));assert.equal((poster.match(/10% advance/g)||[]).length,1);
  await pricing.locator('.package-share-close').click();
  const gallery=await page('gallery.html');await gallery.locator('.gallery-service-type:visible').first().waitFor({state:'visible'});assert.equal(await gallery.locator('.gallery-service-type:visible').count(),2);assert.deepEqual((await gallery.locator('.gallery-service-type:visible').allTextContents()).sort(),['Shoot + Edit',long].sort());
  const home=await page('index.html');await home.waitForFunction(()=>window.stageItems.length===3&&window.stageItems.some(x=>x.serviceType==='Shoot + Edit'));
  assert.equal(await home.evaluate(()=>window.stageItems.find(x=>x.stageKey==='film-11').serviceType),long);
  assert.equal(await home.evaluate(()=>window.stageItems.find(x=>x.stageKey==='film-12').serviceType),'');
  assert.deepEqual((await home.locator('.deck button:not([hidden]) .card-service-type:not([hidden])').allTextContents()).sort(),['Shoot + Edit',long].sort());
  const reel=await page('reels.html?reel=film-11');await reel.locator('.reel-service-type').waitFor({state:'visible'});assert.equal(await reel.locator('.reel-service-type').textContent(),long);
  for(const width of [320,390,820,1100]){
   await reel.setViewportSize({width,height:844});const type=await reel.locator('.reel-service-type').boundingBox(),head=await reel.locator('.reel-top').boundingBox(),count=await reel.locator('.reel-count').boundingBox();assert(type.x>=head.x-1&&type.x+type.width<=head.x+head.width+1&&type.y>=count.y+count.height-1);
  }
  await reel.goto(origin+'/reels.html?reel=film-12');await reel.waitForFunction(()=>document.querySelector('.reel-title')?.textContent==='Film 12');assert(await reel.locator('.reel-service-type').isHidden());
  failLabels=true;const missing=await page('packages.html');await missing.locator('.package-name').first().waitFor({state:'visible'});assert.equal(await missing.locator('.package-service-type').count(),0);assert.equal(await missing.locator('.package-name').count(),3);
  assert(scopedReads>=5);assert.deepEqual(errors,[]);
  console.log('PASS public service types: explicit scoped projection, built-in/custom and unset, label above package name, no clipping 320–1536, Gallery/Home/Reels, poster includes label and one terms block, failed label read preserves prices.');
 }finally{await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
