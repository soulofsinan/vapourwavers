'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};
const colorNames=['red','green','blue'],colors=['#f02020','#20ee30','#2040ff'];
const films=colors.map((color,i)=>({id:'fixture-'+colorNames[i],title:'Fixture '+colorNames[i],cover:colorNames[i]+'.png',movie:colorNames[i]+'.webm',package_id:null,section:'Test',sort_order:i,created_at:new Date(2026,10,i+1).toISOString()}));
const posters=colors.map(color=>execFileSync('python',['-c','from PIL import Image;import sys;Image.new(\"RGB\",(180,320),sys.argv[1]).save(sys.stdout.buffer,format=\"PNG\")',color]));
const movie=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=purple:s=90x160:r=12:d=3','-c:v','libvpx','-pix_fmt','yuv420p','-f','webm','pipe:1']);
const server=http.createServer((req,res)=>{const p=path.join(root,new URL(req.url,'http://local').pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))});
const locateColor=(buffer,x,y,w,h,c)=>{
 const script='from PIL import Image\nimport sys,io,json\nim=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB")\nx,y,w,h,c=map(int,sys.argv[1:])\npts=[]\nfor yy in range(y+int(h*.30),y+int(h*.65)):\n for xx in range(x+5,x+w-5):\n  rgb=im.getpixel((xx,yy)); others=[rgb[j] for j in range(3) if j!=c]\n  if rgb[c]>80 and rgb[c]>max(others)*1.55: pts.append((xx,yy))\nif not pts: print("null")\nelse:\n mx=sum(p[0] for p in pts)/len(pts);my=sum(p[1] for p in pts)/len(pts)\n print(json.dumps(min(pts,key=lambda p:(p[0]-mx)**2+(p[1]-my)**2)))';
 return JSON.parse(execFileSync('python',['-c',script,x,y,w,h,c],{input:buffer}).toString());
};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';let browser;
 try{
  for(const mode of process.env.WEBGL_ONLY==='1'?[true]:process.env.CSS_ONLY==='1'?[false]:[false,true]){
   browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox',...(mode?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl'])]});
   const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce',deviceScaleFactor:1});
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true}));
   await ctx.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();const p=path.join(root,url.pathname);if(!fs.existsSync(p)||!fs.statSync(p).isFile())return route.fulfill({status:404,body:''});return route.fulfill({status:200,contentType:types[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)})});
   await ctx.route('https://hcxxcqytnkdvdztnonjw.supabase.co/**',route=>{
    const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'apikey,content-type','access-control-allow-private-network':'true'};
    if(req.method()==='OPTIONS')return route.fulfill({status:200,headers,body:''});
    if(req.method()==='POST')return route.fulfill({status:200,headers,contentType:'application/json',body:u.pathname.endsWith('reel_engagement')?'{"like_count":0,"comment_count":0,"liked":false,"comments":[]}':'[]'});
    if(u.pathname.startsWith('/rest/v1/'))return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/reels')?films:u.pathname.endsWith('/site_copy')&&process.env.HOME_CARD_TEST_SIZE?[{key:'home_deck_size',value:process.env.HOME_CARD_TEST_SIZE}]:[])});
    if(u.pathname.endsWith('.webm'))return route.fulfill({status:200,headers,contentType:'video/webm',body:movie});
    const poster=posters[colorNames.indexOf(path.basename(u.pathname,'.png'))];
    if(poster)return route.fulfill({status:200,headers,contentType:'image/png',body:poster});
    return route.abort();
   });
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const open=async()=>{await page.goto(base+'index.html');await page.waitForFunction(()=>window.stageItems?.length===3&&document.querySelector('.deck [data-slot=front]')?.dataset.reelId);if(process.env.HOME_CARD_TEST_SIZE)await page.waitForFunction(size=>document.querySelector('.deck').dataset.homeDeckSize===size,process.env.HOME_CARD_TEST_SIZE);if(mode)await page.waitForFunction(()=>document.querySelector('.deck').classList.contains('lit')&&document.querySelector('.deck').dataset.renderedCards==='3');else assert.equal(await page.locator('.deck canvas').count(),0);await page.waitForTimeout(400)};
   async function verify(id){await page.waitForURL(u=>u.pathname.endsWith('/reels.html')&&u.searchParams.get('reel')===id);const title=films.find(r=>r.id===id).title;await page.waitForFunction(t=>document.querySelector('.reel-title').textContent===t,title);assert.equal(await page.locator('.reel-media video').getAttribute('aria-label'),'Video: '+title);assert((await page.locator('.reel-media video').getAttribute('src')).endsWith(id.replace('fixture-','')+'.webm'));await page.waitForFunction(()=>document.querySelector('.reel-media video')?.readyState>=2);assert.equal(await page.locator('dialog[open]').count(),0);if(await page.locator('.reel-media video').evaluate(v=>v.paused))await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.reel-media video').currentTime>.1);assert.equal(new URL(page.url()).searchParams.get('reel'),id)}
   for(const slot of ['front','left','right']){
    await open();const card=page.locator('.deck [data-slot='+slot+']'),id=await card.getAttribute('data-reel-id'),c=colorNames.indexOf(id.replace('fixture-',''));assert(c>=0);
    const bounds=await page.locator('.deck').boundingBox();const clip=[Math.max(0,Math.floor(bounds.x)),Math.max(0,Math.floor(bounds.y)),Math.floor(bounds.width),Math.floor(bounds.height)];
    let point=null;
    for(let tries=0;tries<12&&!point;tries++){const screenshot=await page.screenshot();if(process.env.VW_SCREENSHOTS)fs.writeFileSync(process.env.VW_SCREENSHOTS+"-"+slot+".png",screenshot);point=locateColor(screenshot,...clip,c);if(!point)await page.waitForTimeout(250)}
    assert(point,'Could not identify visible '+slot+' '+id+' pixels');await page.touchscreen.tap(...point);await verify(id);console.log('PASS '+(mode?'WebGL':'CSS')+' '+slot+' actual colored surface opens '+id);
   }
   if(!mode){await open();const front=page.locator('.deck [data-slot=front]'),first=await front.getAttribute('data-reel-id');const b=await front.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-65,y,{steps:8});await page.mouse.up();assert(new URL(page.url()).pathname.endsWith('/index.html'));assert.notEqual(await page.locator('.deck [data-slot=front]').getAttribute('data-reel-id'),first);const target=await page.locator('.deck [data-slot=front]').getAttribute('data-reel-id');await page.locator('.deck [data-slot=front]').press('Enter');await verify(target);console.log('PASS swipe rotates, keyboard opens exact reel')}
   assert.deepEqual(errors,[]);await ctx.close();await browser.close();browser=null;
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
