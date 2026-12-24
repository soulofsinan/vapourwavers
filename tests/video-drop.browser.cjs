const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.VW_PLAYWRIGHT||'playwright');
const src=fs.readFileSync('admin/studio.js','utf8');
const card=src.slice(src.indexOf('function syncFileCards(){'),src.indexOf('function updatePublish(){'));
const wiring=src.slice(src.indexOf('function sourceFileChanged(){'),src.indexOf('fields.sizeMB.onchange'));
const html=fs.readFileSync('admin/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace('</body>',`<script src="video-drop.js"></script><script>
const $=s=>document.querySelector(s),form=$('#upload'),fields=form.elements;
let editing=null,lastVideoSource=null,videoDrop=null,thumbnailMode={value:'frame'};
let calls=0;
const preview=(el,url)=>{el.src=url||'';el.hidden=!url;}, mb=n=>(n/1000000).toFixed(2)+' MB', discardVideo=()=>{};
const applyThumbnailMode=()=>{},updatePublish=()=>{calls++;syncFileCards();$('#clearVideo').hidden=!fields.movie.files.length;};
const syncSourceMode=()=>updatePublish(),resetWizardResult=()=>{},resetManualThumbnail=()=>{};
${card}
${wiring}
$('#clearVideo').onclick=()=>{fields.movie.value='';videoDrop.reset();sourceFileChanged()};
$('#sessionCheck').hidden=true;$('#studio').hidden=false;
document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!=='new');
document.querySelectorAll('[data-wizard-step]').forEach(el=>el.hidden=el.dataset.wizardStep!=='1');
window.changeCount=()=>calls;
window.drag=(spec,target='#videoDropZone')=>{
 const data=new DataTransfer();
 for(const [name,type,size] of spec)data.items.add(new File([new Uint8Array(size)],name,{type}));
 const el=document.querySelector(target);const event=new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data});
 el.dispatchEvent(event);return event.defaultPrevented;
};
</script></body>`);
const server=http.createServer((req,res)=>{
 const {pathname}=new URL(req.url,'http://local');
 if(pathname==='/admin/index.html'){res.setHeader('Content-Type','text/html');res.end(html);return;}
 if(!/^\/(?:admin\/)?[\w.-]+\.(css|js)$/.test(pathname)||!fs.existsSync('.'+pathname)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',pathname.endsWith('.js')?'text/javascript':'text/css');res.end(fs.readFileSync('.'+pathname));
});
(async()=>{
 let browser;
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium'});
  for(const [width,touch] of [[320,true],[390,true],[820,true],[1100,false]]){
   const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:touch,isMobile:touch});
   const page=await ctx.newPage();page.setDefaultTimeout(10000);await page.route('https://**/*',route=>route.abort());
   await page.goto('http://127.0.0.1:'+server.address().port+'/admin/index.html');
   const zone=page.locator('#videoDropZone'),input=page.locator('[name=movie]');
   await zone.waitFor();
   assert.ok(await zone.evaluate(el=>el.scrollWidth<=el.clientWidth));
   if(process.env.ARTIFACT_DIR)await page.screenshot({path:process.env.ARTIFACT_DIR+'/video-drop-'+width+'.png'});
   const chooser=page.waitForEvent('filechooser');
   if(touch)await input.tap();else await input.focus().then(()=>page.keyboard.press('Space'));
   await (await chooser).setFiles({name:'picker.mov',mimeType:'video/quicktime',buffer:Buffer.from('local fixture')});
   await page.waitForFunction(()=>document.querySelector('#videoFileName').textContent==='picker.mov');
   assert.equal(await page.evaluate(()=>drag([['dropped.mp4','video/mp4',4]])),true);
   await page.getByText('Selected: dropped.mp4. Not uploaded yet.').waitFor();
   assert.equal(await input.evaluate(e=>e.files[0].name),'dropped.mp4');
   assert.match(await page.locator('.video-preview video').getAttribute('src'),/^blob:/);
   const prev=await page.evaluate(()=>changeCount());
   await page.evaluate(()=>drag([['bad.pdf','application/pdf',4]]));
   await page.getByText('Choose an MP4 or MOV video.',{exact:true}).waitFor();
   assert.equal(await input.evaluate(e=>e.files[0].name),'dropped.mp4');
   await page.evaluate(()=>drag([['a.mp4','video/mp4',4],['b.mp4','video/mp4',4]]));
   await page.getByText('Choose one MP4 or MOV video at a time.',{exact:true}).waitFor();
   await page.evaluate(()=>drag([['empty.mov','video/quicktime',0]]));
   await page.getByText('The selected video is empty.',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>changeCount()),prev);
   assert.equal(await page.evaluate(()=>drag([['outside.mp4','video/mp4',4]],'#videoHeading')),true);
   assert.match(page.url(),/admin\/index.html$/);
   assert.equal(await input.evaluate(e=>e.files[0].name),'dropped.mp4');
   await input.setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid')});
   await page.getByText('Choose an MP4 or MOV video.',{exact:true}).waitFor();
   assert.equal(await input.evaluate(e=>e.files[0].name),'dropped.mp4');
   assert.equal(await page.locator('[name=storage_provider]:checked').inputValue(),'r2');
   await page.locator('#clearVideo').click();assert.equal(await input.evaluate(e=>e.files.length),0);
   assert.equal(await page.locator('#videoDropStatus').textContent(),'');
   assert.equal(await page.locator('#upload [type=submit]').isVisible(),false);
   await ctx.close();
  }
  console.log('Passed video drop/picker, invalid and multiple/empty files, no outside navigation, provider preserved, preview and no publish; 320/390/820/1100.');
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
