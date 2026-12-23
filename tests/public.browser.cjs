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
 await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 const page=await context.newPage();let data={packages,homepage,reels:rows},failed=false;
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await context.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
 const req=route.request(), u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey','access-control-allow-private-network':'true'};
 if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
 assert.equal(req.method(),'GET');
 if(u.pathname.startsWith('/rest/v1/')){
 const table=u.pathname.split('/').pop();if(failed){return route.fulfill({status:503,headers,body:'unavailable'})}
 return route.fulfill({status:200,headers:{...headers,'content-type':'application/json'},body:JSON.stringify(data[table])});
 }
 if(u.pathname.endsWith('.mp4'))return route.fulfill({status:200,headers:{...headers,'content-type':'video/mp4'},body:video});
 return route.fulfill({status:200,headers:{...headers,'content-type':'image/webp'},body:fs.readFileSync(root+'/assets/wedding.webp')});
 });
 await context.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({status:200,body:'test'}));
 const wait=()=>page.waitForFunction(()=>document.querySelector('.deck')?.getAttribute('aria-busy')==='false');
 await page.goto(base);await wait();assert.equal(await page.locator('.deck button:not([hidden])').count(),2);assert.equal(await page.locator('.dots button:not([hidden])').count(),2);
 assert.equal(await page.locator('.intro p').textContent(),homepage[0].intro);
 assert.equal(await page.locator('[data-film="0"] b').textContent(),'Wedding Test');
 assert.equal(await page.locator('[data-film="0"] .card-price').textContent(),'₹1,001');
 assert.equal(await page.locator('[data-film="0"] img').getAttribute('src'),'https://hcxxcqytnkdvdztnonjw.supabase.co/storage/v1/object/public/films/test.webp');
 assert.match(await page.locator('[data-film="1"] img').getAttribute('src'),/test.webp$/,'Automatic selection should feature latest assigned upload');assert(await page.locator('[data-film="2"]').isHidden(),'Package with no uploads must not appear');
 assert.equal(await page.locator('.showcase output').textContent(),'01 / 02');
 await page.locator('.dots button:not([hidden])').nth(1).click();assert.equal(await page.locator('.showcase output').textContent(),'02 / 02');
 await page.getByRole('button',{name:'Next package'}).click();assert.equal(await page.locator('.showcase output').textContent(),'01 / 02');
 if(webgl){await page.waitForFunction(()=>document.querySelector('.deck').classList.contains('lit'),{},{timeout:18000});}
 else assert.equal(await page.locator('[data-film="4"]').evaluate(e=>getComputedStyle(e).visibility),'hidden');

 if(artifactDir)await page.screenshot({path:path.join(artifactDir,'vw-home-'+(webgl?'gl':'css')+'-phone.png')});
 await page.setViewportSize({width:1280,height:800});
 if(artifactDir)await page.screenshot({path:path.join(artifactDir,'vw-home-'+(webgl?'gl':'css')+'-desktop.png')});
 await page.setViewportSize({width:390,height:844});
 data={...data,packages:packages.map(p=>p.id===0?{...p,price:0,name:'Long descriptive forty character package'}:p)};
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('[data-film="0"] .card-price').textContent==='₹0');
 assert.equal(await page.locator('[data-film="0"] b').textContent(),'Long descriptive forty character package');
 if(artifactDir)await page.screenshot({path:path.join(artifactDir,'vw-long-'+(webgl?'gl':'css')+'-phone.png')});
 data={...data,packages};
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('[data-film="0"] b').textContent==='Wedding Test');
 // Keyboard click bypasses canvas raycast, which is separately exercised via dots/navigation.
 await page.locator('[data-film="0"]').press('Enter');await page.locator('dialog[open]').waitFor();assert.equal(await page.locator('#film').textContent(),'Alpha Film');
 await page.getByRole('button',{name:'Close',exact:true}).click();assert.equal(await page.locator('dialog[open]').count(),0);
 // Refresh preserves the selected package by its stable ID, while position and title can change.
 data={...data,packages:[...packages.slice(1),{...packages[0],name:'Updated Package',position:8}]};
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('[data-film="1"] b').textContent==='Updated Package');
 assert.equal(await page.locator('.showcase output').textContent(),'02 / 02');
 // A removed video immediately disappears from Home; a single remaining video
 // must still be playable, and no placeholders are shown at zero uploads.
 data={...data,reels:[rows[0]]};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('.showcase output').textContent==='01 / 01');
 assert.equal(await page.locator('.deck button:not([hidden])').count(),1);
 assert(await page.locator('.transport button').nth(1).isHidden());
 await page.locator('[data-film="0"]').press('Enter');await page.locator('dialog[open]').waitFor();assert.equal(await page.locator('#film').textContent(),'Zebra Story');await page.getByRole('button',{name:'Close',exact:true}).click();
 data={...data,reels:[]};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('.deck').hidden);
 assert(await page.locator('.transport').isHidden());assert(await page.locator('.dots').isHidden());assert.equal(await page.locator('.deck button:not([hidden])').count(),0);assert.match(await page.locator('.showcase-status').textContent(),/coming soon/i);
 data={...data,reels:rows};await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>document.querySelector('.showcase output').textContent==='01 / 02');assert.equal(await page.locator('.deck button:not([hidden])').count(),2);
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
 assert.equal(await page.locator('.gallery strong').allTextContents().then(x=>x.join('|')),'Zebra Story|Alpha Film');
 await page.locator('#sort').selectOption('latest');assert.equal(await page.locator('.gallery strong').first().textContent(),'Alpha Film');
 await page.locator('#sort').selectOption('oldest');assert.equal(await page.locator('.gallery strong').first().textContent(),'Zebra Story');
 await page.locator('#sort').selectOption('title');assert.equal(await page.locator('.gallery strong').first().textContent(),'Alpha Film');
 await page.getByRole('button',{name:'Events',exact:true}).click();assert.equal(await page.locator('.gallery button').count(),1);
 await page.locator('#search').fill('invalid');assert.equal(await page.locator('.gallery button').count(),0);assert.match(await page.locator('#empty').textContent(),/No videos match/);
 await page.goto(base+'packages.html');await page.locator('.rows a').first().waitFor();assert.equal(await page.locator('.rows a').count(),9);assert.match(await page.locator('.rows a').last().textContent(),/Updated Package.*₹1,001/);
 await page.goto(base+'contact.html?package=0');await page.waitForFunction(()=>document.querySelector('.form select').options.length===10);assert.equal(await page.locator('.form select').inputValue(),'0');assert.match(decodeURIComponent(await page.locator('.chat').last().getAttribute('href')),/Updated Package · ₹1,001/);
 data={...data,reels:[]};await page.goto(base+'gallery.html');await page.waitForFunction(()=>document.querySelector('.gallery').getAttribute('aria-busy')==='false');assert.match(await page.locator('#empty').textContent(),/first films/);assert.equal(await page.locator('.gallery button').count(),0);
 await page.goto(base);await wait();assert(await page.locator('.deck').isHidden());assert.match(await page.locator('.showcase-status').textContent(),/coming soon/i);
 failed=true;await page.goto(base);await wait();assert.match(await page.locator('.showcase-status').textContent(),/unavailable/);assert.equal(await page.locator('.deck button:enabled').count(),0);
 assert.deepEqual(errors,[]);await browser.close();console.log('public browser scenario passed '+(webgl?'WebGL':'CSS fallback')); 
 }
 server.close();
})().catch(e=>{console.error(e);server.close();process.exit(1)});
