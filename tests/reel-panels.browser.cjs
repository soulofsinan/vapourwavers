'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
// Entirely synthetic silent frames, never downloaded from a real Reel.
const video=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=90x160:r=12:d=3','-an','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const films=ids.map((id,i)=>({id,title:'Fixture film '+(i+1),movie:'fixture'+i+'.webm',section:'Films',description:'Published description '+(i+1)+'\nSecond line.',package_id:null}));
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://local'),file=path.join(root,url.pathname);
 if(url.pathname.endsWith('.webm')){res.setHeader('content-type','video/webm');return res.end(video)}
 if(!file.startsWith(root)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('content-type',types[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));
});
(async()=>{
 let browser;await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-webgl']});
  const cases=[{width:1440,height:900},{width:1024,height:768},{width:768,height:1024,touch:true},{width:1024,height:1366,touch:true},{width:1180,height:820,touch:true},{width:390,height:844,touch:true,phone:true},{width:844,height:390,touch:true,phone:true}];
  for(const {width,height,touch=false,phone=false} of cases){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
   await ctx.addInitScript(()=>{Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true});});
   const comments=[{id:'synthetic',name:'Fixture visitor',body:'A local comment.',created_at:'2026-12-01T12:00:00Z'}];
   let submitted=0;
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',r=>{
    const req=r.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    const reply=result=>r.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(result)});
    if(req.method()==='OPTIONS')return r.fulfill({status:200,headers,body:''});
    if(u.pathname.endsWith('.webm'))return r.fulfill({status:200,headers,contentType:'video/webm',body:video});
    if(req.method()==='GET')return reply(u.pathname.endsWith('/reels')?films:[]);
    if(u.pathname.endsWith('/rpc/reel_engagement'))return reply({like_count:2,comment_count:comments.length,liked:false,comments});
    if(u.pathname.endsWith('/rpc/submit_reel_comment')){
     const a=req.postDataJSON();assert.equal(a.p_reel_id,ids[0]);assert.equal(a.p_body,'Local fixture reply');submitted++;
     comments.unshift({id:'synthetic-new',name:'Anonymous',body:a.p_body,created_at:'2026-12-01T12:00:00Z'});return reply({status:'published'});
    }
    return reply([]);
   });
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'/reels.html?reel='+ids[0]);
   await page.locator('.reel-theater').waitFor();
   await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2&&document.querySelector('.reel-comment-count').textContent==='1');
   assert.equal(await page.locator('.reel-title').textContent(),'Fixture film 1');
   const filmBefore=await page.locator('.reel-surface').boundingBox();
   await page.evaluate(()=>{window.fixtureVideo=document.querySelector('video');window.fixtureMedia=fixtureVideo.currentSrc;});
   if(!(await page.locator('video').evaluate(v=>v.paused)))await page.getByRole('button',{name:'Pause',exact:true}).click();
   async function geometry(panelName){
    const g=await page.evaluate(name=>{
     const r=s=>document.querySelector(s).getBoundingClientRect().toJSON(),dlg=document.querySelector(name);
     const buttons=[...document.querySelectorAll('.reel-action-stack button:not([hidden])')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.getBoundingClientRect().toJSON());
     return{film:r('.reel-surface'),panel:r(name),nav:r('.mobile-nav'),buttons,modal:dlg.matches(':modal'),scroll:document.documentElement.scrollWidth,w:innerWidth,h:innerHeight};
    },panelName);
    assert.equal(g.modal,phone,JSON.stringify(g));
    assert(g.panel.left>=-1&&g.panel.right<=g.w+1&&g.panel.top>=-1&&g.panel.bottom<=g.h+1,JSON.stringify(g));
    if(phone){assert(g.panel.bottom>=g.h-2);assert(g.panel.top>0)}
    else {
     assert(Math.abs(g.film.width/g.film.height-9/16)<.02,JSON.stringify(g));
     assert(g.nav.right<=g.film.left+1&&g.film.right+4<=g.panel.left,JSON.stringify(g));
     assert(g.film.top>=-1&&g.film.bottom<=g.h+1,JSON.stringify(g));
     assert(g.buttons.every(b=>b.right<=g.panel.left+1&&b.left>=g.nav.right-1),JSON.stringify(g));
     assert(g.film.left+g.film.width/2<filmBefore.x+filmBefore.width/2,JSON.stringify(g));
    }
    assert(g.scroll<=g.w+1,JSON.stringify(g));
   }
   const trigger=page.getByRole('button',{name:'Open comments'}),comment=page.locator('#reel-comments-panel'),desc=page.locator('#reel-description-panel');
   await trigger.click();await comment.waitFor();await comment.getByText('A local comment.').waitFor();
   await geometry('#reel-comments-panel');
   await page.keyboard.press('ArrowDown');assert.equal(await page.locator('.reel-title').textContent(),'Fixture film 1');
   await page.locator('#engagement-body').fill('Local fixture reply');await comment.getByRole('button',{name:'Post',exact:true}).click();
   await comment.getByText('Local fixture reply',{exact:true}).waitFor();assert.equal(submitted,1);
   assert.equal(await page.evaluate(()=>document.querySelector('video')===fixtureVideo&&fixtureVideo.currentSrc===fixtureMedia&&fixtureVideo.paused),true);
   if(width===1440){
    await page.locator('#engagement-body').fill('Unsaved draft');
    await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.querySelector('#reel-comments-panel').matches(':modal'));
    assert.equal(await page.locator('#engagement-body').inputValue(),'Unsaved draft');
    await page.setViewportSize({width,height});await page.waitForFunction(()=>!document.querySelector('#reel-comments-panel').matches(':modal'));
    assert.equal(await page.locator('#engagement-body').inputValue(),'Unsaved draft');
    await geometry('#reel-comments-panel');
   }
   await page.keyboard.press('Escape');await comment.waitFor({state:'hidden'});
   assert.equal(await trigger.getAttribute('aria-expanded'),'false');
   assert.equal(await trigger.evaluate(e=>document.activeElement===e),true);
   const summary=page.locator('.reel-description summary');
   await summary.click();
   if(phone){assert.equal(await page.locator('.reel-description p:not(.reel-offer-terms)').isVisible(),true);assert.equal(await desc.isVisible(),false);await summary.click()}
   else {
    await desc.waitFor();assert.equal(await desc.locator('.reel-description-text').textContent(),'Published description 1\nSecond line.');
    await geometry('#reel-description-panel');
    await trigger.click();await comment.waitFor();assert.equal(await desc.isVisible(),false);
    await comment.getByRole('button',{name:'Close comments'}).click();await comment.waitFor({state:'hidden'});
    await summary.click();await desc.waitFor();await desc.getByRole('button',{name:'Close description'}).click();await desc.waitFor({state:'hidden'});
    assert.equal(await summary.evaluate(e=>document.activeElement===e),true);
   }
   if(touch)await page.locator('.reel-feed').evaluate(f=>f.scrollTop=f.scrollTop>f.clientHeight/2?0:f.clientHeight);
   else await page.keyboard.press('ArrowDown');
   await page.waitForFunction(()=>document.querySelector('.reel-title').textContent==='Fixture film 2');
   assert(page.url().endsWith('reel='+ids[1]));
   await summary.click();
   assert.equal(phone?await page.locator('.reel-description p:not(.reel-offer-terms)').textContent():await desc.locator('.reel-description-text').textContent(),'Published description 2\nSecond line.');
   assert.deepEqual(errors,[]);
   await ctx.close();
  }
  console.log('PASS local silent Reels: desktop/iPad right-side Comments and Description, no video/rail overlap, phone modal/details, comment submission, draft through resize, focus, navigation and playback.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
