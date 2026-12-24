'use strict';
// Isolated browser smoke tests for the Studio. All database and file operations are mocked.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const videoFixture=Buffer.from(fs.readFileSync(path.join(__dirname,'public.browser.cjs'),'utf8').match(/const video=Buffer\.from\('([^']+)'\s*,\s*'base64'\)/)[1],'base64');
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
 const reel1={id:'4ee00000-0000-4000-8000-000000000001',title:'Red reel',section:'Wedding',movie:'5ee00000-0000-4000-8000-000000000001.mp4',youtube:null,cover:'6ee00000-0000-4000-8000-000000000001.jpg',package_id:0,amount:3210,place:null,description:'',sort_order:0,created_at:'2026-12-22T08:00:00Z'};
 const reel2={id:'4ee00000-0000-4000-8000-000000000002',title:'Blue reel',section:'Birthday',movie:null,youtube:'9bZkp7q19f0',cover:'6ee00000-0000-4000-8000-000000000002.jpg',package_id:1,amount:null,place:null,description:'',sort_order:1,created_at:'2026-12-23T08:00:00Z'};
 const empty=location.search.includes('empty=1');
 const db={places:[],reels:empty?[]:[reel1,reel2],packages:empty?[]:Array.from({length:9},(_,id)=>({id,name:'Package '+(id+1),price:900+id,position:id,reel_id:id===0?reel1.id:null,active:true,description:'',special_until:null,special_base_id:null,special_event:null,special_original_price:null,special_price:null,special_merged_into:null})),site_copy:empty?[]:[{key:'footer_tagline',value:'Stored footer tagline'}],homepage:[{id:1,headline:'Your\nMoments,\nOur\nCreativity!',intro:'Make great films.',cta:'Explore gallery'}]};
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
   signInWithPassword:async()=>{localStorage.setItem('synthetic-auth','1');return ok({})},
   signOut:async()=>{localStorage.removeItem('synthetic-auth');return ok({})},
   signUp:async()=>ok({}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})
  },
  rpc:async(fn,args)=>{if(fn==='register_place')return ok({name:canonicalPlace(args.p_name)});if(fn==='delete_place'){const linked=db.reels.filter(r=>r.place===args.p_name);if(linked.length!==args.p_expected_reels||!db.places.some(p=>p.name===args.p_name))return {data:null,error:{message:'The number of linked reels changed. Refresh and confirm again.'}};linked.forEach(r=>r.place=null);db.places=db.places.filter(p=>p.name!==args.p_name);log.push(['rpc',fn,clone(args)]);return ok(linked.length);}if(fn==='gallery_engagement')return ok(args.p_reel_ids.filter(id=>db.reels.some(r=>r.id===id)).map(id=>({reel_id:id,like_count:likes[id]||0,comment_count:db.reel_comments.filter(c=>c.reel_id===id).length})));if(fn==='reset_reel_likes'){likes[args.p_reel_id]=0;log.push(['rpc',fn,args.p_reel_id]);return ok({like_count:0})}if(fn==='is_editor')return ok(localStorage.getItem('synthetic-auth')==='1'&&localStorage.getItem('synthetic-revoked')!=='1');if(fn==='media_storage_usage'){if(window.__mock.failStorageOnce){window.__mock.failStorageOnce=false;return {data:null,error:{message:'Synthetic storage unavailable'}}}return ok({bytes_used:Object.values(media).reduce((a,b)=>a+b,0),object_count:Object.keys(media).length,unknown_count:0})}if(fn==='create_package'||fn==='create_seasonal_package'||fn==='create_linked_seasonal_offer'){const id=Math.max(-1,...db.packages.map(p=>p.id))+1;const row={id,name:args.p_name,price:args.p_price,description:args.p_description,active:true,special_until:fn==='create_package'?null:new Date(Date.now()+args.p_days*86400000).toISOString(),special_base_id:args.p_base_id??null,special_event:args.p_event??null,special_original_price:args.p_original_price??null,special_price:null,special_merged_into:null,reel_id:null,position:Math.max(-1,...db.packages.map(p=>p.position))+1};db.packages.push(row);log.push(['rpc',fn,clone(args)]);return ok(id===0?row:[row]);}if(fn==='set_package_offer'){const row=db.packages.find(p=>p.id===args.p_id);if(!row||row.price!==args.p_expected_price||row.special_until!==args.p_expected_until||row.special_price!==args.p_expected_offer)return {data:null,error:{message:'Package changed'}};row.special_price=args.p_days==null?null:args.p_price;row.special_event=args.p_days==null?null:args.p_event;row.special_until=args.p_days==null?null:new Date(Date.now()+args.p_days*86400000).toISOString();log.push(['rpc',fn,clone(args)]);return ok(row);}if(fn==='set_package_special'){const row=db.packages.find(p=>p.id===args.p_id);if(!row||row.special_until!==args.p_expected_until)return {data:null,error:{message:'Package expiry changed'}};row.special_until=args.p_days==null?null:new Date(Date.now()+args.p_days*86400000).toISOString();if(args.p_days==null){row.special_base_id=null;row.special_event=null;row.special_original_price=null}log.push(['rpc',fn,clone(args)]);return ok(row);}const kind=fn.slice(6);if(!['packages','reels'].includes(kind))throw Error(fn);const key=kind==='packages'?'position':'sort_order';if(args.ids.length!==db[kind].length)throw Error('Incomplete order');args.ids.forEach((id,i)=>db[kind].find(r=>r.id===id)[key]=i);log.push(['rpc',fn,clone(args.ids)]);return ok(null)},
  from:table=>new Q(table),storage:{from:()=>({getPublicUrl:name=>({data:{publicUrl:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2260%22%3E%3Crect width=%2240%22 height=%2260%22 fill=%22%23cccccc%22/%3E%3C/svg%3E'}}),upload:async(name,blob)=>{await new Promise(r=>setTimeout(r,180));if(window.__mock.failUploadOnce){window.__mock.failUploadOnce=false;return {data:null,error:{message:'Synthetic upload connection lost'}}}media[name]=blob.size;log.push(['upload',name,blob.type,blob.size]);return ok({path:name})},remove:async(names)=>{names.forEach(name=>delete media[name]);log.push(['remove',clone(names)]);return ok(names)}})}
 });
})();`;
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{const u=route.request().url();if(new URL(u).origin===origin&&new URL(u).pathname==='/admin/auth.js')return route.fulfill({contentType:'text/javascript',body:mock});if(new URL(u).origin===origin&&new URL(u).pathname==='/data.js')return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'data.js'),'utf8').replace(/window\.VW_R2_ENDPOINT = '[^']*';/, "window.VW_R2_ENDPOINT = '';")});if(u===origin+'/admin/compressor.js')return route.fulfill({contentType:'text/javascript',body:'window.compressReel=async()=>{throw new Error("unexpected compression in test")};'});if(!u.startsWith(origin+'/'))return route.abort();return route.continue()});
  let r2Requests=0,r2Response={usedBytes:2250000000,limitBytes:8000000000},r2HttpStatus=200;const r2Objects=new Map(),r2Operations=[];
  await page.route('https://r2.example.invalid/**',async route=>{
   const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET, PUT, DELETE, OPTIONS','access-control-allow-headers':'authorization, accept, content-type','cache-control':'no-store'};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   const url=new URL(route.request().url()),method=route.request().method();
   if(url.pathname.includes('/media/'))return route.fulfill({status:200,headers,contentType:'video/mp4',body:videoFixture});
   if(url.pathname.includes('/upload/')){
    assert.equal(route.request().headers().authorization,'Bearer synthetic-access-token');
    const key=url.pathname.split('/').pop();
    if(method==='PUT'){
     assert.equal(route.request().headers()['content-type'],'video/mp4');
     const body=route.request().postDataBuffer();assert(body.length>0);
     r2Objects.set(key,body);r2Operations.push(['PUT',key]);
     return route.fulfill({status:201,headers,contentType:'application/json',body:JSON.stringify({key,size:body.length})});
    }
    if(method==='DELETE'){
     r2Objects.delete(key);r2Operations.push(['DELETE',key]);
     return route.fulfill({status:200,headers,contentType:'application/json',body:'{"removed":true}'});
    }
    throw Error('Unexpected media method');
   }
   assert.equal(method,'GET');assert.equal(route.request().url(),'https://r2.example.invalid/api/usage');
   assert.equal(route.request().headers().authorization,'Bearer synthetic-access-token');
   r2Requests++;
   return route.fulfill({status:r2HttpStatus,headers,contentType:'application/json',body:JSON.stringify(r2Response)});
  });
  await page.goto(origin+'/admin/index.html');await page.locator('#login').waitFor({state:'visible'});await page.locator('#access [name=email]').fill('test@example.invalid');await page.locator('#access [name=password]').fill('synthetic-password');await page.locator('#access button.cta').click();await page.locator('#studio').waitFor({state:'visible'});
  const getDB=()=>page.evaluate(()=>window.__mock.db);
  await page.locator('#accountToggle').click();await page.locator('[data-settings-view=places]').click();
  await page.locator('#placeForm [name=placeName]').fill('Remove unused');await page.locator('#placeForm button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#placeList').textContent.includes('Remove unused'));
  page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Delete Remove unused',exact:true}).click();assert(await page.getByRole('button',{name:'Delete Remove unused',exact:true}).isVisible());
  page.once('dialog',d=>{assert.match(d.message(),/No reels use this place/);return d.accept()});await page.getByRole('button',{name:'Delete Remove unused',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#placeList').textContent.includes('Remove unused'));
  await page.locator('#placeForm [name=placeName]').fill('Used place');await page.locator('#placeForm button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#placeList').textContent.includes('Used place'));
  await page.evaluate(()=>{window.__mock.db.reels[0].place='Used place'});
  await page.reload();await page.locator('#studio').waitFor({state:'visible'});await page.locator('#accountToggle').click();await page.locator('[data-settings-view=places]').click();
  // Mock database is page-local, so create a persistent test via normal Studio inputs instead.
  await page.locator('#placeForm [name=placeName]').fill('Used place');await page.locator('#placeForm button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#placeList').textContent.includes('Used place'));
  await page.evaluate(()=>{window.__mock.db.reels[0].place='Used place';window.__mock.db.places.push({name:'Refresh trigger'})});
  await page.locator('#placeForm [name=placeName]').fill('Refresh trigger');await page.locator('#placeForm button[type=submit]').click();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('#placeList article')).some(x=>x.textContent.includes('Used place')&&x.textContent.includes('1 reel')));
  const before=(await getDB()).reels[0];
  page.once('dialog',d=>{assert.match(d.message(),/remove the place label from 1 reel/);return d.accept()});await page.getByRole('button',{name:'Delete Used place',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#placeList').textContent.includes('Used place'));
  const after=(await getDB()).reels[0];assert.deepEqual(after,{...before,place:null});
  await page.locator('[data-view=new]').click();assert(!(await page.locator('#upload [name=place] option').allTextContents()).includes('Used place'));assert((await page.locator('#upload [name=place] option').allTextContents()).includes('＋ New Place…'));
  assert.deepEqual(errors,[]);console.log('PASS place delete with explicit confirmation, preserving published reel and picker');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
