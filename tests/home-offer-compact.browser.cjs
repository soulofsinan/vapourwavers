'use strict';
// Real Home/Packages/Contact rendering against an isolated synthetic catalog.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const stamp=ms=>new Date(ms).toISOString(),now=Date.now(),day=86400000;
const seed=[
 {id:1,name:'Birthday Reel',price:1500,special_price:999,special_event:'New Year 2027 Special Offer',special_until:stamp(now+3*day+2*3600000)},
 {id:2,name:'Family Event Cinematic Reel',price:2500,special_price:1199,special_event:'Christmas and New Year Celebration Special for all families booking this season',special_until:stamp(now+2*day+5*3600000)},
 {id:3,name:'Premium Event Highlights',price:4500,special_price:2999,special_event:'Seasonal Celebration Campaign',special_until:stamp(now+7*day)}
].map((p,i)=>({...p,position:i,active:true,reel_id:'film'+p.id,description:'Fixture package'}));
let packages=seed.map(p=>({...p}));
const films=seed.map((p,i)=>({id:'film'+p.id,title:'Fixture film '+p.id,package_id:p.id,section:'Events',cover:'test.webp',youtube:'abcdefghijk',sort_order:i,created_at:stamp(now-i*1000)}));
(async()=>{
 let browser,ctx;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
  await ctx.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();const p=path.join(root,url.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
  await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
   const req=route.request(),url=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
   if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
   if(req.method()==='POST'&&url.pathname.endsWith('/rpc/gallery_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
   assert.equal(req.method(),'GET');
   if(url.pathname.startsWith('/rest/v1/')){
    const table=url.pathname.split('/').pop();
    const data=table==='packages'?packages:table==='reels'?films:table==='homepage'?[{id:1,headline:'Real\nFilms\nOur\nCreativity!',intro:'Studio offer test',cta:'See gallery'}]:[];
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(data)});
   }
   return route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/wedding.webp')});
  });
  const errors=[],home=await ctx.newPage();home.on('pageerror',e=>errors.push(e.message));
  await home.goto(origin+'/index.html');await home.locator('.home-specials-list a').first().waitFor({state:'visible'});
  const list=home.locator('.home-specials-list a'),card=home.locator('.home-specials'),terms=card.locator('details'),summary=terms.locator('summary');
  assert.equal(await list.count(),3);assert.equal(await home.locator('.showcase .home-specials').count(),0);assert.equal(await home.locator('.intro .home-specials').count(),1);assert.equal(await card.locator('.offer-terms').count(),0);assert.equal(await terms.count(),1);assert.equal(await summary.textContent(),'Offer terms');
  assert.equal(await terms.getAttribute('open'),null);
  assert(!(await terms.locator('.home-specials-validity').isVisible()));
  for(const [i,p] of seed.entries()){
   const row=list.nth(i);assert.equal(await row.locator('strong').textContent(),p.name);assert.equal(await row.locator('del').textContent(),'₹'+p.price.toLocaleString('en-IN'));
   assert.equal(await row.locator('.home-specials-prices b').textContent(),'₹'+p.special_price.toLocaleString('en-IN')+' / video');
   assert.equal(await row.locator('.special-chip em').textContent(),p.special_event);
   assert.match(await row.locator('time').textContent(),/left$/);assert.equal(await row.locator('time').getAttribute('datetime'),p.special_until);
   assert.equal(await row.getAttribute('href'),'contact.html?package='+p.id);
  }
  for(const [width,height] of [[320,844],[390,844],[820,1180],[1100,820],[1536,960]]){
   await home.setViewportSize({width,height});await home.evaluate(()=>document.fonts.ready);
   await card.scrollIntoViewIfNeeded();
   assert(await card.evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.intro h1').getBoundingClientRect().bottom));
   const geometry=await card.evaluate(e=>{
    const box=e.getBoundingClientRect(),rows=[...e.querySelectorAll('.home-specials-list a')];
    return {left:box.left,right:box.right,height:box.height,scrollWidth:document.documentElement.scrollWidth,rows:rows.map(row=>{const r=row.getBoundingClientRect();return {height:r.height,content:[...row.querySelectorAll('strong,.home-specials-prices,.special-chip em,time')].map(label=>{const b=label.getBoundingClientRect(),style=getComputedStyle(label);return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,rowLeft:r.left,rowRight:r.right,rowTop:r.top,rowBottom:r.bottom,clipped:label.scrollWidth>label.clientWidth+1,ellipsis:style.textOverflow==='ellipsis',lineClamp:style.webkitLineClamp}})}})};
   });
   assert(geometry.left>=-1&&geometry.right<=width+1&&geometry.scrollWidth<=width+1,JSON.stringify(geometry));
   for(const row of geometry.rows){assert(row.height<125,'Compact row too tall: '+JSON.stringify(row));for(const b of row.content){assert(b.left>=b.rowLeft-1&&b.right<=b.rowRight+1&&b.top>=b.rowTop-1&&b.bottom<=b.rowBottom+1&&!b.clipped&&!b.ellipsis&&(b.lineClamp==='none'||b.lineClamp===''),JSON.stringify(b))}}
   assert(geometry.height<340,'Collapsed card too tall at '+width+': '+geometry.height);
   if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await card.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'compact-'+width+'.png')});}
  }
  await home.setViewportSize({width:390,height:844});await summary.click();
  assert(await terms.locator('.home-specials-validity').isVisible());assert.match(await terms.locator('.home-specials-validity').textContent(),/10% advance.*1 year from booking/);
  assert.equal(await terms.locator('.home-specials-advance-label').textContent(),'10% advance');
  for(const [i,p] of seed.entries())assert.equal(await terms.locator('li b').nth(i).textContent(),'₹'+(p.special_price/10).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}));
  if(process.env.VW_SCREENSHOTS)await card.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'compact-expanded.png')});
  // Offers retain accessibility and the same destination with selection.
  await list.nth(0).focus();assert.equal(await home.evaluate(()=>document.activeElement.getAttribute('href')),'contact.html?package=1');
  const pricing=await ctx.newPage();pricing.on('pageerror',e=>errors.push(e.message));await pricing.goto(origin+'/packages.html');
  await pricing.locator('.rows .package-special').first().waitFor({state:'visible'});assert.equal(await pricing.locator('.rows .package-special .offer-terms').count(),0);assert(await pricing.locator('.package-catalog-terms').isVisible());
  assert.match(await pricing.locator('.package-catalog-terms p').textContent(),/10% advance.*1 year from booking/);
  const contact=await ctx.newPage();contact.on('pageerror',e=>errors.push(e.message));await contact.goto(origin+'/contact.html?package=1');
  await contact.waitForFunction(()=>document.querySelector('select[name=package]')?.value==='1');
  assert(await contact.locator('.booking-offer').isVisible());assert.match(await contact.locator('.booking-offer-advance').textContent(),/99\.90/);
  // When one actual offer expires, the expanded shared terms and amount list
  // update without destroying the disclosure or reintroducing expired prices.
  packages=packages.map(p=>p.id===2?{...p,special_until:stamp(Date.now()+1500)}:p);
  await home.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await home.waitForFunction(()=>document.querySelectorAll('.home-specials-list a').length===2,{},{timeout:12000});
  assert.equal(await terms.getAttribute('open'),'');assert.equal(await terms.locator('li').count(),2);
  assert.equal(await home.locator('.home-specials-list a[href*="package=2"]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS compact Home offers: 3 links, original/offer price, full event/countdown, 320–1536 responsive, one shared expandable terms + exact advances, package/contact full detail, live expiry & expanded state.');
 }finally{await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
