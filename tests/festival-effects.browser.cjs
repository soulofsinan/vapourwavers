'use strict';
// Isolated themes test. Reuses Studio's synthetic auth/DB adapter, with a
// fixture-only shared setting to simulate a database surviving page reload.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const source=fs.readFileSync(path.join(__dirname,'admin-studio.browser.cjs'),'utf8');
const original=source.match(/const mock=String\.raw`([\s\S]*?)`;\n\(async/)[1];
const mock=original.replace(' db.reel_comments='," const savedSeason=localStorage.getItem('mock-server-season');if(savedSeason)db.site_copy.push({key:'season_theme',value:savedSeason});const savedCustom=localStorage.getItem('mock-server-custom');if(savedCustom)db.site_copy.push({key:'season_custom',value:savedCustom});\n db.reel_comments=")
 .replace("if(this.action==='upsert'){for(const entry of this.value){", "if(this.action==='upsert'){if(window.__mock.failSeason&&this.value.some(e=>e.key==='season_theme'))return {data:null,error:{message:'Synthetic theme save denied'}};for(const entry of this.value){if(entry.key==='season_theme')localStorage.setItem('mock-server-season',entry.value);if(entry.key==='season_custom')localStorage.setItem('mock-server-custom',entry.value);");
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser,ctx,admin,publicPage,publicReads=0;
 const errors=[];
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
  await ctx.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin&&url.pathname==='/admin/auth.js')return route.fulfill({contentType:'text/javascript',body:mock});
   if(url.origin===origin&&url.pathname==='/admin/compressor.js')return route.fulfill({contentType:'text/javascript',body:'window.compressReel=async()=>{throw Error("unexpected compression")};'});
   if(url.origin===origin)return route.continue();
   return route.abort();
  });
  await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
   const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
   if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
   if(req.method()==='POST'&&u.pathname.endsWith('/rpc/gallery_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
   if(req.method()==='POST'&&u.pathname.endsWith('/rpc/reel_engagement'))return route.fulfill({status:200,headers,contentType:'application/json',body:'{"like_count":0,"liked":false,"comment_count":0,"comments":[]}'});
   assert.equal(req.method(),'GET','Public theme must never write.');
   if(u.pathname.startsWith('/rest/v1/')){
    const table=u.pathname.split('/').pop();if(table==='site_copy')publicReads++;
    const rows=admin?await admin.evaluate(table=>window.__mock?.db[table]||[],table):[];
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(rows)});
   }
   return route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/wedding.webp')});
  });
  admin=await ctx.newPage();admin.on('pageerror',e=>errors.push(e.message));
  await admin.goto(origin+'/admin/index.html');await admin.locator('#login').waitFor({state:'visible'});
  assert(await admin.locator('#studio').isHidden());assert(await admin.locator('.theme-apply').first().isDisabled());
  await admin.locator('#access [name=email]').fill('test@example.invalid');await admin.locator('#access [name=password]').fill('synthetic-password');await admin.locator('#access button.cta').click();await admin.locator('#studio').waitFor({state:'visible'});
  const beforePackages=await admin.evaluate(()=>JSON.stringify(window.__mock.db.packages));
  const originalAdminColor=await admin.locator('body').evaluate(e=>getComputedStyle(e).color);
  publicPage=await ctx.newPage();publicPage.on('pageerror',e=>errors.push(e.message));
  await publicPage.goto(origin+'/index.html');await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='default');
  assert.equal(await publicPage.locator('.season-banner').count(),0);
  await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=seasons]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Default is active'));
  const stylePairs=[['none','None'],['snow','Falling Snow'],['fireworks','Fireworks'],['rose-petals','Rose Petals'],['marigold','Marigold Flowers'],['diyas','Diwali Diyas'],['rangoli','Rangoli Bloom'],['confetti','Celebration Confetti'],['sparkles','Golden Sparkles'],['crescent-stars','Crescent & Stars']];
  assert.deepEqual(await admin.locator('#customThemeForm [name=effect] option').evaluateAll(a=>a.map(e=>[e.value,e.textContent])),stylePairs);
  if(process.env.VW_SCREENSHOTS)fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});
  for(const [effect,label] of stylePairs){
   await admin.locator('#editCustomTheme').click();
   await admin.locator('#customThemeForm [name=name]').fill('Festive '+label);
   await admin.locator('#customThemeForm [name=effect]').selectOption(effect);
   const preview=admin.locator('#customDraftPreview > .season-motion');
   if(effect==='none')assert.equal(await preview.count(),0);
   else{
    assert.equal(await preview.getAttribute('data-theme'),effect);
    assert(await preview.evaluate(el=>el.children.length>0&&el.children.length<=18&&getComputedStyle(el).pointerEvents==='none'&&el.inert));
    assert.notEqual(await preview.locator(effect==='fireworks'?'.season-burst':':scope > span').first().evaluate(e=>getComputedStyle(e).animationName),'none',label);
    assert.equal(await preview.evaluate(el=>getComputedStyle(el).position),'absolute');
    if(process.env.VW_SCREENSHOTS)await admin.locator('#customDraftPreview').screenshot({path:path.join(process.env.VW_SCREENSHOTS,'preview-'+effect+'.png')});
   }
   assert(await admin.locator('#saveCustomTheme').isEnabled());
   await admin.locator('#saveCustomTheme').click();
   await admin.waitForFunction(label=>document.querySelector('#websiteThemeStatus').textContent.includes('Festive '+label+' is active'),label);
   await publicPage.waitForFunction(effect=>document.body.dataset.seasonTheme==='custom'&&(effect==='none'?!document.querySelector('body>.season-motion'):document.querySelector('body>.season-motion')?.dataset.theme===effect),effect,{timeout:10000});
   const layer=publicPage.locator('body > .season-motion');
   if(effect==='none')assert.equal(await layer.count(),0);
   else{
    assert.equal(await layer.count(),1);
    assert(await layer.evaluate(el=>el.children.length>0&&el.children.length<=30&&getComputedStyle(el).pointerEvents==='none'&&getComputedStyle(el).zIndex==='-1'&&el.inert&&el.getAttribute('aria-hidden')==='true'));
    if(effect==='crescent-stars')assert(await layer.locator('.festival-moon').count()>0);
    for(const size of [{width:390,height:844},{width:1280,height:800}]){
     await publicPage.setViewportSize(size);
     const box=await layer.boundingBox();assert.equal(Math.round(box.width),size.width);assert.equal(Math.round(box.height),size.height);
     assert(await publicPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     if(process.env.VW_SCREENSHOTS)await publicPage.screenshot({path:path.join(process.env.VW_SCREENSHOTS,effect+'-'+size.width+'.png')});
    }
    await publicPage.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await layer.evaluate(el=>getComputedStyle(el).display),'none');
    await publicPage.emulateMedia({reducedMotion:'no-preference'});
    assert.notEqual(await layer.evaluate(el=>getComputedStyle(el).display),'none');
   }
   assert.equal(await admin.locator('body').getAttribute('data-season-theme'),null);
   assert.equal(await admin.locator('body > .season-motion').count(),0);
  }
  assert.equal(await admin.evaluate(()=>JSON.stringify(window.__mock.db.packages)),beforePackages);
  assert.equal(await admin.evaluate(()=>window.__mock.db.site_copy.filter(r=>r.key==='season_custom').length),1);
  await admin.reload();await admin.locator('#studio').waitFor({state:'visible'});await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=seasons]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Crescent'));
  await admin.locator('#editCustomTheme').click();assert.equal(await admin.locator('#customThemeForm [name=effect]').inputValue(),'crescent-stars');await admin.locator('#cancelCustomTheme').click();
  await admin.locator('[data-theme=default]').click();await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='default');assert.equal(await publicPage.locator('body > .season-motion').count(),0);
  await admin.evaluate(()=>{window.__mock.db.site_copy.find(r=>r.key==='season_theme').value='custom';const row=window.__mock.db.site_copy.find(r=>r.key==='season_custom');row.value=JSON.stringify({...JSON.parse(row.value),effect:'<script>'});localStorage.setItem('vw.season.changed',Date.now().toString())});
  await publicPage.evaluate(()=>window.dispatchEvent(new Event('focus')));await publicPage.waitForTimeout(250);assert.equal(await publicPage.locator('body').getAttribute('data-season-theme'),'default');
  assert.equal(await publicPage.locator('body > .season-motion').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS festival effects: ten options, each saved and activated through Studio, same actual mini preview, mobile and desktop bounds, reduced motion, one accessible-hidden background layer, no admin chrome/offer changes, reload reuse, safe invalid fallback.');
 }finally{await publicPage?.unrouteAll({behavior:'ignoreErrors'});await admin?.unrouteAll({behavior:'ignoreErrors'});await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
