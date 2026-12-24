'use strict';
// Exercise real site entry points with controlled random draws and isolated public data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.join(root,new URL(req.url,'http://local').pathname);if(file.endsWith('/'))file+='index.html';if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 const packages=[{id:1,name:'Birthday',price:999,active:true,position:0,special_original_price:1499,special_until:new Date(Date.now()+14*86400000).toISOString()}];
 let films=Array.from({length:7},(_,i)=>({id:'film-'+i,title:'Film '+i,section:'Birthday',package_id:1,cover:'test.webp',youtube:'abcdefghijk',sort_order:i,created_at:new Date(Date.now()-1000*i).toISOString()}));
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-webgl']});
  async function context(reverse){
   const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
   await ctx.addInitScript(reverse=>{let n=0;Math.random=()=>reverse?1-(++n/1000000000):++n/1000000000},reverse);
   await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const u=new URL(route.request().url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey','access-control-allow-private-network':'true'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    const list=u.pathname.endsWith('/reels')?films:u.pathname.endsWith('/packages')?packages:u.pathname.endsWith('/homepage')?[{id:1,headline:'Real\nFilms\nOur\nCreativity!',intro:'Shuffle test',cta:'See gallery'}]:[];
    return u.pathname.startsWith('/rest/v1/')?route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(list)}):route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/wedding.webp')});
   });
   await ctx.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({status:200,body:'fixture'}));
   return ctx;
  }
  const a=await context(false),b=await context(true);
  async function open(ctx,url){const p=await ctx.newPage();await p.goto(origin+'/'+url);return p}
  const [ha,hb,ra,rb]=await Promise.all([open(a,'index.html'),open(b,'index.html'),open(a,'reels.html'),open(b,'reels.html')]);
  const readHome=p=>p.evaluate(()=>window.stageItems.map(i=>i.stageKey));
  const readFeed=p=>p.locator('.reel-slide').evaluateAll(slides=>slides.map(s=>s.querySelector('.reel-slide-caption').textContent));
  await Promise.all([ha,hb].map(p=>p.waitForFunction(()=>stageItems.length===7)));
  await Promise.all([ra,rb].map(p=>p.waitForFunction(()=>document.querySelectorAll('.reel-slide').length===7)));
  const firstHome=await readHome(ha),secondHome=await readHome(hb);assert.notDeepEqual(firstHome,secondHome);
  assert.equal(new Set(firstHome).size,7);assert.equal(new Set(secondHome).size,7);
  // The Reels slide DOM includes stable media identifiers or accessible poster labels.
  const feedA=await readFeed(ra),feedB=await readFeed(rb);assert.notDeepEqual(feedA,feedB);assert.equal(new Set(feedA).size,7);assert.equal(new Set(feedB).size,7);
  const activeBefore=await ha.evaluate(()=>stageItems[active].stageKey),reelBefore=await ra.locator('.reel-title').textContent();
  films=[...films].reverse().map((r,i)=>({...r,sort_order:i}));
  await Promise.all([ha,ra].map(p=>p.evaluate(()=>window.dispatchEvent(new Event('focus')))));
  // Wait for the data refresh and validate ranks plus exact active identity.
  await ha.waitForTimeout(350);
  assert.deepEqual(await readHome(ha),firstHome);assert.deepEqual(await readFeed(ra),feedA);
  assert.equal(await ha.evaluate(()=>stageItems[active].stageKey),activeBefore);assert.equal(await ra.locator('.reel-title').textContent(),reelBefore);
  const deep=await open(b,'reels.html?reel=film-3');await deep.waitForFunction(()=>document.querySelector('.reel-title')?.textContent==='Film 3');
  assert.equal(await deep.locator('.reel-original-price').textContent(),'₹1,499');assert.equal(await deep.locator('.reel-price').textContent(),'₹999 / video');assert.equal(await deep.locator('.reel-original-price').evaluate(e=>getComputedStyle(e).textDecorationLine),'line-through');
  assert.equal(await ha.locator('.home-specials-list .original-price').textContent(),'₹1,499');
  console.log('PASS Home and Reels different randomized ordering, no duplicates, stable on data reorder/refresh, correct direct-link reel, real standalone original price and strike-through.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
