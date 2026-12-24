import * as T from 'three';

const deck=document.querySelector('.deck');
const buttons=[...deck.querySelectorAll('button')];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=document.createElement('canvas');
canvas.setAttribute('aria-hidden','true');
canvas.className='stage-webgl';
const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
if(context && buttons.length) mount().catch(error=>{deck.classList.remove('lit');canvas.remove();console.warn(error)});

function outline(w,h,r){
 const s=new T.Shape(), x=w/2,y=h/2;
 s.moveTo(-x+r,-y);
 s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
 s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);
 s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);
 s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
 return s;
}
// Draw on a common 720 × 1120 surface so the same type layout works at both
// tablet and phone resolutions. No stock images are needed for empty categories.
function ornament(g,i){
 const base=['#153832','#68331f','#591e33','#314651','#824319','#243d27','#482f49','#683026','#152e42'][i%9];
 const background=g.createRadialGradient(105,155,15,365,520,810);
 background.addColorStop(0,'#a76f37');background.addColorStop(.44,base);background.addColorStop(1,'#0b1010');
 g.fillStyle=background;g.fillRect(0,0,720,1120);
 g.save();g.translate(360,415);
 const gold=g.createLinearGradient(-220,-300,240,255);
 gold.addColorStop(0,'#a26425');gold.addColorStop(.25,'#fff0b9');
 gold.addColorStop(.5,'#d88b36');gold.addColorStop(.8,'#ffe5a4');gold.addColorStop(1,'#ad6129');
 g.strokeStyle=g.fillStyle=gold;
 function orbit(r,width){
  g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.lineWidth=width;g.stroke();
 }
 orbit(275,1.6);orbit(286,1);
 const petals=[10,7,14,12,16,9,8,18,11][i%9];
 for(let j=0;j<petals*4;j++){
  g.rotate(Math.PI/(petals*2));
  if(j%4===0){
   g.save();g.translate(0,-285);g.rotate(Math.PI/4);g.fillRect(-5,-5,10,10);g.restore();
  }else g.fillRect(-1.3,-285,2.6,7);
 }
 for(let j=0;j<petals;j++){
  g.rotate(2*Math.PI/petals);
  const spread=75+17*(i%5);
  for(let k=0;k<4;k++){
   const w=spread-10*k,h=248-9*k;
   g.lineWidth=k===0?3:1.35;
   g.beginPath();g.moveTo(0,0);
   g.bezierCurveTo(-w,-58,-w*(i%3)*.36,-h*.87,0,-h);
   g.bezierCurveTo(w*(i%3)*.36,-h*.87,w,-58,0,0);g.stroke();
  }
 }
 g.beginPath();g.arc(0,0,34,0,Math.PI*2);g.fill();
 g.restore();
}
function drawCover(g,source){
 const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
 const scale=Math.max(720/w,1120/h);
 g.drawImage(source,(720-w*scale)/2,(1120-h*scale)/2,w*scale,h*scale);
}
function fitLine(g,text,width){
 const chars=Array.from(String(text||''));
 if(g.measureText(chars.join('')).width<=width)return chars.join('');
 while(chars.length&&g.measureText(chars.join('')+'…').width>width)chars.pop();
 return chars.join('')+'…';
}
function titleLines(g,title,width){
 const words=String(title||'').trim().split(/\s+/),lines=[];
 let line='';
 for(const word of words){
  const candidate=[line,word].filter(Boolean).join(' ');
  if(line&&g.measureText(candidate).width>width){lines.push(line);line=word;}
  else line=candidate;
 }
 if(line)lines.push(line);
 if(lines.length>2)lines[1]=fitLine(g,lines.slice(1).join(' '),width);
 return lines.slice(0,2).map(line=>fitLine(g,line,width));
}
function caption(g,item){
 const shade=g.createLinearGradient(0,595,0,1120);
 shade.addColorStop(0,'#190d2300');shade.addColorStop(.58,'#14091bc9');shade.addColorStop(1,'#14091bfa');
 g.fillStyle=shade;g.fillRect(0,595,720,525);
 const price=item.price===null||item.price===undefined?null:Number(item.price);
 const hasPrice=Number.isFinite(price),packageName=String(item.packageName||'').trim();
 let y=1030;
 if(hasPrice){
  g.fillStyle='#ffd1f2';g.font='650 57px Outfit, sans-serif';const amount='₹'+price.toLocaleString('en-IN');
  const amountW=Math.min(365,g.measureText(amount).width);g.fillText(amount,48,y,365);
  g.font='500 29px Outfit, sans-serif';g.fillText(' / video',48+amountW+10,y,135);y-=76;
  if(Number.isSafeInteger(item.originalPrice)&&item.originalPrice>price){
   const original='₹'+item.originalPrice.toLocaleString('en-IN');g.fillStyle='#eed6d4';g.font='500 38px Outfit, sans-serif';
   g.fillText(original,48,y,500);g.strokeStyle='#eed6d4';g.lineWidth=3;g.beginPath();g.moveTo(48,y-13);g.lineTo(48+Math.min(500,g.measureText(original).width),y-13);g.stroke();y-=58;
  }
 }
 // Leave the play icon unobstructed even when the card has only a package and title.
 if(packageName){
  g.fillStyle='#f2dcec';g.font='500 42px Outfit, sans-serif';g.fillText(fitLine(g,packageName,hasPrice?620:500),48,y,hasPrice?620:500);y-=66;
 }
 g.fillStyle='#fff8f9';g.font='700 64px Outfit, sans-serif';
 if(!hasPrice&&!packageName)y-=80;
 const lines=titleLines(g,item.name,620);
 lines.forEach((line,j)=>g.fillText(line,48,y-(lines.length-j-1)*67,620));
 if(item.serviceType){
  const text=String(item.serviceType),parts=[];let line='';g.fillStyle='#efb8e6';g.font='650 30px Outfit, sans-serif';
  for(const word of text.split(/\s+/)){
   const candidate=line?line+' '+word:word;
   if(g.measureText(candidate).width<=620){line=candidate;continue}
   if(line){parts.push(line);line=''}
   for(const char of Array.from(word)){if(line&&g.measureText(line+char).width>620){parts.push(line);line=''}line+=char}
  }
  if(line)parts.push(line);
  const labelY=y-(lines.length-1)*67-72;
  parts.forEach((line,j)=>g.fillText(line,48,labelY-(parts.length-j-1)*36,620));
 }

 // Keep the full event name, reserving room for the separate like badge.
 const hasLikes=Number.isSafeInteger(item.likeCount)&&item.likeCount>=0;
 const value=hasLikes?String(item.likeCount):'';
 let likeFont=52,likeWidth=0;
 if(hasLikes){
  g.font='700 '+likeFont+'px Outfit, sans-serif';
  while(g.measureText(value).width>112&&likeFont>12){likeFont--;g.font='700 '+likeFont+'px Outfit, sans-serif';}
  likeWidth=90+g.measureText(value).width;
 }
 if(item.specialLabel&&item.specialTime){
  const x=34,y=36,pad=22;
  const max=hasLikes?Math.max(250,660-likeWidth-56):650;
  const wrapText=(text,width)=>{
   const words=String(text).trim().split(/\s+/),lines=[];
   let line='';
   for(const word of words){
    const candidate=line?line+' '+word:word;
    if(g.measureText(candidate).width<=width){line=candidate;continue}
    if(line){lines.push(line);line=''}
    for(const char of Array.from(word)){
     if(line&&g.measureText(line+char).width>width){lines.push(line);line=''}
     line+=char;
    }
   }
   if(line)lines.push(line);
   return lines;
  };
  g.font='750 42px Outfit, sans-serif';
  const labels=wrapText(item.specialLabel,max-pad*2);
  const labelWidth=Math.max(...labels.map(line=>g.measureText(line).width));
  g.font='550 36px Outfit, sans-serif';
  const times=wrapText(item.specialTime,max-pad*2);
  const w=Math.min(max,Math.max(labelWidth,...times.map(line=>g.measureText(line).width))+pad*2);
  const h=36+labels.length*48+times.length*42, radius=22;
  g.fillStyle='#54273bf0';g.strokeStyle='#ffcf93';g.lineWidth=2.5;g.beginPath();
  g.moveTo(x+radius,y);g.lineTo(x+w-radius,y);g.quadraticCurveTo(x+w,y,x+w,y+radius);g.lineTo(x+w,y+h-radius);g.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);g.lineTo(x+radius,y+h);g.quadraticCurveTo(x,y+h,x,y+h-radius);g.lineTo(x,y+radius);g.quadraticCurveTo(x,y,x+radius,y);g.fill();g.stroke();
  g.font='750 42px Outfit, sans-serif';g.fillStyle='#ffde9f';
  labels.forEach((line,j)=>g.fillText(line,x+pad,y+48+j*48));
  g.font='550 36px Outfit, sans-serif';g.fillStyle='#fff5e6';
  times.forEach((line,j)=>g.fillText(line,x+pad,y+48+labels.length*48+j*42));
 }
 // Server-confirmed count; omit badge on unavailable or unknown count.
 if(hasLikes){
  const w=likeWidth,x=680-w,y=36,h=84;
  g.font='700 '+likeFont+'px Outfit, sans-serif';
  g.fillStyle='#1c0e25d9';g.beginPath();
  g.moveTo(x+24,y);g.lineTo(x+w-24,y);g.quadraticCurveTo(x+w,y,x+w,y+24);
  g.lineTo(x+w,y+h-24);g.quadraticCurveTo(x+w,y+h,x+w-24,y+h);g.lineTo(x+24,y+h);
  g.quadraticCurveTo(x,y+h,x,y+h-24);g.lineTo(x,y+24);g.quadraticCurveTo(x,y,x+24,y);g.fill();
  g.save();g.translate(x+19,y+24);g.scale(1.75,1.75);g.fillStyle='#f3a4e3';g.beginPath();
  g.moveTo(12,21);g.bezierCurveTo(7,17,2,13,2,7);g.bezierCurveTo(2,1,9,-1,12,5);
  g.bezierCurveTo(15,-1,22,1,22,7);g.bezierCurveTo(22,13,17,17,12,21);g.fill();g.restore();
  g.fillStyle='#fff8fc';g.fillText(value,x+70,y+42+likeFont*.33);
 }
 g.fillStyle='#fff8e9';g.beginPath();g.arc(622,1009,47,0,2*Math.PI);g.fill();
 g.strokeStyle=g.fillStyle='#1a281d';g.lineWidth=5;g.beginPath();
 if(item.movie||item.youtube){
  g.moveTo(612,989);g.lineTo(641,1009);g.lineTo(612,1029);g.fill();
 }else{
  g.moveTo(605,1026);g.lineTo(638,993);g.lineTo(609,993);
  g.moveTo(638,993);g.lineTo(638,1022);g.stroke();
 }
}
async function mount(){
 await document.fonts.ready;
 const capacity=buttons.length;
 let items=Array.isArray(window.stageItems)?window.stageItems.slice(0,capacity):[];
 let count=items.length;
 const wrap=x=>count?x-count*Math.ceil(x/count-.5):0;
 const sheets=new Map();
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
 renderer.setClearColor(0,0);
 // Cards are a layered composition, not intersecting physical objects.
 // Keep depth within each card, but composite cards from back to front.
 renderer.autoClear=false;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,40);
 camera.position.z=7.25;
 const rig=new T.Group();scene.add(rig);
 let fittedScale=1,fitWidth=0,fitHeight=0,fitRatio=0,gpuQuality=1,slowFrames=0;
 // A warm champagne key and cool violet rim rake a deeper raised frame.
 // Film surfaces remain legible and true to the uploaded footage.
 const sun=new T.DirectionalLight(0xffd6a5,3.6);
 sun.position.set(-4.8,3.2,3.2);
 const rim=new T.DirectionalLight(0xe3a3ff,4.5);rim.position.set(4,1.5,-3.5);
 const sky=new T.HemisphereLight(0xfff1f6,0x654460,1.05);
 const fill=new T.DirectionalLight(0xffe9e5,1.0);fill.position.set(2.8,4,5);
 scene.add(sun,rim,sky,fill);
 // The polished face is inset into a thick, bevelled metal frame instead of a
 // nearly flat outline. Keep the video face just above the bevel to avoid
 // z-fighting; separate depth passes still preserve the physical overlap.
 const frame=new T.ExtrudeGeometry(outline(2.18,3.36,.155),{depth:.20,bevelThickness:.046,bevelSize:.043,bevelSegments:5,curveSegments:8});
 frame.translate(0,0,-.20);
 const face=new T.ShapeGeometry(outline(2.095,3.275,.14));
 const pos=face.attributes.position;
 for(let i=0;i<pos.count;i++)face.attributes.uv.setXY(i,pos.getX(i)/2.095+.5,pos.getY(i)/3.275+.5);
 const metal=new T.MeshPhongMaterial({color:0xb9908d,specular:0xffe7c0,shininess:84});
 const edgeMetal=new T.MeshPhongMaterial({color:0x563045,specular:0xf8c4e6,shininess:48});
 let lastDepthCard=null;
 const reels=buttons.map(()=>{
  const body=new T.Mesh(frame,[metal,edgeMetal]);
  const print=new T.Mesh(face,new T.MeshPhongMaterial({color:0xf8ffff,specular:0x17101c,shininess:28,emissive:0x666666}));
  print.position.z=.050;
  // Clear depth once for this complete card (its frame has two materials).
  body.onBeforeRender=()=>{if(lastDepthCard!==body){renderer.clearDepth();lastDepthCard=body}};
  body.add(print);rig.add(body);
  return body;
 });
 // A small bloom follows the sun-facing bevel in object space.
 const bloom=document.createElement('canvas');bloom.width=bloom.height=128;
 const g=bloom.getContext('2d'),halo=g.createRadialGradient(64,64,0,64,64,64);
 halo.addColorStop(0,'#fffce2');halo.addColorStop(.08,'#ffcf74c0');
 halo.addColorStop(.28,'#ffac4344');halo.addColorStop(1,'#ff923500');
 g.fillStyle=halo;g.fillRect(0,0,128,128);
 const glow=new T.CanvasTexture(bloom);
 const highlights=reels.map(body=>{
  const glint=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  glint.scale.set(.78,.37,1);body.add(glint);return glint;
 });
 deck.prepend(canvas);
 const pointer=new T.Vector2(),ray=new T.Raycaster();
 let goal=Math.max(0,buttons.findIndex(b=>b.dataset.slot==='front')),current=goal,elapsed=0,previous=0,raf=0,frameTimer=0,visible=true,tilt=0,pitch=0;
 const paused=()=>reduce.matches||document.body.classList.contains('paused');
 // Allocate only the visible sheets and one muted decoder. The canvas already
 // contains the cropped poster; the first successful frame replaces it.
 let playing=null,standby=null,renderOrder=[],contextLost=false,renderFailed=false;
 function paint(i,source){
  const sheet=sheets.get(i);
  if(!sheet)return;
  const {ctx,texture}=sheet;
  if(source)drawCover(ctx,source);
  else ornament(ctx,i);
  caption(ctx,items[i]);
  texture.needsUpdate=true;
 }
 function loadSheet(i){
  if(sheets.has(i))return;
  const c=document.createElement('canvas'),ratio=innerWidth<760?.7:1;
  c.width=720*ratio;c.height=1120*ratio;
  const ctx=c.getContext('2d',{alpha:false});
  ctx.scale(ratio,ratio);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  const mat=reels[i].children[0].material;
  mat.emissiveMap=mat.map=texture;mat.needsUpdate=true;
  const sheet={ctx,texture};
  sheets.set(i,sheet);
  paint(i);
  if(!items[i].cover)return;
  const img=new Image();
  img.crossOrigin='anonymous';
  img.onload=()=>{
   if(sheets.get(i)!==sheet)return;
   sheet.image=img;
   if((playing?.index!==i||!playing.ready)&&(standby?.index!==i||!standby.ready)){paint(i,img);wake()}
  };
  img.onerror=()=>{if(sheets.get(i)===sheet){paint(i);wake()}};
  img.src=items[i].cover;
 }
 function unload(i){
  const sheet=sheets.get(i);
  if(!sheet)return;
  sheet.texture.dispose();sheets.delete(i);
  const mat=reels[i].children[0].material;
  mat.emissiveMap=mat.map=null;
  sheet.ctx.canvas.width=0;
 }
 function makeVideo(index){
  const video=document.createElement('video');
  video.muted=true;video.defaultMuted=true;video.playsInline=true;
  video.loop=true;video.crossOrigin='anonymous';video.preload='auto';
  video.src=items[index].movie;video.load();
  return {video,index,url:items[index].movie,last:0,ready:false};
 }
 function release(entry){
  if(!entry)return;entry.video.pause();entry.video.removeAttribute('src');entry.video.load();
 }
 function clearStandby(){if(standby){const {index,ready}=standby;release(standby);standby=null;if(ready)paint(index,sheets.get(index)?.image)}}
 function syncPreroll(now){
  if(!standby)return;
  const wanted=deck.dataset.preRoll===String(standby.index);
  if(wanted){
   if(!standby.preroll){standby.preroll=true;standby.video.play().catch(()=>{})}
   if(!standby.video.paused&&standby.video.currentTime>=1.8)deck.dataset.preRollReady=String(standby.index);
   if(!standby.video.paused&&standby.video.readyState>=2&&standby.video.videoWidth&&now-standby.last>=83){
    paint(standby.index,standby.video);standby.ready=true;standby.last=now;
   }
  }else if(standby.preroll){
   standby.preroll=false;standby.video.pause();try{standby.video.currentTime=0}catch{}
   if(standby.ready)paint(standby.index,sheets.get(standby.index)?.image);
   standby.ready=false;
  }
 }
 function warmNext(index){
  const next=count>1?(index+1)%count:-1;
  if(next<0||!items[next]?.movie){clearStandby();return}
  if(standby?.index===next&&standby.url===items[next].movie)return;
  clearStandby();standby=makeVideo(next);
 }
 function stopMovie({keepFrame=false,nextVideo=null}={}){
  if(!playing)return;
  const {video,index,ready}=playing;playing=null;
  if(nextVideo)window.vwHomeAmbient?.setSource(nextVideo);
  else window.vwHomeAmbient?.clearSource(video);
  release({video});
  if(!keepFrame||!ready)paint(index,sheets.get(index)?.image);
 }
 function preview(i,now){
  if(i<0||!items[i]?.movie){stopMovie();clearStandby();return}
  if(playing?.index!==i){
   // The next card is already buffered while the current film plays.
   // Hand off at transition start, not after the card finishes moving.
   const prepared=standby?.index===i&&standby.url===items[i].movie?standby:makeVideo(i);
   if(prepared===standby)standby=null;else clearStandby();
   stopMovie({keepFrame:true,nextVideo:prepared.video});
   playing=prepared;window.vwHomeAmbient?.setSource(prepared.video);
   if(prepared.video.paused)prepared.video.play().catch(()=>{});
   warmNext(i);
  }
  const {video}=playing;
  if(!video.paused&&video.readyState>=2&&video.videoWidth&&now-playing.last>=(gpuQuality>.85?33:50)){
   paint(i,video);playing.ready=true;playing.last=now;
  }
 }
 function updateItems(event){
  const next=event.detail;
  if(!Array.isArray(next)||next.length>capacity)return;
  const changedCount=next.length!==count;
  const captionChanges=[];
  for(let i=0;i<capacity;i++){
   if(JSON.stringify(next[i])===JSON.stringify(items[i]))continue;
   const old=items[i],updated=next[i];
   // Updating a countdown or confirmed count doesn't interrupt the looping film.
   if(old&&updated&&old.stageKey===updated.stageKey&&old.cover===updated.cover&&old.movie===updated.movie&&old.youtube===updated.youtube){captionChanges.push(i);continue}
   if(playing?.index===i)stopMovie();
   unload(i);
  }
  if(standby&&next[standby.index]?.movie!==standby.url)clearStandby();
  items=next;count=items.length;
  if(playing)warmNext(playing.index);
  for(const i of captionChanges)if(sheets.has(i))paint(i,playing?.index===i&&playing.ready?playing.video:sheets.get(i)?.image);
  if(changedCount){
   goal=current=Math.max(0,buttons.findIndex(b=>b.dataset.slot==='front'));
  }
  reels.forEach((item,i)=>{if(i>=count)item.visible=false});
  if(count)fit();else{stopMovie();renderOrder=[];if(!contextLost&&!renderFailed)renderer.clear();deck.dataset.renderedCards='0';deck.classList.remove('lit');}
  wake();
 }
 window.addEventListener('stageitems',updateItems);
 function draw(now){
  raf=0;
  const drawStart=performance.now();
  if(!count||!visible||contextLost||renderFailed||document.hidden||document.querySelector('dialog[open]')){stopMovie();clearStandby();return}

  // Progress the card transition by elapsed real time, even when the GPU
  // misses frames. Cap decorative bobbing independently from interpolation.
  const dt=previous?Math.max(0,(now-previous)/1000):.016;previous=now;
  const still=paused();
  const layout=window.vwHomeDeckSize?.layout(deck.dataset.homeDeckSize)||{expanded:false,scale:1,spread:1};
  const deckScale=layout.expanded?fittedScale:layout.scale;
  const fanSpread=layout.spread;
  const targetWidth=layout.expanded?window.vwHomeDeckSize.cardHeight(layout,deck.clientWidth,deck.clientHeight)*(2.18/3.36):0;
  const basePxPerWorld=canvas.clientHeight/(2*camera.position.z*Math.tan(T.MathUtils.degToRad(camera.fov)/2));
  if(!still)elapsed+=Math.min(dt,.10);
  const k=still?1:1-Math.exp(-dt*7.5);
  current+=(goal-current)*k;
  if(Math.abs(current-goal)<.001)current=goal;
  rig.rotation.y+=((still?0:tilt+.07*Math.sin(elapsed*.62))-rig.rotation.y)*k;
  rig.rotation.x+=((still?0:pitch+.048*Math.cos(elapsed*.78))-rig.rotation.x)*k;
  sun.position.y=3.2+.45*Math.sin(elapsed*.5);
  reels.forEach((item,i)=>{
   // A deep fan of the actual published films: three progressively smaller
   // layers on each side of the dominant front card. Interpolate continuously
   // between carousel slots, and let the outer cards turn behind the fan.
   if(i>=count){item.visible=false;unload(i);return}
   const d=wrap(i-current),distance=Math.abs(d),side=Math.sign(d);
   item.visible=distance<3.65;
   if(!item.visible){unload(i);return}
   loadSheet(i);
   const v=Math.min(distance,3),step=Math.floor(v),fraction=v-step;
   const sample=values=>T.MathUtils.lerp(values[step],values[Math.min(step+1,3)],fraction);
   const edge=T.MathUtils.smoothstep(distance,3,3.65);
   const scale=sample([1,.86,.72,.59])*(1-.28*edge);
   item.scale.setScalar(scale*deckScale);
   item.position.set(side*sample([0,1.34,2.13,2.68])*(1-.22*edge)*Math.min(1,deckScale)*(fanSpread+(layout.expanded&&innerWidth>=761 ? (layout.outerExtra||0)*(v/3) : 0)),
    sample([.10,-.08,-.24,-.37])+.035*Math.sin(elapsed*1.05+i),sample([.23,-.81,-1.55,-2.20])-.8*edge);
   item.rotation.set(-.072,side*sample([0,.50,.65,.78])-.18,-.045-side*sample([0,.14,.20,.26]));
   if(layout.expanded&&side){
    // Allocate the actual remaining screen space to the neighboring
    // bevels rather than hiding them behind an enlarged front card.
    const breathing=Math.max(0,(deck.clientWidth-targetWidth)/2-10);
    const desired=targetWidth/2+breathing*sample([0,.42,.72,.95]);
    const depthPx=basePxPerWorld*camera.position.z/(camera.position.z-item.position.z);
    const half=(2.18*Math.abs(Math.cos(item.rotation.y)*Math.cos(item.rotation.z))+3.36*Math.abs(Math.sin(item.rotation.z)))*scale*deckScale*.5;
    const x=Math.max(0,desired/depthPx-half);
    item.position.x=side*x;
   }
   const spark=highlights[i];
   spark.position.set(-1.106,1.26+.22*Math.sin(elapsed*.8+rig.rotation.y*5),.09);
   spark.material.opacity=Math.max(0,1-distance*.42)*(.62+.34*Math.sin(elapsed*1.4+rig.rotation.y*9));
   item.children[0].material.color.setScalar(sample([.98,.88,.77,.67])*(1-.2*edge));
  });
  const rendered=String(reels.reduce((total,item)=>total+Number(item.visible),0));
  if(deck.dataset.renderedCards!==rendered)deck.dataset.renderedCards=rendered;
  preview(still||(!deck.classList.contains('lit')&&!deck.dataset.stageResizing)?-1:((goal%count)+count)%count,now);
  if(!still&&(deck.classList.contains('lit')||deck.dataset.stageResizing))syncPreroll(now);
  // Sort by slot distance, including during a transition. A neighboring
  // frame must never cut through the surface of the foreground film.
  // Each opaque card has its own depth buffer pass so its bevel, art and
  // glint stay correctly occluded without cross-card intersection artifacts.
  renderOrder=reels.filter(item=>item.visible).sort((a,b)=>{
   const da=Math.abs(wrap(reels.indexOf(a)-current)),db=Math.abs(wrap(reels.indexOf(b)-current));
   return db-da||reels.indexOf(a)-reels.indexOf(b);
  });
  // A single scene traversal preserves back-to-front layering while each
  // opaque card resets depth on its first draw. Avoid seven full renders
  // per frame, which overwhelms mobile and software-rendered GPUs.
  renderOrder.forEach((item,index)=>{
   item.renderOrder=index*3+1;item.children[0].renderOrder=index*3+2;
   const glint=item.children[1];
   if(glint){glint.visible=index===renderOrder.length-1;glint.renderOrder=index*3+3;}
  });
  lastDepthCard=null;
  renderer.clear();renderer.render(scene,camera);
  deck.dataset.renderedHomeDeckSize=deck.dataset.homeDeckSize||'100';
  // Reveal the GPU surface only once a complete frame exists. The DOM
  // fallback remains the sole visible stage during startup or restoration.
  if(!deck.classList.contains('lit'))deck.classList.add('lit');delete deck.dataset.stageResizing;
  if(!still){
   // Let the browser present the finished frame and service input/timers
   // before submitting another expensive draw, especially on a slow GPU.
   const cost=performance.now()-drawStart;
   // On a capable GPU let the compositor use a faster native cadence.
   // If several frames miss their budget, reduce buffer resolution
   // instead of piling up video-texture work and dropping input frames.
   slowFrames=dt>.16?slowFrames+1:Math.max(0,slowFrames-1);
   const adjust=slowFrames>=5&&gpuQuality>.72;
   if(adjust){gpuQuality=Math.max(.72,gpuQuality*.86);slowFrames=0;}
   const fast=!adjust&&cost<8&&dt<.046&&gpuQuality>.85;
   const delay=fast?8:Math.max(18,Math.min(120,cost*1.2));
   frameTimer=setTimeout(()=>{frameTimer=0;if(adjust)fit();wake()},delay);
  }
 }
 function safeDraw(now){
  try{draw(now)}catch(error){
   renderFailed=true;stopMovie();clearStandby();delete deck.dataset.stageResizing;deck.classList.remove('lit');delete deck.dataset.renderedCards;
   console.warn('Stage renderer unavailable; using the 3D CSS stage.',error);
  }
 }
 function wake(){if(!raf&&!frameTimer&&!contextLost&&!renderFailed)raf=requestAnimationFrame(safeDraw)}
 function fit(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||contextLost||renderFailed)return;
  // Bound work on high-DPI screens; the beveled design stays the same.
  const ratio=Math.min(devicePixelRatio,1.25,1050/w,Math.sqrt(750000/(w*h)))*gpuQuality;
  if(w!==fitWidth||h!==fitHeight||ratio!==fitRatio){
   // Changing the drawing buffer clears its contents. Keep the working
   // CSS cards visible until a new GPU frame has actually been painted.
   if(deck.classList.contains('lit'))deck.dataset.stageResizing='true';
   deck.classList.remove('lit');delete deck.dataset.renderedHomeDeckSize;
   renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
   fitWidth=w;fitHeight=h;fitRatio=ratio;
  }
  camera.aspect=w/h;
  const span=count>=5?6.03:5.58;
  const worldHeight=Math.max(4.54,span/camera.aspect);
  const layout=window.vwHomeDeckSize?.layout(deck.dataset.homeDeckSize);
  if(layout?.expanded){const target=window.vwHomeDeckSize.cardHeight(layout,deck.clientWidth,deck.clientHeight);fittedScale=target/h*worldHeight/3.45;}else fittedScale=1;
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(worldHeight/14.5));
  camera.updateProjectionMatrix();wake();
 }
 const size=new ResizeObserver(fit);size.observe(deck);
 const watch=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible)stopMovie();wake()});watch.observe(deck);
 const changes=new MutationObserver(records=>{
  if(records.some(r=>r.attributeName==="data-home-deck-size"))fit();
  const i=buttons.findIndex(b=>b.dataset.slot==='front');
  if(i!==-1&&count)goal+=wrap(i-goal);
  wake();
 });
 changes.observe(deck,{attributes:true,subtree:true,attributeFilter:['data-slot','data-pre-roll','data-home-deck-size']});
 changes.observe(document.body,{attributes:true,attributeFilter:['class']});
 changes.observe(document.querySelector('dialog'),{attributes:true,attributeFilter:['open']});
 function restartDraw(){cancelAnimationFrame(raf);clearTimeout(frameTimer);raf=frameTimer=0;previous=0;wake()}
 reduce.addEventListener('change',restartDraw);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMovie();restartDraw()});
 deck.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;
  const r=deck.getBoundingClientRect();
  tilt=.34*((e.clientX-r.left)/r.width-.5);pitch=.24*(.5-(e.clientY-r.top)/r.height);
 });
 deck.addEventListener('pointerleave',()=>{tilt=pitch=0});
 // Match taps to the visible surface, retaining HTML controls for keyboard input.
 deck.addEventListener('click',e=>{
  if(!e.detail||!deck.classList.contains('lit'))return;
  const rect=canvas.getBoundingClientRect();
  pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
  ray.setFromCamera(pointer,camera);
  // Match the visual compositing order, not physical mesh depth.
  let hit;
  for(let j=renderOrder.length-1;j>=0&&!hit;j--)hit=ray.intersectObject(renderOrder[j],false)[0];
  e.stopImmediatePropagation();
  if(hit)buttons[reels.indexOf(hit.object)].click();
 },true);
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();contextLost=true;cancelAnimationFrame(raf);clearTimeout(frameTimer);raf=frameTimer=0;stopMovie();clearStandby();delete deck.dataset.stageResizing;
  deck.classList.remove('lit');delete deck.dataset.renderedCards;
 });
 canvas.addEventListener('webglcontextrestored',()=>{
  contextLost=false;renderFailed=false;previous=0;fitWidth=fitHeight=fitRatio=0;
  goal=current=Math.max(0,buttons.findIndex(b=>b.dataset.slot==='front'));fit();
 });
 fit();
 addEventListener('pagehide',e=>{
  stopMovie();clearStandby();
  if(e.persisted)return;
  window.removeEventListener('stageitems',updateItems);
  cancelAnimationFrame(raf);clearTimeout(frameTimer);size.disconnect();watch.disconnect();changes.disconnect();
  glow.dispose();highlights.forEach(s=>s.material.dispose());frame.dispose();face.dispose();metal.dispose();edgeMetal.dispose();buttons.forEach((b,i)=>unload(i));
  reels.forEach(r=>r.children[0].material.dispose());renderer.dispose();
 });
}
