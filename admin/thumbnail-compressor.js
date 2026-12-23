// Client-side cover compression. 2% of the source image's bytes, not a
// JPEG quality slider. Keep enough pixels for a usable card/share thumbnail.
(()=>{
 const TYPES=['image/jpeg','image/png','image/webp'];
 const abort=signal=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError')};
 const encode=(canvas,quality,signal)=>new Promise((resolve,reject)=>{
  try{abort(signal);canvas.toBlob(blob=>{
   try{abort(signal);if(!blob?.size||blob.type!=='image/jpeg')throw Error('Could not encode thumbnail.');resolve(blob)}catch(error){reject(error)}
  },'image/jpeg',quality)}catch(error){reject(error)}
 });
 async function decode(file,signal){
  abort(signal);
  const url=URL.createObjectURL(file),img=new Image();
  try{
   await new Promise((resolve,reject)=>{
    let timer;
    const cleanup=()=>{clearTimeout(timer);img.onload=img.onerror=null;signal?.removeEventListener('abort',cancel)};
    const cancel=()=>{cleanup();reject(new DOMException('Cancelled','AbortError'))};
    img.onload=()=>{cleanup();resolve()};
    img.onerror=()=>{cleanup();reject(Error('The image cannot be decoded.'))};
    signal?.addEventListener('abort',cancel,{once:true});
    timer=setTimeout(()=>{cleanup();reject(Error('Image decoding timed out.'))},12000);
    img.src=url;
   });
   abort(signal);
   if(!img.naturalWidth||!img.naturalHeight)throw Error('The image has no dimensions.');
   return img;
  }finally{URL.revokeObjectURL(url)}
 }
 async function compress(source,{signal,image}={}){
  if(!source?.size||!TYPES.includes(source.type))throw Error('Choose a valid JPG, PNG or WebP thumbnail.');
  abort(signal);
  const input=image||await decode(source,signal);
  const w=input.naturalWidth||input.width,h=input.naturalHeight||input.height;
  if(!w||!h)throw Error('The image has no dimensions.');
  const targetBytes=Math.floor(source.size*.02);
  let scale=Math.min(1,1080/Math.max(w,h));
  // Do not upscale; preserve at least 200 px on the shorter side when
  // available, so social previews and gallery cards remain useful.
  const floor=Math.min(scale,200/Math.min(w,h));
  let best={blob:source,width:w,height:h};
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Could not prepare thumbnail.');
  try{
   for(let pass=0;pass<9;pass++){
    abort(signal);
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    ctx.fillStyle='#15101b';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingQuality='high';ctx.drawImage(input,0,0,canvas.width,canvas.height);
    let minBytes=Infinity;
    // At the resolution floor, try two final quality levels before reporting
    // the achievable size. Never reduce the short edge below the floor.
    for(const quality of scale<=floor?[.82,.65,.46,.30,.24,.18]:[.82,.65,.46,.30]){
     const blob=await encode(canvas,quality,signal);
     if(blob.size<best.blob.size)best={blob,width:canvas.width,height:canvas.height};
     minBytes=Math.min(minBytes,blob.size);
     if(blob.size<=targetBytes)return {blob,width:canvas.width,height:canvas.height,originalBytes:source.size,targetBytes,metTarget:true};
    }
    if(scale<=floor)break;
    scale=Math.max(floor,scale*Math.min(.8,Math.max(.45,Math.sqrt(Math.max(1,targetBytes)/minBytes)*.94)));
   }
   return {...best,originalBytes:source.size,targetBytes,metTarget:best.blob.size<=targetBytes};
  }finally{canvas.width=canvas.height=1}
 }
 window.compressThumbnail=compress;
})();
