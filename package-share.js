(()=>{
 const trigger=$('.package-share-trigger'),panel=$('.package-share-dialog');
 if(!trigger||!panel)return;
 const preview=$('.package-poster'),status=$('.package-share-status'),feedback=$('.package-share-feedback'),native=$('.package-share-native'),download=$('.package-share-download'),retry=$('.package-share-retry'),whatsapp=$('.package-share-whatsapp');
 const pageURL=shareOrigin+'/packages',filename='vapourwavers-packages.png';
 const get=(key,fallback='')=>siteCopy.get(key,fallback);
 const asOf=timestamp=>new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(timestamp)+' IST';
 let rows=[],freshAt=0,file=null,blobURL='',renderedSignature='',request=0,generation=0,loading=false,building=false,sharing=false,expiryTimer=0,pollTimer=0;
 const logo=new Promise(resolve=>{
  const image=new Image();let done=false;const finish=value=>{if(done)return;done=true;resolve(value)};
  image.onload=()=>finish(image);image.onerror=()=>finish(null);image.src='assets/mark.svg';setTimeout(()=>finish(null),2000);
 });
 const show=(element,key)=>{element.hidden=!key;if(key)siteCopy.bind(element,key);else siteCopy.clear(element)};
 function clearPoster(){
  file=null;renderedSignature='';preview.hidden=true;preview.removeAttribute('src');
  if(blobURL){URL.revokeObjectURL(blobURL);blobURL=''}
 }
 function activeRows(now){
  return rows.filter(p=>packageIsActive(p,now)).sort((a,b)=>Number(isSpecial(b,now))-Number(isSpecial(a,now))||Number(a.position??0)-Number(b.position??0)||String(a.id).localeCompare(String(b.id)));
 }
 function model(now){
  const active=activeRows(now);
  if(active.some(p=>typeof p.name!=='string'||!p.name.trim()||!validPrice(p.price)))throw Error('A package is missing valid pricing');
  return active.map(p=>{
   const special=isSpecial(p,now);
   return {id:p.id,name:p.name,price:p.price,description:typeof p.description==='string'?p.description.trim():'',special,
    advance:special?specialAdvanceText(p,now):'',validity:special?specialValidityText():'',event:special?specialLabel(p):'',remaining:special?specialRemaining(p,now)+' '+get('special_remaining','left'):'',ends:special?asOf(specialDeadline(p)):'',original:specialOriginalPrice(p,active,now)};
  });
 }
 const copyModel=()=>({brand:get('brand','Vapourwavers'),title:get('packages_heading','Packages'),regular:get('packages_poster_regular','Packages'),special:get('packages_poster_special','Limited-time specials'),asof:get('packages_poster_asof','Price list as of'),ends:get('packages_poster_ends','Ends'),footer:get('packages_poster_footer','Check current prices and availability before booking.'),book:get('packages_poster_whatsapp','Book on WhatsApp'),phone:'+'+siteCopy.phoneDigits()});
 function currentSignature(now=Date.now()){return JSON.stringify([model(now),copyModel()])}
 function canShare(file){try{return !!file&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[file]})}catch{return false}}
 function controls(){
  const available=!!blobURL&&!loading&&!building&&!sharing&&Date.now()-freshAt<30000;
  native.hidden=!canShare(file);native.disabled=!available||!file;
  download.disabled=!available;
 }
 function updateLinks(){
  whatsapp.href='https://api.whatsapp.com/send?text='+encodeURIComponent(get('brand','Vapourwavers')+' '+get('packages_heading','Packages')+'\n'+pageURL);
 }
 function schedule(){
  clearTimeout(expiryTimer);
  if(!panel.open)return;
  // Wake at the next actual expiry/countdown change even if the page's
  // regular catalog refresh is delayed. Discard old inactive rows first.
  rows=activeRows(Date.now());
  const delay=specialRefreshDelay(rows);
  if(delay!==null)expiryTimer=setTimeout(()=>{build().catch(handleBuildError)},delay);
 }
 function handleBuildError(){
  clearPoster();show(status,'packages_share_error');retry.hidden=false;controls();
 }
 async function refresh(explicit=false){
  if(!panel.open||loading||sharing)return;
  const sequence=++request;loading=true;retry.hidden=true;controls();
  if(!blobURL)show(status,'packages_share_preparing');else if(explicit)show(feedback,'packages_share_refreshing');
  let controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  try{
   const {url,key}=window.vapour;
   const response=await fetch(url+'/rest/v1/packages?select=*&order='+encodeURIComponent('position.asc,id.asc'),{headers:{apikey:key},cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('Unable to fetch current packages');
   const result=await response.json();
   if(!Array.isArray(result))throw Error('Invalid package response');
   if(sequence!==request||!panel.open)return;
   rows=result;freshAt=Date.now();loading=false;
   await build();
   if(explicit&&panel.open&&blobURL)show(feedback,'packages_share_updated');
  }catch{
   if(sequence!==request||!panel.open)return;
   freshAt=0;generation++;building=false;rows=[];clearTimeout(expiryTimer);clearPoster();show(status,'packages_share_error');retry.hidden=false;
  }finally{
   clearTimeout(timeout);
   if(sequence===request){loading=false;controls()}
  }
 }
 function frame(ctx,x,y,w,h,r){
  const right=x+w,bottom=y+h;
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(right-r,y);ctx.quadraticCurveTo(right,y,right,y+r);ctx.lineTo(right,bottom-r);ctx.quadraticCurveTo(right,bottom,right-r,bottom);ctx.lineTo(x+r,bottom);ctx.quadraticCurveTo(x,bottom,x,bottom-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
 }
 const font=(ctx,weight,size)=>ctx.font=weight+' '+size+'px Outfit, sans-serif';
 function wrap(ctx,text,width,maxLines=Infinity){
  const words=String(text||'').trim().split(/\s+/).filter(Boolean),lines=[];let line='';
  for(const word of words){
   const candidate=line?line+' '+word:word;
   if(ctx.measureText(candidate).width<=width){line=candidate;continue}
   if(line){lines.push(line);line=''}
   if(ctx.measureText(word).width<=width){line=word;continue}
   for(const character of Array.from(word)){
    if(line&&ctx.measureText(line+character).width>width){lines.push(line);line=character}else line+=character;
   }
  }
  if(line)lines.push(line);
  if(lines.length>maxLines){
   const trimmed=lines.slice(0,maxLines);let chars=Array.from(trimmed[maxLines-1]);
   while(chars.length&&ctx.measureText(chars.join('')+'…').width>width)chars.pop();
   trimmed[maxLines-1]=chars.join('')+'…';return trimmed;
  }
  return lines;
 }
 function fit(ctx,text,width,size,weight=700){
  font(ctx,weight,size);const measured=ctx.measureText(text).width;
  if(measured>width)font(ctx,weight,size*width/measured);
 }
 // A deterministic two-column price-list poster; short sets use spacious
 // one-column cards. Every real active package is included, never a sample.
 function drawPoster(entries,copy,now,mark){
  const measure=document.createElement('canvas').getContext('2d'),W=1080,M=60,inner=W-M*2,gap=22;
  if(!measure)throw Error('Canvas unavailable');
  const total=entries.length,columns=total>4?2:1;
  const regular=entries.filter(e=>!e.special),specials=entries.filter(e=>e.special),groups=[];
  if(specials.length)groups.push({title:copy.special,items:specials,special:true});
  if(regular.length)groups.push({title:copy.regular,items:regular,special:false});
  let y=308;const planned=[];
  for(const group of groups){
   font(measure,680,31);const headings=wrap(measure,group.title.toUpperCase(),inner,3);
   const groupY=y;y+=headings.length*38+19;
   const n=group.items.length===1?1:columns,C=(inner-gap*(n-1))/n;
   for(let i=0;i<group.items.length;i+=n){
    const row=group.items.slice(i,i+n).map((entry,j)=>{
     const pad=28,w=C-pad*2;let h=pad;
     font(measure,720,n===1?40:36);const title=wrap(measure,entry.name,w);h+=title.length*(n===1?47:42)+10;
     if(entry.special){font(measure,700,24);entry.eventLines=wrap(measure,entry.event.toUpperCase(),w,4);h+=entry.eventLines.length*28+8}
     if(entry.original!==null)h+=34;
     h+=70;
     if(entry.description){font(measure,430,25);entry.descriptionLines=wrap(measure,entry.description,w,n===1?3:4);h+=entry.descriptionLines.length*30+12}
     if(entry.special){font(measure,620,22);entry.timeLines=wrap(measure,entry.remaining+' · '+copy.ends+' '+entry.ends,w,4);h+=entry.timeLines.length*27+14;entry.advanceLines=wrap(measure,entry.advance,w,3);entry.validityLines=wrap(measure,entry.validity,w,6);h+=(entry.advanceLines.length+entry.validityLines.length)*27+10}
     h+=pad;
     return {entry,x:M+j*(C+gap),y,w:C,h,pad,title,titleLine:n===1?47:42,titleSize:n===1?40:36};
    });
    planned.push({group:planned.length===0||i===0?group:null,groupY,headings,row});y+=Math.max(...row.map(card=>card.h))+gap;
   }
   y+=20;
  }
  font(measure,500,24);const footerLines=wrap(measure,copy.footer,inner,3);
  const urlLabel=pageURL.replace(/^https?:\/\//,'');
  const footerStart=y+24,H=Math.max(720,footerStart+142+footerLines.length*30);
  // Keep the single PNG within practical mobile canvas dimensions/area even
  // for unexpectedly large catalogs. All rows remain included.
  const scale=Math.min(1,10000/H,Math.sqrt(11000000/(W*H)));
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(W*scale);canvas.height=Math.ceil(H*scale);
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');
  ctx.scale(scale,scale);
  const bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#281333');bg.addColorStop(.55,'#180d22');bg.addColorStop(1,'#12091b');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const glow=ctx.createRadialGradient(W*.83,180,30,W*.72,260,700);glow.addColorStop(0,'#9e3b973d');glow.addColorStop(1,'#9e3b9700');ctx.fillStyle=glow;ctx.fillRect(0,0,W,Math.min(H,950));
  ctx.strokeStyle='#f6b8e52b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(W-45,105,143,0,Math.PI*2);ctx.stroke();ctx.arc(W-45,105,108,0,Math.PI*2);ctx.stroke();
  if(mark){ctx.drawImage(mark,M,51,64,67)}
  const brandX=mark?M+82:M;ctx.fillStyle='#fff4fc';fit(ctx,copy.brand,W-brandX-M-60,40,700);ctx.fillText(copy.brand,brandX,96);
  ctx.fillStyle='#efb0e6';fit(ctx,copy.title.toUpperCase()+'.',inner,90,790);ctx.fillText(copy.title.toUpperCase()+'.',M,207);
  const date=copy.asof+' '+asOf(now);ctx.fillStyle='#d9c5e2';fit(ctx,date,inner,24,500);ctx.fillText(date,M,257);
  ctx.fillStyle='#f0b1e3';ctx.fillRect(M,280,inner,2);
  for(const block of planned){
   if(block.group){ctx.fillStyle=block.group.special?'#ffda9a':'#e9b5e6';font(ctx,680,31);block.headings.forEach((line,i)=>ctx.fillText(line,M,block.groupY+31+i*38))}
   const rowH=Math.max(...block.row.map(card=>card.h));
   for(const card of block.row){
    const {entry,x,y,w,pad,title,titleLine,titleSize}=card;
    frame(ctx,x,y,w,rowH,22);const fill=ctx.createLinearGradient(x,y,x+w,y+rowH);
    fill.addColorStop(0,entry.special?'#543047':'#34213f');fill.addColorStop(1,entry.special?'#362138':'#23172e');
    ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=entry.special?'#d8a264':'#c8a0df46';ctx.lineWidth=entry.special?2.5:1.5;ctx.stroke();
    const X=x+pad,max=w-pad*2;let Y=y+pad;
    if(entry.special){ctx.fillStyle='#ffda9a';font(ctx,700,24);entry.eventLines.forEach(line=>{ctx.fillText(line,X,Y+24);Y+=28});Y+=8}
    ctx.fillStyle='#fff4fc';font(ctx,720,titleSize);title.forEach(line=>{ctx.fillText(line,X,Y+titleSize);Y+=titleLine});Y+=10;
    if(entry.original!==null){
     const original=money(entry.original);ctx.fillStyle='#e4ccd8';fit(ctx,original,max,28,520);ctx.fillText(original,X,Y+28);
     ctx.strokeStyle='#e4ccd8';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(X,Y+18);ctx.lineTo(X+ctx.measureText(original).width,Y+18);ctx.stroke();Y+=34;
    }
    ctx.fillStyle=entry.special?'#ffdba3':'#f1b4ec';fit(ctx,money(entry.price),max,58,760);ctx.fillText(money(entry.price),X,Y+56);Y+=70;
    if(entry.description){Y+=5;ctx.fillStyle='#e0cfe8';font(ctx,430,25);entry.descriptionLines.forEach(line=>{ctx.fillText(line,X,Y+25);Y+=30});Y+=7}
    if(entry.special){Y+=8;ctx.fillStyle='#ffdda8';font(ctx,620,22);entry.timeLines.forEach(line=>{ctx.fillText(line,X,Y+22);Y+=27});Y+=10;[...entry.advanceLines,...entry.validityLines].forEach(line=>{ctx.fillText(line,X,Y+22);Y+=27})}
   }
  }
  ctx.fillStyle='#f0b1e3';ctx.fillRect(M,footerStart,inner,2);
  ctx.fillStyle='#fff4fc';fit(ctx,copy.book+' · '+copy.phone,inner,28,680);ctx.fillText(copy.book+' · '+copy.phone,M,footerStart+46);
  ctx.fillStyle='#ecc1ec';fit(ctx,urlLabel,inner,24,620);ctx.fillText(urlLabel,M,footerStart+80);
  ctx.fillStyle='#d4c1dc';font(ctx,500,24);footerLines.forEach((line,i)=>ctx.fillText(line,M,footerStart+116+i*30));
  return canvas;
 }
 async function build(){
  if(!panel.open||!freshAt)return;
  const now=Date.now(),entries=model(now),copy=copyModel(),signature=JSON.stringify([entries,copy]);
  if(!entries.length){generation++;building=false;clearPoster();show(status,'packages_share_empty');retry.hidden=false;schedule();controls();return}
  if(signature===renderedSignature&&blobURL){show(status,'');schedule();controls();return}
  const seq=++generation;building=true;controls();if(!blobURL)show(status,'packages_share_preparing');
  try{
   // Ready the local brand font before rasterization; sharing itself occurs
   // later in a fresh click so browsers never need an expired user gesture.
   await Promise.race([document.fonts?.ready||Promise.resolve(),new Promise(r=>setTimeout(r,2000))]);
   const mark=await logo; if(seq!==generation||!panel.open)return;
   const canvas=drawPoster(entries,copy,now,mark);
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG unavailable')),'image/png'));
   if(seq!==generation||!panel.open)return;
   if(signature!==currentSignature()){building=false;await build();return}
   clearPoster();blobURL=URL.createObjectURL(blob);
   try{file=new File([blob],filename,{type:'image/png'})}catch{file=null}
   renderedSignature=signature;preview.src=blobURL;preview.alt=get('packages_share_preview','Current package price list poster');preview.hidden=false;show(status,'');retry.hidden=true;
  }finally{if(seq===generation){building=false;schedule();controls()}}
 }
 function usable(){
  if(loading||building||sharing)return false;
  if(!blobURL||!freshAt||Date.now()-freshAt>=30000){
   show(feedback,'packages_share_refreshing');refresh(true);return false;
  }
  if(renderedSignature!==currentSignature()){show(feedback,'packages_share_refreshing');build().then(()=>{if(blobURL)show(feedback,'packages_share_updated')}).catch(handleBuildError);return false}
  return true;
 }
 trigger.addEventListener('click',()=>{
  if(panel.open)return;panel.showModal();show(feedback,'');show(status,'packages_share_preparing');updateLinks();
  panel.querySelector('.package-share-close').focus();refresh();
  pollTimer=setInterval(()=>{if(panel.open&&!document.hidden)refresh()},20000);
 });
 panel.querySelector('.package-share-close').addEventListener('click',()=>panel.close());
 panel.addEventListener('click',event=>{if(event.target===panel){const r=panel.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)panel.close()}});
 panel.addEventListener('close',()=>{
  request++;generation++;loading=building=sharing=false;clearTimeout(expiryTimer);clearInterval(pollTimer);clearPoster();freshAt=0;rows=[];controls();trigger.focus({preventScroll:true});
 });
 retry.addEventListener('click',()=>refresh(true));
 native.addEventListener('click',async()=>{
  if(!usable()||!canShare(file))return;
  const current=file;sharing=true;controls();let sequence=request;
  try{await navigator.share({files:[current],title:get('brand','Vapourwavers')+' '+get('packages_heading','Packages')})}
  catch(error){if(error.name!=='AbortError'&&panel.open)show(feedback,'packages_share_failed')}
  finally{sharing=false;if(panel.open&&sequence===request)controls()}
 });
 download.addEventListener('click',()=>{
  if(!usable())return;
  const anchor=document.createElement('a');anchor.href=blobURL;anchor.download=filename;document.body.append(anchor);anchor.click();anchor.remove();show(feedback,'packages_share_downloaded');
 });
 $('.package-share-copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(pageURL);show(feedback,'packages_share_copied')}catch{show(feedback,'packages_share_copy_failed')}
 });
 window.addEventListener('sitecopychange',()=>{updateLinks();if(panel.open&&freshAt&&!loading)build().catch(handleBuildError)});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&panel.open)refresh()});
 updateLinks();controls();
})();
