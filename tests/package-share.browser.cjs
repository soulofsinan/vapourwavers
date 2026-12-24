'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/packages.html';
 const regular=(id,name,price,description='')=>({id,name,price,position:id,description,active:true,special_until:null});
 let packages=[
  regular(0,'Birthday Highlights',2000,'A short cinematic birthday reel with beautifully edited highlights.'),
  regular(1,'Cinematic Wedding Reel',4600,'A premium edited highlight for your celebration. Includes storytelling, sound design and colour grading. A detailed optional description with full creative delivery information.'),
  regular(2,'Event Social Reel',1499,'A vertical edit ready for social media.'),
  regular(3,'Product Launch Edit',999,'A crisp, modern edit for a product or brand announcement.'),
  {...regular(4,'Birthday Celebrations Offer',1200,'Limited-time birthday highlight package.'),special_until:new Date(Date.now()+4*86400000+3600000).toISOString(),special_event:'New Year Special Campaign for families celebrating together throughout season',special_base_id:0},
  {...regular(5,'Festive Film',0,'An introductory special film package.'),special_until:new Date(Date.now()+7200000).toISOString(),special_event:'Festive Weekend',special_original_price:300},
  {...regular(6,'Expired Festival',99),special_until:new Date(Date.now()-1000).toISOString()},
  {...regular(7,'Archived Package',888),active:false},
  {...regular(8,'Standalone Offer',1999),special_until:new Date(Date.now()+86400000).toISOString(),special_base_id:7},
 ];
 let browser,fail=false,reads=0;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  async function context(native=false,viewport={width:390,height:844}){
   const ctx=await browser.newContext({viewport,reducedMotion:'reduce',acceptDownloads:true});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.addInitScript(native=>{
    window.posterText=[];window.shareReceipts=[];
    const draw=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.posterText.push(String(text));return draw.call(this,text,...args)};
    Object.defineProperty(navigator,'canShare',{configurable:true,value:options=>native&&options.files?.[0] instanceof File});
    Object.defineProperty(navigator,'share',{configurable:true,value:async options=>{window.shareReceipts.push({name:options.files?.[0]?.name,type:options.files?.[0]?.type,size:options.files?.[0]?.size,active:navigator.userActivation?.isActive})}});
   },native);
   await ctx.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();const p=path.join(root,url.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    assert.equal(req.method(),'GET');
    if(u.pathname.endsWith('/packages')){reads++;if(fail)return route.fulfill({status:503,headers,body:'unavailable'})}
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/packages')?packages:[])});
   });
   return ctx;
  }
  const desktop=await context(false,{width:1280,height:800}),page=await desktop.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.waitForFunction(()=>document.querySelectorAll('.rows a').length===7);
  assert.equal(await page.locator('.rows .offer-terms').count(),0);
  assert.equal(await page.locator('.package-catalog-terms:visible').count(),1);
  assert.match(await page.locator('.package-catalog-terms p').textContent(),/10% advance.*1 year from booking/);
  assert.equal(await page.locator('.package-gallery-button').count(),7);
  const long=page.locator('.package-row').filter({hasText:'Cinematic Wedding Reel'}).locator('.package-description-more');assert.equal(await long.getAttribute('open'),null);
  await long.locator('summary').click();assert.match(await long.locator('p').textContent(),/full creative delivery information/);await long.locator('summary').click();
  assert.equal(await page.locator('.rows .package-special .special-chip em').first().textContent(),'New Year Special Campaign for families celebrating together throughout season');
  for(const width of [320,390,820,1100,1280]){
   await page.setViewportSize({width,height:844});await page.evaluate(()=>document.fonts.ready);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Package page overflow '+width);
   const geometry=await page.locator('.package-row').evaluateAll(rows=>rows.map(r=>{const box=r.getBoundingClientRect();return {left:box.left,right:box.right,content:[...r.querySelectorAll('.package-name,.package-price,.special-chip em,.special-time')].map(e=>({scroll:e.scrollWidth,client:e.clientWidth,wrap:getComputedStyle(e).whiteSpace,textOverflow:getComputedStyle(e).textOverflow}))}}));
   assert(geometry.every(r=>r.left>=-1&&r.right<=width+1&&r.content.every(c=>c.scroll<=c.client+1&&c.textOverflow!=='ellipsis')),JSON.stringify(geometry));
   if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.locator('.package-catalog').screenshot({path:path.join(process.env.VW_SCREENSHOTS,'package-catalog-'+width+'.png')})}
  }
  const before=reads;
  await page.getByRole('button',{name:'Share packages',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.package-poster').naturalWidth>0&&!document.querySelector('.package-share-download').disabled);
  assert(reads>before,'Opening the share preview must refresh the server prices');
  assert(await page.locator('.package-share-native').isHidden());
  assert.equal(await page.locator('.package-share-whatsapp').getAttribute('href'),'https://api.whatsapp.com/send?text='+encodeURIComponent('Vapourwavers Packages\nhttps://vapourwavers.pages.dev/packages'));
  const text=(await page.evaluate(()=>window.posterText)).join(' ');
  for(const expected of ['Birthday Highlights','Cinematic Wedding Reel','Event Social Reel','Product Launch Edit','Birthday Celebrations Offer','Festive Film','Standalone Offer','NEW YEAR SPECIAL CAMPAIGN FOR FAMILIES CELEBRATING TOGETHER THROUGHOUT SEASON','FESTIVE WEEKEND','₹1,200','₹2,000','₹4,600','₹0','₹300','10% advance','valid for 1 year'])assert(text.includes(expected),'Missing '+expected);
  assert.equal((text.match(/per video/g)||[]).length,7);assert.equal((text.match(/10% advance/g)||[]).length,1);assert.equal((text.match(/valid for 1 year/g)||[]).length,1);assert.equal((text.match(/Offer terms/g)||[]).length,1);
  for(const unexpected of ['Expired Festival','Archived Package','₹888','₹99 ','₹120 ','₹199.90','full creative delivery information'])assert(!text.includes(unexpected),'Unexpected stale content '+unexpected);
  const image=await page.locator('.package-poster').evaluate(async img=>({width:img.naturalWidth,height:img.naturalHeight,bytes:[...new Uint8Array(await (await fetch(img.src)).arrayBuffer())]}));
  assert.equal(image.width,1080);assert(image.height>1000);assert.deepEqual(image.bytes.slice(0,8),[137,80,78,71,13,10,26,10]);
  if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});fs.writeFileSync(path.join(process.env.VW_SCREENSHOTS,'package-poster.png'),Buffer.from(image.bytes));await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'package-desktop.png')})}
  for(const width of [320,390,820,1100,1280]){
   await page.setViewportSize({width,height:width===1024?1366:844});
   const rect=await page.locator('.package-share-dialog').boundingBox(),action=await page.locator('.package-share-download').boundingBox();
   assert(rect.x>=0&&rect.x+rect.width<=width+1);assert(action.y>=rect.y&&action.y+action.height<=rect.y+rect.height+1);
   if(process.env.VW_SCREENSHOTS&&width===390)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'package-mobile.png')});
  }
  const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download PNG'}).click();const artifact=await pending;assert.equal(artifact.suggestedFilename(),'vapourwavers-packages.png');
  await page.getByRole('button',{name:'Close',exact:true}).last().click();assert(!await page.locator('.package-share-dialog').isVisible());
  // Server changes between the Packages page and the share action.
  packages=packages.map(p=>p.id===0?{...p,price:2300}:p);
  await page.evaluate(()=>{window.posterText=[]});
  await page.getByRole('button',{name:'Share packages',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.package-poster').naturalWidth>0&&!document.querySelector('.package-share-download').disabled);
  assert((await page.evaluate(()=>window.posterText)).includes('₹2,300'));
  await page.locator('.package-share-close').click();
  // An offer expires while the share preview remains open: remove it without
  // a page refresh, do not share the previous PNG.
  packages=packages.map(p=>p.id===4?{...p,special_until:new Date(Date.now()+2500).toISOString()}:p);
  await page.evaluate(()=>{window.posterText=[]});await page.getByRole('button',{name:'Share packages',exact:true}).click();
  await page.waitForFunction(()=>window.posterText.join(' ').includes('Birthday Celebrations Offer')&&!document.querySelector('.package-share-download').disabled);
  await page.evaluate(()=>window.posterText=[]);
  await page.waitForFunction(()=>window.posterText.includes('Birthday Highlights')&&!document.querySelector('.package-share-download').disabled,{},{timeout:8000});
  assert(!(await page.evaluate(()=>window.posterText)).join(' ').includes('Birthday Celebrations Offer'));
  await page.locator('.package-share-close').click();
  fail=true;await page.getByRole('button',{name:'Share packages',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.package-share-status').textContent.includes('Could not prepare'));
  assert(await page.locator('.package-share-download').isDisabled());assert(await page.locator('.package-poster').isHidden());fail=false;
  await page.getByRole('button',{name:'Refresh packages'}).click();await page.waitForFunction(()=>!document.querySelector('.package-share-download').disabled);
  await page.locator('.package-share-close').click();
  assert.deepEqual(errors,[]);await desktop.unrouteAll({behavior:'ignoreErrors'});await desktop.close();
  const mobile=await context(true),phone=await mobile.newPage();await phone.goto(base);
  await phone.getByRole('button',{name:'Share packages',exact:true}).click();await phone.waitForFunction(()=>!document.querySelector('.package-share-native').disabled);
  await phone.getByRole('button',{name:'Share image'}).click();await phone.waitForFunction(()=>window.shareReceipts.length===1);
  const [receipt]=await phone.evaluate(()=>window.shareReceipts);assert.equal(receipt.name,'vapourwavers-packages.png');assert.equal(receipt.type,'image/png');assert(receipt.size>10000);assert(receipt.active,'Native file share must be called from user gesture');
  packages=[];await phone.locator('.package-share-close').click();await phone.getByRole('button',{name:'Share packages',exact:true}).click();
  await phone.waitForFunction(()=>document.querySelector('.package-share-status').textContent.includes('no active packages'));assert(await phone.locator('.package-share-download').isDisabled());
  await mobile.unrouteAll({behavior:'ignoreErrors'});await mobile.close();
  console.log('PASS package sharing: fresh public prices, real PNG all active packages, special/original price and event, expired/archived excluded, desktop download/link fallback, native File share with activation, mobile/iPad/desktop bounds, exact expiry refresh and error/empty handling.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
