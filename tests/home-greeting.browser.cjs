'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const custom={name:'Fixture festival',background:'#ffffff',background2:'#eeff66',accent:'#005500',button:'#3355ee',greeting:'Happy festival! Enjoy a wonderful celebration with your family and friends. <b>Safe text</b>',effect:'sparkles'};
const greetings={christmas:'Merry Christmas', 'new-year':'Happy New Year',custom:custom.greeting};
const effects={christmas:'snow','new-year':'fireworks',custom:'sparkles'};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  for(const [width,height,touch] of [[390,844,true],[768,1024,true],[1440,900,false],[320,568,true]]){
   let themeCopy=[];
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();const p=path.join(root,u.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST')return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
    assert.equal(req.method(),'GET');
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/site_copy')?themeCopy:[])});
   });
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   for(const theme of (process.env.GREETING_SMOKE==='1'?['christmas']:['christmas','new-year','custom','default'])){
    themeCopy=[{key:'season_theme',value:theme},...(theme==='custom'?[{key:'season_custom',value:JSON.stringify(custom)}]:[])];
    for(const file of ['index','gallery','reels','packages','places','contact']){
     await page.goto('http://127.0.0.1:'+server.address().port+'/'+file+'.html',{waitUntil:'domcontentloaded'});await page.waitForFunction(t=>document.body.dataset.seasonTheme===t,theme);
     const banner=page.locator('.season-banner');
     if(file==='index'&&greetings[theme]){
      assert.equal(await banner.count(),1);assert(await banner.isVisible());assert.equal(await banner.locator('.season-banner-label').textContent(),greetings[theme]);assert.equal(await banner.locator('.season-banner-label b').count(),0);
      const g=await banner.evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),body=document.body,base=getComputedStyle(body);return{rect:r.toJSON(),radius:parseFloat(s.borderTopLeftRadius),blur:s.backdropFilter,background:s.backgroundImage,material:s.backgroundColor,scroll:e.scrollWidth,width:e.clientWidth,bodyLeft:parseFloat(base.paddingLeft),bodyRight:parseFloat(base.paddingRight)};});
      assert(g.radius>=20&&g.blur.includes('blur(18px)')&&g.background.includes('gradient'),JSON.stringify(g));
      assert(g.rect.width<=540&&g.rect.left>=g.bodyLeft+11&&g.rect.right<=width-g.bodyRight-11&&g.scroll<=g.width+1,JSON.stringify(g));
      assert(Math.abs((g.rect.left+g.rect.right)/2-(g.bodyLeft+(width-g.bodyLeft-g.bodyRight)/2))<2,JSON.stringify(g));
      if(process.env.VW_SCREENSHOTS&&width!==320){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,theme+'-home-'+width+'.png')});}
     }else assert.equal(await banner.count(),0,'Greeting must not be present on '+file+' / '+theme);
     assert.equal(await page.locator('.season-motion').count(),effects[theme]?1:0);
     if(effects[theme])assert.equal(await page.locator('.season-motion').getAttribute('data-theme'),effects[theme]);
     assert.equal(await page.locator('.season-year').count(),theme==='new-year'?1:0);
     assert.equal(await page.locator('body').getAttribute('data-season-theme'),theme);
     if(file!=='reels'){
      await page.waitForFunction(()=>document.querySelector('body>footer>.vw-analytics-note'));
      const footer=await page.evaluate(()=>{const f=document.querySelector('body>footer'),[brand,tag,noteLink]=f.children,note=f.querySelector('.vw-analytics-note'),svg=noteLink.querySelector('svg'),box=e=>e.getBoundingClientRect().toJSON();return {footer:box(f),brand:box(brand),tag:box(tag),link:box(noteLink),arrow:box(svg),note:box(note),grid:getComputedStyle(note).gridColumn};});
      assert(footer.arrow.width<=16&&footer.arrow.height<=16,JSON.stringify(footer));
      assert(Math.abs((footer.brand.top+footer.brand.bottom)-(footer.link.top+footer.link.bottom))<=2,JSON.stringify(footer));
      assert(footer.brand.right<=footer.link.left&&footer.note.top>=footer.link.bottom-1&&footer.grid==='1 / -1',JSON.stringify(footer));
     }
     if(file==='gallery'&&theme==='christmas'&&process.env.VW_SCREENSHOTS&&width!==320)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,theme+'-gallery-'+width+'.png')});
    }
    console.log('PASS '+theme+' all six pages '+width+'×'+height);
   }
   assert.deepEqual(errors,[]);await ctx.close();
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
