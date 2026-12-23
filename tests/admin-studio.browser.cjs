'use strict';
// Isolated browser smoke tests for the Studio. All database and file operations are mocked.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'');
 const file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
 res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
const mock=String.raw`
(()=>{
 const reel1={id:'4ee00000-0000-4000-8000-000000000001',title:'Red reel',section:'Wedding',movie:'5ee00000-0000-4000-8000-000000000001.mp4',youtube:null,cover:'6ee00000-0000-4000-8000-000000000001.jpg',package_id:0,sort_order:0,created_at:'2026-12-22T08:00:00Z'};
 const reel2={id:'4ee00000-0000-4000-8000-000000000002',title:'Blue reel',section:'Birthday',movie:null,youtube:'9bZkp7q19f0',cover:'6ee00000-0000-4000-8000-000000000002.jpg',package_id:1,sort_order:1,created_at:'2026-12-23T08:00:00Z'};
 const db={reels:[reel1,reel2],packages:Array.from({length:9},(_,id)=>({id,name:'Package '+(id+1),price:900+id,position:id,reel_id:id===0?reel1.id:null})),homepage:[{id:1,headline:'Your\nMoments,\nOur\nCreativity!',intro:'Make great films.',cta:'Explore gallery'}]};
 const log=[];window.__mock={db,log};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const ok=data=>({data:clone(data),error:null});
 class Q{
  constructor(table){this.table=table;this.filters=[];this.orders=[];this.action='select';this.one=false;}
  select(){return this} eq(k,v){this.filters.push(r=>r[k]===v);return this} is(k,v){return this.eq(k,v)}
  order(k,opt={}){this.orders.push({k,ascending:opt.ascending!==false});return this}
  single(){this.one=true;return this}
  update(v){this.action='update';this.value=clone(v);return this} insert(v){this.action='insert';this.value=clone(v);return this} delete(){this.action='delete';return this}
  then(resolve,reject){try{return Promise.resolve(this.go()).then(resolve,reject)}catch(e){return Promise.reject(e).then(resolve,reject)}}
  go(){let rows=db[this.table].filter(r=>this.filters.every(f=>f(r)));
   if(this.action==='insert'){const item={...this.value,id:crypto.randomUUID(),created_at:new Date().toISOString()};db[this.table].push(item);rows=[item];log.push(['insert',this.table,clone(item)])}
   if(this.action==='update'){for(const r of rows)Object.assign(r,this.value);log.push(['update',this.table,clone(this.value)])}
   if(this.action==='delete'){db[this.table]=db[this.table].filter(r=>!rows.includes(r));for(const r of rows)for(const p of db.packages)if(p.reel_id===r.id)p.reel_id=null;log.push(['delete',this.table,clone(rows)])}
   rows.sort((a,b)=>{for(const {k,ascending} of this.orders){const cmp=a[k]<b[k]?-1:a[k]>b[k]?1:0;if(cmp)return ascending?cmp:-cmp}return 0});
   if(this.one&&rows.length!==1)return {data:null,error:{code:'PGRST116',message:'No matching row'}};
   return ok(this.one?rows[0]:rows);
  }
 }
 window.studioClient=()=>({
  auth:{
   getSession:async()=>ok({session:localStorage.getItem('synthetic-auth')?{user:{id:'test'}}:null}),
   signInWithPassword:async()=>{localStorage.setItem('synthetic-auth','1');return ok({})},
   signOut:async()=>{localStorage.removeItem('synthetic-auth');return ok({})},
   signUp:async()=>ok({}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})
  },
  rpc:async(fn,args)=>{if(fn==='is_editor')return ok(localStorage.getItem('synthetic-auth')==='1'&&localStorage.getItem('synthetic-revoked')!=='1');const kind=fn.slice(6);if(!['packages','reels'].includes(kind))throw Error(fn);const key=kind==='packages'?'position':'sort_order';if(args.ids.length!==db[kind].length)throw Error('Incomplete order');args.ids.forEach((id,i)=>db[kind].find(r=>r.id===id)[key]=i);log.push(['rpc',fn,clone(args.ids)]);return ok(null)},
  from:table=>new Q(table),storage:{from:()=>({getPublicUrl:name=>({data:{publicUrl:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2260%22%3E%3Crect width=%2240%22 height=%2260%22 fill=%22%23cccccc%22/%3E%3C/svg%3E'}}),upload:async(name)=>{await new Promise(r=>setTimeout(r,180));if(window.__mock.failUploadOnce){window.__mock.failUploadOnce=false;return {data:null,error:{message:'Synthetic upload connection lost'}}}log.push(['upload',name]);return ok({path:name})},remove:async(names)=>{log.push(['remove',clone(names)]);return ok(names)}})}
 });
})();`;
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{const u=route.request().url();if(new URL(u).origin===origin&&new URL(u).pathname==='/admin/auth.js')return route.fulfill({contentType:'text/javascript',body:mock});if(u===origin+'/admin/compressor.js')return route.fulfill({contentType:'text/javascript',body:'window.compressReel=async()=>{throw new Error("unexpected compression in test")};'});if(!u.startsWith(origin+'/'))return route.abort();return route.continue()});
  await page.goto(origin+'/admin/index.html');await page.locator('#login').waitFor({state:'visible'});await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#access [name=password]').fill('synthetic-password');await page.locator('#access button.cta').click();await page.locator('#studio').waitFor({state:'visible'});
  assert.equal(await page.locator('#library article').count(),2);
  const section=page.locator('#upload [name=section]'),newSection=page.locator('#upload [name=new_section]');
  assert.equal(await section.inputValue(),'');assert(await newSection.isHidden());
  const names=await section.locator('option').allTextContents();assert(names.includes('Wedding'));assert(names.includes('Birthday'));assert(names.includes('Package 1'));assert(names.includes('＋ New Section…'));
  await section.selectOption('Wedding');
  const getDB=()=>page.evaluate(()=>window.__mock.db),getLog=()=>page.evaluate(()=>window.__mock.log);
  await page.locator('#reelSort').selectOption('newest');assert.match(await page.locator('#library article').first().innerText(),/Blue reel/);assert.equal(await page.locator('#library aside').count(),0);
  await page.locator('#packageFilter').selectOption('0');assert.equal(await page.locator('#library article').count(),1);assert.match(await page.locator('#library article').innerText(),/Red reel/);
  await page.locator('#search').fill('missing');assert.equal(await page.locator('#library article').count(),0);assert.match(await page.locator('#empty').innerText(),/No matching/);await page.locator('#search').fill('');await page.locator('#packageFilter').selectOption('');await page.locator('#reelSort').selectOption('manual');
  await page.getByRole('button',{name:'Move Red reel down'}).click();await page.waitForFunction(()=>document.querySelector('#library article b')?.textContent==='Blue reel');assert.deepEqual((await getDB()).reels.map(r=>r.sort_order),[1,0]);assert.equal(await section.inputValue(),'Wedding');
  await page.locator('#library article').filter({hasText:'Blue reel'}).getByRole('button',{name:'Edit',exact:true}).click();assert.match(await page.locator('#upload [name=youtube]').inputValue(),/^https:\/\/youtu\.be\//);assert.equal(await section.inputValue(),'Birthday');assert(await newSection.isHidden());await section.selectOption('Haldi');await page.locator('#upload [name=title]').fill('Renamed blue');await page.getByRole('button',{name:'Save changes'}).click();await page.waitForFunction(()=>document.querySelector('#library article b')?.textContent==='Renamed blue');assert.equal((await getDB()).reels[1].title,'Renamed blue');assert.equal((await getDB()).reels[1].section,'Haldi');assert.equal(await section.inputValue(),'');
  // A new uploaded MP4 with a new thumbnail, associated with package 2.
  await page.locator('#upload [name=title]').fill('New upload');await section.selectOption({label:'＋ New Section…'});assert(await newSection.isVisible());assert(await newSection.isEnabled());assert.equal(await newSection.evaluate(el=>el.checkValidity()),false);await newSection.fill('Corporate Edits');await section.selectOption('Events');assert(await newSection.isHidden());assert(await newSection.isDisabled());await section.selectOption({label:'＋ New Section…'});assert.equal(await newSection.inputValue(),'Corporate Edits');await page.locator('#upload [name=package_id]').selectOption('2');await page.locator('#upload [name=movie]').setInputFiles({name:'demo.mp4',mimeType:'video/mp4',buffer:Buffer.from('synthetic mp4 bytes')});await page.waitForFunction(()=>document.querySelector('#size').textContent.includes('Ready to preview'));await page.locator('#upload [name=cover]').setInputFiles({name:'thumb.jpg',mimeType:'image/jpeg',buffer:Buffer.from('synthetic image')});await page.evaluate(()=>{window.__mock.failUploadOnce=true});await page.locator('#upload [type=submit]').click();await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Uploading thumbnail…');assert(await page.locator('#publicationProgress').isVisible());assert.equal(await page.locator('#publicationBar').evaluate(el=>el.hasAttribute('value')),false);await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Publication not confirmed');assert.match(await page.locator('#publicationDetail').innerText(),/0 of 3 steps confirmed/);assert.equal((await getDB()).reels.length,2);assert.equal(await newSection.inputValue(),'Corporate Edits');
  await page.locator('#upload [type=submit]').click();await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Uploading video…');assert.match(await page.locator('#publicationDetail').innerText(),/1 of 3 steps confirmed/);await page.waitForFunction(()=>document.querySelectorAll('#library article').length===3);assert.equal(await page.locator('#publicationStatus').innerText(),'Reel published');assert.equal(await page.locator('#publicationBar').evaluate(el=>el.value),3);assert.equal(await page.locator('#publicationBar').evaluate(el=>el.max),3);
  const uploaded=(await getDB()).reels.find(r=>r.title==='New upload');assert(uploaded.movie&&uploaded.cover&&uploaded.package_id===2);assert.equal(uploaded.section,'Corporate Edits');assert.equal(await section.inputValue(),'');assert(await newSection.isHidden());assert((await section.locator('option').allTextContents()).includes('Corporate Edits'));assert.equal(uploaded.sort_order,2);assert.equal((await getLog()).filter(l=>l[0]==='upload').length,2);
  // A newly created section appears immediately as a reusable, existing section.
  await page.locator('#library article').filter({hasText:'New upload'}).getByRole('button',{name:'Edit',exact:true}).click();assert.equal(await section.inputValue(),'Corporate Edits');assert(await newSection.isHidden());await page.locator('#upload button[type=reset]').click();assert.equal(await section.inputValue(),'');
  await page.locator('#filter').selectOption('Corporate Edits');assert.equal(await page.locator('#library article').count(),1);await page.locator('#filter').selectOption('');
  await page.locator('[data-view=packages]').click();assert.equal(await page.locator('#packageList article').count(),9);await page.locator('#packageList article').filter({hasText:'Package 1'}).getByRole('button',{name:'Edit',exact:true}).click();await page.locator('#packageForm [name=packageName]').fill('Cinematic Wedding');await page.locator('#packageForm [name=price]').fill('1200');await page.locator('#packageForm [name=featured]').selectOption(uploaded.id);assert.match(await page.locator('#featuredPreview').innerText(),/New upload/);await page.locator('#packageForm button.cta').click();await page.waitForFunction(()=>document.querySelector('#packageList article b')?.textContent==='Cinematic Wedding');const pkg=(await getDB()).packages[0];assert.equal(pkg.price,1200);assert.equal(pkg.reel_id,uploaded.id);
  await page.getByRole('button',{name:'Move Cinematic Wedding down'}).click();await page.waitForFunction(()=>document.querySelector('#packageList article b')?.textContent==='Package 2');assert.deepEqual((await getDB()).packages.slice(0,2).map(p=>p.position),[1,0]);
  await page.locator('[data-view=home]').click();await page.locator('#homeForm [name=headline]').fill('Film\nYour\nGreat\nMoments');await page.locator('#homeForm [name=intro]').fill('Your new intro.');await page.locator('#homeForm [name=cta]').fill('Watch our work');assert.match(await page.locator('#sample').innerText(),/Watch our work/);await page.locator('#homeForm button.cta').click();await page.waitForFunction(()=>document.querySelector('#notice')?.textContent==='Homepage saved.');assert.equal((await getDB()).homepage[0].headline,'Film\nYour\nGreat\nMoments');
  // Delete a reference and ensure the synthetic FK clears it and only unreferenced media is removed.
  await page.locator('[data-view=reels]').click();page.once('dialog',d=>d.accept());await page.locator('#library article').filter({hasText:'New upload'}).getByRole('button',{name:'Remove'}).click();await page.waitForFunction(()=>document.querySelectorAll('#library article').length===2);await page.waitForFunction(()=>window.__mock.log.some(l=>l[0]==='remove'));assert.equal((await getDB()).packages[0].reel_id,null);assert((await getLog()).some(l=>l[0]==='remove'&&l[1].includes(uploaded.movie)));
  for(const viewport of [{width:320,height:700},{width:390,height:844},{width:820,height:1180},{width:1280,height:800}]){await page.setViewportSize(viewport);for(const view of ['reels','packages','home']){await page.locator('[data-view='+view+']').click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${view} overflow at ${viewport.width}px`);}}
  if(process.env.VW_SCREENSHOTS){await page.locator('#notice').waitFor({state:'hidden'});fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});for(const viewport of [{width:320,height:700},{width:390,height:844},{width:1280,height:800}]){await page.setViewportSize(viewport);for(const view of ['reels','packages','home']){await page.locator('[data-view='+view+']').click();await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,view+'-'+viewport.width+'.png'),fullPage:true});}}await page.emulateMedia({colorScheme:'dark'});await page.setViewportSize({width:390,height:844});for(const view of ['reels','packages','home']){await page.locator('[data-view='+view+']').click();await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,view+'-390-dark.png'),fullPage:true});}}
  // A page reload and a new tab in the same browser context restore editor access.
  await page.reload();await page.locator('#studio').waitFor({state:'visible'});assert(await page.locator('#login').isHidden());
  // A revoked editor must never be restored.
  await page.evaluate(()=>localStorage.setItem('synthetic-revoked','1'));
  await page.reload();await page.locator('#login').waitFor({state:'visible'});assert(await page.locator('#studio').isHidden());
  assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-auth')),null);
  await page.evaluate(()=>localStorage.removeItem('synthetic-revoked'));
  await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#access [name=password]').fill('synthetic-password');await page.locator('#access button.cta').click();await page.locator('#studio').waitFor({state:'visible'});
  await page.locator('#out').click();await page.locator('#login').waitFor({state:'visible'});await page.reload();await page.locator('#login').waitFor({state:'visible'});assert(await page.locator('#studio').isHidden());
  assert.deepEqual(errors,[]);console.log('PASS isolated mobile/desktop Studio login and persistent session, revoked editor, explicit sign-out, gallery filter/sort/reorder, existing and new section selection/validation, upload progress/error/retry, upload/edit/remove, package price/title/featured/order, homepage save, and overflow checks.');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
