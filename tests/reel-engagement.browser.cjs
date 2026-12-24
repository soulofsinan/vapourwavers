'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const films=ids.map((id,i)=>({id,title:'Film '+(i+1),section:'Films',youtube:'abcdefghijk',cover:null,sort_order:i,package_id:null}));
const likes=new Map(ids.map(id=>[id,new Set()])),comments=new Map(ids.map(id=>[id,[]]));
comments.get(ids[0]).push({id:'existing',name:'<img src=x onerror=alert(1)>',body:'<script>alert(1)</script>',created_at:'2026-12-01T12:00:00Z'});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 let browser,fail=false,rate=false,mutations=0;
 const calls=[];
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox',...(process.env.VW_ENGAGEMENT_WEBGL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]});
  async function createContext(options={}){
   const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce',...options});
   await ctx.addInitScript(()=>{let n=0;Math.random=()=>++n/1000000000;Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true})});
   await ctx.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   await ctx.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({status:200,body:'fixture'}));
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',async route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    const reply=(result,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(result)});
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='GET')return reply(u.pathname.endsWith('/reels')?films:[]);
    assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,undefined);assert(req.headers().apikey.startsWith('sb_publishable_'));
    const fn=u.pathname.split('/').pop(),args=req.postDataJSON();calls.push({fn,args});
    if(fail)return reply({message:'unavailable'},503);
    if(fn==='gallery_engagement')return reply(args.p_reel_ids.map(id=>({reel_id:id,like_count:likes.get(id).size,comment_count:comments.get(id).length})));
    const id=args.p_reel_id,token=args.p_token;
    assert(ids.includes(id));assert.match(token,/^[\w-]{36}$/);
    if(fn==='reel_engagement')return reply({like_count:likes.get(id).size,liked:likes.get(id).has(token),comment_count:comments.get(id).length,comments:comments.get(id)});
    mutations++;
    if(rate)return reply({message:'Too many interactions',code:'PT429'},429);
    if(fn==='set_reel_like'){args.p_liked?likes.get(id).add(token):likes.get(id).delete(token);return reply({like_count:likes.get(id).size,liked:args.p_liked})}
    if(fn==='submit_reel_comment'){comments.get(id).unshift({id:'new'+mutations,name:args.p_name||'Anonymous',body:args.p_body,created_at:new Date().toISOString()});return reply({status:'published'})}
    throw Error('Unexpected RPC '+fn);
   });
   return ctx;
  }
  const ctx=await createContext(),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'gallery.html');await page.waitForFunction(()=>document.querySelectorAll('.gallery-engagement:not([hidden])').length===2);
  assert.deepEqual(await page.locator('.gallery-like-count').allTextContents(),['0','0']);
  await page.getByRole('button',{name:'Watch Film 1'}).click();
  await page.waitForFunction(()=>!document.querySelector('.reel-like').disabled);
  await page.getByRole('button',{name:'Like reel',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.reel-like-count').textContent==='1');
  assert.equal(await page.locator('.reel-like').getAttribute('aria-pressed'),'true');
  const token=await page.evaluate(()=>localStorage.getItem('vw.engagement.token'));assert(likes.get(ids[0]).has(token));
  await page.getByRole('button',{name:'Open comments'}).click();
  await page.locator('.engagement-dialog[open]').waitFor();
  await page.waitForFunction(()=>document.querySelector('.engagement-comments-list').textContent.includes('<script>alert(1)</script>'));
  assert.equal(await page.locator('.engagement-comments-list img, .engagement-comments-list script').count(),0);
  const bounds=await page.locator('.engagement-dialog').boundingBox();
  assert(bounds.x>=0&&bounds.width<=390&&bounds.y>=0&&bounds.y+bounds.height<=844+1);
  await page.keyboard.press('ArrowDown');assert.equal(await page.locator('.reel-title').textContent(),'Film 1');
  await page.locator('#engagement-body').fill('Great edit! <b>nice</b>');
  await page.getByRole('button',{name:'Post',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.engagement-status').textContent==='Comment posted.');
  assert.equal(comments.get(ids[0])[0].name,'Anonymous');
  assert.equal(await page.locator('.engagement-comments-list article').count(),2);assert.equal(await page.locator('.engagement-comments-list b').count(),0);
  assert.equal(await page.locator('.reel-comment-count').textContent(),'2');
  rate=true;await page.locator('#engagement-body').fill('Rate limited');await page.getByRole('button',{name:'Post',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.engagement-status').textContent.includes('Too many interactions'));
  assert.equal(await page.locator('#engagement-body').inputValue(),'Rate limited');assert.equal(comments.get(ids[0]).length,2);rate=false;
  await page.getByRole('button',{name:'Close comments'}).click();assert(!await page.locator('.engagement-dialog').isVisible());
  await page.locator('.reel-feed').evaluate(f=>f.scrollTop=f.clientHeight);
  await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Film 2'&&!document.querySelector('.reel-like').disabled);
  assert.equal(await page.locator('.reel-like-count').textContent(),'0');
  await page.locator('.reel-feed').evaluate(f=>f.scrollTop=0);
  await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Film 1'&&!document.querySelector('.reel-like').disabled);
  assert.equal(await page.locator('.reel-like').getAttribute('aria-pressed'),'true');
  await page.reload();await page.waitForFunction(()=>document.querySelector('.reel-like-count').textContent==='1');
  assert.equal(await page.evaluate(()=>localStorage.getItem('vw.engagement.token')),token);
  await page.getByRole('button',{name:'Unlike reel'}).click();await page.waitForFunction(()=>document.querySelector('.reel-like-count').textContent==='0');
  await page.getByRole('button',{name:'Like reel',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.reel-like-count').textContent==='1');
  await page.goto(base+'gallery.html');await page.waitForFunction(()=>document.querySelector('.gallery-like-count').textContent==='1');
  await page.goto(base+'index.html');await page.waitForFunction(()=>document.querySelectorAll('.card-likes:not([hidden])').length===2);
  assert.deepEqual(await page.locator('.card-likes:not([hidden]) em').allTextContents(),['1','0']);
  assert.equal(await page.evaluate(()=>window.stageItems[0].likeCount),1);assert.equal(await page.evaluate(()=>window.stageItems[1].likeCount),0);
  if(process.env.VW_ENGAGEMENT_WEBGL)await page.waitForFunction(()=>document.querySelector('.deck').classList.contains('lit'));
  if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'home-likes.png')});}
  fail=true;await page.reload();await page.waitForFunction(()=>document.querySelectorAll('.deck button:not([hidden])').length===2);await page.waitForTimeout(400);assert.equal(await page.locator('.card-likes:not([hidden])').count(),0);fail=false;
  await page.goto(base+'gallery.html');await page.waitForFunction(()=>document.querySelector('.gallery-like-count').textContent==='1');
  fail=true;await page.reload();await page.waitForFunction(()=>document.querySelectorAll('.gallery button').length===2);await page.waitForTimeout(400);assert.equal(await page.locator('.gallery-engagement:not([hidden])').count(),0);fail=false;
  await page.setViewportSize({width:1280,height:800});await page.goto(base+'reels.html?reel='+ids[0]);await page.getByRole('button',{name:'Open comments'}).click();
  await page.waitForFunction(()=>document.querySelector('.engagement-comments-list article'));
  const desktop=await page.locator('.engagement-dialog').boundingBox();assert(desktop.width<=490&&desktop.x>0);
  if(process.env.VW_SCREENSHOTS){fs.mkdirSync(process.env.VW_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VW_SCREENSHOTS,'engagement-desktop.png')})}
  assert.deepEqual(errors,[]);
  await ctx.close();
  const privateCtx=await createContext();await privateCtx.addInitScript(()=>{Storage.prototype.setItem=function(){throw new Error('Storage denied')}});
  const blocked=await privateCtx.newPage();await blocked.goto(base+'reels.html?reel='+ids[0]);await blocked.waitForFunction(()=>document.querySelector('.reel-like-count').textContent==='1');
  assert(await blocked.locator('.reel-like').isDisabled());await blocked.getByRole('button',{name:'Open comments'}).click();await blocked.waitForFunction(()=>document.querySelector('.engagement-status').textContent.includes('Enable browser storage'));assert(await blocked.locator('.engagement-submit').isDisabled());
  await privateCtx.close();assert.equal(mutations,5);
  console.log('PASS local browser engagement: verified counts, persistent token, immediate public anonymous comment, safe text, rate limit, modal keyboard/scroll, mobile/desktop and storage-denied read-only.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
