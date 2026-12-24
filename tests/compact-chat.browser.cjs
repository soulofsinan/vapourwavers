'use strict';
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.VW_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..');
const p={id:1,name:'Wedding Reels',active:true,price:1899,special_price:949,special_event:'Christmas Special',position:0,special_until:new Date(Date.now()+10*60000).toISOString()};
const standard={id:2,name:'Birthday & Friends',active:true,price:999,position:1,special_until:null};
const reel={id:'aaa11111-1111-4111-8111-111111111111',title:'Wedding film',section:'Wedding',package_id:1,place:'Old venue',description:'Do not include this',youtube:'abcdefghijk',sort_order:0,created_at:'2026-12-22T10:00:00Z'};
const regularReel={...reel,id:'bbb11111-1111-4111-8111-111111111111',title:'Birthday film',package_id:2,description:'',sort_order:1};
const unpriced={...reel,id:'ccc11111-1111-4111-8111-111111111111',title:'Unpriced film',package_id:null,description:'',sort_order:2};
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://local').pathname;
 if(pathname.startsWith('/rest/v1/')){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(({packages:[p,standard],reels:[reel,regularReel,unpriced],places:[],site_copy:[],service_types:[]})[pathname.split('/').pop()]||[]));}
 const file=path.resolve(root,'.'+pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',args:process.env.VW_PRICE_WEBGL==='1'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl']});
  const page=await browser.newPage({viewport:{width:390,height:850}});
  await page.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
  await page.addInitScript(()=>{
   window.priceCanvasText=[];
   const draw=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(String(text).includes('video'))window.priceCanvasText.push(String(text));return draw.call(this,text,...args)};
  });
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
   if(url.pathname==='/data.js')return route.fulfill({body:fs.readFileSync(root+'/data.js','utf8').replace(/https:\/\/[^']+\.supabase\.co/,origin),contentType:'text/javascript'});
   return route.continue();
  });
  const expected='*WEBSITE ENQUIRY*\nPackage: Wedding Reels\nOffer: Christmas Special\nOriginal Price: ~₹1,899~ / video\nOffer Price: *₹949* / video';
  const decode=async link=>new URL(await link.getAttribute('href')).searchParams.get('text');
  await page.goto(origin+'/packages.html');
  const wedding=page.locator('.package-row').filter({hasText:'Wedding Reels'}).locator('a');await wedding.waitFor();
  assert.equal(await decode(wedding),expected);
  assert.equal(await decode(page.locator('.package-row').filter({hasText:'Birthday & Friends'}).locator('a')),'*WEBSITE ENQUIRY*\nPackage: Birthday & Friends\nPrice: ₹999 / video');
  // Expire the quote before the normal timer. Trigger the actual pointer refresh without navigation.
  await page.evaluate(()=>{const before=Date.now();Date.now=()=>before+11*60*1000;});
  await wedding.dispatchEvent('pointerdown');
  assert.equal(await decode(wedding),'*WEBSITE ENQUIRY*\nPackage: Wedding Reels\nPrice: ₹1,899 / video');
  await page.goto(origin+'/reels.html?reel='+reel.id);
  const enquiry=page.locator('.reel-enquire');await enquiry.waitFor();
  await page.waitForFunction(()=>document.querySelector('.reel-enquire')?.href.includes('Offer'));
  assert.equal(await decode(enquiry),expected);
  assert.doesNotMatch(await decode(enquiry),/Old venue|Wedding film|Do not include/);
  assert.equal(await page.locator('.reel-price').textContent(),'₹949 / video');
  assert.match(await page.locator('.reel-offer-terms').textContent(),/₹949 \/ video/);
  await page.goto(origin+'/reels.html?reel='+regularReel.id);
  await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Birthday film');
  assert.equal(await page.locator('.reel-price').textContent(),'₹999 / video');
  assert.equal(await page.locator('.reel-offer-terms').textContent(),'Listed package price applies to each video.');
  await page.goto(origin+'/reels.html?reel='+unpriced.id);
  await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Unpriced film');
  assert(await page.locator('.reel-price').isHidden());
  await page.goto(origin+'/gallery.html');
  await page.waitForFunction(()=>document.querySelectorAll('.gallery-reel-price').length===3);
  assert.deepEqual((await page.locator('.gallery-reel-price').allTextContents()).sort(),['','₹949 / video','₹999 / video'].sort());
  await page.goto(origin+'/index.html');
  await page.waitForFunction(()=>window.stageItems.length===3);
  assert.deepEqual((await page.locator('.card-price:not([hidden])').allTextContents()).sort(),['₹949 / video','₹999 / video'].sort());
  assert.equal(await page.locator('.home-specials-prices b').textContent(),'₹949 / video');
  assert.equal(await page.locator('.deck button:not([disabled]) > span').first().textContent(),'▶︎');
  if(process.env.VW_PRICE_WEBGL==='1'){
   await page.locator('.deck').scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>document.querySelector('.deck').dataset.renderedCards==='3'&&window.priceCanvasText.includes(' / video'),{},{timeout:35000});
   if(process.env.VW_SCREENSHOTS)await page.locator('.deck').screenshot({path:process.env.VW_SCREENSHOTS+'/per-video-3d.png'});
  }
  await page.goto(origin+'/packages.html');
  await page.locator('.package-price').first().waitFor();
  assert.equal(await page.locator('.package-rate-note').textContent(),'All package prices are per video.');
  assert.deepEqual((await page.locator('.package-price').allTextContents()).sort(),['₹949 / video ↗','₹999 / video ↗'].sort());
  for(const width of [320,390,820,1440]){
   await page.setViewportSize({width,height:844});await page.evaluate(()=>document.fonts.ready);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert(await page.locator('.package-price').evaluateAll(es=>es.every(e=>e.scrollWidth<=e.clientWidth+1)));
  }
  await page.goto(origin+'/contact.html?package=2');
  await page.waitForFunction(()=>document.querySelector('select[name=package]').value==='2');
  assert.match(await page.locator('option[value="2"]').textContent(),/₹999 \/ video/);
  await page.goto(origin+'/contact.html');
  assert.equal(await decode(page.locator('.numbers a.chat')),'*WEBSITE ENQUIRY*');
  console.log('Per-video pricing across Home, Gallery, Reels, Packages, booking, regular/offer, unpriced, responsive display and compact WhatsApp draft; no WhatsApp opened.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
