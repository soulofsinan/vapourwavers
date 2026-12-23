const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  await page.addScriptTag({path:path.join(__dirname,'../admin/thumbnail-compressor.js')});
  const res=await page.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=800;const ctx=canvas.getContext('2d');const image=ctx.createImageData(canvas.width,canvas.height);
   let x=12345678;for(let i=0;i<image.data.length;i+=4){x=(Math.imul(x,1664525)+1013904223)>>>0;image.data[i]=x&255;image.data[i+1]=(x>>>8)&255;image.data[i+2]=(x>>>16)&255;image.data[i+3]=255}ctx.putImageData(image,0,0);
   const png=await new Promise(r=>canvas.toBlob(r,'image/png'));
   const result=await window.compressThumbnail(png);
   const decoded=await createImageBitmap(result.blob);const dims=[decoded.width,decoded.height];decoded.close();
   const thumb=document.createElement('canvas');thumb.width=200;thumb.height=240;thumb.getContext('2d').fillRect(0,0,200,240);
   const tiny=await new Promise(r=>thumb.toBlob(r,'image/jpeg',.6));const small=await window.compressThumbnail(tiny);
   const gone=new AbortController();gone.abort();let aborted=false,bad=false;
   try{await window.compressThumbnail(png,{signal:gone.signal})}catch(e){aborted=e.name==='AbortError'}
   try{await window.compressThumbnail(new Blob(['not an image'],{type:'image/jpeg'}))}catch{bad=true}
   return {source:png.size,out:result.blob.size,met:result.metTarget,target:result.targetBytes,type:result.blob.type,dims,small:{source:tiny.size,out:small.blob.size,met:small.metTarget,target:small.targetBytes},bad,aborted}
  });
  assert.equal(res.target,Math.floor(res.source*.02));assert(res.met);assert(res.out<=res.target);assert.equal(res.type,'image/jpeg');assert(Math.min(...res.dims)>=200);assert.equal(res.small.met,false);assert(res.small.out<=res.small.source);assert(res.small.out>res.small.target);assert(res.bad&&res.aborted);
  console.log('PASS thumbnail target with real encoded PNG/JPEG, decodable result, tiny-file best effort, corruption and cancellation:',JSON.stringify(res));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
