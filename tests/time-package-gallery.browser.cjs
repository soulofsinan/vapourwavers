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
  await page.goto(base+'packages.html');
  await page.waitForFunction(()=>document.querySelectorAll('.package-row').length===5);
  assert.equal(await page.locator('.rows a').count(),5);assert.equal(await page.locator('.package-gallery-button').count(),5);
  assert(await page.getByRole('button',{name:'Share packages',exact:true}).isVisible());
  const offer=page.locator('.package-row').filter({has:page.locator('.package-name',{hasText:/^Birthday Special$/})});
  assert.match(await offer.innerText(),/Special price/);assert.match(await offer.innerText(),/10% advance · ₹120/);assert.match(await offer.innerText(),/valid for 1 year/);
  assert.match(decodeURIComponent(await offer.locator('a').getAttribute('href')),/10% advance of ₹120/);
  assert.match(decodeURIComponent(await offer.locator('a').getAttribute('href')),/one year from booking/);
  assert(!await page.locator('.package-row').filter({has:page.locator('.package-name',{hasText:/^Birthday Reel$/})}).locator('.offer-terms').count());
  const birthday=page.locator('.package-row').filter({has:page.locator('.package-name',{hasText:/^Birthday Reel$/})});
  assert.match(await birthday.locator('a').getAttribute('href'),/^https:\/\/wa\.me\/.*\?text=/);
  for(const width of [320,390,1024,1280]){
   await page.setViewportSize({width,height:844});
   const row=await birthday.boundingBox(),anchor=await birthday.locator('a').boundingBox(),button=await birthday.locator('button').boundingBox();
   assert(row.x>=0&&row.x+row.width<=width+1);assert(button.width>=44&&button.height>=44);assert(anchor.x+anchor.width<=button.x+1);
   if(process.env.VW_SCREENSHOTS&&[390,1280].includes(width)){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'packages-'+width+'.png')})}
  }
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'View gallery for Birthday Reel',exact:true}).click();await page.waitForURL('**/gallery.html?package=0');
  await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===2);
  assert.deepEqual(await page.locator('.gallery strong').allTextContents(),['Birthday assigned','Birthday featured']);
  assert.equal(await page.locator('#package-filter').inputValue(),'0');assert.equal(await page.locator('.gallery-selected-package').textContent(),'Birthday Reel');
  // Linked special includes base, own assigned and explicit featured reels.
  await page.getByRole('link',{name:'Back to packages'}).click();
  await page.getByRole('button',{name:'View gallery for Birthday Special',exact:true}).click();await page.waitForURL('**/gallery.html?package=2');
  await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===4);
  assert.deepEqual(await page.locator('.gallery strong').allTextContents(),['Birthday assigned','Birthday featured','Offer assigned','Offer featured']);
  assert.equal(await page.locator('.gallery-selected-package').textContent(),'Birthday Special');
  assert.deepEqual(await page.locator('.gallery-reel-price').allTextContents(),['₹1,200','₹1,200','₹1,200','₹1,200']);
  assert(await page.locator('#gallery-filter-panel').isHidden());await page.locator('#gallery-toggle-filters').click();await page.locator('#place-filter').selectOption('perumanna');assert.equal(await page.locator('.gallery strong').textContent(),'Offer assigned');
  assert.match(page.url(),/package=2.*place=Perumanna/);
  if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'gallery-filter-mobile.png')});
  await page.getByRole('button',{name:'Clear package filter'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===2);
  assert(!page.url().includes('package='));assert(page.url().includes('place=Perumanna'));
  await page.getByRole('button',{name:'Reset filters'}).click();assert.equal(await page.locator('.gallery button').count(),films.length);
  await page.goto(base+'gallery.html?package=5');await page.waitForFunction(()=>document.querySelector('#empty').textContent.includes('No films have been published'));assert.equal(await page.locator('.gallery button').count(),0);
  for(const id of ['3','6','99999','%3Cscript%3E']){
   await page.goto(base+'gallery.html?package='+id);
   await page.waitForFunction(()=>document.querySelector('#empty').textContent.includes('no longer available'));
   assert.equal(await page.locator('.gallery button').count(),0);assert(await page.getByRole('button',{name:'Clear package filter'}).isVisible());
   await page.getByRole('button',{name:'Clear package filter'}).click();assert.equal(await page.locator('.gallery button').count(),films.length);
  }
  // A package that expires in an already open filtered tab must not display
  // arbitrary/unrelated films under the expired label.
  packages=packages.map(p=>p.id===4?{...p,special_until:new Date(Date.now()+2500).toISOString()}:p);
  await page.goto(base+'gallery.html?package=4');await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===1);
  await page.waitForFunction(()=>document.querySelector('#empty').textContent.includes('no longer available'),{},{timeout:8000});assert.equal(await page.locator('.gallery button').count(),0);
  // Date/time in actual encoded WhatsApp URL, with midnight/noon precision.
  await page.goto(base+'contact.html?package=0');
  await page.waitForFunction(()=>document.querySelector('.form select').value==='0');
  const message=async()=>new URL(await page.locator('.form .chat').getAttribute('href')).searchParams.get('text');
  await page.locator('input[type=date]').fill('2027-01-08');assert.match(await message(),/08\/01\/2027/);
  await page.locator('input[type=time]').fill('00:05');assert.match(await message(),/08\/01\/2027 at 12:05 AM/);
  await page.locator('input[type=time]').fill('12:00');assert.match(await message(),/at 12:00 PM/);
  await page.locator('input[type=time]').fill('19:30');await page.locator('input[type=text]').fill('Calicut & venue');assert.match(await message(),/08\/01\/2027 at 7:30 PM at Calicut & venue/);
  assert.match(await message(),/Birthday Reel · ₹2,000/);
  await page.locator('input[type=date]').fill('');assert.match(await message(),/at 7:30 PM/);
  await page.locator('input[type=time]').fill('');assert(!/7:30 PM/.test(await message()));
  for(const width of [320,390,1024,1280]){
   await page.setViewportSize({width,height:844});
   const date=await page.locator('input[type=date]').boundingBox(),time=await page.locator('input[type=time]').boundingBox();
   assert(date.x>=0&&date.x+date.width<=width+1);assert(time.x>=0&&time.x+time.width<=width+1);
   if(process.env.VW_SCREENSHOTS&&width===390)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'contact-time-mobile.png')});
  }
  await page.goto(base+'contact.html?package=2');await page.waitForFunction(()=>document.querySelector('.form select').value==='2');
  assert(await page.locator('.booking-offer').isVisible());assert.equal(await page.locator('.booking-offer-price').textContent(),'Special price · ₹1,200');
  assert.match(await page.locator('.booking-offer-advance').textContent(),/₹120/);assert.match(await page.locator('.booking-offer-validity').textContent(),/1 year from booking/);
  assert.match(await message(),/claim the offer at ₹1,200 with a 10% advance of ₹120/);
  await page.locator('.form select').selectOption('0');assert(await page.locator('.booking-offer').isHidden());assert(!/10% advance/.test(await message()));
  await page.setViewportSize({width:390,height:844});
  packages=packages.map(p=>p.id===2?{...p,price:999,special_until:new Date(Date.now()+4000).toISOString()}:p);
  await page.goto(base+'contact.html?package=2');await page.waitForFunction(()=>document.querySelector('.form select').value==='2');
  assert.match(await page.locator('.booking-offer-advance').textContent(),/₹99.90/);
  if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'contact-offer-mobile.png')});
  await page.waitForFunction(()=>document.querySelector('.booking-offer').hidden,{},{timeout:8000});assert(!/10% advance/.test(await message()));
  // A single in-place offer retains its package and exact gallery filter after expiry.
  packages=[{...p(0,'Birthday Reel',1599),reel_id:'featured-base',special_price:999,special_until:new Date(Date.now()+4500).toISOString(),special_event:'Christmas Special'},p(1,'School Reel',1199),{...p(2,'Birthday Reel',999),active:false,special_merged_into:0}];
  await page.goto(base+'packages.html');await page.waitForFunction(()=>document.querySelectorAll('.package-row').length===2);
  const same=page.locator('.package-row').filter({has:page.locator('.package-name',{hasText:/^Birthday Reel$/})});
  assert.equal(await same.count(),1);assert.match(await same.innerText(),/₹999/);assert.match(await same.innerText(),/₹1,599/);assert.match(await same.innerText(),/₹99.90/);
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.package-row')).some(x=>x.textContent.includes('Birthday Reel')&&x.textContent.includes('₹1,599')&&!x.textContent.includes('₹999')),{},{timeout:10000});
  assert.equal(await same.count(),1);assert.equal(await same.locator('.offer-terms').count(),0);
  await same.getByRole('button',{name:'View gallery for Birthday Reel'}).click();
  await page.waitForURL('**/gallery.html?package=0');
  await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===2);
  assert.deepEqual(await page.locator('.gallery strong').allTextContents(),['Birthday assigned','Birthday featured']);
  assert.deepEqual(await page.locator('.gallery-reel-price').allTextContents(),['₹1,599','₹1,599']);
  assert.deepEqual(errors,[]);
  console.log('PASS booking time + package Gallery: separate booking and Gallery actions, exact package ID, featured/linked special films, place/reset/invalid and live expiry, accurate midnight/noon/PM WhatsApp date/time, 320–1280 responsive targets.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
