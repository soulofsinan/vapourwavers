(()=>{
 const viewer=$('.reel-viewer');
 if(!viewer)return;
 const theater=$('.reel-theater'),surface=$('.reel-surface'),media=$('.reel-media');
 const title=$('.reel-title'),category=$('.reel-category'),count=$('.reel-count');
 const previous=$('.reel-previous'),next=$('.reel-next'),retry=$('.reel-retry'),state=$('#reel-state');
 const play=$('.reel-play'),mute=$('.reel-mute'),share=$('.reel-share'),toast=$('.reel-toast'),progress=$('.reel-progress'),seek=$('#reel-seek'),time=$('.reel-clock');
 const initialId=new URLSearchParams(location.search).get('reel');
 let films=[],packages=[],currentId=null,currentIndex=0,player=null,mediaKey='',busy=false,ready=false,first=true,toastTimer;
 const fmt=s=>Number.isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';
 function setState(key,retryable=false){
  if(key)siteCopy.bind(state,key,key);else siteCopy.clear(state);state.hidden=!key;retry.hidden=!retryable;
 }
 function updateControls(){
  if(!(player instanceof HTMLVideoElement))return;
  const playing=!player.paused&&!player.ended;
  play.querySelector('svg path').setAttribute('d',playing?'M7 5h4v14H7zm6 0h4v14h-4z':'M8 4.5v15l12-7.5z');
  siteCopy.attr(play,'aria-label',playing?'reels_pause':'reels_play',playing?'Pause':'Play');siteCopy.attr(play,'title',playing?'reels_pause':'reels_play',playing?'Pause':'Play');
  siteCopy.attr(mute,'aria-label',player.muted?'reels_unmute':'reels_mute',player.muted?'Unmute':'Mute');siteCopy.attr(mute,'title',player.muted?'reels_unmute':'reels_mute',player.muted?'Unmute':'Mute');
  const path=mute.querySelector('svg path:last-child');
  path.setAttribute('d',player.muted?'m16 9 5 6m0-6-5 6':'M15.5 9a4.5 4.5 0 0 1 0 6m3-8a7 7 0 0 1 0 10');
  const duration=player.duration,current=player.currentTime||0;
  seek.disabled=!(Number.isFinite(duration)&&duration>0);
  seek.value=seek.disabled?0:100*current/duration;
  time.textContent=fmt(current)+' / '+fmt(duration);
 }
 function clearMedia(){
  if(player instanceof HTMLVideoElement){
   player.pause();player.removeAttribute('src');player.load();
  }
  media.replaceChildren();player=null;mediaKey='';
  play.hidden=mute.hidden=progress.hidden=true;
 }
 function togglePlay(){
  if(!(player instanceof HTMLVideoElement))return;
  if(player.paused)player.play().catch(()=>{});
  else player.pause();
 }
 function buildPlayer(reel){
  const key=JSON.stringify([reel.id,reel.movie,reel.youtube,reel.cover]);
  if(key===mediaKey)return;
  clearMedia();mediaKey=key;
  const isYouTube=/^[\w-]{11}$/.test(reel.youtube||'');
  if(isYouTube){
   player=document.createElement('iframe');player.title=reel.title;
   player.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(reel.youtube)+'?autoplay=1&mute=1&playsinline=1&rel=0&enablejsapi=1&origin='+encodeURIComponent(location.origin);
   player.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';player.allowFullscreen=true;
   media.append(player);surface.classList.add('youtube-reel');return;
  }
  surface.classList.remove('youtube-reel');
  const video=document.createElement('video');player=video;
  video.playsInline=true;video.muted=true;video.defaultMuted=true;video.loop=true;video.preload='metadata';
  video.setAttribute('aria-label','Video: '+reel.title);
  if(reel.cover)video.poster=reel.cover;
  video.src=reel.movie;
  for(const name of ['play','pause','volumechange','loadedmetadata','durationchange','timeupdate','ended']){
   video.addEventListener(name,()=>{if(player===video)updateControls()});
  }
  video.addEventListener('error',()=>{
   if(player!==video)return;
   const notice=document.createElement('p');notice.className='reel-playback-error';siteCopy.bind(notice,'reels_playback_error','This video could not be played. Try the next reel.');notice.role='status';
   media.append(notice);play.hidden=true;mute.hidden=true;progress.hidden=true;
  });
  media.append(video);play.hidden=mute.hidden=progress.hidden=false;updateControls();
  // Each new reel starts muted; the viewer may explicitly enable sound.
  if(!reduced.matches&&!document.hidden)video.play().catch(()=>{});
 }
 function render(index,updateURL=true){
  if(!films.length){
   currentId=null;currentIndex=0;clearMedia();theater.hidden=true;
   setState('reels_empty');return;
  }
  const normalized=((index%films.length)+films.length)%films.length;
  currentIndex=normalized;const reel=films[normalized];currentId=reel.id;
  theater.hidden=false;setState('');
  title.textContent=reel.title;
  const pkg=packages.find(item=>item.id===reel.package_id);
  category.textContent=[reel.section,pkg?.name!==reel.section?pkg?.name:null].filter(Boolean).join(' · ');
  count.textContent=String(normalized+1).padStart(2,'0')+' / '+String(films.length).padStart(2,'0');
  previous.disabled=next.disabled=films.length<2;
  $('.reel-enquire').href=pkg?chatURL('Can I check availability for '+pkg.name+' ('+money(pkg.price)+')?'):chatURL('I’m interested in a reel like '+reel.title+'.');
  if(updateURL){const url=new URL(location.href);url.searchParams.set('reel',reel.id);history.replaceState(null,'',url)}
  buildPlayer(reel);
  if(player instanceof HTMLVideoElement)player.setAttribute('aria-label','Video: '+reel.title);else if(player instanceof HTMLIFrameElement)player.title=reel.title;
 }
 function step(delta){
  if(films.length>1)render(currentIndex+delta);
 }
 async function sync(){
  if(busy||document.hidden)return;
  busy=true;retry.disabled=true;
  try{
   const [filmResult,packageResult]=await Promise.allSettled([loadReels(),readTable('packages','position.asc,id.asc')]);
   if(packageResult.status==='fulfilled'&&Array.isArray(packageResult.value)){
    packages=packageResult.value.filter(p=>p.active!==false);
   }
   if(filmResult.status==='fulfilled'&&Array.isArray(filmResult.value)){
    const target=first?initialId:currentId;
    films=filmResult.value.filter(r=>r.movie||/^[\w-]{11}$/.test(r.youtube||''));
    ready=true;first=false;
    const match=films.findIndex(r=>r.id===target);
    render(match>=0?match:Math.min(currentIndex,Math.max(0,films.length-1)));
   }else if(!ready){setState('reels_error',true)}
  }catch(error){if(!ready)setState('reels_error',true);console.warn('Reels unavailable',error)}
  finally{busy=false;retry.disabled=false}
 }
 play.addEventListener('click',togglePlay);
 mute.addEventListener('click',()=>{
  if(player instanceof HTMLVideoElement){player.muted=!player.muted;updateControls()}
 });
 share.addEventListener('click',async()=>{
  if(!currentId)return;
  const url=location.href;
  try{
   if(navigator.share){await navigator.share({title:title.textContent,url});return}
   if(navigator.clipboard){await navigator.clipboard.writeText(url)}
   else {window.prompt(siteCopy.get('reels_share','Share reel'),url);return}
   clearTimeout(toastTimer);siteCopy.bind(toast,'reels_copied','Link copied');toast.hidden=false;toastTimer=setTimeout(()=>toast.hidden=true,1800)
  }catch(error){if(error.name!=='AbortError')window.prompt(siteCopy.get('reels_share','Share reel'),url)}
 });
 seek.addEventListener('input',()=>{
  if(player instanceof HTMLVideoElement&&Number.isFinite(player.duration)&&player.duration>0){
   player.currentTime=Number(seek.value)*player.duration/100;updateControls()
  }
 });
 previous.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));retry.addEventListener('click',sync);
 let pointer=null,swiped=false;
 surface.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.target.closest('button,a,input,iframe'))return;
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY};swiped=false;
 });
 surface.addEventListener('pointerup',e=>{
  if(pointer?.id!==e.pointerId)return;
  const x=e.clientX-pointer.x,y=e.clientY-pointer.y;pointer=null;
  if(Math.max(Math.abs(x),Math.abs(y))>45){
   swiped=true;step((Math.abs(y)>=Math.abs(x)?y:x)<0?1:-1);
  }
 });
 surface.addEventListener('pointercancel',()=>{pointer=null;swiped=false});
 surface.addEventListener('click',e=>{
  if(swiped){swiped=false;return}
  if(!e.target.closest('button,a,input,iframe'))togglePlay();
 });
 document.addEventListener('keydown',e=>{
  if(theater.hidden||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
  if(['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(e.key)){
   e.preventDefault();step(['ArrowDown','ArrowRight'].includes(e.key)?1:-1);
  }else if(e.key===' '&&!e.target.closest?.('button,a')){
   e.preventDefault();togglePlay();
  }
 });
 let lastWheel=0;
 surface.addEventListener('wheel',e=>{
  if(films.length<2||Math.abs(e.deltaY)<15||e.ctrlKey)return;
  e.preventDefault();const now=performance.now();
  if(now-lastWheel>500){lastWheel=now;step(e.deltaY>0?1:-1)}
 },{passive:false});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
   if(player instanceof HTMLVideoElement)player.pause();
   else if(player instanceof HTMLIFrameElement)player.contentWindow?.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:[]}), 'https://www.youtube-nocookie.com');
  }else sync();
 });
 window.addEventListener('pagehide',()=>{if(player instanceof HTMLVideoElement)player.pause()});
 window.addEventListener('sitecopychange',()=>{if(ready)render(currentIndex,false);updateControls()});
 window.addEventListener('focus',sync);setInterval(sync,30000);sync();
})();
