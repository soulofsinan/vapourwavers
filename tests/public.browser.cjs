const {chromium}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const video=Buffer.from('AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAPCbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAu10cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAJAAAAEAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAIAAABAAAAAAJlbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAwAAAAMABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAACEG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAdBzdGJsAAAAwHN0c2QAAAAAAAAAAQAAALBhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAJABAABIAAAASAAAAAAAAAABFUxhdmM2MS4xOS4xMDEgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAANmF2Y0MBZAAL/+EAGWdkAAus2UJCGwEQAAADABAAAAMBgPFCmWABAAZo6+PLIsD9+PgAAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAAHLgAAAAAAAAAGHN0dHMAAAAAAAAAAQAAAAwAAAQAAAAAFHN0c3MAAAAAAAAAAQAAAAEAAABoY3R0cwAAAAAAAAALAAAAAQAACAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAAEAAAAAACAAAEAAAAABxzdHNjAAAAAAAAAAEAAAABAAAADAAAAAEAAABEc3RzegAAAAAAAAAAAAAADAAAAu8AAAAQAAAADQAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAADQAAABRzdGNvAAAAAAAAAAEAAAPyAAAAYXVkdGEAAABZbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAbWRpcmFwcGwAAAAAAAAAAAAAAAAsaWxzdAAAACSpdG9vAAAAHGRhdGEAAAABAAAAAExhdmY2MS43LjEwMwAAAAhmcmVlAAADn21kYXQAAAKuBgX//6rcRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MSByZWY9MyBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MTEzIG1lPWhleCBzdWJtZT03IHBzeT0xIHBzeV9yZD0xLjAwOjAuMDAgbWl4ZWRfcmVmPTEgbWVfcmFuZ2U9MTYgY2hyb21hX21lPTEgdHJlbGxpcz0xIDh4OGRjdD0xIGNxbT0wIGRlYWR6b25lPTIxLDExIGZhc3RfcHNraXA9MSBjaHJvbWFfcXBfb2Zmc2V0PS0yIHRocmVhZHM9OCBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNlZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50cmE9MCBiZnJhbWVzPTMgYl9weXJhbWlkPTIgYl9hZGFwdD0xIGJfYmlhcz0wIGRpcmVjdD0xIHdlaWdodGI9MSBvcGVuX2dvcD0wIHdlaWdodHA9MiBrZXlpbnQ9MjUwIGtleWludF9taW49MTIgc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD00MCByYz1jcmYgbWJ0cmVlPTEgY3JmPTIzLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjAwAIAAAAA5ZYiEABD//ubA+ZZXmQN/9eG8BvE0i5SXikwyt4PpxAyaF1KTWI/oJwDJ6ICdEABcAMsrOf1fkcJrAAAADEGaJGxBD/6qVQAGNAAAAAlBnkJ4hv8AEPEAAAAJAZ5hdEM/ABUwAAAACQGeY2pDPwAVMQAAABJBmmhJqEFomUwIf//+qZYAGDEAAAALQZ6GRREsN/8AEPEAAAAJAZ6ldEM/ABUxAAAACQGep2pDPwAVMAAAABJBmqtJqEFsmUwIZ//+nhAAu4AAAAALQZ7JRRUsN/8AEPEAAAAJAZ7qakM/ABUw','base64');
const artifactDir=process.env.VW_SCREENSHOTS;
if(artifactDir)fs.mkdirSync(artifactDir,{recursive:true});
const files={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let p=path.join(root,new URL(req.url,'http://local').pathname);if(p.endsWith('/'))p+='index.html';if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);return res.end()};res.setHeader('content-type',files[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const packageNames=['Wedding Test','Arikkuth Test','Bride Test','Baby Test','Haldi Test','Mehandi Test','Birthday Test','Rangoli Test','Groom Test'];
let packages=packageNames.map((name,id)=>({id,name,price:id===0?1001:2000+id,position:id,reel_id:id===0?'film-a':null}));
const homepage=[{id:1,headline:'Real\nFilms\nOur\nCreativity!',intro:'Custom intro for all visitors.',cta:'See gallery'}];
const rows=[
{id:'film-b',title:'Zebra Story',section:'Events',movie:'mock.mp4',youtube:null,cover:'test.webp',package_id:1,sort_order:0,created_at:'2026-10-01T12:00:00Z'},
{id:'film-a',title:'Alpha Film',section:'Wedding',movie:'mock.mp4',youtube:null,cover:'test.webp',package_id:0,sort_order:1,created_at:'2026-12-01T12:00:00Z'}];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 for(const webgl of process.env.VW_SKIP_WEBGL==='1'?[false]:[false,true]){
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox',...(webgl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl'])]});
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
   await context.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await context.addInitScript(()=>{let n=0;Math.random=()=>++n/1000000000});
 await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 const page=await context.newPage();let data={packages,homepage,reels:rows,site_copy:[]},failed=false;
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await context.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
 const req=route.request(), u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey','access-control-allow-private-network':'true'};
 if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
 assert.equal(req.method(),'GET');
 if(u.pathname.startsWith('/rest/v1/')){
 const table=u.pathname.split('/').pop();if(failed){return route.fulfill({status:503,headers,body:'unavailable'})}
 return route.fulfill({status:200,headers:{...headers,'content-type':'application/json'},body:JSON.stringify(data[table]??[])});
 }
 if(u.pathname.endsWith('.mp4'))return route.fulfill({status:200,headers:{...headers,'content-type':'video/mp4'},body:video});
 return route.fulfill({status:200,headers:{...headers,'content-type':'image/webp'},body:fs.readFileSync(root+'/assets/wedding.webp')});
 });
 await context.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({status:200,body:'test'}));
 const wait=()=>page.waitForFunction(()=>document.querySelector('.deck')?.getAttribute('aria-busy')==='false');
 await page.goto(base);await wait();assert(await page.locator('.hero').evaluate(e=>e.firstElementChild.classList.contains('showcase')));
 assert.equal(await page.locator('.deck button:not([hidden])').count(),2);assert.equal(await page.locator('.dots').count(),0);
 assert.equal(await page.locator('.intro > p').textContent(),homepage[0].intro);
 assert.equal(await page.locator('.light.split').count(),0);
 assert.equal(await page.locator('a[href="services.html"]').count(),0);
 assert.equal(await page.locator('.mobile-nav a').count(),6);
 assert(await page.locator('.home-actions a.cta').isVisible());
 assert(await page.locator('.home-packages').isVisible());
 await page.locator('.about-toggle').click();assert(await page.locator('#home-about').isVisible());
 await page.locator('.about-toggle').click();assert(await page.locator('#home-about').isHidden());
 assert.equal((await context.request.get(base+'services.html')).status(),404);
 assert.equal(await page.locator('[data-film="0"] b').textContent(),'Alpha Film');
 assert.equal(await page.locator('[data-film="0"] .card-package').textContent(),'Wedding Test');
 assert.equal(await page.locator('[data-film="0"] .card-price').textContent(),'₹1,001 / video');
 assert.equal(await page.locator('[data-film="0"] img').getAttribute('src'),'https://hcxxcqytnkdvdztnonjw.supabase.co/storage/v1/object/public/films/test.webp');
 assert.match(await page.locator('[data-film="1"] img').getAttribute('src'),/test.webp$/,'Automatic selection should feature latest assigned upload');assert(await page.locator('[data-film="2"]').isHidden(),'Package with no uploads must not appear');
 assert.equal(await page.locator('.showcase output').textContent(),'Alpha Film');
 await page.locator('.deck [data-slot=front]').press('ArrowRight');assert.equal(await page.locator('.showcase output').textContent(),'Zebra Story');
 await page.locator('.deck [data-slot=front]').press('ArrowRight');assert.equal(await page.locator('.showcase output').textContent(),'Alpha Film');
 if(webgl){await page.waitForFunction(()=>document.querySelector('.deck').classList.contains('lit'),{},{timeout:18000});}
 else assert.equal(await page.locator('[data-film="4"]').evaluate(e=>getComputedStyle(e).visibility),'hidden');

 if(artifactDir){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(artifactDir,'vw-home-'+(webgl?'gl':'css')+'-phone.png')});}
 await page.setViewportSize({width:1280,height:800});
 if(artifactDir)await page.screenshot({path:path.join(artifactDir,'vw-home-'+(webgl?'gl':'css')+'-desktop.png')});
 // Footer keeps its visual columns, without clipping at phone, tablet or desktop sizes.
 for(const width of [320,390,768,1024,1280]){
  await page.setViewportSize({width,height:width===1024?1366:844});
  const stageFirst=await page.evaluate(()=>{
   const show=document.querySelector('.showcase').getBoundingClientRect(),intro=document.querySelector('.intro').getBoundingClientRect();
   return innerWidth<=760||matchMedia('(orientation:portrait)').matches?show.bottom<=intro.top+2:show.right<=intro.left+2;
  });
  assert(stageFirst,'Homepage slideshow should appear before text at width '+width);
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  if(width<=760)await page.waitForFunction(()=>{window.scrollTo(0,document.documentElement.scrollHeight);return document.querySelector('footer').getBoundingClientRect().bottom<=document.querySelector('.mobile-nav').getBoundingClientRect().top+1},{},{timeout:5000});
  else await page.waitForTimeout(50);
  const footer=await page.evaluate(()=>{
   const f=document.querySelector('footer'), [brand,tagline,whatsapp]=f.children,cta=document.querySelector('header .cta'),rect=e=>e.getBoundingClientRect().toJSON();
   return {footer:rect(f),brand:rect(brand),tagline:rect(tagline),whatsapp:rect(whatsapp),book:rect(cta),bookingColor:getComputedStyle(cta).backgroundColor,bookText:getComputedStyle(cta).color,tab:rect(document.querySelector('.mobile-nav')),width:innerWidth};
  });
  assert(footer.brand.left>=0&&footer.whatsapp.right<=width+1&&footer.tagline.right<=width+1);
  assert(footer.brand.right<=footer.whatsapp.left,'Footer brand and action overlap');
  assert(Math.abs((footer.brand.top+footer.brand.bottom)-(footer.whatsapp.top+footer.whatsapp.bottom))<2,'Brand and WhatsApp should align');
  if(width<=760){assert(footer.tagline.top>=footer.brand.bottom-1);assert(Math.abs(footer.tagline.left-footer.brand.left)<1);assert(footer.footer.bottom<=footer.tab.top+1)}
  else assert(footer.tagline.left>=footer.brand.right&&footer.tagline.right<=footer.whatsapp.left);
  assert(footer.footer.height<120);
  assert.equal(footer.bookingColor,'rgb(113, 51, 140)');assert.equal(footer.bookText,'rgb(255, 255, 255)');
  assert(footer.book.right<=width+1,'Booking button off-screen');
  if(artifactDir&&[390,1024,1280].includes(width)) await page.screenshot({path:path.join(artifactDir,'vw-footer-'+(webgl?'gl':'css')+'-'+width+'.png')});
 }
 await page.setViewportSize({width:390,height:844});
 data={...data,packages:packages.map(p=>p.id===0?{...p,price:0,name:'Long descriptive forty character package'}:p)};
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('[data-film="0"] .card-price').textContent==='₹0 / video');
 assert.equal(await page.locator('[data-film="0"] .card-package').textContent(),'Long descriptive forty character package');assert.equal(await page.locator('[data-film="0"] b').textContent(),'Alpha Film');
 if(artifactDir)await page.screenshot({path:path.join(artifactDir,'vw-long-'+(webgl?'gl':'css')+'-phone.png')});
 data={...data,packages};
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('[data-film="0"] .card-package').textContent==='Wedding Test');
 // Keyboard click bypasses canvas raycast, which is separately exercised via arrow navigation.
 await page.locator('[data-film="0"]').press('Enter');await page.waitForURL('**/reels.html?reel=film-a');await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Alpha Film');
 await page.goto(base+'index.html');await page.waitForFunction(()=>window.stageItems?.length===2);
 // Refresh preserves the selected package by its stable ID, while position and title can change.
 data={...data,packages:[...packages.slice(1),{...packages[0],name:'Updated Package',position:8}]};
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('[data-film="0"] .card-package').textContent==='Updated Package');
 assert.equal(await page.locator('.showcase output').textContent(),'Alpha Film');
 // A removed video immediately disappears from Home; a single remaining video
 // must still be playable, and no placeholders are shown at zero uploads.
 data={...data,reels:[rows[0]]};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('.showcase output').textContent==='Zebra Story');
 assert.equal(await page.locator('.deck button:not([hidden])').count(),1);
 assert.equal(await page.locator('.transport button:not(.pause)').count(),0);
 await page.locator('[data-film="0"]').press('Enter');await page.waitForURL('**/reels.html?reel=film-b');await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Zebra Story');await page.goto(base+'index.html');await page.waitForFunction(()=>window.stageItems?.length===1);
 data={...data,reels:[]};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('.deck').hidden);
 assert(await page.locator('.transport').isHidden());assert.equal(await page.locator('.dots').count(),0);assert.equal(await page.locator('.deck button:not([hidden])').count(),0);assert.match(await page.locator('.showcase-status').textContent(),/coming soon/i);
 data={...data,reels:rows};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelectorAll('.deck button:not([hidden])').length===2);assert.equal(await page.locator('.deck button:not([hidden])').count(),2);
 // Two uploads from one package should both show; unassigned uploads also
 // appear without inventing a package price. The full package page stays unchanged.
 const twoSame=[rows[1],{...rows[0],package_id:0}];
 data={...data,reels:twoSame};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>[...document.querySelectorAll('.deck button:not([hidden]) b')].some(b=>b.textContent==='Zebra Story'));
 assert.equal(await page.locator('.deck button:not([hidden])').count(),2);
 data={...data,reels:[...twoSame,{...rows[0],id:'film-c',title:'Unassigned film',package_id:null}]};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('[data-film="2"] b').textContent==='Unassigned film');
 assert.equal(await page.locator('[data-film="2"] .card-price').textContent(),'');
 data={...data,reels:rows};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelectorAll('.deck button:not([hidden])').length===2);
 await page.goto(base+'gallery.html');await page.locator('.gallery button').first().waitFor();
 assert.equal(await page.locator('.gallery strong').allTextContents().then(x=>x.join('|')),'Alpha Film|Zebra Story');
 assert(await page.locator('#gallery-filter-panel').isHidden());assert(await page.locator('#search').isVisible());
 for(const width of [320,390,820,1280]){
  await page.setViewportSize({width,height:844});
  const bounds=await page.locator('.gallery-tools').evaluate(e=>({w:e.getBoundingClientRect().width,scroll:e.scrollWidth,inner:innerWidth}));
  assert(bounds.scroll<=bounds.w+1&&bounds.w<=bounds.inner);
  if(artifactDir&&width===390)await page.screenshot({path:path.join(artifactDir,'gallery-filters-collapsed.png')});
  await page.locator('#gallery-toggle-filters').click();assert(await page.locator('#gallery-filter-panel').isVisible());
  const panel=await page.locator('#gallery-filter-panel').evaluate(e=>({w:e.clientWidth,scroll:e.scrollWidth}));assert(panel.scroll<=panel.w+1);
  if(artifactDir&&width===390)await page.screenshot({path:path.join(artifactDir,'gallery-filters-open.png')});
  await page.locator('#gallery-toggle-filters').click();assert(await page.locator('#gallery-filter-panel').isHidden());
 }
 await page.setViewportSize({width:390,height:844});await page.locator('#gallery-toggle-filters').click();assert(await page.locator('#gallery-filter-panel').isVisible());
 await page.locator('#sort').selectOption('latest');assert.equal(await page.locator('.gallery strong').first().textContent(),'Alpha Film');
 await page.locator('#sort').selectOption('oldest');assert.equal(await page.locator('.gallery strong').first().textContent(),'Zebra Story');
 await page.locator('#sort').selectOption('title');assert.equal(await page.locator('.gallery strong').first().textContent(),'Alpha Film');
 await page.getByRole('button',{name:'Events',exact:true}).click();assert.equal(await page.locator('.gallery button').count(),1);assert.equal(await page.locator('#gallery-active-filters').textContent(),'2');await page.locator('#gallery-toggle-filters').click();assert(await page.locator('#gallery-filter-panel').isHidden());assert.equal(await page.locator('.gallery button').count(),1);
 await page.locator('#search').fill('invalid');assert.equal(await page.locator('.gallery button').count(),0);assert.match(await page.locator('#empty').textContent(),/No videos match/);
 await page.goto(base+'packages.html');await page.locator('.rows a').first().waitFor();assert.equal(await page.locator('.rows a').count(),9);assert.match(await page.locator('.rows a').last().textContent(),/Updated Package.*₹1,001/);
 await page.goto(base+'contact.html?package=0');await page.waitForFunction(()=>document.querySelector('.form select').options.length===10);assert.equal(await page.locator('.form select').inputValue(),'0');assert.match(await page.locator('.form select option:checked').textContent(),/Updated Package · ₹1,001/);

 // The active catalog may be any size. Archived rows must not appear, but
 // their published films stay in the gallery and remain playable.
 const custom=[{id:42,name:'Custom Highlight',description:'Two hours of coverage',price:0,position:0,active:true,reel_id:'film-a'},
  {id:43,name:'Archived Package',description:'Do not show',price:123,position:1,active:false,reel_id:'film-b'}];
 const customFilms=[{...rows[0],package_id:43},{...rows[1],package_id:42}];
 data={...data,packages:custom,reels:customFilms};
 await page.goto(base+'packages.html');await page.locator('.rows a').first().waitFor();assert.equal(await page.locator('.rows a').count(),1);
 assert.match(await page.locator('.rows a').textContent(),/Custom Highlight.*Two hours of coverage.*₹0/);
 await page.goto(base+'contact.html?package=42');await page.waitForFunction(()=>document.querySelector('.form select').options.length===2);
 assert.equal(await page.locator('.form select').inputValue(),'42');
 await page.goto(base);await wait();assert(await page.locator('.hero').evaluate(e=>e.firstElementChild.classList.contains('showcase')));
 assert.equal(await page.locator('.deck button:not([hidden])').count(),2);
 assert.equal(await page.locator('[data-film="0"] b').textContent(),'Alpha Film');assert.equal(await page.locator('[data-film="0"] .card-package').textContent(),'Custom Highlight');
 assert.equal(await page.locator('[data-film="1"] b').textContent(),'Zebra Story');assert.equal(await page.locator('[data-film="1"] .card-price').textContent(),'');
 await page.goto(base+'gallery.html');await page.locator('.gallery button').first().waitFor();assert.equal(await page.locator('.gallery button').count(),2);
 await page.getByRole('button',{name:'Watch Alpha Film'}).click();await page.waitForURL('**/reels.html?reel=film-a');await page.locator('.reel-theater').waitFor();
 assert.equal(await page.locator('.reel-title').textContent(),'Alpha Film');
 assert.equal(await page.locator('.reel-category').textContent(),'Custom Highlight');
 assert.equal(await page.locator('.reel-price').textContent(),'₹0 / video');
 assert(await page.locator('.reel-title + .reel-category + .reel-original-price + .reel-price').isVisible());
 assert.equal(await page.locator('.reel-media video').evaluate(v=>v.muted),false);
 assert.match(await page.locator('.reel-count').textContent(),/^0[12] \/ 02$/);
 if(await page.locator('.reel-media video').evaluate(v=>v.paused))await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.reel-media video').paused);
 await page.getByRole('button',{name:'Pause',exact:true}).click();assert(await page.locator('.reel-media video').evaluate(v=>v.paused));
 await page.getByRole('button',{name:'Mute',exact:true}).click();assert.equal(await page.locator('.reel-media video').evaluate(v=>v.muted),true);
 // Phone fits exactly one Reel between the top edge and fixed tab bar.
 const phoneBounds=await page.evaluate(()=>{const f=document.querySelector('.reel-feed'),b=document.querySelector('.mobile-nav'),s=document.querySelector('.reel-surface');return {height:innerHeight,feed:f.getBoundingClientRect().toJSON(),bar:b.getBoundingClientRect().toJSON(),surface:s.getBoundingClientRect().toJSON(),scroll:f.scrollTop}});
 assert.equal(phoneBounds.feed.top,0);assert.equal(phoneBounds.feed.bottom,phoneBounds.bar.top);
 assert.equal(phoneBounds.bar.bottom,phoneBounds.height);assert.equal(phoneBounds.surface.width,390);
 assert.equal(await page.locator('.mobile-nav a[aria-current="page"] span').textContent(),'Reels');
 assert(await page.locator('.reel-nav').isHidden());
 assert.equal(await page.locator('.reel-slide').count(),2);
 await page.locator('.reel-feed').evaluate(f=>f.scrollTop=0);
 await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Zebra Story');
 assert.equal(await page.locator('.reel-category').textContent(),'Events');assert(await page.locator('.reel-price').isHidden());assert(await page.locator('.reel-media video').evaluate(v=>v.muted));
 await page.getByRole('button',{name:'Unmute',exact:true}).click();assert.equal(await page.locator('.reel-media video').evaluate(v=>v.muted),false);
 await page.locator('.reel-feed').evaluate(f=>f.scrollTop=f.clientHeight);
 await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Alpha Film');
 if(artifactDir)await page.screenshot({path:path.join(artifactDir,'vw-reels-'+(webgl?'gl':'css')+'-phone.png')});
 // Desktop restores the original arrow, keyboard and drag controls.
 await page.setViewportSize({width:1280,height:800});await page.locator('.reel-next').waitFor();
 assert(await page.locator('.mobile-nav').isVisible());
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.getByRole('button',{name:'Next reel',exact:true}).click();assert.equal(await page.locator('.reel-title').textContent(),'Zebra Story');
 assert.equal(await page.locator('.reel-media').evaluate(e=>getComputedStyle(e).animationName),'vw-reel-prev');
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.locator('.reel-media').evaluate(e=>getComputedStyle(e).animationName),'none');
 await page.keyboard.press('ArrowDown');assert.equal(await page.locator('.reel-title').textContent(),'Alpha Film');
 const rect=await page.locator('.reel-surface').boundingBox(),x=rect.x+rect.width*.45,y=rect.y+rect.height*.55;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-120,{steps:5});await page.mouse.up();assert.equal(await page.locator('.reel-title').textContent(),'Zebra Story');
 if(artifactDir)await page.screenshot({path:path.join(artifactDir,'vw-reels-'+(webgl?'gl':'css')+'-desktop.png')});
 // Coarse-pointer iPad in both orientations uses the same native feed.
 const cdp=await context.newCDPSession(page);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 await page.setViewportSize({width:1024,height:1366});
 await page.locator('.mobile-nav').waitFor();
 await page.waitForFunction(()=>document.querySelector('.reel-feed')?.clientHeight>0);
 const swipe=async()=>{
  const f=await page.locator('.reel-feed').boundingBox(),x=Math.round(f.width*.4),y=Math.round(f.height*.78);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(y-f.height*.65*i/10)}]});await page.waitForTimeout(18)}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 await swipe();await page.waitForFunction(()=>document.querySelector('.reel-title')?.textContent==='Alpha Film');
 await page.waitForFunction(()=>Math.abs(document.querySelector('.reel-feed').scrollTop-document.querySelector('.reel-feed').clientHeight)<2);
 if(artifactDir)await page.screenshot({path:path.join(artifactDir,'vw-reels-'+(webgl?'gl':'css')+'-ipad.png')});
 await page.setViewportSize({width:1366,height:1024});await page.waitForFunction(()=>Math.abs(document.querySelector('.reel-feed').scrollTop-document.querySelector('.reel-feed').clientHeight)<2);
 assert(await page.locator('.reel-nav').isHidden());
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
 await page.setViewportSize({width:390,height:844});
 // Normal-motion navigation through the fixed bottom bar remains usable.
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('.mobile-nav a').filter({hasText:'Gallery'}).click();
 await page.waitForURL('**/gallery.html');
 await page.locator('.gallery button').first().waitFor();
 assert.equal(await page.locator('.mobile-nav a[aria-current="page"] span').textContent(),'Gallery');
 await page.locator('.mobile-nav a').filter({hasText:'Reels'}).click();
 await page.waitForURL('**/reels.html?reel=film-b');
 await page.locator('.reel-theater').waitFor();
 await page.emulateMedia({reducedMotion:'reduce'});

 data={...data,reels:[...customFilms,{...rows[1],id:'youtube-film',title:'YouTube upload',youtube:'abcdefghijk',movie:null,package_id:null}]};
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForFunction(()=>document.querySelector('.reel-count').textContent.endsWith('/ 03'));
 await page.goto(base+'reels.html?reel=youtube-film');await page.locator('.reel-media iframe').waitFor();
 assert.match(await page.locator('.reel-media iframe').getAttribute('src'),/autoplay=1&mute=0/);
 assert(await page.locator('.reel-play').isHidden());assert(await page.locator('.reel-share').isVisible());
 await page.locator('.reel-feed').evaluate(f=>f.scrollTop=f.clientHeight);await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Alpha Film');
 // Legacy video amounts must be ignored; the active package supplies the only price.
 const detailedFilms=[{...customFilms[0],amount:450,place:'Kozhikode',description:'A very detailed film description.'},{...customFilms[1],amount:1250,place:'Perumanna',description:'An authored description for the film.'}];
 data={...data,reels:detailedFilms};
 await page.goto(base+'gallery.html');await page.locator('.gallery button').first().waitFor();
 assert.deepEqual(await page.locator('.gallery-reel-price').allTextContents(),['','₹0 / video']);
 assert.deepEqual(await page.locator('.gallery-reel-package').allTextContents(),['','Custom Highlight']);
 assert(await page.locator('.gallery-reel-package').first().isHidden());
 assert.equal(await page.locator('.gallery button').last().evaluate(e=>[...e.children].filter(n=>!n.hidden).slice(1,5).map(n=>n.textContent).join('|')),'Alpha Film|Custom Highlight|₹0 / video|Perumanna');
 assert.deepEqual(await page.locator('.gallery-reel-place').allTextContents(),['Kozhikode','Perumanna']);
 await page.locator('#search').fill('Perumanna');assert.equal(await page.locator('.gallery strong').textContent(),'Alpha Film');
 await page.getByRole('button',{name:'Watch Alpha Film'}).click();await page.waitForURL('**/reels.html?reel=film-a');await page.locator('.reel-theater').waitFor();
 assert.equal(await page.locator('.reel-title').textContent(),'Alpha Film');
 assert.equal(await page.locator('.reel-category').textContent(),'Custom Highlight');
 assert.equal(await page.locator('.reel-price').textContent(),'₹0 / video');
 assert.equal(await page.locator('.reel-place').textContent(),'Perumanna');
 await page.locator('.reel-description summary').click();assert(await page.locator('.reel-description p:not(.reel-offer-terms)').isVisible());assert.equal(await page.locator('.reel-description p:not(.reel-offer-terms)').textContent(),'An authored description for the film.');
 assert.match(decodeURIComponent(await page.locator('.reel-enquire').getAttribute('href')),/₹0/);
 await page.locator('.reel-feed').evaluate(f=>f.scrollTop=0);await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Zebra Story');
 assert(await page.locator('.reel-price').isHidden());assert.equal(await page.locator('.reel-place').textContent(),'Kozhikode');
 assert.equal(await page.locator('.reel-description').getAttribute('open'),null);
 await page.goto(base);await wait();assert(await page.locator('.hero').evaluate(e=>e.firstElementChild.classList.contains('showcase')));
 assert.equal(await page.locator('[data-film="0"] b').textContent(),'Alpha Film');assert.equal(await page.locator('[data-film="0"] .card-price').textContent(),'₹0 / video');
 assert.equal(await page.locator('[data-film="0"] .card-package').textContent(),'Custom Highlight');assert.equal(await page.locator('[data-film="0"] .card-caption').evaluate(e=>[...e.children].filter(n=>!n.hidden).map(n=>n.textContent).join('|')),'Alpha Film|Custom Highlight|₹0 / video');
 assert.equal(await page.evaluate(()=>window.stageItems[0].packageName),'Custom Highlight');
 assert(await page.locator('[data-film="1"] .card-price').isHidden());
 // A variable number larger than the feature limit should retain every reel in Gallery.
 const many=Array.from({length:12},(_,i)=>({id:100+i,name:'Film Package '+i,price:500+i,position:i,active:true,reel_id:'many-'+i}));
 const manyFilms=many.map((p,i)=>({...rows[0],id:'many-'+i,title:'Film '+i,sort_order:i,package_id:p.id}));
 data={...data,packages:many,reels:manyFilms};
 await page.goto(base);await wait();assert(await page.locator('.hero').evaluate(e=>e.firstElementChild.classList.contains('showcase')));
 assert.equal(await page.locator('.deck button:not([hidden])').count(),9);
 await page.goto(base+'gallery.html');await page.locator('.gallery button').first().waitFor();assert.equal(await page.locator('.gallery button').count(),12);
 await page.goto(base+'packages.html');await page.locator('.rows a').first().waitFor();assert.equal(await page.locator('.rows a').count(),12);
 data={...data,packages:[]};
 await page.goto(base+'packages.html');await page.locator('.package-empty').waitFor();assert.equal(await page.locator('.rows a').count(),0);
 await page.goto(base+'contact.html?package=100');await page.waitForFunction(()=>document.querySelector('.booking-status').textContent.includes('No listed packages'));
 assert.equal(await page.locator('.form select').inputValue(),'');
 await page.goto(base);await wait();assert(await page.locator('.hero').evaluate(e=>e.firstElementChild.classList.contains('showcase')));
 assert.equal(await page.locator('.deck button:not([hidden])').count(),9);assert.equal(await page.locator('[data-film="0"] .card-price').textContent(),'');
 // Studio copy edits are applied as plain text, and the actual WhatsApp and
 // telephone URLs follow the validated contact number rather than only labels.
 data={...data,packages:custom,site_copy:[{key:'brand',value:'<img src=x onerror=alert(1)>'},{key:'nav_reels',value:'Film Feed'},{key:'gallery_heading',value:'Our edited gallery'},{key:'home_about_button',value:'About the studio'},{key:'home_about_description',value:'Updated description'},{key:'contact_phone',value:'+44 7700 900123'},{key:'contact_general_label',value:'Ask anything'},{key:'packages_heading',value:'Custom offers'},{key:'reels_heading',value:'Film Stream'}]};
 await page.goto(base+'contact.html?package=42');await page.waitForFunction(()=>document.querySelector('a[href^="tel:"]').href==='tel:+447700900123');
 assert.equal(await page.locator('.logo .copy-inline').textContent(),'<img src=x onerror=alert(1)>');assert.equal(await page.locator('.logo img').count(),0);
 await page.waitForFunction(()=>document.querySelector('.form select').value==='42');
 assert.equal(await page.locator('.form select option').first().textContent(),'Choose a package');
 assert.equal(new URL(await page.locator('.chat').last().getAttribute('href')).searchParams.get('text'),'*WEBSITE ENQUIRY*');
 assert.equal(await page.locator('header .cta').getAttribute('href'),'contact.html#booking');
 assert.equal(await page.locator('nav a[href="reels.html"]').textContent(),'Film Feed');
 await page.goto(base);await wait();await page.getByRole('button',{name:'About the studio'}).click();assert.equal(await page.locator('#home-about').innerText(),'Updated description');
 await page.goto(base+'gallery.html');await page.waitForFunction(()=>document.querySelector('h1').textContent==='Our edited gallery');
 await page.goto(base+'packages.html');await page.waitForFunction(()=>document.querySelector('h1').textContent==='Custom offers.');await page.locator('.rows a').first().waitFor();
 assert.match(await page.locator('.rows a').first().getAttribute('href'),/^https:\/\/wa\.me\/447700900123\?/);
 data={...data,site_copy:[{key:'contact_phone',value:'javascript:alert(1)'}]};
 await page.goto(base+'contact.html');assert.equal(await page.locator('a[href^="tel:"]').first().getAttribute('href'),'tel:+919746968953');
 data={...data,packages,site_copy:[]};
 data={...data,reels:[]};await page.goto(base+'gallery.html');await page.waitForFunction(()=>document.querySelector('.gallery').getAttribute('aria-busy')==='false');assert.match(await page.locator('#empty').textContent(),/first films/);assert.equal(await page.locator('.gallery button').count(),0);
 await page.goto(base+'reels.html');await page.waitForFunction(()=>document.querySelector('#reel-state').textContent.includes('first films'));assert(await page.locator('.reel-theater').isHidden());
 await page.goto(base);await wait();assert(await page.locator('.deck').isHidden());assert.match(await page.locator('.showcase-status').textContent(),/coming soon/i);
 failed=true;await page.goto(base);await wait();assert.match(await page.locator('.showcase-status').textContent(),/unavailable/);assert.equal(await page.locator('.deck button:enabled').count(),0);
 assert.deepEqual(errors,[]);await browser.close();console.log('public browser scenario passed '+(webgl?'WebGL':'CSS fallback')); 
 }
 server.close();
})().catch(e=>{console.error(e);server.close();process.exit(1)});
