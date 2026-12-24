'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const source=fs.readFileSync(path.join(__dirname,'admin-studio.browser.cjs'),'utf8');
const original=source.match(/const mock=String\.raw`([\s\S]*?)`;\n\(async/)[1];
const legacy={name:'My theme',background:'#251738',background2:'#110d24',accent:'#efc4ff',button:'#663780',greeting:'Legacy hello',effect:'none',videoBackdrop:true};
const mock=original.replace(' db.reel_comments='," const presetRows=JSON.parse(localStorage.getItem('mock-all-theme-rows')||'null')||"+JSON.stringify([{key:'season_theme',value:'custom'},{key:'season_custom',value:JSON.stringify(legacy)}])+";db.site_copy.push(...presetRows);\n db.reel_comments=")
 .replace("if(this.action==='upsert'){for(const entry of this.value){","if(this.action==='upsert'){for(const e of this.value)if(!/^[a-z][a-z0-9_]{1,59}$/.test(e.key)||typeof e.value!=='string'||e.value.length>1000)return {data:null,error:{message:'SQL key/value check'}};if(window.__mock.failSeason&&this.value.some(e=>e.key==='season_theme'))return {data:null,error:{message:'Synthetic theme save denied'}};for(const entry of this.value){if(entry.key.startsWith('season_')){const rows=JSON.parse(localStorage.getItem('mock-all-theme-rows')||'null')||presetRows;const old=rows.find(r=>r.key===entry.key);if(old)old.value=entry.value;else rows.push(entry);localStorage.setItem('mock-all-theme-rows',JSON.stringify(rows))}");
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
  const pub=await ctx.newPage();pub.on('pageerror',e=>errors.push(e.message));await pub.goto(origin+'/index.html');await pub.waitForFunction(()=>document.body.dataset.seasonTheme==='custom');
  const vars=()=>pub.locator('body').evaluate(e=>({enabled:e.dataset.videoBackdrop,opacity:e.style.getPropertyValue('--video-backdrop-opacity'),brightness:e.style.getPropertyValue('--video-backdrop-brightness'),blur:e.style.getPropertyValue('--video-backdrop-blur')}));
  assert.deepEqual(await vars(),{enabled:'on',opacity:'0.2',brightness:'0.63',blur:'22px'});
  const seasons=async()=>{await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=seasons]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('is active'))};
  await seasons();
  const rows=()=>admin.evaluate(()=>window.__mock.db.site_copy),get=async key=>(await rows()).find(r=>r.key===key)?.value;
  const edit=id=>admin.locator('[data-theme-edit="'+id+'"]').click();
  const save=()=>admin.locator('#saveThemeDraft').click(),applySave=()=>admin.locator('#saveCustomTheme').click();
  const closed=()=>admin.waitForFunction(()=>document.querySelector('#customThemeForm').hidden&&!document.querySelector('#newCustomTheme').disabled);
  const apply=async(id)=>{await admin.locator('[data-theme="'+id+'"]').click();await pub.waitForFunction(id=>document.body.dataset.seasonPreset===id,id,{timeout:6000});};
  const opacity=admin.locator('#themeVideoOpacity'),darkness=admin.locator('#themeVideoDarkness'),blur=admin.locator('#themeVideoBlur'),toggle=admin.locator('#themeVideoBackdrop');
  const sample=admin.locator('#customDraftPreview .theme-preview-video-sample');
  const values=()=>Promise.all([opacity.inputValue(),darkness.inputValue(),blur.inputValue()]);
  await edit('custom');assert.deepEqual(await values(),['20','37','22']);assert(await toggle.isChecked());
  assert.deepEqual(await sample.evaluate(e=>({opacity:getComputedStyle(e).opacity,filter:getComputedStyle(e).filter})),{opacity:'0.2',filter:'blur(22px) brightness(0.63) saturate(0.82)'});
  await opacity.fill('35');await darkness.fill('72');await blur.fill('5');
  assert.equal(await admin.locator('#themeVideoOpacityValue').innerText(),'35%');assert.equal(await admin.locator('#themeVideoDarknessValue').innerText(),'72%');assert.equal(await admin.locator('#themeVideoBlurValue').innerText(),'5 px');
  assert.deepEqual(await sample.evaluate(e=>({opacity:getComputedStyle(e).opacity,filter:getComputedStyle(e).filter})),{opacity:'0.35',filter:'blur(5px) brightness(0.28) saturate(0.82)'});
  assert.equal(await admin.locator('#customDraftPreview video').count(),0);assert.equal(await admin.locator('#customDraftPreview .theme-preview-video-sample img').count(),0);
  await save();await closed();assert.equal(JSON.parse(await get('season_preset_custom')).videoOpacity,35);assert.equal(JSON.parse(await get('season_preset_custom')).videoDarkness,72);assert.equal(JSON.parse(await get('season_preset_custom')).videoBlur,5);assert.equal(await get('season_active'),undefined);
  await pub.evaluate(()=>window.dispatchEvent(new Event('focus')));await pub.waitForTimeout(100);assert.deepEqual(await vars(),{enabled:'on',opacity:'0.2',brightness:'0.63',blur:'22px'});
  await apply('custom');await pub.waitForFunction(()=>document.body.style.getPropertyValue('--video-backdrop-opacity')==='0.35');
  assert.deepEqual(await vars(),{enabled:'on',opacity:'0.35',brightness:'0.28',blur:'5px'});
  // Off hides the sample and disables ranges but preserves the saved values.
  await edit('custom');await toggle.uncheck();assert(await opacity.isDisabled());assert(await darkness.isDisabled());assert(await blur.isDisabled());assert.equal(await sample.count(),0);assert.deepEqual(await values(),['35','72','5']);
  await applySave();await closed();await pub.waitForFunction(()=>document.body.dataset.videoBackdrop==='off');assert.deepEqual(await vars(),{enabled:'off',opacity:'',brightness:'',blur:''});
  const off=JSON.parse(await get('season_active')).config;assert.equal(off.videoBackdrop,false);assert.deepEqual([off.videoOpacity,off.videoDarkness,off.videoBlur],[35,72,5]);
  await edit('custom');assert(!await toggle.isChecked());assert.deepEqual(await values(),['35','72','5']);await toggle.check();assert(await opacity.isEnabled());assert.equal(await sample.count(),1);
  await opacity.fill('0');assert.equal(await sample.count(),0);await opacity.fill('40');await darkness.fill('20');await blur.fill('0');assert.equal(await sample.count(),1);
  assert.deepEqual(await sample.evaluate(e=>({opacity:getComputedStyle(e).opacity,filter:getComputedStyle(e).filter})),{opacity:'0.4',filter:'blur(0px) brightness(0.8) saturate(0.82)'});
  await applySave();await closed();await pub.waitForFunction(()=>document.body.style.getPropertyValue('--video-backdrop-opacity')==='0.4');
  assert.deepEqual(await vars(),{enabled:'on',opacity:'0.4',brightness:'0.8',blur:'0px'});
  // Separate themes retain their own defaults and an actual reload persists both.
  await edit('christmas');assert.deepEqual(await values(),['20','37','22']);assert(!await toggle.isChecked());await toggle.check();await opacity.fill('12');await darkness.fill('80');await blur.fill('31');await save();await closed();
  assert.equal(JSON.parse(await get('season_active')).id,'custom');
  await apply('christmas');await pub.waitForFunction(()=>document.body.style.getPropertyValue('--video-backdrop-opacity')==='0.12');
  assert.deepEqual(await vars(),{enabled:'on',opacity:'0.12',brightness:'0.2',blur:'31px'});
  await admin.reload();await admin.locator('#studio').waitFor({state:'visible'});await seasons();await edit('christmas');assert.deepEqual(await values(),['12','80','31']);await admin.locator('#cancelCustomTheme').click();
  await edit('custom');assert.deepEqual(await values(),['40','20','0']);await admin.locator('#cancelCustomTheme').click();
  const settings=await admin.evaluate(()=>{const api=window.vwCustomTheme;return {clamped:api.videoSettings({videoOpacity:999,videoDarkness:-4,videoBlur:999}),bad:api.videoSettings({videoOpacity:'url(evil)',videoDarkness:null,videoBlur:'none'}),base:api.videoSettings({}),safe:api.validate({...api.initial,videoOpacity:99,videoDarkness:99,videoBlur:-9})}});
  assert.deepEqual(settings.clamped,{videoOpacity:40,videoDarkness:20,videoBlur:40});assert.deepEqual(settings.bad,{videoOpacity:20,videoDarkness:37,videoBlur:22});assert.deepEqual(settings.base,{videoOpacity:20,videoDarkness:37,videoBlur:22});
  assert.deepEqual([settings.safe.videoOpacity,settings.safe.videoDarkness,settings.safe.videoBlur],[40,90,0]);
  for(const width of [320,390,1280]){await admin.setViewportSize({width,height:844});assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  assert.deepEqual(errors,[]);console.log('PASS background video opacity, darkness and blur: legacy defaults, live preview/no extra media, safe ranges, save-only vs Apply, off retains values, zero, independent presets and reload.');
 }finally{await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
