import * as T from 'three';

const deck=document.querySelector('.deck');
const buttons=[...deck.querySelectorAll('button')];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=document.createElement('canvas');
canvas.setAttribute('aria-hidden','true');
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
function caption(g,item){
 const shade=g.createLinearGradient(0,626,0,1120);
 shade.addColorStop(0,'#100c0300');shade.addColorStop(.6,'#0f100cbf');shade.addColorStop(1,'#0c100bfa');
 g.fillStyle=shade;g.fillRect(0,626,720,494);
 g.fillStyle='#fff8e9';g.font='600 68px Outfit, sans-serif';
 const words=item.name.split(' '),lines=[''];
 for(const word of words){
  const last=lines.length-1,text=[lines[last],word].filter(Boolean).join(' ');
  if(lines[last]&&g.measureText(text).width>616)lines.push(word);
  else lines[last]=text;
 }
 lines.forEach((line,j)=>g.fillText(line,48,934-(lines.length-j-1)*72,616));
 const price=item.price===null||item.price===undefined?null:Number(item.price);
 g.fillStyle='#ffdc98';g.font='550 58px Outfit, sans-serif';
 if(Number.isFinite(price))g.fillText('₹'+price.toLocaleString('en-IN'),50,1030);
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
 const wrap=x=>count?x-count*Math.round(x/count):0;
 const sheets=new Map();
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
 renderer.setClearColor(0,0);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,40);
 camera.position.z=7.25;
 const rig=new T.Group();scene.add(rig);
 // Low sun skimming the frame from upper left, with cool sky fill.
 const sun=new T.DirectionalLight(0xffbd68,3.9);
 sun.position.set(-5,2.2,2.9);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:14});
 sun.shadow.mapSize.set(512,512);sun.shadow.radius=4;sun.shadow.normalBias=.018;
 const rim=new T.DirectionalLight(0xff982f,6);rim.position.set(-4,2,-3);
 const sky=new T.HemisphereLight(0xfff7eb,0xb4c2ce,1.25);
 const fill=new T.DirectionalLight(0xfff3db,1.15);fill.position.set(3,4,5);
 scene.add(sun,rim,sky,fill);
 const frame=new T.ExtrudeGeometry(outline(2.12,3.3,.145),{depth:.09,bevelThickness:.035,bevelSize:.035,bevelSegments:5,curveSegments:8});
 frame.translate(0,0,-.09);
 const face=new T.ShapeGeometry(outline(2.105,3.285,.14));
 const pos=face.attributes.position;
 for(let i=0;i<pos.count;i++)face.attributes.uv.setXY(i,pos.getX(i)/2.105+.5,pos.getY(i)/3.285+.5);
 const brass=new T.MeshPhongMaterial({color:0xac7733,specular:0xffedb2,shininess:26});
 const reels=buttons.map(()=>{
  const body=new T.Mesh(frame,brass);
  body.castShadow=true;body.receiveShadow=true;
  const print=new T.Mesh(face,new T.MeshPhongMaterial({color:0xf8ffff,specular:0x221b0f,shininess:22,emissive:0x545454}));
  print.position.z=.037;print.receiveShadow=true;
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
  glint.scale.set(1.08,.52,1);body.add(glint);return glint;
 });
 deck.prepend(canvas);
 const pointer=new T.Vector2(),ray=new T.Raycaster();
 let goal=Math.max(0,buttons.findIndex(b=>b.dataset.slot==='front')),current=goal,elapsed=0,previous=0,raf=0,visible=true,tilt=0,pitch=0;
 const paused=()=>reduce.matches||document.body.classList.contains('paused');
 // Allocate only the visible sheets and one muted decoder. The canvas already
 // contains the cropped poster; the first successful frame replaces it.
 let playing=null;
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
   if(playing?.index!==i||!playing.ready){paint(i,img);wake()}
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
 function stopMovie(){
  if(!playing)return;
  const {video,index}=playing;
  playing=null;video.pause();video.removeAttribute('src');video.load();
  paint(index,sheets.get(index)?.image);
 }
 function preview(i,now){
  if(playing&&playing.index!==i)stopMovie();
  if(i<0||!items[i].movie)return;
  if(!playing){
   const video=document.createElement('video');
   video.muted=true;video.defaultMuted=true;video.playsInline=true;
   video.loop=true;video.crossOrigin='anonymous';
   playing={video,index:i,last:0,ready:false};
   video.src=items[i].movie;
   video.play().catch(()=>{}); // Low power mode may allow only click-to-play.
  }
  const {video}=playing;
  if(!video.paused&&video.readyState>=2&&video.videoWidth&&now-playing.last>=46){
   paint(i,video);playing.ready=true;playing.last=now;
  }
 }
 function updateItems(event){
  const next=event.detail;
  if(!Array.isArray(next)||next.length>capacity)return;
  const changedCount=next.length!==count;
  for(let i=0;i<capacity;i++){
   if(JSON.stringify(next[i])===JSON.stringify(items[i]))continue;
   if(playing?.index===i)stopMovie();
   unload(i);
  }
  items=next;count=items.length;
  if(changedCount){
   goal=current=Math.max(0,buttons.findIndex(b=>b.dataset.slot==='front'));
  }
  reels.forEach((item,i)=>{if(i>=count)item.visible=false});
  if(count)fit();else{stopMovie();renderer.clear();}
  wake();
 }
 window.addEventListener('stageitems',updateItems);
 function draw(now){
  raf=0;
  if(!count||!visible||document.hidden||document.querySelector('dialog[open]')){stopMovie();return}
  if(!paused()&&goal===current&&now-previous<30){wake();return}
  const dt=Math.min((now-previous)/1000,.08);previous=now;
  const still=paused();
  if(!still)elapsed+=dt;
  const k=still?1:1-Math.exp(-dt*7.5);
  current+=(goal-current)*k;
  if(Math.abs(current-goal)<.001)current=goal;
  rig.rotation.y+=((still?0:tilt+.055*Math.sin(elapsed*.72))-rig.rotation.y)*k;
  rig.rotation.x+=((still?0:pitch+.04*Math.cos(elapsed*.9))-rig.rotation.x)*k;
  sun.position.y=2.2+.45*Math.sin(elapsed*.58);
  reels.forEach((item,i)=>{
   // The shortest signed index distance gives a continuous circular path
   // even at the seam. The fourth card passes behind the visible pair.
   if(i>=count){item.visible=false;unload(i);return}
   const d=wrap(i-current),distance=Math.abs(d);
   item.visible=distance<1.75;
   if(!item.visible){unload(i);return}
   loadSheet(i);
   const a=Math.min(distance,1.5)*Math.PI*2/3,s=Math.sin(a)*Math.sign(d),c=Math.cos(a);
   item.scale.setScalar(1-.42*T.MathUtils.smoothstep(distance,1,1.75));
   item.position.set(1.75*s,.06*(c-1)+.035*Math.sin(elapsed*1.2+i),.89*(c-1));
   item.rotation.set(-.045,.67*s-.135,-.045-.26*s);
   const spark=highlights[i];
   spark.position.set(-1.076,1.26+.24*Math.sin(elapsed*.88+rig.rotation.y*5),.05);
   spark.material.opacity=Math.max(0,c)*(.62+.34*Math.sin(elapsed*1.4+rig.rotation.y*9));
   item.children[0].material.color.setScalar(.73+.21*c);
  });
  preview(still||Math.abs(goal-current)>.08?-1:((goal%count)+count)%count,now);
  renderer.render(scene,camera);
  if(!still)raf=requestAnimationFrame(draw);
 }
 function wake(){if(!raf)raf=requestAnimationFrame(draw)}
 function fit(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,1350/w));
  renderer.setSize(w,h,false);camera.aspect=w/h;
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(4.34,5.25/camera.aspect)/14.5));
  camera.updateProjectionMatrix();wake();
 }
 const size=new ResizeObserver(fit);size.observe(deck);
 const watch=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible)stopMovie();wake()});watch.observe(deck);
 const changes=new MutationObserver(()=>{
  const i=buttons.findIndex(b=>b.dataset.slot==='front');
  if(i!==-1&&count)goal+=wrap(i-goal);
  wake();
 });
 changes.observe(deck,{attributes:true,subtree:true,attributeFilter:['data-slot']});
 changes.observe(document.body,{attributes:true,attributeFilter:['class']});
 changes.observe(document.querySelector('dialog'),{attributes:true,attributeFilter:['open']});
 reduce.addEventListener('change',wake);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMovie();wake()});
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
  const hit=ray.intersectObjects(reels.filter(item=>item.visible),false)[0];
  e.stopImmediatePropagation();
  if(hit)buttons[reels.indexOf(hit.object)].click();
 },true);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();visible=false;stopMovie();deck.classList.remove('lit')});
 canvas.addEventListener('webglcontextrestored',()=>{visible=true;deck.classList.add('lit');fit()});
 deck.classList.add('lit');fit();
 addEventListener('pagehide',e=>{
  stopMovie();
  if(e.persisted)return;
  window.removeEventListener('stageitems',updateItems);
  cancelAnimationFrame(raf);size.disconnect();watch.disconnect();changes.disconnect();
  glow.dispose();highlights.forEach(s=>s.material.dispose());frame.dispose();face.dispose();brass.dispose();buttons.forEach((b,i)=>unload(i));
  reels.forEach(r=>r.children[0].material.dispose());sun.shadow.dispose();renderer.dispose();
 });
}
