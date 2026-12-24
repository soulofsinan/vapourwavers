/* The optional ambient background only samples the existing active hero
   decoder. No video elements, media URLs, play calls, audio or readbacks here.
   With a blocked or unavailable frame it falls back to the chosen theme. */
(()=>{
 const body=document.body,deck=document.querySelector('.deck');
 if(!deck)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),dialog=document.querySelector('dialog');
 let video=null,canvas=null,context=null,timer=0,lastTime=-1,failed=null,pageAway=false,visible=true;
 const delay=50; // Up to 20 fps, on a tiny canvas using the active decoder.
 const mediaEvents=['playing','loadeddata','canplay','timeupdate','pause','ended','emptied','error','waiting','stalled'];
 function remove(){
  clearTimeout(timer);timer=0;lastTime=-1;
  if(canvas){canvas.remove();canvas.width=canvas.height=0;canvas=null;context=null;}
 }
 function backdropEnabled(){
  return body.dataset.videoBackdrop==='on'&&body.style.getPropertyValue('--video-backdrop-opacity')!=='0'&&!pageAway&&!document.hidden&&visible&&!reduce.matches&&!body.classList.contains('paused')&&!deck.hidden&&!dialog?.open;
 }
 function eligible(){return backdropEnabled()&&video&&video!==failed&&!video.paused&&!video.ended&&video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0}
 function holdFrame(){return backdropEnabled()&&canvas&&video&&video!==failed}
 function draw(){
  timer=0;
  if(!eligible()){if(holdFrame())return;remove();return}
  try{
   const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),scale=Math.min(1,240/Math.max(w,h)),cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
   if(!canvas){
    canvas=document.createElement('canvas');canvas.className='home-video-backdrop';canvas.setAttribute('aria-hidden','true');canvas.inert=true;
    context=canvas.getContext('2d',{alpha:false});
    if(!context)throw Error('Ambient canvas unavailable');
   }
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;lastTime=-1}
   if(video.currentTime!==lastTime||!canvas.isConnected){
    const sourceW=video.videoWidth,sourceH=video.videoHeight,cover=Math.max(cw/sourceW,ch/sourceH),sw=cw/cover,sh=ch/cover;
    context.drawImage(video,(sourceW-sw)/2,(sourceH-sh)/2,sw,sh,0,0,cw,ch);
    lastTime=video.currentTime;
    if(!canvas.isConnected)body.prepend(canvas);
   }
   timer=setTimeout(draw,delay);
  }catch{failed=video;remove()}
 }
 function sync(){
  if(!eligible()){if(holdFrame())return;remove();return}
  if(!timer)draw();
 }
 function onMedia(event){
  if(event.type==='error'){failed=video;remove();return}
  // During buffering keep the last displayed frame, and resume on the
  // next media event. Explicit clearSource, hide, pause or theme off
  // still removes the backdrop immediately.
  if(['pause','ended','emptied','waiting','stalled'].includes(event.type)){
   clearTimeout(timer);timer=0;if(!holdFrame())remove();return;
  }
  sync();
 }
 function setSource(next){
  if(video===next){sync();return}
  if(video)for(const event of mediaEvents)video.removeEventListener(event,onMedia);
  // Preserve the current softly blurred frame while the preloaded next
  // decoder starts, but never hold stale footage if the feature is off.
  if(next&&canvas&&backdropEnabled()){clearTimeout(timer);timer=0;lastTime=-1}
  else remove()
  video=next;failed=null;
  if(video)for(const event of mediaEvents)video.addEventListener(event,onMedia);
  sync();
 }
 function clearSource(owner){if(video===owner)setSource(null)}
 window.vwHomeAmbient={setSource,clearSource};
 const changes=new MutationObserver(sync);
 changes.observe(body,{attributes:true,attributeFilter:['data-video-backdrop','class']});
 changes.observe(deck,{attributes:true,attributeFilter:['hidden']});
 if(dialog)changes.observe(dialog,{attributes:true,attributeFilter:['open']});
 const intersection=new IntersectionObserver(([entry])=>{visible=!!entry?.isIntersecting;sync()},{threshold:.05});
 intersection.observe(deck);
 window.addEventListener('sitecopychange',sync);window.addEventListener('resize',()=>{lastTime=-1;sync()});
 document.addEventListener('visibilitychange',sync);reduce.addEventListener('change',sync);
 window.addEventListener('pagehide',()=>{pageAway=true;remove()});
 window.addEventListener('pageshow',()=>{pageAway=false;sync()});
})();
