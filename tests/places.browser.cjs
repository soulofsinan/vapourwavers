'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 let browser,failPlaces=false,failFilms=false;
 const packages=[{id:0,name:'Package A',price:700,active:true,position:0},{id:1,name:'Archived',price:1000,active:false,position:1}];
 let places=[{name:'Kozhikode',created_at:'2026-10-01'},{name:'Perumanna',created_at:'2026-10-01'},{name:'Manual Place',created_at:'2026-10-02'}];
 let films=[
  {id:'a',title:'Oldest film',place:' kozhikode ',section:'Weddings',created_at:'2026-10-01',sort_order:0,cover:'old.webp',youtube:'abcdefghijk',package_id:0,amount:9999},
  {id:'b',title:'Newest film',place:'KOZHIKODE',section:'Events',created_at:'2026-11-01',sort_order:1,cover:'new.webp',youtube:'abcdefghijk',package_id:1,amount:8888},
  {id:'c',title:'Local film',place:'Perumanna',section:'Events',created_at:'2026-11-02',sort_order:2,cover:null,youtube:'abcdefghijk',package_id:null,amount:7777},
  {id:'d',title:'Unplaced film',place:' ',section:'Weddings',created_at:'2026-11-03',sort_order:3,cover:'old.webp',youtube:'abcdefghijk',package_id:null,amount:6666}
 ];
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.addInitScript(()=>{let n=0;Math.random=()=>++n/1000000000});
  await ctx.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  await ctx.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({status:200,body:'fixture'}));
  await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
   const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey','access-control-allow-private-network':'true'};
   if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
   assert.equal(req.method(),'GET');
   if(u.pathname.startsWith('/rest/v1/')){
    const table=u.pathname.split('/').pop();
    if(table==='places')assert.equal(u.searchParams.get('order'),'name.asc');
    if(table==='places'&&failPlaces||table==='reels'&&failFilms)return route.fulfill({status:503,headers,body:'unavailable'});
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(({places,reels:films,packages,site_copy:[]})[table]||[])});
   }
   return route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/wedding.webp')});
  });
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'places.html');
  await page.waitForFunction(()=>document.querySelectorAll('.place-card').length===3);
  assert.deepEqual(await page.locator('.place-card h2').allTextContents(),['Kozhikode','Manual Place','Perumanna']);
  const kozh=page.locator('.place-card').filter({has:page.getByRole('heading',{name:'Kozhikode',exact:true})});
  assert.equal(await kozh.locator('.place-film-count').textContent(),'2 films');assert.match(await kozh.locator('img').getAttribute('src'),/new\.webp/);
  const manual=page.locator('.place-card').filter({has:page.getByRole('heading',{name:'Manual Place',exact:true})});
  assert.equal(await manual.locator('img').count(),0);assert.equal(await manual.locator('.place-film-count').textContent(),'0 films');assert.match(await manual.locator('.place-no-preview').textContent(),/No published films yet/);
  assert.equal(await page.locator('.mobile-nav a').count(),6);assert.equal(await page.locator('.mobile-nav [aria-current=page]').textContent(),'Places');
  for(const width of [320,390,1024,1280]){
   await page.setViewportSize({width,height:844});
   const rect=await page.locator('.places-grid').boundingBox();assert(rect.x>=0&&rect.x+rect.width<=width+1);
   if(width<=760)assert(await page.locator('.mobile-nav a').evaluateAll(links=>links.every(a=>{const r=a.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.width>0})));
   if(process.env.VW_SCREENSHOTS&&[390,1280].includes(width)){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'places-'+width+'.png')})}
  }
  await page.setViewportSize({width:390,height:844});
  await kozh.click();await page.waitForURL('**/gallery.html?place=Kozhikode');
  await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===2);
  assert.equal(await page.locator('#place-filter').inputValue(),'kozhikode');
  assert.deepEqual(await page.locator('.gallery-reel-price').allTextContents(),['','₹700 / video']);
  assert(await page.locator('.gallery-reel-price').first().isHidden());
  assert(await page.locator('#gallery-filter-panel').isHidden());assert.equal(await page.locator('#gallery-active-filters').textContent(),'1');await page.locator('#gallery-toggle-filters').click();await page.getByRole('button',{name:'Events',exact:true}).click();assert.equal(await page.locator('.gallery strong').textContent(),'Newest film');
  await page.locator('#search').fill('No match');assert(await page.locator('#empty').isVisible());
  await page.getByRole('button',{name:'Reset filters'}).click();assert.equal(await page.locator('.gallery button').count(),4);assert.equal(await page.locator('#place-filter').inputValue(),'');assert(!page.url().includes('place='));
  await page.goto(base+'gallery.html?place=KOZHIKODE');await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===2);assert.match(page.url(),/place=Kozhikode/);
  await page.goto(base+'gallery.html?place=Manual%20Place');await page.waitForFunction(()=>document.querySelector('#place-filter')?.value==='manual place');assert.equal(await page.locator('.gallery button').count(),0);assert(await page.locator('#empty').isVisible());
  await page.goto(base+'gallery.html?place=NotReal');await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===4);assert(!page.url().includes('place='));
  await page.goto(base+'reels.html?reel=b');await page.waitForFunction(()=>document.querySelector('.reel-theater')?.hidden===false);assert(await page.locator('.reel-price').isHidden());assert(!decodeURIComponent(await page.locator('.reel-enquire').getAttribute('href')).includes('8888'));
  await page.goto(base+'reels.html?reel=a');await page.waitForFunction(()=>document.querySelector('.reel-price').textContent==='₹700 / video');assert(!decodeURIComponent(await page.locator('.reel-enquire').getAttribute('href')).includes('9999'));
  failFilms=true;await page.goto(base+'places.html');await page.waitForFunction(()=>document.querySelectorAll('.place-card').length===3);assert.deepEqual(await page.locator('.place-film-count').allTextContents(),['Film count unavailable','Film count unavailable','Film count unavailable']);failFilms=false;
  failPlaces=true;await page.goto(base+'places.html');await page.waitForFunction(()=>document.querySelectorAll('.place-card').length===2);assert.match(await page.locator('.places-status').textContent(),/temporarily unavailable/);failPlaces=false;
  places=[];films=[];await page.goto(base+'places.html');await page.waitForFunction(()=>document.querySelector('.places-status').textContent.includes('Places will appear'));assert.equal(await page.locator('.place-card').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS Places browser: canonical case grouping, real latest cover, empty/manual/partial states, 6 responsive tabs, place deep link and reset, archived/no package hide legacy price, package price only.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
