'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';let browser;
 const now=Date.now(),stamp=ms=>new Date(ms).toISOString();
 const regular={id:0,name:'Regular Package',position:0,price:2000,active:true,special_until:null,reel_id:'basefeat'};
 let packages=[regular,{id:1,name:'Seasonal A',position:1,price:1000,active:true,reel_id:'featured',special_base_id:0,special_event:'Eid Offer',special_until:stamp(now+2*86400000+5*3600000)},
 {id:2,name:'Seasonal B',position:2,price:0,active:true,special_original_price:799,special_until:stamp(now+2*3600000)},
 {id:3,name:'Expired',position:3,price:99,active:true,special_until:stamp(now-1000)},
 {id:4,name:'No-film special',position:4,price:333,active:true,special_until:stamp(now+86400000)}];
 const films=[
  ['regular','Regular film',0],['basefeat','Base featured film',null],['a1','Special direct A',1],['a2','Special direct B',1],['featured','Special featured',null],['b','Second special',2],['old','Expired offer film',3]
 ].map(([id,title,package_id],i)=>({id,title,package_id,amount:id==='regular'?1500:null,section:'Films',cover:'test.webp',youtube:'abcdefghijk',sort_order:i,created_at:stamp(now-i*1000)}));
 try{
  for(const webgl of [false,true]){
   browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox',...(webgl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl'])]});
   const original=packages.map(p=>({...p}));
   async function pageFor(url,width=390,height=844){
    const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
   await context.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await context.addInitScript(()=>{
    let n=0;Math.random=()=>++n/1000000000;
    const fill=CanvasRenderingContext2D.prototype.fillText;
    window.specialPaint=[];
    CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...rest){
     if(this.fillStyle==='#ffde9f')window.specialPaint.push({text:String(text),width:this.measureText(String(text)).width,x,y});
     return fill.call(this,text,x,y,...rest);
    };
   });
    const page=await context.newPage();
    await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
    await context.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
     const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey','access-control-allow-private-network':'true'};
     if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
     assert.equal(req.method(),'GET');
     if(u.pathname.startsWith('/rest/v1/')){
      const data=u.pathname.endsWith('/packages')?packages:u.pathname.endsWith('/reels')?films:u.pathname.endsWith('/homepage')?[{id:1,headline:'Real\nFilms\nOur\nCreativity!',intro:'Studio offer test',cta:'See gallery'}]:[];
      return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(data)});
     }
     return route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/wedding.webp')});
    });
    await context.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({status:200,body:'fixture'}));
    await page.goto(base+url);return page;
   }
   const home=await pageFor('index.html');
   await home.waitForFunction(()=>window.stageItems.length===7);
   if(webgl)await home.waitForFunction(()=>document.querySelector('.deck').classList.contains('lit'));
   assert.deepEqual(await home.evaluate(()=>stageItems.slice(0,6).map(i=>i.stageKey)),['featured','a1','a2','basefeat','regular','b']);
   assert.equal(await home.locator('[data-film="0"] b').textContent(),'Special featured');
   assert.equal(await home.locator('[data-film="0"] .card-package').textContent(),'Seasonal A');
   assert.equal(await home.locator('[data-film="0"] .card-price').textContent(),'₹1,000 / video');
   assert.equal(await home.locator('[data-film="0"] .card-original-price').textContent(),'₹2,000');
   assert.equal(await home.evaluate(()=>stageItems.find(i=>i.stageKey==='regular').price),1000);
   assert.equal(await home.evaluate(()=>stageItems.find(i=>i.stageKey==='regular').originalPrice),2000);assert.equal(await home.evaluate(()=>stageItems.find(i=>i.stageKey==='b').originalPrice),799);
   assert.equal(await home.locator('[data-film="0"] .card-special').getAttribute('hidden'),null);
   assert.equal(await home.locator('[data-film="0"] .card-special em').textContent(),'Eid Offer');
   assert.equal(await home.evaluate(()=>stageItems[0].specialLabel),'Eid Offer');
   assert.match(await home.locator('[data-film="0"] .special-time').textContent(),/2 days [45] h left/);
   assert.equal(await home.locator('.home-specials-list a').count(),3);
   assert.equal(await home.evaluate(()=>stageItems.find(i=>i.stageKey==='old').packageName),'');
   assert.equal(await home.evaluate(()=>stageItems.find(i=>i.stageKey==='old').price),null);
   assert.equal(await home.evaluate(()=>stageItems.filter(i=>i.specialLabel==='Special'||i.specialLabel==='Eid Offer').length),6);
   if(webgl){
    // Reproduce the user’s cut-off badge with a like counter in the same corner.
    const full='Christmas Special Offer';
    const longer='Christmas Special Offer for families celebrating together this festive season';
    for(const label of [full,longer]){
     await home.evaluate(label=>{
      window.specialPaint=[];
      const demo=window.stageItems.map((item,i)=>i===0?{...item,specialLabel:label,likeCount:2}:item);
      window.dispatchEvent(new CustomEvent('stageitems',{detail:demo}));
     },label);
     await home.waitForFunction(label=>window.specialPaint.filter(p=>!p.text.includes('…')).map(p=>p.text).join(' ').includes(label), label);
     assert(await home.evaluate(()=>window.specialPaint.every(p=>p.width<=600&&p.y<480)), 'Special text must fit the badge');
    }
    await home.evaluate(()=>window.dispatchEvent(new CustomEvent('stageitems',{detail:window.stageItems})));
   }
   if(process.env.VW_SCREENSHOTS){
    fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await home.waitForTimeout(300);
    await home.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'season-'+(webgl?'gl':'css')+'-phone.png')});
   }
   const [gallery,pricing,booking,reels,baseReel]=await Promise.all([pageFor('gallery.html'),pageFor('packages.html',1280,800),pageFor('contact.html?package=1'),pageFor('reels.html?reel=a1'),pageFor('reels.html?reel=regular')]);
   await gallery.waitForFunction(()=>document.querySelectorAll('.gallery button').length===7);
   await pricing.waitForFunction(()=>document.querySelectorAll('.rows a').length===4);
   await booking.waitForFunction(()=>document.querySelector('.form select').options.length===5);
   await reels.waitForFunction(()=>document.querySelector('.reel-title')?.textContent==='Special direct A');
   assert.equal(await gallery.locator('.gallery .special-chip:not([hidden])').count(),6);
   assert.equal(await gallery.getByRole('button',{name:'Watch Regular film'}).locator('.original-price').textContent(),'₹2,000');
   assert.equal(await gallery.getByRole('button',{name:'Watch Regular film'}).locator('.gallery-reel-price').textContent(),'₹1,000 / video');assert.equal(await gallery.getByRole('button',{name:'Watch Second special'}).locator('.original-price').textContent(),'₹799');
   await baseReel.waitForFunction(()=>document.querySelector('.reel-title')?.textContent==='Regular film');
   assert.equal(await baseReel.locator('.reel-price').textContent(),'₹1,000 / video');assert.equal(await baseReel.locator('.reel-original-price').textContent(),'₹2,000');
   assert.equal(await pricing.locator('.rows a').filter({hasText:'Regular Package'}).locator('.package-price').textContent(),'₹2,000 / video ↗');
   assert.equal(await pricing.locator('.rows a').filter({hasText:'Seasonal B'}).locator('.original-price').textContent(),'₹799');assert.equal(await pricing.locator('.rows a').filter({hasText:'No-film special'}).locator('.original-price').count(),0);
   assert.equal(await pricing.locator('.rows .package-special').count(),3);
   assert.equal(await pricing.locator('.rows a').first().locator('.package-name').textContent(),'Seasonal A');
   assert.equal(await pricing.locator('.rows a').filter({hasText:'Seasonal B'}).locator('.package-price').textContent(),'₹0 / video ↗');
   assert.equal(await booking.locator('.form select').inputValue(),'1');
   assert.match(await booking.locator('option[value="1"]').textContent(),/Eid Offer/);
   assert(await reels.locator('.reel-special').isVisible());assert.equal(await reels.locator('.reel-price').textContent(),'₹1,000 / video');
   if(process.env.VW_SCREENSHOTS){await pricing.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'season-'+(webgl?'gl':'css')+'-pricing.png')});await reels.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'season-'+(webgl?'gl':'css')+'-reels.png')})}
   // Server deliberately keeps returning Seasonal A after its expiration.
   // Each already-open page must remove the rate and badge on its local timer.
   packages=original.map(p=>p.id===1?{...p,special_until:stamp(Date.now()+5500)}:p);
   await Promise.all([home,gallery,pricing,booking,reels,baseReel].map(p=>p.evaluate(()=>window.dispatchEvent(new Event('focus')))));
   await home.waitForFunction(()=>document.querySelector('[data-film="0"] .special-time').textContent.includes('Less than 1 min'));
   await pricing.waitForFunction(()=>document.querySelector('.rows .special-time').textContent.includes('Less than 1 min'));
   await reels.waitForFunction(()=>document.querySelector('.reel-special .special-time').textContent.includes('Less than 1 min'));
   await Promise.all([
    home.waitForFunction(()=>stageItems.every(i=>i.packageName!=='Seasonal A')&&stageItems.length===7),
    gallery.waitForFunction(()=>document.querySelectorAll('.gallery .special-chip:not([hidden])').length===1),
    pricing.waitForFunction(()=>document.querySelectorAll('.rows a').length===3),
    booking.waitForFunction(()=>document.querySelector('.form select').value===''&&!document.querySelector('option[value="1"]')),
    reels.waitForFunction(()=>document.querySelector('.reel-special').hidden&&document.querySelector('.reel-price').hidden),
    baseReel.waitForFunction(()=>document.querySelector('.reel-special').hidden&&document.querySelector('.reel-original-price').hidden&&document.querySelector('.reel-price').textContent==='₹2,000 / video')
   ]);
   assert.equal(await home.evaluate(()=>stageItems.find(i=>i.stageKey==='b').originalPrice),799);
   assert.equal(await home.locator('.home-specials-list a').count(),2);
   assert.equal(await gallery.locator('.gallery button').count(),7);
   assert.equal(await baseReel.locator('.reel-category').textContent(),'Regular Package');
   assert.equal(await home.evaluate(()=>stageItems.find(i=>i.stageKey==='regular').price),2000);
   assert.equal(await gallery.getByRole('button',{name:'Watch Special direct A'}).locator('.gallery-reel-package').getAttribute('hidden'),'');
   assert(!decodeURIComponent(await reels.locator('.reel-enquire').getAttribute('href')).includes('Seasonal A'));
   assert.equal(await reels.locator('.reel-title').textContent(),'Special direct A');
   // Clear all offers; published reels remain and no promotional placeholder.
   packages=[regular];
   await Promise.all([home,gallery,pricing,booking,reels,baseReel].map(p=>p.evaluate(()=>window.dispatchEvent(new Event('focus')))));
   await home.waitForFunction(()=>document.querySelector('.home-specials').hidden&&stageItems.length===7);
   await gallery.waitForFunction(()=>document.querySelectorAll('.gallery .special-chip:not([hidden])').length===0);
   await pricing.waitForFunction(()=>document.querySelectorAll('.rows a').length===1);
   assert.equal(await home.evaluate(()=>stageItems.filter(i=>i.specialLabel).length),0);
   await browser.close();browser=null;packages=original;
   console.log('PASS seasonal packages ('+(webgl?'WebGL':'CSS')+'): multiple special films prioritized including linked normal package, verified crossed-out price, zero offer, exact live expiry, base restored and published films retained.');
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
