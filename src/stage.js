import * as T from 'three';

const deck=document.querySelector('.deck');
const buttons=[...deck.querySelectorAll('button')];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=document.createElement('canvas');
canvas.setAttribute('aria-hidden','true');
const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
if(context) mount().catch(error=>{deck.classList.remove('lit');canvas.remove();console.warn(error)});

function outline(w,h,r){
 const s=new T.Shape(), x=w/2,y=h/2;
 s.moveTo(-x+r,-y);
 s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
 s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);
 s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);
 s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
 return s;
}
async function poster(button,i){
 const photo=new Image();
 photo.src=location.protocol==='file:'?LOCAL_PHOTOS[i]:button.querySelector('img').src;
 await Promise.all([photo.decode(),document.fonts.ready]);
 const c=document.createElement('canvas');
 c.width=720;c.height=1120;
 const g=c.getContext('2d');
 const width=photo.width*c.height/photo.height;
 g.drawImage(photo,(c.width-width)*[.82,.79,.74][i],0,width,c.height);
 const shade=g.createLinearGradient(0,735,0,1120);
 shade.addColorStop(0,'#120d0500');shade.addColorStop(1,'#0f0b05eb');
 g.fillStyle=shade;g.fillRect(0,735,720,385);
 g.fillStyle='#fff8e9';g.font='550 68px Outfit, sans-serif';
 g.fillText(button.querySelector('b').textContent,50,1042);
 g.beginPath();g.arc(627,1017,43,0,2*Math.PI);g.fill();
 g.strokeStyle='#1a281d';g.lineWidth=4;g.beginPath();
 g.moveTo(610,1034);g.lineTo(643,1001);g.lineTo(614,1001);
 g.moveTo(643,1001);g.lineTo(643,1030);g.stroke();
 const tex=new T.CanvasTexture(c);
 tex.colorSpace=T.SRGBColorSpace;
 return tex;
}
async function mount(){
 const maps=await Promise.all(buttons.map(poster));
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
 const reels=maps.map(map=>{
  const body=new T.Mesh(frame,brass);
  body.castShadow=true;body.receiveShadow=true;
  const print=new T.Mesh(face,new T.MeshPhongMaterial({map,color:0xf8ffff,specular:0x221b0f,shininess:22,emissiveMap:map,emissive:0x545454}));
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
 let current=0,goal=0,elapsed=0,previous=0,raf=0,visible=true,tilt=0,pitch=0;
 const paused=()=>reduce.matches||document.body.classList.contains('paused');
 function draw(now){
  raf=0;
  if(!visible||document.hidden||document.querySelector('dialog[open]'))return;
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
   const a=(i-current)*Math.PI*2/3,s=Math.sin(a),c=Math.cos(a);
   item.position.set(1.75*s,.06*(c-1)+.035*Math.sin(elapsed*1.2+i),.89*(c-1));
   item.rotation.set(-.045,.67*s-.135,-.045-.26*s);
   const spark=highlights[i];
   spark.position.set(-1.076,1.26+.24*Math.sin(elapsed*.88+rig.rotation.y*5),.05);
   spark.material.opacity=Math.max(0,c)*(.62+.34*Math.sin(elapsed*1.4+rig.rotation.y*9));
   item.children[0].material.color.setScalar(.73+.21*c);
  });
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
 const watch=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()});watch.observe(deck);
 const changes=new MutationObserver(()=>{
  const i=buttons.findIndex(b=>b.dataset.slot==='front');
  goal+=((i-goal)%3+4)%3-1;
  wake();
 });
 changes.observe(deck,{attributes:true,subtree:true,attributeFilter:['data-slot']});
 changes.observe(document.body,{attributes:true,attributeFilter:['class']});
 changes.observe(document.querySelector('dialog'),{attributes:true,attributeFilter:['open']});
 reduce.addEventListener('change',wake);document.addEventListener('visibilitychange',wake);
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
  const hit=ray.intersectObjects(reels,false)[0];
  e.stopImmediatePropagation();
  if(hit)buttons[reels.indexOf(hit.object)].click();
 },true);
 canvas.addEventListener('webglcontextlost',()=>{visible=false;deck.classList.remove('lit')});
 canvas.addEventListener('webglcontextrestored',()=>{visible=true;deck.classList.add('lit');fit()});
 deck.classList.add('lit');fit();
 addEventListener('pagehide',e=>{
  if(e.persisted)return;
  cancelAnimationFrame(raf);size.disconnect();watch.disconnect();changes.disconnect();
  glow.dispose();highlights.forEach(s=>s.material.dispose());frame.dispose();face.dispose();brass.dispose();maps.forEach(map=>map.dispose());
  reels.forEach(r=>r.children[0].material.dispose());sun.shadow.dispose();renderer.dispose();
 });
}
