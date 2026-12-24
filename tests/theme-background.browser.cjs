'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const source=fs.readFileSync(path.join(__dirname,'admin-studio.browser.cjs'),'utf8');
const original=source.match(/const mock=String\.raw`([\s\S]*?)`;\n\(async/)[1];
const mock=original.replace("if(this.action==='upsert'){for(const entry of this.value){","if(this.action==='upsert'){if(window.__mock.failSeason&&this.value.some(e=>e.key==='season_theme'))return {data:null,error:{message:'Synthetic theme save denied'}};for(const entry of this.value){");
(async()=>{
 let browser,ctx;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
  let admin;const errors=[],requestedImages=[];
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
   assert.equal(req.method(),'GET');
   if(u.pathname.startsWith('/rest/v1/')){
    const table=u.pathname.split('/').pop(),rows=admin?await admin.evaluate(table=>window.__mock?.db[table]||[],table):[];
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(rows)});
   }
   if(u.pathname.startsWith('/storage/v1/object/public/films/'))requestedImages.push(u.pathname.split('/').pop());
   return route.fulfill({status:200,headers,contentType:'image/webp',body:fs.readFileSync(root+'/assets/wedding.webp')});
  });
  admin=await ctx.newPage();admin.on('pageerror',e=>errors.push(e.message));
  await admin.goto(origin+'/admin/index.html');await admin.locator('#login').waitFor({state:'visible'});await admin.locator('#access [name=email]').fill('test@example.invalid');await admin.locator('#access [name=password]').fill('synthetic-password');await admin.locator('#access button.cta').click();await admin.locator('#studio').waitFor({state:'visible'});
  const pub=await ctx.newPage();pub.on('pageerror',e=>errors.push(e.message));await pub.goto(origin+'/index.html');await pub.waitForFunction(()=>document.body.dataset.seasonTheme==='default');
  await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=seasons]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Default is active'));
  const edit=()=>admin.locator('#editCustomTheme').click(),save=()=>admin.locator('#saveCustomTheme').click(),status=admin.locator('#themeBackgroundStatus'),file=admin.locator('#themeBackgroundFile');
  const preset=()=>admin.evaluate(()=>JSON.parse(window.__mock.db.site_copy.find(row=>row.key==='season_preset_custom')?.value||'null'));
  const uploads=()=>admin.evaluate(()=>window.__mock.log.filter(row=>row[0]==='upload'));
  const choose=async name=>{await file.setInputFiles(path.join(root,'assets',name));await admin.waitForFunction(()=>document.querySelector('#themeBackgroundStatus').textContent.includes('Ready to save'))};
  const saved=()=>admin.waitForFunction(()=>document.querySelector('#customThemeForm').hidden&&document.querySelector('#websiteThemeStatus').textContent.includes('is active'));
  await edit();await admin.locator('#customThemeForm [name=name]').fill('Backdrop test');await admin.locator('#customThemeForm [name=greeting]').fill('Happy festival');
  await admin.locator('#customThemeForm [name=effect]').selectOption('snow');
  await choose('wedding.webp');assert.equal((await uploads()).length,0);
  assert.match(await admin.locator('#customDraftPreview .theme-preview-background img').getAttribute('src'),/^blob:/);
  await admin.locator('#themeOverlay').fill('85');assert.equal(await admin.locator('#themeOverlayValue').innerText(),'85%');
  await save();await saved();const first=await preset();assert.match(first.backgroundImage,/^[a-f0-9-]{36}\.jpg$/);assert.equal(first.backgroundOverlay,85);assert.equal(first.effect,'snow');assert.equal(first.greeting,'Happy festival');
  let log=await uploads();assert.equal(log.length,1);assert.equal(log[0][1],first.backgroundImage);assert.equal(log[0][2],'image/jpeg');assert(log[0][3]>0&&log[0][3]<=400000);
  await pub.waitForFunction(()=>document.body.dataset.seasonTheme==='custom'&&document.querySelector('.custom-theme-backdrop.ready'),{},{timeout:6000});
  const background=pub.locator('.custom-theme-backdrop');
  assert.equal(await background.evaluate(e=>e.style.getPropertyValue('--custom-image-overlay')),'0.85');
  assert.equal(await background.evaluate(e=>getComputedStyle(e).pointerEvents),'none');assert.equal(await background.evaluate(e=>getComputedStyle(e).zIndex),'-2');
  assert.match(await background.locator('img').getAttribute('src'),new RegExp(first.backgroundImage+'$'));
  assert.equal(await pub.locator('.season-banner-label').innerText(),'Happy festival');assert.equal(await pub.locator('.season-motion').evaluate(e=>getComputedStyle(e).display),'none');
  for(const width of [320,390,1280]){await admin.setViewportSize({width,height:844});await pub.setViewportSize({width,height:844});assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(await pub.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  await admin.setViewportSize({width:390,height:844});
  // Cancel a new selection before save: no upload and old path persists.
  await edit();await choose('haldi.webp');await admin.locator('#cancelCustomTheme').click();assert.equal((await uploads()).length,1);assert.equal((await preset()).backgroundImage,first.backgroundImage);
  await edit();await file.setInputFiles({name:'malformed.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not an image')});await admin.waitForFunction(()=>document.querySelector('#themeBackgroundStatus').classList.contains('error'));assert(await admin.locator('#saveCustomTheme').isDisabled());
  await admin.locator('#keepThemeBackground').click();assert(await admin.locator('#saveCustomTheme').isEnabled());await admin.locator('#themeOverlay').fill('75');await save();await saved();
  assert.equal((await uploads()).length,1);assert.equal((await preset()).backgroundImage,first.backgroundImage);
  // Replacement upload fails: old persisted preset and object stay untouched.
  await edit();await choose('haldi.webp');await admin.evaluate(()=>window.__mock.failUploadOnce=true);await save();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Could not verify'));assert.equal((await preset()).backgroundImage,first.backgroundImage);assert.equal((await uploads()).length,1);
  await admin.locator('#retrySeason').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Backdrop test is active'));
  // Upload succeeds, preset write fails: old data remains and retry reuses
  // verified object rather than uploading a second replacement.
  await admin.evaluate(()=>window.__mock.failSeason=true);await save();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Could not verify'));assert.equal((await preset()).backgroundImage,first.backgroundImage);assert.equal((await uploads()).length,2);
  await admin.evaluate(()=>window.__mock.failSeason=false);await admin.locator('#retrySeason').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Backdrop test is active'));await save();await saved();
  const replacement=await preset();assert.notEqual(replacement.backgroundImage,first.backgroundImage);assert.equal((await uploads()).length,2);
  assert(await admin.evaluate(path=>Object.hasOwn(window.__mock.media,path),first.backgroundImage));
  await pub.waitForFunction(path=>document.querySelector('.custom-theme-backdrop img')?.src.endsWith(path),replacement.backgroundImage,{timeout:6000});
  // Remove only from preset; no speculative storage deletion and effects/colors untouched.
  await edit();await admin.locator('#removeThemeBackground').click();assert.equal(await admin.locator('#customDraftPreview .theme-preview-background').count(),0);await save();await saved();
  assert.equal((await preset()).backgroundImage,'');assert.equal((await preset()).effect,'snow');assert.equal((await preset()).backgroundOverlay,75);assert.equal((await uploads()).length,2);
  assert(await admin.evaluate(path=>Object.hasOwn(window.__mock.media,path),replacement.backgroundImage));await pub.waitForFunction(()=>!document.querySelector('.custom-theme-backdrop'));
  // Remote/path injection fails validation; older presets default to no image.
  const validation=await admin.evaluate(()=>{const v=window.vwCustomTheme.initial;return {bad:window.vwCustomTheme.validate({...v,backgroundImage:'https://attacker.invalid/a.jpg'}),badPath:window.vwCustomTheme.validate({...v,backgroundImage:'../x.jpg'}),badOverlay:window.vwCustomTheme.validate({...v,backgroundOverlay:0}),legacy:window.vwCustomTheme.validate({name:v.name,background:v.background,background2:v.background2,accent:v.accent,button:v.button,greeting:v.greeting,effect:v.effect})}});
  assert.equal(validation.bad,null);assert.equal(validation.badPath,null);assert.equal(validation.badOverlay,null);assert.equal(validation.legacy.backgroundImage,'');assert.equal(validation.legacy.backgroundOverlay,78);
  assert(requestedImages.includes(first.backgroundImage));assert(requestedImages.includes(replacement.backgroundImage));
  assert.deepEqual(errors,[]);console.log('PASS custom theme image: local JPEG preparation, upload only on save, verified preset & public layer, overlay, responsive bounds, cancellation, bad image, unchanged image, failed upload/save and retry, replacement and removal, legacy and injection safety.');
 }finally{await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
