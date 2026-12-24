'use strict';
// Isolated themes test. Reuses Studio's synthetic auth/DB adapter, with a
// fixture-only shared setting to simulate a database surviving page reload.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const source=fs.readFileSync(path.join(__dirname,'admin-studio.browser.cjs'),'utf8');
const original=source.match(/const mock=String\.raw`([\s\S]*?)`;\n\(async/)[1];
const mock=original.replace(' db.reel_comments='," for(const [key,value] of Object.entries(JSON.parse(localStorage.getItem('mock-server-presets')||'{}')))db.site_copy.push({key,value});\n db.reel_comments=")
 .replace("if(this.action==='upsert'){for(const entry of this.value){", "if(this.action==='upsert'){if(window.__mock.failSeason&&this.value.some(e=>e.key==='season_theme'))return {data:null,error:{message:'Synthetic theme save denied'}};for(const entry of this.value){if(entry.key.startsWith('season_')){const saved=JSON.parse(localStorage.getItem('mock-server-presets')||'{}');saved[entry.key]=entry.value;localStorage.setItem('mock-server-presets',JSON.stringify(saved))}");
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser,ctx,admin,publicPage,publicReads=0;
 const errors=[];
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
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
  assert.equal(await admin.locator('.theme-card').count(),4);
  assert.equal(await admin.locator('[data-theme-card=default] .theme-apply').getAttribute('aria-pressed'),'true');
  for(const width of [320,390,1024,1280]){
   await admin.setViewportSize({width,height:844});const grid=await admin.locator('.theme-catalog').boundingBox();assert(grid.x>=0&&grid.x+grid.width<=width+1);
   const nav=await admin.locator('#studio nav button').evaluateAll(buttons=>buttons.map(b=>b.getBoundingClientRect().toJSON()));assert(nav.every(r=>r.left>=0&&r.right<=width+1));
   if(process.env.VW_SCREENSHOTS&&[390,1280].includes(width)){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await admin.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'seasons-admin-'+width+'.png')})}
  }
  await admin.setViewportSize({width:390,height:844});const readsBefore=publicReads;
  await admin.locator('[data-theme=christmas]').click();
  await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Christmas is active'));
  const christmasWrite=await admin.evaluate(()=>window.__mock.log.filter(l=>l[0]==='upsert').at(-1));assert.equal(christmasWrite[2][0].value,'christmas');assert.equal(JSON.parse(christmasWrite[2][1].value).id,'christmas');
  assert.equal(await admin.evaluate(()=>JSON.stringify(window.__mock.db.packages)),beforePackages);
  assert.equal(await admin.locator('body').evaluate(e=>getComputedStyle(e).color),originalAdminColor);assert.equal(await admin.locator('body').getAttribute('data-season-theme'),null);
  // Same-origin public tab refreshes through the cross-tab change signal, not
  // a locally trusted theme preference. Fresh visits also read server state.
  await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='christmas',{},{timeout:6000});
  assert(publicReads>readsBefore);assert.equal(await publicPage.locator('.season-banner-label').textContent(),'Merry Christmas');
  assert.equal(await publicPage.locator('body').evaluate(e=>getComputedStyle(e).getPropertyValue('--accent').trim()),'#ffe0a3');
  if(process.env.VW_SCREENSHOTS)await publicPage.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'christmas-phone.png')});
  await publicPage.setViewportSize({width:1280,height:844});if(process.env.VW_SCREENSHOTS)await publicPage.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'christmas-desktop.png')});
  assert.equal(await publicPage.locator('.season-motion').count(),1);
  assert.equal(await publicPage.locator('.season-flake').count(),30);
  assert.equal(await publicPage.locator('.season-motion').evaluate(e=>getComputedStyle(e).display),'none');
  await publicPage.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await publicPage.locator('.season-motion').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
  assert.equal(await publicPage.locator('.season-flake').first().evaluate(e=>getComputedStyle(e).animationName),'season-snow');
  const originalFlake=await publicPage.locator('.season-flake').first().evaluateHandle(e=>e);
  await publicPage.waitForTimeout(100);
  assert(await originalFlake.evaluate(e=>e.isConnected));
  if(process.env.VW_SCREENSHOTS)await publicPage.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'snow-desktop.png')});
  await publicPage.setViewportSize({width:390,height:844});
  if(process.env.VW_SCREENSHOTS)await publicPage.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'snow-phone.png')});
  await publicPage.emulateMedia({reducedMotion:'reduce'});
  await admin.getByRole('button',{name:'Packages',exact:true}).click();
  await admin.locator('#packageList article').first().getByRole('button',{name:'Edit',exact:true}).click();
  assert.match(await admin.locator('#seasonStatus').textContent(),/Regular package/);
  assert.match(await admin.locator('#websiteThemeStatus').textContent(),/Christmas is active/);
  await admin.locator('#closePackageEditor').click();
  await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=seasons]').click();
  await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Christmas is active'));
  await admin.locator('[data-theme=new-year]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('New Year is active'));
  await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='new-year',{},{timeout:6000});
  assert.equal(await publicPage.locator('.season-banner-label').textContent(),'Happy New Year');
  assert.equal(await publicPage.locator('.season-year').count(),1);assert.equal(await publicPage.locator('.season-year').textContent(),'2027');assert.equal(await publicPage.locator('.season-year').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
  assert.equal(await publicPage.locator('.season-banner-motif').first().evaluate(e=>getComputedStyle(e).animationName),'none');
  await publicPage.setViewportSize({width:390,height:844});if(process.env.VW_SCREENSHOTS)await publicPage.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'newyear-phone.png')});
  for(const name of ['gallery.html','places.html','packages.html','contact.html','reels.html']){
   await publicPage.goto(origin+'/'+name);await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='new-year');
   assert.equal(await publicPage.locator('.season-banner-label').textContent(),'Happy New Year');
  assert.equal(await publicPage.locator('.season-year').count(),1);assert.equal(await publicPage.locator('.season-year').textContent(),'2027');assert.equal(await publicPage.locator('.season-year').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
   if(name==='reels.html')assert(await publicPage.locator('.season-banner').isHidden());
   else assert(await publicPage.locator('.season-banner').isVisible());
  }
  assert.equal(await publicPage.locator('.season-firework').count(),4);
  assert.equal(await publicPage.locator('.season-motion').count(),1);
  assert.equal(await publicPage.locator('.season-flake').count(),0);
  await publicPage.goto(origin+'/index.html');await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='new-year');
  await publicPage.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await publicPage.locator('.season-burst').first().evaluate(e=>getComputedStyle(e).animationName),'season-burst');
  if(process.env.VW_SCREENSHOTS)await publicPage.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'fireworks-phone.png')});
  await publicPage.emulateMedia({reducedMotion:'reduce'});
  await admin.reload();await admin.locator('#studio').waitFor({state:'visible'});
  await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=seasons]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('New Year is active'));
  await admin.evaluate(()=>{window.__mock.failSeason=true});await admin.locator('[data-theme=default]').click();
  await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Could not verify'));
  assert.equal(await admin.evaluate(()=>window.__mock.db.site_copy.find(r=>r.key==='season_theme').value),'new-year');
  await admin.evaluate(()=>{window.__mock.failSeason=false});await admin.locator('#retrySeason').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('New Year is active'));
  await admin.locator('[data-theme=default]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Default is active'));
  await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='default',{},{timeout:6000});assert.equal(await publicPage.locator('.season-banner').count(),0);
  assert.equal(await publicPage.locator('.season-motion').count(),0);assert.equal(await publicPage.locator('.season-year').count(),0);
  await admin.locator('#editCustomTheme').click();await admin.locator('#customThemeForm').waitFor({state:'visible'});
  await admin.locator('#customThemeForm [name=name]').fill('Onam celebration');
  await admin.locator('#customThemeForm [name=background]').fill('#ffffff');assert(await admin.locator('#saveCustomTheme').isEnabled());assert.match(await admin.locator('#customThemeValidation').textContent(),/automatically toned/);assert.notEqual(await admin.locator('#customDraftPreview').evaluate(e=>e.style.getPropertyValue('--preview-custom-bg')),'#ffffff');
  await admin.locator('#customThemeForm [name=background]').fill('#142f29');
  await admin.locator('#customThemeForm [name=greeting]').fill('Happy Onam <script>');
  await admin.locator('#customThemeForm [name=effect]').selectOption('fireworks');
  assert(await admin.locator('#saveCustomTheme').isEnabled());await admin.locator('#saveCustomTheme').click();
  await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Onam celebration is active'));
  await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='custom',{},{timeout:6000});
  assert.equal(await publicPage.locator('.season-banner-label').textContent(),'Happy Onam <script>');
  assert.equal(await publicPage.locator('.season-firework').count(),4);
  assert.equal(await publicPage.locator('body').evaluate(e=>getComputedStyle(e).getPropertyValue('--custom-background').trim()),'#142f29');
  assert.equal(await admin.locator('body').getAttribute('data-season-theme'),null);
  if(process.env.VW_SCREENSHOTS)await admin.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'custom-saved.png')});
  await admin.locator('[data-theme=default]').click();await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='default');
  assert.equal(await publicPage.locator('.season-motion').count(),0);assert.equal(await publicPage.locator('.season-year').count(),0);
  assert.equal(await publicPage.locator('body').evaluate(e=>e.style.getPropertyValue('--custom-background')),'');
  await admin.reload();await admin.locator('#studio').waitFor({state:'visible'});await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=seasons]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('Default is active'));
  assert.equal(await admin.locator('#customThemeTitle').textContent(),'Onam celebration');
  await admin.locator('[data-theme=custom]').click();await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='custom');
  assert.equal(await publicPage.locator('.season-banner-label').textContent(),'Happy Onam <script>');
  await admin.locator('[data-theme=default]').click();await publicPage.waitForFunction(()=>document.body.dataset.seasonTheme==='default');
  await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=content]').click();await admin.locator('#copyForm').waitFor({state:'visible'});
  assert.equal(await admin.locator('[data-copy-key=season_theme]').count(),0);assert.equal(await admin.locator('[data-copy-key=season_christmas_greeting]').count(),1);assert.equal(await admin.locator('[data-copy-key=season_new_year_greeting]').count(),1);
  // Malformed stored value cannot inject a CSS class or a URL.
  await admin.evaluate(()=>{window.__mock.db.site_copy.find(r=>r.key==='season_theme').value='<script>bad</script>';localStorage.setItem('vw.season.changed',Date.now().toString())});
  await publicPage.evaluate(()=>window.dispatchEvent(new Event('focus')));await publicPage.waitForTimeout(150);
  assert.equal(await publicPage.locator('body').getAttribute('data-season-theme'),'default');assert.equal(await publicPage.locator('.season-banner').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS reusable Seasons UI: authenticated admin catalog, default/Christmas/New Year manual switch, one editor-policy setting only, same-browser live public refresh, reload persistence, all public pages, responsive bounds, reduced motion, failed save & invalid value safe, no package changes; falling snow, fireworks, reduced-motion/Default removal, custom creator contrast, safe greeting, save, reload and reuse.');
 }finally{await publicPage?.unrouteAll({behavior:'ignoreErrors'});await admin?.unrouteAll({behavior:'ignoreErrors'});await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
