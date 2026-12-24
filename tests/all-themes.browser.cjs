'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const source=fs.readFileSync(path.join(__dirname,'admin-studio.browser.cjs'),'utf8');
const original=source.match(/const mock=String\.raw`([\s\S]*?)`;\n\(async/)[1];
const legacy={name:'My theme',background:'#251738',background2:'#110d24',accent:'#efc4ff',button:'#663780',greeting:'Legacy hello',effect:'none'};
const mock=original.replace(' db.reel_comments='," const presetRows=JSON.parse(localStorage.getItem('mock-all-theme-rows')||'null')||"+JSON.stringify([{key:'season_theme',value:'christmas'},{key:'season_custom',value:JSON.stringify(legacy)}])+";db.site_copy.push(...presetRows);\n db.reel_comments=")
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
  const pub=await ctx.newPage();pub.on('pageerror',e=>errors.push(e.message));await pub.goto(origin+'/index.html');await pub.waitForFunction(()=>document.body.dataset.seasonTheme==='christmas');
  const seasons=async()=>{await admin.locator('#accountToggle').click();await admin.locator('[data-settings-view=seasons]').click();await admin.waitForFunction(()=>document.querySelector('#websiteThemeStatus').textContent.includes('is active'))};
  await seasons();
  assert.equal(await admin.locator('#customThemeTitle').innerText(),'My theme');
  assert.equal(await admin.locator('[data-theme=christmas]').innerText(),'Active theme');
  assert.equal(await pub.locator('body').getAttribute('data-video-backdrop'),'off');
  const rows=()=>admin.evaluate(()=>window.__mock.db.site_copy),get=async key=>(await rows()).find(r=>r.key===key)?.value;
  const edit=id=>admin.locator('[data-theme-edit="'+id+'"]').click();
  const save=()=>admin.locator('#saveThemeDraft').click(),applySave=()=>admin.locator('#saveCustomTheme').click();
  const closed=()=>admin.waitForFunction(()=>document.querySelector('#customThemeForm').hidden&&!document.querySelector('#newCustomTheme').disabled);
  const apply=async(id)=>{await admin.locator('[data-theme="'+id+'"]').click();await pub.waitForFunction(id=>document.body.dataset.seasonPreset===id,id,{timeout:6000});};
  await edit('christmas');assert.equal(await admin.locator('#customThemeForm [name=name]').inputValue(),'Christmas');
  await admin.locator('#customThemeForm [name=greeting]').fill('Festive edit');
  await admin.locator('#customThemeForm [name=effect]').selectOption('confetti');await admin.locator('#themeVideoBackdrop').check();
  await save();await closed();assert.equal(await get('season_active'),undefined);assert.equal(await get('season_theme'),'christmas');
  assert.equal(JSON.parse(await get('season_preset_christmas')).videoBackdrop,true);
  assert.equal(await admin.locator('[data-theme=christmas]').innerText(),'Apply saved changes');
  await pub.evaluate(()=>window.dispatchEvent(new Event('focus')));await pub.waitForTimeout(100);assert.equal(await pub.locator('.season-banner-label').innerText(),'Merry Christmas');
  await apply('christmas');await pub.waitForFunction(()=>document.body.dataset.videoBackdrop==='on');assert.equal(await pub.locator('.season-banner-label').innerText(),'Festive edit');
  assert.equal(JSON.parse(await get('season_active')).id,'christmas');assert.equal(await pub.locator('body').getAttribute('data-season-customized'),'true');
  await edit('christmas');await admin.locator('#resetThemeDraft').click();await save();await closed();
  assert.equal(JSON.parse(await get('season_active')).config.greeting,'Festive edit');assert.equal(await pub.locator('body').getAttribute('data-video-backdrop'),'on');
  await apply('christmas');await pub.waitForFunction(()=>document.body.dataset.seasonCustomized==='false');assert.equal(await pub.locator('body').getAttribute('data-video-backdrop'),'off');assert.equal(await pub.locator('.season-banner-label').innerText(),'Merry Christmas');
  await edit('default');await admin.locator('#customThemeForm [name=greeting]').fill('Default custom greeting');await admin.locator('#themeVideoBackdrop').check();await applySave();await closed();await pub.waitForFunction(()=>document.body.dataset.seasonPreset==='default');assert.equal(await pub.locator('.season-banner-label').innerText(),'Default custom greeting');
  await edit('new-year');await admin.locator('#customThemeForm [name=effect]').selectOption('sparkles');await admin.locator('#customThemeForm [name=greeting]').fill('Fresh year');await save();await closed();assert(await get('season_preset_new_year'));assert.equal(JSON.parse(await get('season_active')).id,'default');
  await apply('new-year');assert.equal(await pub.locator('.season-year').innerText(),'2027');assert.equal(await pub.locator('.season-banner-label').innerText(),'Fresh year');assert.equal(await pub.locator('body').getAttribute('data-video-backdrop'),'off');
  const oldLegacy=await get('season_custom');
  await admin.locator('#newCustomTheme').click();await admin.locator('#customThemeForm [name=name]').fill('Onam');await admin.locator('#customThemeForm [name=greeting]').fill('Onam hello');await admin.locator('#themeVideoBackdrop').check();await save();await closed();
  await admin.locator('#newCustomTheme').click();await admin.locator('#customThemeForm [name=name]').fill('Eid');await admin.locator('#customThemeForm [name=greeting]').fill('Eid hello');await save();await closed();
  const all=(await rows()).filter(r=>r.key.startsWith('season_preset_custom_'));assert.equal(all.length,2);assert(all.every(r=>/^[a-z][a-z0-9_]{1,59}$/.test(r.key)&&r.value.length<=1000));
  const onam=all.find(r=>JSON.parse(r.value).name==='Onam').key.slice(14),eid=all.find(r=>JSON.parse(r.value).name==='Eid').key.slice(14);
  assert.notEqual(onam,eid);assert.equal(await get('season_custom'),oldLegacy);
  await apply(onam);assert.equal(await get('season_theme'),'custom');assert.equal(await pub.locator('.season-banner-label').innerText(),'Onam hello');assert.equal(await pub.locator('body').getAttribute('data-video-backdrop'),'on');
  await edit(onam);await admin.locator('#customThemeForm [name=greeting]').fill('Onam revision');await save();await closed();assert.equal(await pub.locator('.season-banner-label').innerText(),'Onam hello');await apply(onam);await pub.waitForFunction(()=>document.querySelector('.season-banner-label').textContent==='Onam revision');
  await apply(eid);assert.equal(await pub.locator('.season-banner-label').innerText(),'Eid hello');assert.equal(await pub.locator('body').getAttribute('data-video-backdrop'),'off');
  await admin.reload();await admin.locator('#studio').waitFor({state:'visible'});await seasons();assert.equal(await admin.locator('[data-theme-card="'+onam+'"] h2').innerText(),'Onam');assert.equal(await admin.locator('[data-theme-card="'+eid+'"] h2').innerText(),'Eid');assert.equal(await admin.locator('[data-theme="'+eid+'"]').innerText(),'Active theme');
  await apply('custom');assert.equal(await pub.locator('.season-banner-label').innerText(),'Legacy hello');
  await admin.evaluate(()=>{window.__mock.db.site_copy.find(r=>r.key==='season_active').value=JSON.stringify({id:'new-year',config:window.vwCustomTheme.builtin('new-year')});localStorage.setItem('vw.season.changed',Date.now().toString())});await pub.evaluate(()=>window.dispatchEvent(new Event('focus')));await pub.waitForFunction(()=>document.body.dataset.seasonPreset==='custom');assert.equal(await pub.locator('.season-banner-label').innerText(),'Legacy hello');
  // The manager never renders or adds unlimited custom-preset rows.
  await admin.evaluate(()=>{for(let i=0;i<15;i++){const id='custom_'+i.toString(16).padStart(32,'0');window.__mock.db.site_copy.push({key:window.vwCustomTheme.presetKey(id),value:JSON.stringify({...window.vwCustomTheme.initial,name:'Fixture '+i})})}window.__mock.db.site_copy.push({key:'season_preset_custom_bad',value:JSON.stringify(window.vwCustomTheme.initial)})});
  await admin.getByRole('button',{name:'Packages',exact:true}).click();await seasons();
  assert(await admin.locator('#newCustomTheme').isDisabled());assert.equal(await admin.locator('.theme-card').count(),15);assert.equal(await admin.locator('[data-theme-card=custom_bad]').count(),0);
  for(const width of [320,390,1280]){await admin.setViewportSize({width,height:844});assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  assert.deepEqual(errors,[]);console.log('PASS theme manager: legacy active Christmas and custom preservation, Save-only vs active snapshot, edit/reset Default Christmas New Year, watermark, blur state, multiple independent custom slots, safe keys, bounded preset count, reload, reuse and invalid active fallback.');
 }finally{await ctx?.unrouteAll({behavior:'ignoreErrors'});await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
