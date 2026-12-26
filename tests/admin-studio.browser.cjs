'use strict';
// Isolated browser smoke tests for the Studio. All database and file operations are mocked.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const videoFixture=Buffer.from(fs.readFileSync(path.join(__dirname,'public.browser.cjs'),'utf8').match(/const video=Buffer\.from\('([^']+)'\s*,\s*'base64'\)/)[1],'base64');
async function chooseFrame(page,time=null){
 const use=page.locator('#useThumbnailFrame');await use.waitFor({state:'visible'});
 await page.waitForFunction(()=>!document.querySelector('#useThumbnailFrame').disabled);
 if(time!==null){await page.locator('#thumbnailFrameTime').fill(String(time));await page.waitForFunction(t=>!document.querySelector('#useThumbnailFrame').disabled&&Math.abs(document.querySelector('#thumbnailFrameVideo').currentTime-t)<.08,time)}
 await use.click();await page.waitForFunction(()=>document.querySelector('#thumbnailStatus').textContent.includes('Selected frame ready'));
}
function distinctVideo(){
 const dir=fs.mkdtempSync(require('node:os').tmpdir()+'/vw-frame-'),file=path.join(dir,'silent.mp4');
 try{require('node:child_process').execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=red:s=180x320:r=10:d=1','-f','lavfi','-i','color=c=blue:s=180x320:r=10:d=1','-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0','-an','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',file]);return fs.readFileSync(file)}
 finally{fs.rmSync(dir,{recursive:true,force:true})}
}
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
 const reel1={id:'4ee00000-0000-4000-8000-000000000001',title:'Red reel',section:'Wedding',movie:'5ee00000-0000-4000-8000-000000000001.mp4',youtube:null,movie_provider:'supabase',cover:'6ee00000-0000-4000-8000-000000000001.jpg',package_id:0,amount:3210,place:null,description:'',sort_order:0,created_at:'2026-12-22T08:00:00Z'};
 const reel2={id:'4ee00000-0000-4000-8000-000000000002',title:'Blue reel',section:'Birthday',movie:null,youtube:'9bZkp7q19f0',movie_provider:'supabase',cover:'6ee00000-0000-4000-8000-000000000002.jpg',package_id:1,amount:null,place:null,description:'',sort_order:1,created_at:'2026-12-23T08:00:00Z'};
 const empty=location.search.includes('empty=1');
 const db={service_types:[{id:'00000000-0000-4000-8000-000000000101',name:'Shoot + Edit'},{id:'00000000-0000-4000-8000-000000000102',name:'Editing Only'},{id:'00000000-0000-4000-8000-000000000103',name:'Shoot Only'}],offer_campaigns:[],places:[],reels:empty?[]:[reel1,reel2],packages:empty?[]:Array.from({length:9},(_,id)=>({id,name:'Package '+(id+1),price:900+id,position:id,reel_id:id===0?reel1.id:null,active:true,description:'',special_until:null,special_base_id:null,special_event:null,special_original_price:null,special_price:null,special_merged_into:null,service_type_id:null})),site_copy:empty?[]:[{key:'footer_tagline',value:'Stored footer tagline'}],homepage:[{id:1,headline:'Your\nMoments,\nOur\nCreativity!',intro:'Make great films.',cta:'Explore gallery'}]};
 db.reel_comments=empty?[]:[{id:'c1',reel_id:reel1.id,name:'Guest <b>name</b>',body:'<img src=x onerror=alert(1)> Nice work',created_at:'2026-12-23T10:00:00Z',status:'approved'},{id:'c2',reel_id:reel2.id,name:'Other',body:'Other reel comment',created_at:'2026-12-23T11:00:00Z',status:'approved'}];
 const likes=empty?{}:{[reel1.id]:12,[reel2.id]:4};
 const media=empty?{}:{[reel1.movie]:30000000,[reel1.cover]:300000,[reel2.cover]:250000};
 const log=[];window.__mock={db,log,media,likes};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const ok=data=>({data:clone(data),error:null});
 const canonicalPlace=name=>{if(name==null)return null;const text=name.trim();const existing=db.places.find(p=>p.name.toLowerCase()===text.toLowerCase());if(existing)return existing.name;db.places.push({name:text});return text};

 class Q{
  constructor(table){this.table=table;this.filters=[];this.orders=[];this.action='select';this.one=false;}
  select(){return this} eq(k,v){this.filters.push(r=>r[k]===v);return this} is(k,v){return this.eq(k,v)}
  order(k,opt={}){this.orders.push({k,ascending:opt.ascending!==false});return this}
  range(start,end){this.start=start;this.end=end;return this} single(){this.one=true;return this}
  update(v){this.action='update';this.value=clone(v);return this} upsert(v){this.action='upsert';this.value=clone(v);return this} insert(v){this.action='insert';this.value=clone(v);return this} delete(){this.action='delete';return this}
  then(resolve,reject){try{return Promise.resolve(this.go()).then(resolve,reject)}catch(e){return Promise.reject(e).then(resolve,reject)}}
  go(){let rows=db[this.table].filter(r=>this.filters.every(f=>f(r)));
   if(this.action==='insert'){const item={...this.value,id:crypto.randomUUID(),created_at:new Date().toISOString()};if(this.table==='reels'){item.place=canonicalPlace(item.place);item.amount=null;}db[this.table].push(item);rows=[item];log.push(['insert',this.table,clone(item)])}
   if(this.action==='update'){if(this.table==='reels'&&'place' in this.value)this.value.place=canonicalPlace(this.value.place);for(const r of rows)Object.assign(r,this.value);log.push(['update',this.table,clone(this.value)])}
   if(this.action==='upsert'){for(const entry of this.value){const existing=db[this.table].find(r=>r.key===entry.key);if(existing)Object.assign(existing,entry);else db[this.table].push(entry);}rows=this.value;log.push(['upsert',this.table,clone(this.value)])}
   if(this.action==='delete'){db[this.table]=db[this.table].filter(r=>!rows.includes(r));if(this.table==='reels')for(const r of rows)for(const p of db.packages)if(p.reel_id===r.id)p.reel_id=null;if(this.table==='packages')for(const p of rows)for(const r of db.reels)if(r.package_id===p.id)r.package_id=null;log.push(['delete',this.table,clone(rows)])}
   rows.sort((a,b)=>{for(const {k,ascending} of this.orders){const cmp=a[k]<b[k]?-1:a[k]>b[k]?1:0;if(cmp)return ascending?cmp:-cmp}return 0});
   if(this.start!=null)rows=rows.slice(this.start,this.end+1);
   if(this.one&&rows.length!==1)return {data:null,error:{code:'PGRST116',message:'No matching row'}};
   return ok(this.one?rows[0]:rows);
  }
 }
 window.studioClient=()=>({
  auth:{
   getSession:async()=>ok({session:localStorage.getItem('synthetic-auth')?{user:{id:'test'},access_token:'synthetic-access-token'}:null}),
   getUser:async()=>ok({user:localStorage.getItem('synthetic-auth')?{id:'test',email:'test@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z'}:null}),
   signInWithPassword:async({password})=>{if(password!==(localStorage.getItem('synthetic-password')||'synthetic-password'))return {data:null,error:{message:'Invalid login credentials'}};localStorage.setItem('synthetic-auth','1');return ok({user:{id:'test'}})},
   resetPasswordForEmail:async(email,options)=>{log.push(['recovery-email',email,options.redirectTo]);return ok({})},
   setSession:async({access_token,refresh_token})=>{if(access_token!=='synthetic-recovery'||refresh_token!=='synthetic-refresh')return {data:null,error:{message:'Invalid recovery'}};localStorage.setItem('synthetic-auth','1');return ok({user:{id:'test'}})},
   updateUser:async({password})=>{if(!localStorage.getItem('synthetic-auth'))return {data:null,error:{message:'No session'}};localStorage.setItem('synthetic-password',password);log.push(['password-updated']);return ok({user:{id:'test'}})},
   signOut:async({scope}={})=>{localStorage.removeItem('synthetic-auth');log.push(['logout',scope]);return ok({})},
   signUp:async()=>ok({}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})
  },
  rpc:async(fn,args)=>{
 if(fn==='create_service_type'){const name=args.p_name.trim().replace(/\s+/g,' ');let row=db.service_types.find(t=>t.name.toLowerCase()===name.toLowerCase());if(!row){row={id:crypto.randomUUID(),name};db.service_types.push(row)}return ok(row)}
 if(fn==='save_offer_campaign'||fn==='save_offer_campaign_typed'){let c=db.offer_campaigns.find(c=>c.id===args.p_id);if(args.p_id&&(!c||c.updated_at!==args.p_expected_updated_at))return {data:null,error:{message:'Campaign changed elsewhere; refresh and retry'}};if(!c){c={id:crypto.randomUUID()};db.offer_campaigns.push(c)}c.name=args.p_name;c.service_type_id=args.p_service_type??c.service_type_id??null;if(args.p_days)c.ends_at=new Date(Date.now()+args.p_days*86400000).toISOString();c.updated_at=new Date().toISOString();db.packages.filter(p=>p.special_campaign_id===c.id).forEach(p=>{p.special_event=c.name;p.special_until=c.ends_at});return ok(c)}
 if(fn==='end_offer_campaign'){const c=db.offer_campaigns.find(c=>c.id===args.p_id);if(!c||c.updated_at!==args.p_expected_updated_at)return {data:null,error:{message:'Campaign changed elsewhere; refresh and retry'}};c.ends_at=new Date(Date.now()-1).toISOString();db.packages.filter(p=>p.special_campaign_id===c.id).forEach(p=>p.special_until=c.ends_at);return ok(c)}
 if(fn==='set_package_campaign'){const p=db.packages.find(p=>p.id===args.p_id),c=db.offer_campaigns.find(c=>c.id===args.p_campaign);p.special_campaign_id=c?.id??null;p.special_price=c?args.p_price:null;p.special_event=c?.name??null;p.special_until=c?.ends_at??null;return ok(p)}
 if(fn==='register_place')return ok({name:canonicalPlace(args.p_name)});if(fn==='delete_place'){const linked=db.reels.filter(r=>r.place===args.p_name);if(linked.length!==args.p_expected_reels||!db.places.some(p=>p.name===args.p_name))return {data:null,error:{message:'The number of linked reels changed. Refresh and confirm again.'}};linked.forEach(r=>r.place=null);db.places=db.places.filter(p=>p.name!==args.p_name);log.push(['rpc',fn,clone(args)]);return ok(linked.length);}if(fn==='gallery_engagement')return ok(args.p_reel_ids.filter(id=>db.reels.some(r=>r.id===id)).map(id=>({reel_id:id,like_count:likes[id]||0,comment_count:db.reel_comments.filter(c=>c.reel_id===id).length})));if(fn==='reset_reel_likes'){likes[args.p_reel_id]=0;log.push(['rpc',fn,args.p_reel_id]);return ok({like_count:0})}if(fn==='is_editor')return ok(localStorage.getItem('synthetic-auth')==='1'&&localStorage.getItem('synthetic-revoked')!=='1');if(fn==='media_storage_usage'){if(window.__mock.failStorageOnce){window.__mock.failStorageOnce=false;return {data:null,error:{message:'Synthetic storage unavailable'}}}return ok({bytes_used:Object.values(media).reduce((a,b)=>a+b,0),object_count:Object.keys(media).length,unknown_count:0})}if(fn==='create_package'||fn==='create_package_typed'||fn==='create_seasonal_package'||fn==='create_linked_seasonal_offer'){const id=Math.max(-1,...db.packages.map(p=>p.id))+1;const row={id,name:args.p_name,price:args.p_price,description:args.p_description,active:true,special_until:['create_package','create_package_typed'].includes(fn)?null:new Date(Date.now()+args.p_days*86400000).toISOString(),special_base_id:args.p_base_id??null,special_event:args.p_event??null,special_original_price:args.p_original_price??null,special_price:null,special_merged_into:null,service_type_id:args.p_service_type??null,reel_id:null,position:Math.max(-1,...db.packages.map(p=>p.position))+1};db.packages.push(row);log.push(['rpc',fn,clone(args)]);return ok(id===0?row:[row]);}if(fn==='set_package_offer'){const row=db.packages.find(p=>p.id===args.p_id);if(!row||row.price!==args.p_expected_price||row.special_until!==args.p_expected_until||row.special_price!==args.p_expected_offer)return {data:null,error:{message:'Package changed'}};row.special_price=args.p_days==null?null:args.p_price;row.special_event=args.p_days==null?null:args.p_event;row.special_until=args.p_days==null?null:new Date(Date.now()+args.p_days*86400000).toISOString();log.push(['rpc',fn,clone(args)]);return ok(row);}if(fn==='set_package_special'){const row=db.packages.find(p=>p.id===args.p_id);if(!row||row.special_until!==args.p_expected_until)return {data:null,error:{message:'Package expiry changed'}};row.special_until=args.p_days==null?null:new Date(Date.now()+args.p_days*86400000).toISOString();if(args.p_days==null){row.special_base_id=null;row.special_event=null;row.special_original_price=null}log.push(['rpc',fn,clone(args)]);return ok(row);}const kind=fn.slice(6);if(!['packages','reels'].includes(kind))throw Error(fn);const key=kind==='packages'?'position':'sort_order';if(args.ids.length!==db[kind].length)throw Error('Incomplete order');args.ids.forEach((id,i)=>db[kind].find(r=>r.id===id)[key]=i);log.push(['rpc',fn,clone(args.ids)]);return ok(null)},
  from:table=>new Q(table),storage:{from:()=>({list:async(path,{limit=100,offset=0}={})=>{if(window.__mock.failInventoryOnce){window.__mock.failInventoryOnce=false;return {data:null,error:{message:'Synthetic listing unavailable'}}}return ok(Object.keys(media).sort().slice(offset,offset+limit).map(name=>({name,metadata:{size:media[name]}})))},getPublicUrl:name=>({data:{publicUrl:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2260%22%3E%3Crect width=%2240%22 height=%2260%22 fill=%22%23cccccc%22/%3E%3C/svg%3E'}}),upload:async(name,blob)=>{await new Promise(r=>setTimeout(r,650));if(window.__mock.failUploadOnce){window.__mock.failUploadOnce=false;return {data:null,error:{message:'Synthetic upload connection lost'}}}media[name]=blob.size;log.push(['upload',name,blob.type,blob.size]);return ok({path:name})},remove:async(names)=>{names.forEach(name=>delete media[name]);log.push(['remove',clone(names)]);return ok(names)}})}
 });
})();`;
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:process.env.DESKTOP_UPLOAD==='1'?{width:1440,height:900}:{width:390,height:844},reducedMotion:process.env.MOBILE_LAYOUT_ONLY==='1'?'no-preference':'reduce',...(process.env.MOBILE_LAYOUT_ONLY==='1'?{hasTouch:true,isMobile:true}:{})});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{const u=route.request().url();if(new URL(u).origin===origin&&new URL(u).pathname==='/admin/auth.js')return route.fulfill({contentType:'text/javascript',body:mock});if(new URL(u).origin===origin&&new URL(u).pathname==='/data.js')return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'data.js'),'utf8').replace(/window\.VW_R2_ENDPOINT = '[^']*';/, "window.VW_R2_ENDPOINT = '';")});if(u===origin+'/admin/compressor.js')return route.fulfill({contentType:'text/javascript',body:'window.compressReel=async()=>{throw new Error("unexpected compression in test")};'});if(!u.startsWith(origin+'/'))return route.abort();return route.continue()});
  let failImageOnce=false,r2Requests=0,r2Response={usedBytes:2250000000,limitBytes:8000000000},r2HttpStatus=200;const r2Objects=new Map(),r2Operations=[];
  await page.route('https://r2.example.invalid/**',async route=>{
   const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET, PUT, DELETE, OPTIONS','access-control-allow-headers':'authorization, accept, content-type','cache-control':'no-store'};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   const url=new URL(route.request().url()),method=route.request().method();
   if(url.pathname.includes('/media/')){const key=url.pathname.split('/').pop(),image=!key.endsWith('.mp4');return route.fulfill({status:200,headers,contentType:image?'image/jpeg':'video/mp4',body:image?(r2Objects.get(key)||Buffer.from([255,216,255,217])):videoFixture});}
   if(url.pathname.includes('/upload/')){
    assert.equal(route.request().headers().authorization,'Bearer synthetic-access-token');
    const key=url.pathname.split('/').pop();
    if(method==='PUT'){
     assert.equal(route.request().headers()['content-type'],key.endsWith('.mp4')?'video/mp4':'image/jpeg');
     const body=route.request().postDataBuffer();assert(body.length>0);
     if(failImageOnce&&!key.endsWith('.mp4')){failImageOnce=false;return route.fulfill({status:503,headers,contentType:'application/json',body:'{"error":"Synthetic image unavailable"}'})}
     r2Objects.set(key,body);r2Operations.push(['PUT',key]);
     return route.fulfill({status:201,headers,contentType:'application/json',body:JSON.stringify({key,size:body.length})});
    }
    if(method==='DELETE'){
     r2Objects.delete(key);r2Operations.push(['DELETE',key]);
     return route.fulfill({status:200,headers,contentType:'application/json',body:'{"removed":true}'});
    }
    throw Error('Unexpected media method');
   }
   if(url.pathname.endsWith('/videos')){
    assert.equal(method,'GET');assert.equal(route.request().headers().authorization,'Bearer synthetic-access-token');
    if(r2HttpStatus!==200)return route.fulfill({status:r2HttpStatus,headers,contentType:'application/json',body:'{}'});
    const files=[...r2Objects.entries()].filter(([path])=>path.endsWith('.mp4')).map(([path,body])=>({path,size:body.length}));
    const offset=Number(url.searchParams.get('cursor')||0),page=files.slice(offset,offset+2);
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({files:page,nextCursor:offset+2<files.length?String(offset+2):null})});
   }
   assert.equal(method,'GET');assert.equal(route.request().url(),'https://r2.example.invalid/api/usage');
   assert.equal(route.request().headers().authorization,'Bearer synthetic-access-token');
   r2Requests++;
   return route.fulfill({status:r2HttpStatus,headers,contentType:'application/json',body:JSON.stringify(r2Response)});
  });
  if(process.env.PASSWORD_ONLY==='1'){
   await page.goto(origin+'/admin/index.html');await page.locator('#login').waitFor({state:'visible'});
   assert.equal(await page.locator('#activate').count(),0);assert.equal(await page.getByRole('button',{name:'First sign-in'}).count(),0);
   await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#forgotPassword').click();
   await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('registered'));
   assert.deepEqual(await page.evaluate(()=>window.__mock.log.find(v=>v[0]==='recovery-email')),['recovery-email','test@example.invalid',origin+'/admin/?recovery=1']);
   await page.goto(origin+'/admin/index.html?recovery=1#type=recovery&access_token=bad&refresh_token=bad');await page.locator('#login').waitFor({state:'visible'});assert(await page.locator('#studio').isHidden());assert.equal(new URL(page.url()).hash,'');
   await page.goto(origin+'/admin/index.html?recovery=1#type=recovery&access_token=synthetic-recovery&refresh_token=synthetic-refresh');
   await page.locator('#recoverPassword').waitFor({state:'visible'});assert(await page.locator('#studio').isHidden());assert.equal(new URL(page.url()).hash,'');assert.equal(new URL(page.url()).search,'');
   await page.reload();await page.locator('#recoverPassword').waitFor({state:'visible'});
   await page.locator('#recoveryForm [name=password]').fill('recovery-password');await page.locator('#recoveryForm [name=confirm]').fill('different-password');await page.locator('#recoveryForm [type=submit]').click();
   await page.waitForFunction(()=>document.querySelector('#recoveryStatus').textContent.includes('do not match'));
   assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-password')),null);
   await page.locator('#recoveryForm [name=confirm]').fill('recovery-password');await page.locator('#recoveryForm [type=submit]').click();await page.locator('#login').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-auth')),null);assert(await page.evaluate(()=>window.__mock.log.some(v=>v[0]==='logout'&&v[1]==='global')));
   await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#access [name=password]').fill('recovery-password');await page.locator('#access .cta').click();await page.locator('#studio').waitFor({state:'visible'});
   await page.locator('#accountToggle').click();await page.locator('[data-settings-view=password]').click();
   const change=page.locator('#changePasswordForm');await change.locator('[name=current]').fill('wrong-password');await change.locator('[name=password]').fill('changed-password');await change.locator('[name=confirm]').fill('changed-password');await change.locator('[type=submit]').click();
   await page.waitForFunction(()=>document.querySelector('#changePasswordStatus').textContent.includes('Invalid login'));assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-password')),'recovery-password');
   await change.locator('[name=current]').fill('recovery-password');await change.locator('[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#changePasswordStatus').textContent.includes('successfully'));assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-password')),'changed-password');
   await page.reload();await page.locator('#studio').waitFor({state:'visible'});
   await page.evaluate(()=>localStorage.setItem('synthetic-revoked','1'));await page.goto(origin+'/admin/index.html?recovery=1#type=recovery&access_token=synthetic-recovery&refresh_token=synthetic-refresh');await page.locator('#login').waitFor({state:'visible'});assert(await page.locator('#recoverPassword').isHidden());assert(await page.locator('#studio').isHidden());
   assert.deepEqual(errors,[]);console.log('PASS Studio recovery, invalid token, verified editor guard, password mismatch, current password verification, persistence, and recovery-only view');return;
  }
  await page.goto(origin+'/admin/index.html');await page.locator('#login').waitFor({state:'visible'});if(process.env.MOBILE_LAYOUT_ONLY==='1')assert(await page.locator('#studio>nav').isHidden());await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#access [name=password]').fill('synthetic-password');await page.locator('#access button.cta').click();await page.locator('#studio').waitFor({state:'visible'});
  if(process.env.DESKTOP_LAYOUT_ONLY==='1'||process.env.MOBILE_LAYOUT_ONLY==='1'){
   const nav=page.locator('#studio>nav'),gallery=page.locator('nav [data-view=reels]');
   const snapshot=()=>page.evaluate(()=>{const box=e=>e.getBoundingClientRect().toJSON(),n=document.querySelector('#studio>nav'),v=document.querySelector('.view:not([hidden])'),logo=document.querySelector('#accountToggle'),c=getComputedStyle(n);return {view:v.id,nav:box(n),logo:box(logo),content:box(v),radius:parseFloat(c.borderTopLeftRadius),background:c.backgroundImage,position:c.position,scroll:document.documentElement.scrollWidth,buttons:[...n.querySelectorAll('button')].map(b=>({rect:box(b),selected:b.getAttribute('aria-pressed'),text:b.textContent.trim()})),activeSettings:logo.getAttribute('aria-pressed'),animations:n.getAnimations({subtree:true}).length}});
   const visit=async(name,rail,w,h)=>{
    const g=await snapshot();assert.equal(g.view,name,JSON.stringify(g));assert(g.scroll<=w+1,JSON.stringify(g));assert.equal(g.position,'fixed');
    assert(g.buttons.every(b=>b.rect.width>=44&&b.rect.height>=44),JSON.stringify(g));
    assert.deepEqual(g.buttons.map(b=>b.text),['New Reel','Gallery','Packages','Booking Requests']);
    assert.equal(g.buttons.filter(b=>b.selected==='true').length,['new','reels','packages','bookings'].includes(name)?1:0);
    assert.equal(g.activeSettings,String(!['new','reels','packages','bookings'].includes(name)));
    if(rail){assert(g.nav.left===6&&g.nav.right===72&&g.nav.top>=82&&g.nav.bottom<=h-8,JSON.stringify(g));assert(g.radius>=24&&g.background.includes('gradient'));assert(g.content.left>=95&&g.content.right>=w-65,JSON.stringify(g));assert(g.logo.left===10&&g.logo.right===68);assert.equal(g.animations,0);}
    else{
     assert(g.nav.bottom<=h-4&&g.nav.bottom>=h-14&&g.nav.top>h-100&&g.nav.width<=380&&g.nav.width<w,JSON.stringify(g));
     assert(Math.abs(g.nav.x+g.nav.width/2-w/2)<=1.1&&g.radius>=27&&g.background.includes('gradient'),JSON.stringify(g));
     assert.equal(g.animations,0);assert(g.buttons.every((b,i)=>i===0||b.rect.left>=g.buttons[i-1].rect.right),JSON.stringify(g));
     assert(await page.locator('.studio-settings-caption').isVisible());assert.equal(await page.locator('.studio-settings-caption').textContent(),'Settings');
     assert(await page.locator('#studio>nav button .studio-nav-label').first().evaluate(e=>e.getBoundingClientRect().width<=1));
     const styles=await nav.evaluate(e=>({blur:getComputedStyle(e).backdropFilter,padding:parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom)}));
     assert(styles.blur.includes('blur(24px)'));assert(styles.padding>=g.nav.height+(h-g.nav.bottom)+12,JSON.stringify(styles));
    }
    if(process.env.VW_SCREENSHOTS&&[1440,390,820,320].includes(w)){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,name+'-'+w+'.png')})}
   };
   for(const [w,h,rail] of (process.env.MOBILE_LAYOUT_ONLY==='1'?[[390,844,false],[320,568,false],[820,1180,false],[844,390,false],[1180,820,true]]:[[1920,1080,true],[1440,900,true],[1280,720,true],[1024,768,true],[851,600,true],[768,1024,false],[390,844,false],[320,568,false]])){
    await page.setViewportSize({width:w,height:h});await gallery.click();await page.waitForFunction(()=>document.querySelectorAll('#library article').length===2);await visit('reels',rail,w,h);
    if(rail){const columns=await page.locator('#library').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);assert(columns>=(w>=1024?2:1),String(columns));}
    await page.locator('nav [data-view=new]').click();await visit('new',rail,w,h);assert(await page.locator('#wizardNext').isVisible());assert(await page.locator('#upload [name=movie]').isVisible());await page.locator('#wizardNext').scrollIntoViewIfNeeded();assert(await page.locator('#wizardNext').evaluate(e=>{const r=e.getBoundingClientRect(),target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!target&&e.contains(target)}));
    await page.locator('nav [data-view=packages]').click();await visit('packages',rail,w,h);
    await page.locator('#newPackage').click();await page.locator('#packageEditor').waitFor({state:'visible'});await page.locator('#closePackageEditor').click();
    await page.locator('nav [data-view=bookings]').click();await visit('bookings',rail,w,h);
    await page.locator('#accountToggle').click();await visit('settings',rail,w,h);
    const finance=page.getByRole('link',{name:'VapourLedger Finance'});assert(await finance.isVisible());assert.equal(await finance.getAttribute('href'),'./finance/');await finance.scrollIntoViewIfNeeded();assert(await finance.evaluate(e=>{const r=e.getBoundingClientRect(),target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!target&&e.contains(target)}));
    for(const name of ['home','content','seasons','analytics','places']){await page.locator('[data-settings-view='+name+']').click();await visit(name,rail,w,h);await page.locator('[data-settings-back]:visible').click();}
    await page.locator('#settingsBack').click();await visit('bookings',rail,w,h);
    console.log('PASS '+(rail?'desktop rail':'mobile floating glass dock')+' and all 10 Studio routes '+w+'×'+h);
   }
   assert.deepEqual(errors,[]);return;
  }
  if(process.env.SIZE_ONLY==='1'){
   await page.locator('#accountToggle').click();await page.locator('[data-settings-view=home]').click();
   const slider=page.locator('#homeDeckSize'),mobile=page.locator('#homeDeckMobileSize'),save=page.locator('#homeDeckSave');
   await slider.waitFor();await page.waitForFunction(()=>!document.querySelector('#homeDeckSize').disabled);
   assert.equal(await slider.inputValue(),'100');assert.equal(await mobile.inputValue(),'100');assert(await save.isDisabled());
   for(const width of [320,390,820,1100]){
    await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(await slider.isVisible()&&await mobile.isVisible());
   }
   // Old single setting must be inherited by both on first load.
   await page.evaluate(()=>window.__mock.db.site_copy.push({key:'home_deck_size',value:'150'}));
   await page.locator('#home [data-settings-back]').click();await page.locator('[data-settings-view=home]').click();await page.waitForFunction(()=>!document.querySelector('#homeDeckSize').disabled);
   assert.equal(await slider.inputValue(),'150');assert.equal(await mobile.inputValue(),'150');
   await mobile.fill('300');assert.equal(await page.locator('#homeDeckMobileSizeValue').textContent(),'300%');assert.equal(await slider.inputValue(),'150');assert(await save.isEnabled());
   assert.equal(await page.evaluate(()=>window.__mock.db.site_copy.find(r=>r.key==='home_deck_size_mobile')),undefined);
   await save.click();await page.waitForFunction(()=>window.__mock.db.site_copy.some(r=>r.key==='home_deck_size_mobile'&&r.value==='300'));
   await page.waitForFunction(()=>document.querySelector('#homeDeckSave').disabled&&document.querySelector('#homeDeckStatus').textContent==='Saved: Mobile 300% · Desktop / iPad 150%.');
   await slider.fill('200');await save.click();await page.waitForFunction(()=>window.__mock.db.site_copy.some(r=>r.key==='home_deck_size'&&r.value==='200'));
   assert.equal(await page.evaluate(()=>window.__mock.db.site_copy.find(r=>r.key==='home_deck_size_mobile').value),'300');
   await page.locator('#home [data-settings-back]').click();await page.locator('[data-settings-view=home]').click();await page.waitForFunction(()=>!document.querySelector('#homeDeckSize').disabled);assert.equal(await slider.inputValue(),'200');assert.equal(await mobile.inputValue(),'300');
   await page.locator('#homeDeckReset').click();assert.equal(await slider.inputValue(),'100');assert.equal(await mobile.inputValue(),'100');await save.click();await page.waitForFunction(()=>['home_deck_size','home_deck_size_mobile'].every(key=>window.__mock.db.site_copy.some(r=>r.key===key&&r.value==='100')));
   assert.equal(await page.evaluate(()=>window.__mock.db.site_copy.find(r=>r.key==='footer_tagline').value),'Stored footer tagline');assert.deepEqual(errors,[]);
   console.log('PASS independent Mobile and Desktop/iPad carousel settings: legacy inheritance, preview, atomic save, reopen, reset, responsive and no text overwrite.');return;
  }
  if(process.env.BULK_ONLY==='1'){
   await page.evaluate(()=>{
    window.__bulkOpened=[];window.open=(url,target,features)=>{window.__bulkOpened.push({url,target,features});return null};
   });
   await page.locator('[data-view=bookings]').click();await page.locator('#bulkSender summary').click();
   await page.waitForFunction(()=>!!window.vwBulkSender);
   const number=page.locator('#bulkPhone'),add=page.locator('#bulkManual button'),message=page.locator('#bulkMessage'),consent=page.locator('#bulkConsent'),rows=page.locator('#bulkContacts li');
   assert.equal(await page.locator('nav button').count(),4);
   await number.fill('123');await add.click();assert.match(await page.locator('#bulkStatus').innerText(),/valid Indian mobile/);assert.equal(await rows.count(),0);
   await number.fill('+1 (202) 555-0145');await add.click();assert.equal(await rows.count(),1);await number.fill('+12025550145');await add.click();assert.equal(await rows.count(),1);
   await number.fill('+44 7700 900123');await add.click();assert.equal(await rows.count(),2);
   await message.fill('Synthetic editing offer & details');assert.equal(await page.locator('#bulkPreview').innerText(),'Synthetic editing offer & details');
   assert(await rows.first().locator('[data-open-draft]').isDisabled());await consent.check();
   await rows.first().locator('[data-open-draft]').click();assert.equal((await page.evaluate(()=>window.__bulkOpened)).length,1);
   const first=(await page.evaluate(()=>window.__bulkOpened))[0];assert.equal(first.url,'https://wa.me/12025550145?text=Synthetic%20editing%20offer%20%26%20details');assert.equal(first.target,'_blank');assert.match(first.features,/noopener,noreferrer/);
   await rows.last().locator('[data-open-draft]').click();assert.equal((await page.evaluate(()=>window.__bulkOpened)).length,2);assert.match((await page.evaluate(()=>window.__bulkOpened))[1].url,/447700900123/);
   assert.match(await page.locator('#bulkStatus').innerText(),/tap Send there/);
   assert.equal(await page.locator('#bulkSender input[type=file],#bulkSender img').count(),0);
   assert(!/poster/i.test(await page.locator('#bulkSender').innerText()));
   for(const width of [320,390,820,1100]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(await rows.first().locator('[data-open-draft]').isVisible());}
   await rows.last().getByRole('button',{name:/Remove /}).click();assert.equal(await rows.count(),1);
   await page.locator('#bulkClear').click();assert.equal(await rows.count(),0);assert.equal(await message.inputValue(),'');
   await number.fill('+12025550145');await add.click();await message.fill('Local draft');await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal(await rows.count(),0);assert.equal(await message.inputValue(),'');
   assert.equal((await page.evaluate(()=>window.__mock.log)).filter(l=>['upload','insert','remove','upsert'].includes(l[0])).length,0);
   assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('Local draft')),false);
   assert.deepEqual(errors,[]);console.log('PASS booking Bulk Sender direct add, validation/dedupe, consent, individual encoded manual WhatsApp draft only, text only with no poster, clear/pagehide, 320/390/820/1100, no writes or external sends.');return;
  }
  if(process.env.UPLOAD_ONLY==='1'){
   const step=()=>page.locator('#wizardStepLabel').innerText(),next=()=>page.locator('#wizardNext').click();
   const db=()=>page.evaluate(()=>window.__mock.db);
   const movie=page.locator('#upload [name=movie]'),thumb=page.locator('#upload [name=thumbnail_mode]');
   const newView=()=>page.locator('[data-view=new]').click();
   const edit=title=>page.locator('#library article').filter({hasText:title}).getByRole('button',{name:'Edit',exact:true}).click();
   const publish=async()=>{await page.locator('#upload [type=submit]').click();await page.waitForFunction(()=>/Reel (published|updated)/.test(document.querySelector('#publicationStatus').textContent)&&!document.querySelector('#wizardResult').hidden)};
   await newView();
   for(const width of [320,390,820,1100]){
    await page.setViewportSize({width,height:844});
    assert.equal(await step(),'Step 1 of 4');
    assert(await movie.isVisible());assert(await page.locator('#storageChoice').isVisible());
    assert.equal(await page.locator('#upload [name=youtube],#youtubeSource,.source-options').count(),0);
    assert(await page.locator('[data-wizard-step="2"]').isHidden());
    assert(await page.locator('#wizardBack').isHidden());
    assert(await page.locator('#wizardNext').isVisible());
    assert(await page.locator('#videoDropZone').evaluate(el=>el.scrollWidth<=el.clientWidth));
   }
   await next();assert.equal(await step(),'Step 1 of 4');assert.match(await page.locator('#notice').innerText(),/Choose a video first/);
   await page.setViewportSize(process.env.DESKTOP_UPLOAD==='1'?{width:1440,height:900}:{width:390,height:844});
   await page.evaluate(()=>window.VW_R2_ENDPOINT='https://r2.example.invalid/api');
   await movie.setInputFiles({name:'owned-fixture.mp4',mimeType:'video/mp4',buffer:distinctVideo()});
   await page.locator('[name=storage_provider][value=supabase]').check({force:true});
   if(process.env.DESKTOP_UPLOAD==='1'){await page.locator('.video-preview video').waitFor({state:'visible'});const [source,preview]=await Promise.all([page.locator('#uploadSource').boundingBox(),page.locator('.video-preview').boundingBox()]);assert(preview.x>=source.x+source.width,JSON.stringify({source,preview}));}
   await next();assert.equal(await step(),'Step 2 of 4');
   await page.locator('[name=title]').fill('Upload-only fixture');
   await page.locator('#upload [name=package_id]').selectOption('0');
   await page.locator('#upload [name=place]').selectOption({label:'＋ New Place…'});
   await page.locator('[name=new_place]').fill('Local test');
   await next();assert.equal(await step(),'Step 3 of 4');assert.equal(await thumb.inputValue(),'frame');
   assert.equal(await thumb.locator('option[value=auto]').count(),0);
   assert(await page.locator('#frameThumbnailField').isVisible());
   await page.waitForFunction(()=>!document.querySelector('#useThumbnailFrame').disabled);
   await next();assert.equal(await step(),'Step 3 of 4');assert.match(await page.locator('#notice').innerText(),/Use this frame/);
   await chooseFrame(page,.25);
   if(process.env.DESKTOP_UPLOAD==='1'&&process.env.VW_SCREENSHOTS){await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'thumbnail-desktop.png')})}
   const color=async()=>page.locator('.cover-preview img').evaluate(async img=>{await img.decode();const c=document.createElement('canvas');c.width=c.height=1;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data)});
   const red=await color();assert(red[0]>red[2]*2,JSON.stringify(red));
   await page.locator('#thumbnailFrameTime').fill('1.5');await page.waitForFunction(()=>!document.querySelector('#useThumbnailFrame').disabled&&Math.abs(document.querySelector('#thumbnailFrameVideo').currentTime-1.5)<.08);
   assert(await page.locator('.cover-preview img').isHidden());await next();assert.equal(await step(),'Step 3 of 4');
   await chooseFrame(page,1.5);const blue=await color();assert(blue[2]>blue[0]*2,JSON.stringify(blue));
   const sizes=await page.locator('#thumbnailStatus').evaluate(e=>({...e.dataset}));assert.equal(+sizes.targetBytes,Math.floor(+sizes.originalBytes*.02));assert(+sizes.compressedBytes<=+sizes.originalBytes);
   for(const width of [320,390,820,1100]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(await page.locator('#thumbnailFrameTime').isVisible());}
   await page.setViewportSize(process.env.DESKTOP_UPLOAD==='1'?{width:1440,height:900}:{width:390,height:844});

   await next();assert.equal(await step(),'Step 4 of 4');assert(await page.locator('#compressionFields').isVisible());
   if(process.env.DESKTOP_UPLOAD==='1'&&process.env.VW_SCREENSHOTS){await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'review-desktop.png')})}
   await page.locator('#prepareVideo').click();
   await page.waitForFunction(()=>document.querySelector('#prepareVideo').textContent==='Video ready'&&document.querySelector('#thumbnailStatus').textContent.includes('Selected frame ready'));
   await publish();
   const uploaded=(await db()).reels.find(r=>r.title==='Upload-only fixture');
   assert(uploaded.movie);assert.equal(uploaded.youtube,null);assert.equal(uploaded.movie_provider,'supabase');assert.equal(uploaded.cover_r2_path,uploaded.cover);assert(r2Objects.has(uploaded.cover));assert.equal(await page.evaluate(key=>window.__mock.media[key],uploaded.cover),r2Objects.get(uploaded.cover).length);
   assert.equal(await step(),'Step 1 of 4');
   await page.locator('[data-view=reels]').click();await edit('Blue reel');
   assert(await page.locator('#legacyVideoHelp').isVisible());assert(await page.locator('#storageChoice').isHidden());assert.equal(await thumb.inputValue(),'keep');
   await next();await page.locator('[name=title]').fill('Legacy preserved');await next();await next();assert(await page.locator('#compressionFields').isHidden());await publish();
   const legacy=(await db()).reels.find(r=>r.title==='Legacy preserved');assert.equal(legacy.youtube,'9bZkp7q19f0');assert.equal(legacy.movie,null);
   await page.locator('[data-view=reels]').click();await edit('Legacy preserved');
   await movie.setInputFiles({name:'replacement.mp4',mimeType:'video/mp4',buffer:videoFixture});
   assert(await page.locator('#storageChoice').isVisible());await page.locator('[name=storage_provider][value=r2]').check({force:true});
   await next();await next();await chooseFrame(page);await next();await page.locator('#prepareVideo').click();
   await page.waitForFunction(()=>document.querySelector('#prepareVideo').textContent==='Video ready'&&document.querySelector('#thumbnailStatus').textContent.includes('Selected frame ready'));
   await publish();const converted=(await db()).reels.find(r=>r.id===legacy.id);assert(converted.movie);assert.equal(converted.youtube,null);assert.equal(converted.movie_provider,'r2');assert(r2Objects.has(converted.movie));assert.equal(converted.cover_r2_path,converted.cover);assert(r2Objects.has(converted.cover));
   // Existing upload can keep its original thumbnail or explicitly use a custom image without fetching its video for frame selection.
   await page.locator('[data-view=reels]').click();await edit('Red reel');
   const original=(await db()).reels.find(r=>r.title==='Red reel');
   await next();await next();assert.equal(await thumb.inputValue(),'keep');
   assert(await thumb.locator('option[value=frame]').evaluate(option=>option.disabled));
   assert(!await page.locator('#thumbnailFrameVideo').getAttribute('src'));
   await thumb.selectOption('custom');assert(await page.locator('#customThumbnailField').isVisible());assert(await page.locator('#frameThumbnailField').isHidden());
   const image=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=260;c.height=400;const ctx=c.getContext('2d');ctx.fillStyle='#19a673';ctx.fillRect(0,0,260,400);return c.toDataURL().split(',')[1]}),'base64');
   await page.locator('[name=cover]').setInputFiles({name:'synthetic-custom.png',mimeType:'image/png',buffer:image});
   await page.waitForFunction(()=>document.querySelector('#thumbnailStatus').textContent.includes('Custom thumbnail ready'));
   await next();if(process.env.R2_COVER_FALLBACK==='1')failImageOnce=true;await publish();const edited=(await db()).reels.find(r=>r.id===original.id);assert.equal(edited.movie,original.movie);assert.notEqual(edited.cover,original.cover);if(process.env.R2_COVER_FALLBACK==='1'){assert.equal(edited.cover_r2_path,null);assert(!r2Objects.has(edited.cover));assert(await page.evaluate(key=>window.__mock.media[key]>0,edited.cover));}else{assert.equal(edited.cover_r2_path,edited.cover);assert(r2Objects.has(edited.cover));}
   assert.deepEqual(errors,[]);console.log('Upload-only wizard: 320/390/820/1100, required file, explicit red/blue timestamp frame selection and invalidation, 2% target compression, custom image alternative, no frame source for retained legacy/existing, mocked Supabase publish and R2 replacement passed.');return;
  }
  if(process.env.CAMPAIGN_ONLY==='1'){
  const getDB=()=>page.evaluate(()=>window.__mock.db),count=(await getDB()).packages.length;
  const promo=page.locator('#packageForm [name=offerPrice]'),duration=page.locator('#packageForm [name=renewDays]');
  await page.locator('[data-view=packages]').click();
  // One reusable campaign shared by two original packages, different discounts.
  await page.locator('#newCampaign').click();
  await page.locator('#campaignForm [name=name]').fill('Christmas reusable');
  await page.locator('#campaignForm [name=days]').fill('14');await page.locator('#saveCampaign').click();
  await page.waitForFunction(()=>window.__mock.db.offer_campaigns.length===1&&document.querySelector('#campaignForm').hidden&&document.querySelector('#campaignList article'));
  const c=(await getDB()).offer_campaigns[0];
  for(const [name,amount] of [['Package 1',799],['Package 2',499]]){
   await page.locator('#packageList article').filter({has:page.locator('b',{hasText:new RegExp('^'+name+'$')})}).getByRole('button',{name:'Edit',exact:true}).click();
   await page.locator('#packageForm [name=offerCampaign]').selectOption(c.id);assert(await duration.isHidden());
   await promo.fill(String(amount));await page.locator('#applySeason').click();
   await page.waitForFunction(name=>window.__mock.db.packages.find(p=>p.name===name).special_campaign_id===window.__mock.db.offer_campaigns[0].id,name);
   await page.locator('#closePackageEditor').click();
  }
  const campaignLinked=(await getDB()).packages.filter(p=>p.special_campaign_id===c.id);
  assert.equal(campaignLinked.length,2);assert.deepEqual(campaignLinked.map(p=>p.special_price).sort(),[499,799]);assert(campaignLinked.every(p=>p.special_until===c.ends_at));assert.equal((await getDB()).packages.length,count);
  const editCampaign=id=>page.locator('#campaignList article[data-campaign-id="'+id+'"]').getByRole('button',{name:/Edit campaign/});
  assert.match(await page.locator('#campaignList').innerText(),/Christmas reusable.*Active/s);
  await editCampaign(c.id).click();assert.equal(await page.locator('#campaignForm [name=name]').inputValue(),c.name);
  assert.equal(await page.locator('#campaignForm [name=days]').inputValue(),'');assert.match(await page.locator('#campaignStatus').innerText(),/linked packages/);
  await page.locator('#campaignForm [name=name]').fill('Do not save');await page.locator('#campaignForm [name=days]').fill('3');await page.locator('#cancelCampaign').click();
  assert.equal((await getDB()).offer_campaigns[0].name,c.name);assert.equal((await getDB()).offer_campaigns[0].ends_at,c.ends_at);
  await editCampaign(c.id).click();
  await page.locator('#campaignForm [name=name]').fill('Updated event');page.once('dialog',d=>d.accept());await page.locator('#saveCampaign').click();
  await page.waitForFunction(()=>document.querySelector('#campaignForm').hidden&&window.__mock.db.packages.filter(p=>p.special_campaign_id).every(p=>p.special_event==='Updated event'));
  assert.equal((await getDB()).offer_campaigns[0].ends_at,c.ends_at);
  assert((await getDB()).packages.filter(p=>p.special_campaign_id===c.id).every(p=>p.special_until===c.ends_at));
  await editCampaign(c.id).click();await page.locator('#campaignForm [name=days]').fill('21');page.once('dialog',d=>d.accept());await page.locator('#saveCampaign').click();
  await page.waitForFunction(()=>document.querySelector('#campaignForm').hidden);
  const revised=(await getDB()).offer_campaigns[0];assert(Date.parse(revised.ends_at)>Date.parse(c.ends_at));assert((await getDB()).packages.filter(p=>p.special_campaign_id===c.id).every(p=>p.special_until===revised.ends_at));
  assert.deepEqual((await getDB()).packages.filter(p=>p.special_campaign_id===c.id).map(p=>[p.id,p.price,p.special_price]),campaignLinked.map(p=>[p.id,p.price,p.special_price]));
  await editCampaign(c.id).click();
  await page.evaluate(()=>window.__mock.db.offer_campaigns[0].updated_at='2020-01-01T00:00:00Z');
  await page.locator('#campaignForm [name=name]').fill('Stale edit');page.once('dialog',d=>d.accept());await page.locator('#saveCampaign').click();
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Campaign changed elsewhere'));
  assert.equal((await getDB()).offer_campaigns[0].name,'Updated event');assert.equal((await getDB()).offer_campaigns[0].ends_at,revised.ends_at);
  await page.locator('#cancelCampaign').click();await editCampaign(c.id).click();
  page.once('dialog',d=>d.dismiss());await page.locator('#endCampaign').click();assert(Date.parse((await getDB()).offer_campaigns[0].ends_at)>Date.now());
  page.once('dialog',d=>d.accept());await page.locator('#endCampaign').click();await page.waitForFunction(()=>document.querySelector('#campaignForm').hidden&&window.__mock.db.packages.filter(p=>p.special_campaign_id).every(p=>Date.parse(p.special_until)<=Date.now()));
  assert.equal((await getDB()).packages.find(p=>p.id===0).price,900);
  // Existing individual offers still work, separate from campaign management.
  await page.locator('#packageList article').filter({has:page.locator('b',{hasText:/^Package 3$/})}).getByRole('button',{name:'Edit',exact:true}).click();
  await promo.fill('399');await duration.fill('7');await page.locator('#packageForm [name=specialEvent]').fill('Individual');
  await page.locator('#applySeason').click();await page.waitForFunction(()=>window.__mock.db.packages[2].special_price===399);
  await page.locator('#closePackageEditor').click();
  // Legacy unset type, typed creation, custom reusable type and filtered campaigns.
  const packageType=page.locator('#packageForm [name=serviceType]'),campaignType=page.locator('#campaignForm [name=serviceType]');
  await page.locator('#newPackage').click();
  assert.equal(await packageType.inputValue(),'00000000-0000-4000-8000-000000000101');
  await packageType.selectOption('__new_service__');
  await page.locator('#packageForm [name=customService]').fill('Color Grading');
  await page.locator('#packageCreateService').click();
  await page.waitForFunction(()=>window.__mock.db.service_types.some(t=>t.name==='Color Grading')&&document.querySelector('#packageServiceCreate').hidden);
  const customType=(await getDB()).service_types.find(t=>t.name==='Color Grading');
  assert.equal(await packageType.inputValue(),customType.id);
  await page.locator('#packageForm [name=packageName]').fill('Grading Test');
  await page.locator('#packageForm [name=price]').fill('1500');
  await page.locator('#savePackage').click();await page.waitForFunction(()=>window.__mock.db.packages.some(p=>p.name==='Grading Test'&&p.service_type_id));
  await page.waitForFunction(()=>document.querySelector('#packageFormTitle').textContent==='Edit package');
  assert.equal(await packageType.inputValue(),customType.id);await page.locator('#closePackageEditor').click();
  await page.locator('#newCampaign').click();
  await page.locator('#campaignForm [name=name]').fill('Grading campaign');await page.locator('#campaignForm [name=days]').fill('12');
  await campaignType.selectOption('__new_service__');await page.locator('#campaignForm [name=customService]').fill('color grading');
  await page.locator('#campaignCreateService').click();await page.waitForFunction(()=>document.querySelector('#campaignServiceCreate').hidden);assert.equal(await campaignType.inputValue(),customType.id);
  assert.equal((await getDB()).service_types.length,4);await page.locator('#saveCampaign').click();
  await page.waitForFunction(()=>document.querySelector('#campaignForm').hidden&&window.__mock.db.offer_campaigns.some(c=>c.name==='Grading campaign'));
  const typed=(await getDB()).offer_campaigns.find(c=>c.name==='Grading campaign');assert.equal(typed.service_type_id,customType.id);
  const offerSelect=page.locator('#packageForm [name=offerCampaign]');
  await page.locator('#packageList article').filter({has:page.locator('b',{hasText:/^Package 3$/})}).getByRole('button',{name:'Edit',exact:true}).click();
  assert.equal(await packageType.inputValue(),'');assert.equal(await offerSelect.locator('option').filter({hasText:'Grading campaign'}).count(),0);await page.locator('#closePackageEditor').click();
  await page.locator('#packageList article').filter({has:page.locator('b',{hasText:/^Grading Test$/})}).getByRole('button',{name:'Edit',exact:true}).click();
  await offerSelect.selectOption(typed.id);await promo.fill('999');await page.locator('#applySeason').click();
  await page.waitForFunction(()=>window.__mock.db.packages.find(p=>p.name==='Grading Test').special_price===999);
  await packageType.selectOption('00000000-0000-4000-8000-000000000102');await page.locator('#savePackage').click();await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('requires a different service type'));
  assert.equal((await getDB()).packages.find(p=>p.name==='Grading Test').service_type_id,customType.id);
  await page.locator('#closePackageEditor').click();await editCampaign(typed.id).click();await campaignType.selectOption('00000000-0000-4000-8000-000000000102');await page.locator('#saveCampaign').click();
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Linked packages use a different service type'));
  assert.equal((await getDB()).offer_campaigns.find(c=>c.id===typed.id).service_type_id,customType.id);
  await page.locator('#cancelCampaign').click();
  for(const width of [320,390,820,1100]){await page.setViewportSize({width,height:844});await editCampaign(typed.id).click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(await page.locator('#campaignForm [name=name]').isVisible());await page.locator('#cancelCampaign').click();}
  assert.deepEqual(errors,[]);console.log('PASS explicit campaign edit list, exact deadline preserved on rename, intentional duration change, cancel, stale version rejection, responsive form, campaign create, select, two original packages, separate discounts, edit and end confirmation, regular prices restored, individual special preserved, built-in/custom service types, typed package creation, legacy unset, reuse in campaign, compatibility filtering and rejected conflicting edits.');return;
  }
  assert.equal(await page.locator('#library article').count(),2);
  const red=page.locator('#library article').filter({hasText:'Red reel'});
  await page.waitForFunction(()=>document.querySelector('.reel-engagement-count')?.textContent.includes('12 likes'));
  await red.getByRole('button',{name:'Manage engagement for Red reel',exact:true}).click();
  await page.locator('#engagementDialog').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#managedLikes').textContent==='12');
  assert.equal(await page.locator('#managedComments').innerText(),'1');assert.equal(await page.locator('.managed-comment b').innerText(),'Guest <b>name</b>');
  assert.equal(await page.locator('.managed-comment p').innerText(),'<img src=x onerror=alert(1)> Nice work');assert.equal(await page.locator('.managed-comment img').count(),0);if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'engagement-390.png')});}
  // Cancel both destructive actions, then explicitly confirm scope.
  page.once('dialog',d=>d.dismiss());await page.locator('#resetLikes').click();assert.equal(await page.locator('#managedLikes').innerText(),'12');
  page.once('dialog',d=>{assert.match(d.message(),/other reels will not change/);return d.accept()});await page.locator('#resetLikes').click();await page.waitForFunction(()=>document.querySelector('#managedLikes').textContent==='0');assert(await page.locator('#resetLikes').isDisabled());assert.equal(await page.locator('#managedComments').innerText(),'1');
  page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Remove comment by Guest <b>name</b>'}).click();assert.equal(await page.locator('.managed-comment').count(),1);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Remove comment by Guest <b>name</b>'}).click();await page.waitForFunction(()=>document.querySelector('#managedComments').textContent==='0');
  assert.equal((await page.evaluate(()=>window.__mock.db.reel_comments)).length,1);assert.equal(await page.evaluate(()=>Object.values(window.__mock.likes).reduce((a,b)=>a+b,0)),4);
  await page.locator('#closeEngagement').click();assert(await page.locator('#engagementDialog').isHidden());assert.match(await red.locator('.reel-engagement-count').innerText(),/0 likes · 0 comments/);
  assert(await page.locator('#upload').isHidden());assert(await page.locator('#storageUsage').isHidden());
  assert.deepEqual(await page.locator('nav button').evaluateAll(bs=>bs.map(b=>b.dataset.view)),['new','reels','packages','bookings']);
  await page.locator('[data-view=new]').click();assert(await page.locator('#upload').isVisible());assert(await page.locator('#library').isHidden());
  assert(await page.locator('[data-wizard-step="1"]').isVisible());assert(await page.locator('#uploadSource').isVisible());assert(await page.locator('#compressionFields').isHidden());assert.equal(await page.locator('#youtubeSource,#upload [name=youtube],.source-options').count(),0);
  const step=()=>page.locator('#wizardStepLabel').innerText();
  const next=()=>page.locator('#wizardNext').click();
  const back=()=>page.locator('#wizardBack').click();
  const prepare=()=>page.locator('#prepareVideo').click();
  const movie=page.locator('#upload [name=movie]');
  assert.equal(await step(),'Step 1 of 4');if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'wizard-source-390.png')});
  await page.locator('#accountToggle').click();assert(await page.locator('#settings').isVisible());assert(await page.locator('#upload').isHidden());await page.locator('#storageValues').waitFor({state:'visible'});
  assert.equal(await page.locator('#storageUsed').innerText(),'30.55 MB');
  assert.equal(await page.locator('#storageRemaining').innerText(),'969.45 MB');
  assert.equal(await page.locator('#storageTitle').innerText(),'Supabase storage');
  assert.equal(await page.locator('#r2StorageTitle').innerText(),'Cloudflare R2 storage');
  assert.match(await page.locator('#r2StorageStatus').innerText(),/Not connected/);
  assert.equal(await page.locator('#r2AppLimit').innerText(),'8 GB (planned)');
  assert(await page.locator('#r2StorageValues').isHidden());assert.equal(r2Requests,0);
  await page.locator('#refreshR2Storage').click();assert.equal(r2Requests,0);
  await page.evaluate(()=>window.VW_R2_ENDPOINT='http://r2.example.invalid/api/');
  await page.locator('#refreshR2Storage').click();await page.waitForFunction(()=>document.querySelector('#r2StorageStatus').textContent.includes('unavailable'));assert.equal(r2Requests,0);
  await page.evaluate(()=>window.VW_R2_ENDPOINT='https://r2.example.invalid/api/');
  await page.locator('#refreshR2Storage').click();await page.locator('#r2StorageValues').waitFor({state:'visible'});
  assert.equal(r2Requests,1);assert.equal(await page.locator('#r2StorageUsed').innerText(),'2.25 GB');assert.equal(await page.locator('#r2StorageRemaining').innerText(),'5.75 GB');assert.equal(await page.locator('#r2AppLimit').innerText(),'8 GB');
  assert.equal(await page.locator('#storageUsed').innerText(),'30.55 MB');
  r2HttpStatus=503;await page.locator('#refreshR2Storage').click();await page.waitForFunction(()=>document.querySelector('#r2StorageStatus').textContent.includes('unavailable'));
  assert(await page.locator('#r2StorageValues').isHidden());
  r2HttpStatus=200;r2Response={usedBytes:null,limitBytes:8000000000};
  await page.locator('#refreshR2Storage').click();await page.waitForFunction(()=>document.querySelector('#r2StorageStatus').textContent.includes('unavailable'));assert(await page.locator('#r2StorageValues').isHidden());
  r2Response={usedBytes:9000000000,limitBytes:8000000000};
  await page.locator('#refreshR2Storage').click();await page.locator('#r2StorageValues').waitFor({state:'visible'});
  assert.equal(await page.locator('#r2StorageRemaining').innerText(),'0 MB');assert.match(await page.locator('#r2StorageSummary').innerText(),/At or above application limit/);
  await page.evaluate(()=>window.VW_R2_ENDPOINT='');
  await page.locator('#refreshR2Storage').click();await page.waitForFunction(()=>document.querySelector('#r2StorageStatus').textContent.includes('Not connected'));
  assert(await page.locator('#r2StorageValues').isHidden());

  await page.evaluate(()=>window.__mock.failStorageOnce=true);
  await page.locator('#refreshStorage').click();await page.waitForFunction(()=>document.querySelector('#storageStatus').textContent.includes('unavailable'));
  assert(await page.locator('#storageValues').isHidden());
  await page.locator('#refreshStorage').click();await page.locator('#storageValues').waitFor({state:'visible'});
  assert.equal(await page.locator('#storageUsed').innerText(),'30.55 MB');await page.locator('#settingsBack').click();assert(await page.locator('#upload').isVisible());

  const place=page.locator('#upload [name=place]'),newPlace=page.locator('#upload [name=new_place]'),description=page.locator('#upload [name=description]'),reelPackage=page.locator('#upload [name=package_id]');
  assert.equal(await page.locator('#upload [name=amount]').count(),0);
  for(const field of [place,reelPackage])assert.equal(await field.evaluate(el=>el.checkValidity()),false);
  assert.equal(await description.evaluate(el=>el.checkValidity()),true);
  const thumbnailMode=page.locator('#upload [name=thumbnail_mode]'),coverFile=page.locator('#upload [name=cover]');
  assert.equal(await thumbnailMode.inputValue(),'frame');assert(await coverFile.isDisabled());
  assert.equal(await page.locator('#upload [name=section],#upload [name=new_section]').count(),0);
  assert(await page.locator('#uploadSource').isVisible());assert(await page.locator('#storageChoice').isVisible());assert(await page.locator('[name=storage_provider][value=supabase]').isChecked());assert(await page.locator('[name=storage_provider][value=r2]').isDisabled());assert.equal(await thumbnailMode.inputValue(),'frame');await next();assert.equal(await step(),'Step 1 of 4');assert.match(await page.locator('#notice').innerText(),/Choose a video first/);
  await page.locator('[data-view=reels]').click();assert(await page.locator('#upload').isHidden());assert(await page.locator('#library').isVisible());
  const getDB=()=>page.evaluate(()=>window.__mock.db),getLog=()=>page.evaluate(()=>window.__mock.log);
  assert(await page.locator('#search').isVisible());assert(await page.locator('#galleryFilters').isHidden());
  assert(await page.locator('#out').isHidden());await page.locator('#accountToggle').click();assert(await page.locator('#settings').isVisible());assert(await page.locator('[data-settings-view=home]').isVisible());assert(await page.locator('[data-settings-view=content]').isVisible());assert(await page.locator('#out').isVisible());assert(await page.getByRole('link',{name:/View site/}).isVisible());await page.locator('#settingsBack').click();assert(await page.locator('#settings').isHidden());assert(await page.locator('#library').isVisible());
  assert.equal(await page.locator('#accountToggle').getAttribute('aria-pressed'),'false');
  await page.locator('#toggleGalleryFilters').click();assert(await page.locator('#galleryFilters').isVisible());await page.locator('#reelSort').selectOption('newest');assert.match(await page.locator('#library article').first().innerText(),/Blue reel/);assert.equal(await page.locator('#library aside').count(),0);
  await page.locator('#packageFilter').selectOption('0');assert.equal(await page.locator('#filterCount').innerText(),'2');assert.equal(await page.locator('#library article').count(),1);assert.match(await page.locator('#library article').innerText(),/Red reel/);
  await page.locator('#search').fill('missing');assert.equal(await page.locator('#library article').count(),0);assert.match(await page.locator('#empty').innerText(),/No matching/);await page.locator('#search').fill('');await page.locator('#packageFilter').selectOption('');await page.locator('#reelSort').selectOption('manual');
  await page.getByRole('button',{name:'Move Red reel down'}).click();await page.waitForFunction(()=>document.querySelector('#library article b')?.textContent==='Blue reel');assert.deepEqual((await getDB()).reels.map(r=>r.sort_order),[1,0]);
  await page.locator('#library article').filter({hasText:'Blue reel'}).getByRole('button',{name:'Edit',exact:true}).click();assert(await page.locator('#new').isVisible());assert.equal(await page.locator('#editorTitle').innerText(),'Edit Reel');assert(await page.locator('#legacyVideoHelp').isVisible());assert(await page.locator('#compressionFields').isHidden());assert.equal(await page.locator('#upload [name=youtube]').count(),0);assert.equal(await thumbnailMode.inputValue(),'keep');await next();await reelPackage.selectOption('2');await page.locator('#upload [name=title]').fill('Renamed blue');await next();await next();await page.getByRole('button',{name:'Save changes'}).click();await page.waitForFunction(()=>document.querySelector('#library article b')?.textContent==='Renamed blue');assert.equal((await getDB()).reels[1].title,'Renamed blue');assert.equal((await getDB()).reels[1].section,'Package 3');assert.equal((await getDB()).reels[1].amount,null);assert.equal((await getDB()).reels[1].place,null);
  // Create the tenth custom package from the Reel Details step without losing its draft.
  await page.locator('[data-view=new]').click();
  // A new uploaded MP4 with a new thumbnail, associated with the custom package.
  await page.evaluate(()=>{window.VW_R2_ENDPOINT='https://r2.example.invalid/api';updatePublish()});
  assert(await page.locator('[name=storage_provider][value=r2]').isEnabled());
  await page.locator('[name=storage_provider][value=r2]').check({force:true});await page.locator('[name=storage_provider][value=supabase]').check({force:true});
  assert(await page.locator('[name=storage_provider][value=supabase]').isChecked());
  await movie.setInputFiles({name:'bad.mp4',mimeType:'video/mp4',buffer:Buffer.from('invalid synthetic mp4')});assert(await page.locator('#processing').isHidden());assert.equal(await step(),'Step 1 of 4');await next();await page.locator('#upload [name=title]').fill('New upload');await place.selectOption({label:'＋ New Place…'});assert(await newPlace.isVisible());assert.equal(await newPlace.evaluate(el=>el.checkValidity()),false);await newPlace.fill('Kozhikode');await description.fill('A brand campaign test.');assert.equal(await step(),'Step 2 of 4');assert.equal(await page.locator('#upload [name=section],#upload [name=new_section]').count(),0);if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'inline-package-details-390.png')});
  await page.locator('#newUploadPackage').click();assert(await page.locator('#packageEditor').isVisible());assert.equal(await page.locator('#packageFormTitle').innerText(),'New package');if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'inline-package-popup-390.png')});
  await page.locator('#packageForm [name=packageName]').fill('Cancelled draft');await page.locator('#closePackageEditor').click();assert(await page.locator('#packageEditor').isHidden());assert.equal((await getDB()).packages.length,9);
  assert.equal(await page.locator('#upload [name=title]').inputValue(),'New upload');assert.equal(await newPlace.inputValue(),'Kozhikode');
  await page.locator('#newUploadPackage').click();await page.locator('#packageForm [name=packageName]').fill('Brand launch');await page.locator('#packageForm [name=price]').fill('1400');await page.locator('#packageForm [name=description]').fill('Social campaign and product video');
  await page.getByRole('button',{name:'Create package',exact:true}).click();await page.locator('#packageEditor').waitFor({state:'hidden'});const custom=(await getDB()).packages.find(p=>p.name==='Brand launch');assert.equal(custom.id,9);assert.equal(custom.description,'Social campaign and product video');assert.equal(await reelPackage.inputValue(),String(custom.id));assert.equal(await step(),'Step 2 of 4');assert.equal(await page.locator('#upload [name=title]').inputValue(),'New upload');assert.equal(await description.inputValue(),'A brand campaign test.');assert.equal(await newPlace.inputValue(),'Kozhikode');assert.equal(await movie.evaluate(e=>e.files[0].name),'bad.mp4');
  await next();assert.equal(await step(),'Step 3 of 4');assert(await page.locator('#compressionFields').isHidden());await page.waitForFunction(()=>document.querySelector('#thumbnailStatus').textContent.includes('Video frame unavailable'),{},{timeout:30000});assert(await page.locator('#useThumbnailFrame').isDisabled());await thumbnailMode.selectOption('custom');assert(await coverFile.isEnabled());await coverFile.setInputFiles({name:'custom.jpg',mimeType:'image/webp',buffer:fs.readFileSync(path.join(root,'assets/haldi.webp'))});assert(await page.locator('#upload [type=submit]').isDisabled());await back();await back();
  await page.locator('#upload [name=movie]').setInputFiles({name:'demo.mp4',mimeType:'video/mp4',buffer:videoFixture});assert.equal(await page.locator('#videoFileName').innerText(),'demo.mp4');assert.equal(await page.locator('#coverFileName').innerText(),'custom.jpg');assert.equal(await thumbnailMode.inputValue(),'custom');await next();await next();await thumbnailMode.selectOption('frame');await chooseFrame(page);await next();await prepare();await page.waitForFunction(()=>document.querySelector('#thumbnailStatus').textContent.includes('Selected frame ready'),{},{timeout:30000});assert(await page.locator('.previews img').isVisible());assert.match(await page.locator('.previews img').getAttribute('src'),/^blob:/);assert(await page.locator('#upload [type=submit]').isEnabled());const autoSizes=await page.locator('#thumbnailStatus').evaluate(e=>({...e.dataset}));assert.equal(+autoSizes.targetBytes,Math.floor(+autoSizes.originalBytes*.02));assert(+autoSizes.compressedBytes<=+autoSizes.originalBytes);assert.equal(autoSizes.metTarget,String(+autoSizes.compressedBytes<=+autoSizes.targetBytes));await page.evaluate(()=>{window.__mock.failUploadOnce=true});await page.locator('#upload [type=submit]').click();await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Uploading thumbnail…');assert(await page.locator('#publicationProgress').isVisible());assert.equal(await page.locator('#publicationBar').evaluate(el=>el.hasAttribute('value')),false);await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Publication not confirmed');assert.match(await page.locator('#publicationDetail').innerText(),/0 of 3 steps confirmed/);assert.equal((await getDB()).reels.length,2);assert.equal(await reelPackage.inputValue(),String(custom.id));
  await page.locator('#upload [type=submit]').click();await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Uploading video…'&&document.querySelector('#publicationDetail').textContent.includes('1 of 3 steps confirmed'));await page.waitForFunction(()=>document.querySelectorAll('#library article').length===3);assert.equal(await page.locator('#publicationStatus').innerText(),'Reel published');assert.equal(await page.locator('#publicationBar').evaluate(el=>el.value),3);assert.equal(await page.locator('#publicationBar').evaluate(el=>el.max),3);
  const uploaded=(await getDB()).reels.find(r=>r.title==='New upload');assert(uploaded.movie&&uploaded.cover&&uploaded.package_id===custom.id);assert.equal(uploaded.movie_provider,'supabase');assert(!r2Objects.has(uploaded.movie));assert.equal(uploaded.section,'Brand launch');assert.equal(uploaded.place,'Kozhikode');assert.equal(uploaded.amount,null);assert.equal(uploaded.description,'A brand campaign test.');assert((await place.locator('option').allTextContents()).includes('Kozhikode'));assert.match(await page.locator('#library article').filter({hasText:'New upload'}).innerText(),/Kozhikode[\s\S]*₹1,400/);assert.equal(uploaded.sort_order,2);assert.equal((await getLog()).filter(l=>l[0]==='upload').length,2);const automaticUpload=(await getLog()).find(l=>l[0]==='upload'&&l[1]===uploaded.cover);assert.equal(automaticUpload[2],'image/jpeg');assert.equal(automaticUpload[3],+autoSizes.compressedBytes);assert(automaticUpload[3]>0&&automaticUpload[3]<=5000000);
  // The new place appears in the reusable catalog.
  await page.locator('#accountToggle').click();await page.locator('[data-settings-view=places]').click();assert.match(await page.locator('#placeList').innerText(),/Kozhikode/);
  await page.locator('#placeForm [name=placeName]').fill('kozhikode');await page.getByRole('button',{name:'Add place',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('already saved'));
  assert.equal((await getDB()).places.length,1);
  await page.locator('#placeForm [name=placeName]').fill('Calicut');await page.getByRole('button',{name:'Add place',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#placeList').textContent.includes('Calicut'));
  await page.locator('[data-view=reels]').click();await page.locator('#library article').filter({hasText:'New upload'}).getByRole('button',{name:'Edit',exact:true}).click();assert.equal(await reelPackage.inputValue(),String(custom.id));assert.equal(await thumbnailMode.inputValue(),'keep');assert(await page.locator('[name=storage_provider][value=supabase]').isChecked());assert(await page.locator('[name=storage_provider][value=r2]').isDisabled());assert.equal(await place.inputValue(),'Kozhikode');assert.equal(await description.inputValue(),'A brand campaign test.');await movie.setInputFiles({name:'new.mp4',mimeType:'video/mp4',buffer:videoFixture});assert.equal(await thumbnailMode.inputValue(),'frame');assert(await page.locator('#processing').isHidden());await page.locator('#clearVideo').click();assert.equal(await page.locator('#videoFileName').innerText(),'Replace video');assert.equal(await thumbnailMode.inputValue(),'keep');await next();await place.selectOption('Calicut');await description.fill('Updated campaign');await next();await thumbnailMode.selectOption('custom');await coverFile.setInputFiles({name:'override.webp',mimeType:'image/webp',buffer:fs.readFileSync(path.join(root,'assets/haldi.webp'))});await next();await page.waitForFunction(()=>document.querySelector('#thumbnailStatus').textContent.includes('Custom thumbnail ready'));const customSizes=await page.locator('#thumbnailStatus').evaluate(e=>({...e.dataset}));assert(+customSizes.compressedBytes<+customSizes.originalBytes);assert.equal(+customSizes.targetBytes,Math.floor(+customSizes.originalBytes*.02));await page.getByRole('button',{name:'Save changes'}).click();await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Reel updated');const replacement=(await getDB()).reels.find(r=>r.id===uploaded.id);assert.notEqual(replacement.cover,uploaded.cover);assert.equal((await getLog()).find(l=>l[0]==='upload'&&l[1]===replacement.cover)[3],+customSizes.compressedBytes);assert.equal(replacement.movie,uploaded.movie);assert.equal(replacement.place,'Calicut');assert.equal(replacement.amount,null);assert.equal(replacement.description,'Updated campaign');await page.waitForFunction(cover=>window.__mock.log.some(l=>l[0]==='remove'&&l[1].includes(cover)),uploaded.cover);
  await page.locator('[data-view=reels]').click();await page.locator('#filter').selectOption('Brand launch');assert.equal(await page.locator('#library article').count(),1);await page.locator('#resetGalleryFilters').click();assert(await page.locator('#filterCount').isHidden());await page.locator('#toggleGalleryFilters').click();assert(await page.locator('#galleryFilters').isHidden());
  await page.locator('[data-view=packages]').click();assert.equal(await page.locator('#packageList article').count(),10);await page.locator('#packageList article').filter({hasText:'Package 1'}).getByRole('button',{name:'Edit',exact:true}).click();await page.locator('#packageForm [name=packageName]').fill('Cinematic Wedding');await page.locator('#packageForm [name=price]').fill('1200');await page.locator('#packageForm [name=featured]').selectOption(uploaded.id);assert.match(await page.locator('#featuredPreview').innerText(),/New upload/);await page.locator('#packageForm button.cta').click();await page.waitForFunction(()=>document.querySelector('#packageList article b')?.textContent==='Cinematic Wedding');const pkg=(await getDB()).packages[0];assert.equal(pkg.price,1200);assert.equal(pkg.reel_id,uploaded.id);await page.locator('#closePackageEditor').click();
  await page.getByRole('button',{name:'Move Cinematic Wedding down'}).click();await page.waitForFunction(()=>document.querySelector('#packageList article b')?.textContent==='Package 2');assert.deepEqual((await getDB()).packages.slice(0,2).map(p=>p.position),[1,0]);
  // Archive without deleting the linked reel. The original archived assignment remains editable.
  await page.getByRole('button',{name:'Archive Brand launch',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('#archivedPackageList article').length===1);assert.equal((await getDB()).packages.find(p=>p.id===custom.id).active,false);assert.equal((await getDB()).reels.find(r=>r.id===uploaded.id).package_id,custom.id);
  await page.locator('#packageSearch').fill('product video');assert.equal(await page.locator('#packageList article').count(),0);assert.equal(await page.locator('#archivedPackageList article').count(),1);await page.locator('#packageSearch').fill('');
  await page.getByRole('button',{name:'Move Cinematic Wedding up'}).click();await page.waitForFunction(()=>document.querySelector('#packageList article b')?.textContent==='Cinematic Wedding');const pkgOrder=(await getLog()).filter(l=>l[1]==='order_packages').at(-1);assert.equal(pkgOrder[2].length,10);assert(pkgOrder[2].includes(custom.id));
  await page.locator('[data-view=reels]').click();assert.equal(await page.locator('#upload [name=package_id] option').filter({hasText:'Brand launch'}).count(),0);
  await page.locator('#library article').filter({hasText:'New upload'}).getByRole('button',{name:'Edit',exact:true}).click();assert.equal(await page.locator('#upload [name=package_id]').inputValue(),String(custom.id));assert((await page.locator('#upload [name=package_id] option').allTextContents()).includes('Brand launch (Archived)'));await next();await next();await next();await page.getByRole('button',{name:'Save changes'}).click();await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Reel updated');assert.equal((await getDB()).reels.find(r=>r.id===uploaded.id).package_id,custom.id);assert.equal(await page.locator('#upload [name=package_id] option').filter({hasText:'Brand launch'}).count(),0);
  await page.locator('[data-view=packages]').click();await page.getByRole('button',{name:'Restore Brand launch',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('#packageList article').length===10);assert.equal((await getDB()).packages.find(p=>p.id===custom.id).active,true);await page.locator('[data-view=reels]').click();assert((await page.locator('#upload [name=package_id] option').allTextContents()).includes('Brand launch'));
  // Cancel and confirm package-only deletion, including an archived package.
  const mediaBeforeDelete=(await getLog()).filter(l=>l[0]==='remove').length;
  await page.locator('#library article').filter({hasText:'New upload'}).getByRole('button',{name:'Edit',exact:true}).click();
  await page.locator('[data-view=packages]').click();
  await page.locator('#packageList article').filter({hasText:'Brand launch'}).getByRole('button',{name:'Edit',exact:true}).click();await page.keyboard.press('Escape');assert(await page.locator('#packageEditor').isHidden());
  page.once('dialog',d=>{assert.match(d.message(),/published reels, thumbnails and videos will stay/);return d.dismiss()});
  await page.getByRole('button',{name:'Delete Brand launch',exact:true}).click();
  assert((await getDB()).packages.some(p=>p.id===custom.id));
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:'Delete Brand launch',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#packageList article').length===9);
  assert.equal(await page.locator('#packageFormTitle').innerText(),'New package');
  assert.equal((await getDB()).reels.find(r=>r.id===uploaded.id).package_id,null);
  assert.equal((await getDB()).reels.find(r=>r.id===uploaded.id).movie,uploaded.movie);
  await page.getByRole('button',{name:'Archive Package 9',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#archivedPackageList article').length===1);
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete Package 9',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#archivedPackageList article').length===0);
  assert.equal((await getDB()).packages.length,8);
  assert.equal((await getLog()).filter(l=>l[0]==='remove').length,mediaBeforeDelete);
  await page.locator('[data-view=new]').click();
  assert.equal(await page.locator('#upload [name=package_id]').inputValue(),'');
  assert.equal(await page.locator('#upload [name=package_id] option').filter({hasText:'Brand launch'}).count(),0);
  await next();await next();await next();await page.getByRole('button',{name:'Save changes'}).click();
  await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Reel updated');
  assert.equal((await getDB()).reels.find(r=>r.id===uploaded.id).package_id,null);
  await page.locator('#accountToggle').click();await page.locator('[data-settings-view=home]').click();await page.locator('#homeForm [name=headline]').fill('Film\nYour\nGreat\nMoments');await page.locator('#homeForm [name=intro]').fill('Your new intro.');await page.locator('#homeForm [name=cta]').fill('Watch our work');assert.match(await page.locator('#sample').innerText(),/Watch our work/);await page.locator('#homeForm button.cta').click();await page.waitForFunction(()=>document.querySelector('#notice')?.textContent==='Homepage saved.');assert.equal((await getDB()).homepage[0].headline,'Film\nYour\nGreat\nMoments');
  // All manifest fields are editable and grouped; stored overrides, search, changed-only upsert, validation and reset work.
  await page.locator('#accountToggle').click();await page.locator('[data-settings-view=content]').click();await page.locator('#copyForm').waitFor({state:'visible'});const manifest=await page.evaluate(()=>window.vwCopyDefaults);assert.equal(await page.locator('[data-copy-key]').count(),Object.keys(manifest).length);assert.equal(await page.locator('[data-copy-key=footer_tagline]').inputValue(),'Stored footer tagline');
  const searchCopy=page.locator('#copySearch'),saveCopy=page.locator('#copyForm .copy-save').first();await searchCopy.fill('Brand name');await page.locator('[data-copy-key=brand]').fill('Synthetic brand name');await searchCopy.fill('About studio description');assert.equal(await page.locator('#copyFields .copy-row:visible').count(),1);await page.locator('[data-copy-key=home_about_description]').fill('Synthetic about description');assert.match(await page.locator('#copyDirty').innerText(),/2 unsaved/);await saveCopy.click();await page.waitForFunction(()=>document.querySelector('#notice').textContent==='Website text saved.');const copyLog=(await getLog()).filter(l=>l[0]==='upsert').at(-1);assert.deepEqual(copyLog[2].map(r=>r.key).sort(),['brand','home_about_description']);assert(await saveCopy.isDisabled());
  await searchCopy.fill('Call and WhatsApp number');await page.locator('[data-copy-key=contact_phone]').fill('fake');await saveCopy.click();await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('valid international phone'));assert.equal((await getDB()).site_copy.find(r=>r.key==='contact_phone'),undefined);await page.locator('[data-copy-key=contact_phone]').fill('+1 202 555 0145');await saveCopy.click();await page.waitForFunction(()=>window.__mock.db.site_copy.some(r=>r.key==='contact_phone'&&r.value==='+1 202 555 0145'));
  await searchCopy.fill('Home menu');await page.locator('[data-copy-key=nav_home]').fill(' ');await saveCopy.click();await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('cannot be empty'));assert.equal((await getDB()).site_copy.find(r=>r.key==='nav_home'),undefined);await page.getByRole('button',{name:'Reset Home menu to default',exact:true}).click();assert(await saveCopy.isDisabled());
  await searchCopy.fill('Brand name');await page.getByRole('button',{name:'Reset Brand name to default',exact:true}).click();assert.equal(await page.locator('[data-copy-key=brand]').inputValue(),manifest.brand.value);await saveCopy.click();await page.waitForFunction(()=>window.__mock.db.site_copy.find(r=>r.key==='brand')?.value===window.vwCopyDefaults.brand.value);await searchCopy.fill('');
  // Delete a reference and ensure the synthetic FK clears it and only unreferenced media is removed.
  await page.locator('[data-view=reels]').click();page.once('dialog',d=>d.accept());await page.locator('#library article').filter({hasText:'New upload'}).getByRole('button',{name:'Remove'}).click();await page.waitForFunction(()=>document.querySelectorAll('#library article').length===2);await page.waitForFunction(movie=>window.__mock.log.some(l=>l[0]==='remove'&&l[1].includes(movie)),uploaded.movie);assert.equal((await getDB()).packages[0].reel_id,null);assert((await getLog()).some(l=>l[0]==='remove'&&l[1].includes(uploaded.movie)));
  await page.waitForFunction(()=>Number(document.querySelector('#storageBar').value.toFixed(6))===Number((Object.values(window.__mock.media).reduce((a,b)=>a+b,0)/10000000).toFixed(6)));
  await page.locator('#accountToggle').click();await page.evaluate(()=>window.__mock.media['large-synthetic-file']=1100000000);
  await page.locator('#refreshStorage').click();await page.waitForFunction(()=>document.querySelector('#storageBar').value===100);
  assert.equal(await page.locator('#storageRemaining').innerText(),'0 MB');
  assert.match(await page.locator('#storageSummary').innerText(),/At or above reference limit/);
  await page.evaluate(()=>delete window.__mock.media['large-synthetic-file']);
  await page.locator('#refreshStorage').click();await page.waitForFunction(()=>document.querySelector('#storageBar').value<100);
  // An offer updates the original package, never creates a separate entry.
  await page.locator('[data-view=packages]').click();await page.locator('#newPackage').click();
  await page.locator('#packageForm [name=packageName]').fill('Birthday Reel');
  await page.locator('#packageForm [name=price]').fill('1599');
  await page.getByRole('button',{name:'Create package',exact:true}).click();
  await page.waitForFunction(()=>window.__mock.db.packages.some(p=>p.name==='Birthday Reel'));
  await page.waitForFunction(()=>document.querySelector('#packageFormTitle').textContent==='Edit package');
  const original=(await getDB()).packages.find(p=>p.name==='Birthday Reel'),count=(await getDB()).packages.length;
  const promo=page.locator('#packageForm [name=offerPrice]'),duration=page.locator('#packageForm [name=renewDays]');
  assert(await promo.isVisible());await promo.fill('1599');await page.getByRole('button',{name:'Start special',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('must be lower'));
  await promo.fill('999');await duration.fill('14');await page.locator('#packageForm [name=specialEvent]').fill('Christmas Special');
  await page.getByRole('button',{name:'Start special',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#applySeason').textContent==='Update offer');
  let db2=await getDB(),row=db2.packages.find(p=>p.id===original.id);assert.equal(db2.packages.length,count);assert.equal(row.price,1599);assert.equal(row.special_price,999);assert.equal(row.special_event,'Christmas Special');
  assert.equal(await page.locator('#packageList article').filter({has:page.locator('b',{hasText:/^Birthday Reel$/})}).count(),1);
  await promo.fill('899');await duration.fill('21');await page.locator('#packageForm [name=specialEvent]').fill('New Year Offer');await page.getByRole('button',{name:'Update offer',exact:true}).click();
  await page.waitForFunction(()=>window.__mock.db.packages.find(p=>p.name==='Birthday Reel').special_price===899);
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Special offer saved'));
  await page.locator('#closePackageEditor').click();await page.evaluate(()=>{window.__originalNow=Date.now;Date.now=()=>window.__originalNow()+22*86400000});
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('#packageList article')).some(a=>a.textContent.includes('Birthday Reel')&&!a.textContent.includes('New Year Offer')));
  await page.locator('[data-view=new]').click();assert((await page.locator('#upload [name=package_id] option').allTextContents()).includes('Birthday Reel'));
  await page.locator('[data-view=packages]').click();await page.locator('#packageList article').filter({has:page.locator('b',{hasText:/^Birthday Reel$/})}).getByRole('button',{name:'Edit',exact:true}).click();
  assert.equal(await page.locator('#packageForm [name=price]').inputValue(),'1599');
  await page.getByRole('button',{name:'End offer',exact:true}).click();
  await page.waitForFunction(()=>window.__mock.db.packages.find(p=>p.name==='Birthday Reel').special_until===null);
  assert.equal((await getDB()).packages.find(p=>p.id===original.id).price,1599);
  await page.evaluate(()=>{Date.now=window.__originalNow});await page.locator('#closePackageEditor').click();
  for(const width of [320,390,820,1280]){await page.setViewportSize({width,height:800});await page.locator('#accountToggle').click();assert(await page.locator('#settings').isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'settings-'+width+'.png')});await page.locator('[data-view=packages]').click();assert(await page.locator('#packageEditor').isHidden());await page.locator('#newPackage').click();assert(await page.locator('#packageEditor').isVisible());assert(await page.locator('#packageEditor').evaluate(el=>{const b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}));if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'package-popup-'+width+'.png')});await page.locator('#closePackageEditor').click();}
  for(const viewport of [{width:320,height:700},{width:390,height:844},{width:820,height:1180},{width:1280,height:800}]){await page.setViewportSize(viewport);for(const view of ['new','reels','packages','bookings']){await page.locator('[data-view='+view+']').click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${view} overflow at ${viewport.width}px`);}}
  if(process.env.VW_SCREENSHOTS){await page.locator('#notice').waitFor({state:'hidden'});fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});for(const viewport of [{width:320,height:700},{width:390,height:844},{width:1280,height:800}]){await page.setViewportSize(viewport);for(const view of ['new','reels','packages','bookings']){await page.locator('[data-view='+view+']').click();await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,view+'-'+viewport.width+'.png'),fullPage:true});}}await page.emulateMedia({colorScheme:'dark'});await page.setViewportSize({width:390,height:844});for(const view of ['new','reels','packages','bookings']){await page.locator('[data-view='+view+']').click();await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,view+'-390-dark.png'),fullPage:true});}}
  // A page reload and a new tab in the same browser context restore editor access.
  await page.reload();await page.locator('#studio').waitFor({state:'visible'});assert(await page.locator('#login').isHidden());
  // A revoked editor must never be restored.
  await page.evaluate(()=>localStorage.setItem('synthetic-revoked','1'));
  await page.reload();await page.locator('#login').waitFor({state:'visible'});assert(await page.locator('#studio').isHidden());
  assert.equal(await page.evaluate(()=>localStorage.getItem('synthetic-auth')),null);
  await page.evaluate(()=>localStorage.removeItem('synthetic-revoked'));
  await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#access [name=password]').fill('synthetic-password');await page.locator('#access button.cta').click();await page.locator('#studio').waitFor({state:'visible'});
  await page.locator('#accountToggle').click();await page.locator('#out').click();await page.locator('#login').waitFor({state:'visible'});await page.reload();await page.locator('#login').waitFor({state:'visible'});assert(await page.locator('#studio').isHidden());
  // Place deletion is explicit and preserves the published Reel. Reauthenticate after the sign-out test.
  await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#access [name=password]').fill('synthetic-password');await page.locator('#access button.cta').click();await page.locator('#studio').waitFor({state:'visible'});
  await page.locator('#accountToggle').click();await page.locator('[data-settings-view=places]').click();
  await page.locator('#placeForm [name=placeName]').fill('Remove unused');
  await page.locator('#placeForm button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#placeList').textContent.includes('Remove unused'));
  page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Delete Remove unused',exact:true}).click();
  assert(await page.getByRole('button',{name:'Delete Remove unused',exact:true}).isVisible());
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete Remove unused',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#placeList').textContent.includes('Remove unused'));
  // Sign out again before exercising the zero-package login flow.
  await page.locator('#accountToggle').click();await page.locator('#out').click();await page.locator('#login').waitFor({state:'visible'});
  await page.goto(origin+'/admin/index.html?empty=1');await page.locator('#login').waitFor({state:'visible'});await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#access [name=password]').fill('synthetic-password');await page.locator('#access button.cta').click();await page.locator('#studio').waitFor({state:'visible'});await page.locator('#accountToggle').click();await page.locator('#storageValues').waitFor({state:'visible'});assert.equal(await page.locator('#storageUsed').innerText(),'0 MB');assert.equal(await page.locator('#storageRemaining').innerText(),'1 GB');assert.equal(await page.locator('#upload [name=package_id] option').count(),1);await page.locator('[data-view=packages]').click();assert.equal(await page.locator('#packageList article').count(),0);assert(await page.locator('#emptyPackages').isVisible());assert(await page.locator('#packageEditor').isHidden());await page.locator('#newPackage').click();assert.equal(await page.locator('#packageFormTitle').innerText(),'New package');await page.locator('#packageForm [name=packageName]').fill('First custom package');await page.locator('#packageForm [name=price]').fill('999');await page.getByRole('button',{name:'Create package',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('#packageList article').length===1);await page.locator('#closePackageEditor').click();await page.locator('[data-view=new]').click();assert((await page.locator('#upload [name=package_id] option').allTextContents()).includes('First custom package'));
  // Existing legacy linked reel is seeded, not newly created by the upload-only UI.
  assert.equal(await page.locator('#upload [name=youtube],.source-options').count(),0);
  await page.evaluate(()=>{const pack=window.__mock.db.packages[0];window.__mock.db.reels.push({id:'40000000-0000-4000-8000-000000000099',title:'Linked reel',section:pack.name,youtube:'abcdefghijk',movie:null,movie_provider:'supabase',cover:'legacy-test.jpg',package_id:pack.id,place:null,description:'',sort_order:0});window.__mock.media['legacy-test.jpg']=1024});
  await page.evaluate(()=>refresh());await page.locator('[data-view=reels]').click();
  const linked=(await getDB()).reels.find(r=>r.title==='Linked reel');assert.equal(linked.youtube,'abcdefghijk');
  await page.locator('#library article').filter({hasText:'Linked reel'}).getByRole('button',{name:'Edit',exact:true}).click();assert(await page.locator('#legacyVideoHelp').isVisible());assert.equal(await thumbnailMode.inputValue(),'keep');
  await page.evaluate(()=>window.VW_R2_ENDPOINT='https://r2.example.invalid/api');
  assert(await page.locator('#upload [name=movie]').isVisible());assert(await page.locator('#storageChoice').isHidden());
  await page.evaluate(()=>{window.__mock.compressions=0;window.compressReel=async(file,{onProgress,signal})=>{window.__mock.compressions++;onProgress(.25,1);await new Promise(r=>setTimeout(r,350));if(signal.aborted)throw Error('Cancelled');onProgress(.75,1);await new Promise(r=>setTimeout(r,350));return new File([file],'converted.mp4',{type:'video/mp4'})}});
  await movie.setInputFiles({name:'converted.mov',mimeType:'video/quicktime',buffer:videoFixture});assert(await page.locator('#storageChoice').isVisible());await page.locator('[name=storage_provider][value=r2]').check({force:true});assert.equal(await page.evaluate(()=>window.__mock.compressions),0);await next();assert.equal(await page.evaluate(()=>window.__mock.compressions),0);await next();await chooseFrame(page);await next();assert.equal(await page.evaluate(()=>window.__mock.compressions),0);assert(await page.locator('#prepareVideo').isVisible());await prepare();await page.waitForFunction(()=>document.querySelector('#size').textContent.includes('Compressing 25%'));assert(await page.locator('#processing progress').isVisible());assert.equal(await page.locator('#processing progress').evaluate(p=>p.value),.25);if(process.env.VW_SCREENSHOTS)await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'wizard-compression-390.png')});await page.waitForFunction(()=>document.querySelector('#thumbnailStatus').textContent.includes('Selected frame ready'));assert.equal(await page.evaluate(()=>window.__mock.compressions),1);
  assert.match(await page.locator('#reviewSummary').innerText(),/Cloudflare R2 storage/);
  await page.getByRole('button',{name:'Save changes'}).click();await page.waitForFunction(()=>document.querySelector('#publicationStatus').textContent==='Reel updated');const converted=(await getDB()).reels.find(r=>r.id===linked.id);assert(converted.movie);assert.equal(converted.youtube,null);assert.equal(converted.movie_provider,'r2');assert(r2Objects.has(converted.movie));assert.equal(await page.evaluate(key=>window.__mock.media[key],converted.movie),undefined);
  await page.locator('[data-view=reels]').click();await page.locator('#library article').filter({hasText:'Linked reel'}).getByRole('button',{name:'Edit',exact:true}).click();
  assert.match(await page.locator('.previews video').getAttribute('src'),new RegExp('/media/'+converted.movie));
  await page.locator('#clearReel').click();
  const orphanSup='30000000-0000-4000-8000-000000000001.mp4',orphanR2='30000000-0000-4000-8000-000000000002.mp4',stale='30000000-0000-4000-8000-000000000003.mp4',shared='30000000-0000-4000-8000-000000000004.mp4';
  await page.evaluate(({orphanSup,stale,shared})=>{
   window.__mock.media[orphanSup]=1234567;window.__mock.media[stale]=2000;window.__mock.media[shared]=3000;
   const base=window.__mock.db.reels[0];
   for(let i=0;i<2;i++)window.__mock.db.reels.push({...base,id:'shared-'+i,title:'Shared fixture '+i,movie:shared,movie_provider:'supabase'});
  },{orphanSup,stale,shared});
  r2Objects.set(orphanR2,Buffer.alloc(1234));
  r2Objects.set('30000000-0000-4000-8000-000000000005.mp4',Buffer.alloc(1024));
  await page.locator('#accountToggle').click();
  await page.waitForFunction(()=>document.querySelector('#supabaseFilesStatus').textContent.includes('videos ·'));
  await page.waitForFunction(()=>document.querySelector('#r2FilesStatus').textContent.includes('videos ·'));
  assert.equal(await page.locator('#r2FilesList article').count(),3);
  assert.match(await page.locator('#r2FilesList article').filter({hasText:'Linked reel'}).innerText(),/Published reel/);
  assert.match(await page.locator('#supabaseFilesList article').filter({hasText:orphanSup}).innerText(),/1.23 MB/);
  assert(await page.locator('#supabaseFilesList article').filter({hasText:shared}).getByRole('button',{name:/Delete/}).isDisabled());
  assert.equal(await page.locator('.inventory-files video').count(),0);
  // Cancel precise orphan deletion; then recheck a formerly orphan file now linked to a reel.
  page.once('dialog',d=>{assert.match(d.message(),new RegExp(orphanSup));return d.dismiss()});
  await page.locator('#supabaseFilesList article').filter({hasText:orphanSup}).getByRole('button',{name:/Delete/}).click();
  assert.equal(await page.evaluate(k=>window.__mock.media[k],orphanSup),1234567);
  await page.evaluate(stale=>{const base=window.__mock.db.reels[0];window.__mock.db.reels.push({...base,id:'new-ref',title:'New reference',movie:stale,movie_provider:'supabase'})},stale);
  page.once('dialog',d=>d.accept());await page.locator('#supabaseFilesList article').filter({hasText:stale}).getByRole('button',{name:/Delete/}).click();
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('now used by a reel'));
  assert.equal(await page.evaluate(k=>window.__mock.media[k],stale),2000);
  page.once('dialog',d=>d.accept());await page.locator('#supabaseFilesList article').filter({hasText:orphanSup}).getByRole('button',{name:/Delete/}).click();
  await page.waitForFunction(()=>document.querySelector('#notice').textContent==='Video deletion verified.');
  assert.equal(await page.evaluate(k=>window.__mock.media[k],orphanSup),undefined);
  page.once('dialog',d=>d.accept());await page.locator('#r2FilesList article').filter({hasText:orphanR2}).getByRole('button',{name:/Delete/}).click();
  await page.waitForFunction(()=>!document.querySelector('#r2FilesList').textContent.includes('30000000-0000-4000-8000-000000000002.mp4'));
  assert(!r2Objects.has(orphanR2));
  // A linked storage video requires an explicit whole-reel confirmation.
  page.once('dialog',d=>{assert.match(d.message(),/Remove the published reel “Linked reel” from the website/);return d.accept()});
  await page.locator('#r2FilesList article').filter({hasText:'Linked reel'}).getByRole('button',{name:/Delete/}).click();
  await page.waitForFunction(()=>!window.__mock.db.reels.some(r=>r.title==='Linked reel'));
  for(let i=0;i<40&&r2Objects.has(converted.movie);i++)await page.waitForTimeout(100);
  assert(!r2Objects.has(converted.movie));assert(r2Operations.some(([verb,id])=>verb==='DELETE'&&id===converted.movie));
  // Provider failures hide stale rows rather than reporting an empty bucket.
  await page.waitForFunction(()=>document.querySelector('#notice').textContent==='Reel removed and video deletion verified.'&&!document.querySelector('#supabaseFilesRefresh').disabled&&!document.querySelector('#supabaseFilesStatus').textContent.includes('Checking'));
  await page.evaluate(()=>window.__mock.failInventoryOnce=true);
  await page.locator('#supabaseFilesRefresh').click();await page.waitForFunction(()=>document.querySelector('#supabaseFilesStatus').textContent.includes('Could not load a complete'));assert.equal(await page.locator('#supabaseFilesList article').count(),0);
  await page.locator('#supabaseFilesRefresh').click();await page.waitForFunction(()=>document.querySelector('#supabaseFilesStatus').textContent.includes('videos ·'));
  r2HttpStatus=503;await page.locator('#r2FilesRefresh').click();await page.waitForFunction(()=>document.querySelector('#r2FilesStatus').textContent.includes('Could not load a complete'));assert.equal(await page.locator('#r2FilesList article').count(),0);
  r2HttpStatus=200;await page.locator('#r2FilesRefresh').click();await page.waitForFunction(()=>document.querySelector('#r2FilesStatus').textContent.includes('video ·'));
  // More than 100 metadata objects fetch all backend pages and show 25 at a time.
  await page.evaluate(()=>{for(let i=0;i<101;i++){const key='40000000-0000-4000-8000-'+String(i).padStart(12,'0')+'.mp4';window.__mock.media[key]=1000}});
  await page.locator('#supabaseFilesRefresh').click();await page.waitForFunction(()=>document.querySelector('#supabaseFilesStatus').textContent.includes('103 videos'));
  assert.equal(await page.locator('#supabaseFilesList article').count(),25);assert.equal(await page.locator('#supabaseFilesPage').innerText(),'1 / 5');
  await page.locator('#supabaseFilesNext').click();assert.equal(await page.locator('#supabaseFilesPage').innerText(),'2 / 5');
  assert.deepEqual(errors,[]);console.log('PASS isolated mobile/desktop Studio login and persistent session, revoked editor, explicit sign-out, gallery filter/sort/reorder, package-derived sections and inline package creation, explicit compressed JPEG frame selection, custom cover compression, exact output-byte upload and cleanup, upload progress/error/retry, upload/edit/remove, custom package create/description/featured/order/archive/restore/delete from 0 and 10 packages with reel retention, homepage and all manifest website copy, search/validation/reset, required new reel details, package-only pricing, places catalog and editable descriptions, legacy compatibility, independent Supabase and R2 usage with disconnected/connected/error handling, R2 and Supabase explicit Step 2 storage selection, R2 upload/preview/removal and legacy Supabase retention, authenticated storage inventory pagination and precise orphan/linked deletion, engagement counts, comment removal and like reset, refresh and errors, seasonal packages, automatic expiry, renewal and regular conversion, linked discount offers, standalone original price validation and renewal, event labels and preservation, and overflow checks.');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
