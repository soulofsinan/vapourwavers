(()=>{
 const viewer=$('.reel-viewer');
 if(!viewer)return;
 const theater=$('.reel-theater'),surface=$('.reel-surface'),media=$('.reel-media');
 const title=$('.reel-title'),category=$('.reel-category'),price=$('.reel-price'),count=$('.reel-count');
 const previous=$('.reel-previous'),next=$('.reel-next'),retry=$('.reel-retry'),state=$('#reel-state');
 const play=$('.reel-play'),mute=$('.reel-mute'),share=$('.reel-share'),toast=$('.reel-toast'),progress=$('.reel-progress'),seek=$('#reel-seek'),time=$('.reel-clock');
 const heart=document.createElement('div');heart.className='reel-double-heart';heart.hidden=true;heart.setAttribute('aria-hidden','true');
 heart.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/></svg>';
 surface.append(heart);
 const feed=document.createElement('div');feed.className='reel-feed';feed.setAttribute('role','region');feed.setAttribute('aria-label','Scrolling reels');
 let slides=[],slideSignature='',scrollFrame=0,resizeFrame=0,feedLayoutHeight=0,offerTimer=0,offerSignature='';
 const initialId=new URLSearchParams(location.search).get('reel');
 const shuffleFeed=createPageShuffle(r=>r.id);
 let films=[],packages=[],serviceTypes=[],currentId=null,currentIndex=0,player=null,mediaKey='',busy=false,ready=false,first=true,toastTimer;
 const panelOpen=()=>window.reelPanels?.isOpen()||window.reelEngagement?.isOpen();
 // An explicit mute choice follows the current feed, but a fresh viewer starts with sound.
 const watchAnalytics=()=>window.vwAnalytics?.watchReel(currentId,player);
 document.addEventListener('vw-analytics-ready',watchAnalytics);
 let soundMuted=false,userPaused=false,videoElement=null,playAttempt=0;
 const fmt=s=>Number.isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';
 // A landscape upload has a fitted phone viewport of its own. Measure the
 // actual caption and action rail, so a long title, active offer, keyboard,
 // or viewport rotation cannot cause the upright controls to cover the film.
 const overlay=$('.reel-overlay'),topBar=$('.reel-top'),actions=$('.reel-action-stack');
 const sideways=matchMedia('(orientation:landscape)');
 let landscapeFrame=0;
 function fitLandscape(){
  landscapeFrame=0;
  if(!surface.classList.contains('landscape-video')||!touchLayout.matches||railLayout.matches||sideways.matches||!(player instanceof HTMLVideoElement))return;
  const ratio=player.videoWidth/player.videoHeight,w=surface.clientWidth,h=surface.clientHeight;
  if(!(ratio>1&&w&&h))return;
  const bounds=surface.getBoundingClientRect(),top=topBar.getBoundingClientRect(),caption=title.getBoundingClientRect(),stack=actions.getBoundingClientRect();
  const inset=getComputedStyle(topBar);
  const margin=Math.max(10,parseFloat(inset.paddingLeft)||0,parseFloat(inset.paddingRight)||0);
  const first=Math.max(8,top.bottom-bounds.top+8);
  const last=Math.min(h,caption.top-bounds.top-14);
  const availableWidth=Math.max(0,w-2*margin);
  const railVisible=stack.width>0&&stack.height>0;
  // Prefer a large, centered picture above the rail. On shorter or
  // horizontal screens, a narrower centered picture beside it can use more
  // of the available height. Both options keep a clear 10px action gutter.
  const wideEnd=railVisible?Math.min(last,stack.top-bounds.top-10):last;
  const wide=Math.min(availableWidth,Math.max(0,wideEnd-first)*ratio);
  const besideLimit=railVisible?Math.max(0,2*(stack.left-bounds.left-w/2-10)):availableWidth;
  const beside=Math.min(availableWidth,besideLimit,Math.max(0,last-first)*ratio);
  const useWide=wide>=beside,end=useWide?wideEnd:last,width=Math.max(1,useWide?wide:beside),height=width/ratio;
  const y=Math.max(first,Math.min(h*.47-height/2,end-height));
  surface.style.setProperty('--landscape-film-width',width+'px');
  surface.style.setProperty('--landscape-film-height',height+'px');
  surface.style.setProperty('--landscape-film-top',y+'px');
 }
 function queueLandscapeFit(){if(!landscapeFrame)landscapeFrame=requestAnimationFrame(fitLandscape)}
 function markVideoShape(video){
  if(player!==video||!video.videoWidth||!video.videoHeight)return;
  surface.classList.toggle('portrait-video',video.videoHeight>video.videoWidth);
  surface.classList.toggle('landscape-video',video.videoWidth>video.videoHeight);
  queueLandscapeFit();
 }
 const landscapeResize=new ResizeObserver(queueLandscapeFit);
 [surface,overlay,topBar,actions,title].forEach(el=>landscapeResize.observe(el));
 touchLayout.addEventListener('change',queueLandscapeFit);
 railLayout.addEventListener('change',queueLandscapeFit);
 sideways.addEventListener('change',queueLandscapeFit);

 function setState(key,retryable=false){
  if(key)siteCopy.bind(state,key,key);else siteCopy.clear(state);state.hidden=!key;retry.hidden=!retryable;
 }
 function updateControls(){
  if(!(player instanceof HTMLVideoElement))return;
  const playing=!player.paused&&!player.ended;
  if(playing)surface.classList.remove('reel-needs-play');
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
  playAttempt++;
  surface.classList.remove('reel-needs-play','portrait-video','landscape-video');
  if(player instanceof HTMLVideoElement){
   player.autoplay=false;player.pause();player.removeAttribute('src');player.load();player.removeAttribute('poster');
  }
  media.replaceChildren();player=null;mediaKey='';
  play.hidden=mute.hidden=progress.hidden=true;
 }
 function requestPlay(video){
  if(player!==video||userPaused||document.hidden)return;
  const attempt=++playAttempt;
  // Never mute to bypass browser autoplay rules or retry in a loop.
  video.play().catch(error=>{
   if(attempt!==playAttempt||player!==video||!video.paused||userPaused)return;
   if(error.name==='NotAllowedError')surface.classList.add('reel-needs-play');
   updateControls();
  });
 }
 function togglePlay(){
  if(!(player instanceof HTMLVideoElement))return;
  if(player.paused){userPaused=false;requestPlay(player)}
  else {userPaused=true;playAttempt++;player.autoplay=false;player.pause()}
 }
 function getVideo(){
  // Reuse a single media element so browsers with per-element autoplay
  // permissions can carry a viewer's initial Play gesture across sources.
  if(videoElement)return videoElement;
  const video=document.createElement('video');videoElement=video;
  video.playsInline=true;video.loop=true;video.preload='auto';
  for(const name of ['play','pause','volumechange','loadedmetadata','durationchange','timeupdate','ended']){
   video.addEventListener(name,()=>{if(player===video)updateControls()});
  }
  video.addEventListener('loadedmetadata',()=>markVideoShape(video));
  video.addEventListener('resize',()=>markVideoShape(video));
  video.addEventListener('error',()=>{
   if(player!==video||!video.error||!video.hasAttribute('src'))return;
   media.querySelector('.reel-playback-error')?.remove();
   const notice=document.createElement('p');notice.className='reel-playback-error';siteCopy.bind(notice,'reels_playback_error','This video could not be played. Try the next reel.');notice.role='status';
   media.append(notice);play.hidden=true;mute.hidden=true;progress.hidden=true;
  });
  return video;
 }
 function buildPlayer(reel){
  const key=JSON.stringify([reel.id,reel.movie,reel.youtube,reel.cover]);
  if(key===mediaKey)return;
  userPaused=false;playAttempt++;
  const isYouTube=/^[\w-]{11}$/.test(reel.youtube||'');
  if(isYouTube){
   clearMedia();mediaKey=key;
   player=document.createElement('iframe');player.title=reel.title;
   player.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(reel.youtube)+'?autoplay='+(!document.hidden?'1':'0')+'&mute='+(soundMuted?'1':'0')+'&playsinline=1&loop=1&playlist='+encodeURIComponent(reel.youtube)+'&rel=0&enablejsapi=1&origin='+encodeURIComponent(location.origin);
   player.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';player.allowFullscreen=true;
   media.append(player);surface.classList.add('youtube-reel');return;
  }
  if(!(player instanceof HTMLVideoElement))clearMedia();
  mediaKey=key;surface.classList.remove('youtube-reel','portrait-video','landscape-video','reel-needs-play');
  media.querySelector('.reel-playback-error')?.remove();
  const video=getVideo();player=video;
  // Do not detach/recreate the video between ordinary Reels.
  video.autoplay=!document.hidden;video.muted=soundMuted;
  video.setAttribute('aria-label','Video: '+reel.title);
  if(reel.cover)video.poster=reel.cover;else video.removeAttribute('poster');
  if(video.parentElement!==media)media.append(video);
  video.src=reel.movie;
  play.hidden=mute.hidden=progress.hidden=false;updateControls();
  // Entering the Reel viewer is intentional media viewing. Reduced motion
  // disables transitions, not the requested video playback.
  requestPlay(video);
 }
 function layoutFeed(index,fromScroll=false){
  if(!touchLayout.matches){
   if(surface.parentElement!==theater)theater.insertBefore(surface,previous.closest('.reel-nav'));
   feed.remove();feedLayoutHeight=0;return;
  }
  if(feed.parentElement!==theater)theater.insertBefore(feed,previous.closest('.reel-nav'));
  const signature=JSON.stringify(films.map(r=>[r.id,r.cover,r.title]));
  if(signature!==slideSignature){
   surface.remove();feed.replaceChildren();slides=films.map(r=>{
    const slide=document.createElement('div');slide.className='reel-slide';
    const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';img.className='reel-slide-poster';
    if(r.cover){img.src=r.cover;slide.append(img)}
    const caption=document.createElement('span');caption.className='reel-slide-caption';caption.textContent=r.title;slide.append(caption);
    feed.append(slide);return slide;
   });slideSignature=signature;
  }
  const slide=slides[index];if(!slide)return;
  if(surface.parentElement!==slide)slide.append(surface);
  feedLayoutHeight=feed.clientHeight;
  if(!fromScroll&&Math.abs(feed.scrollTop-index*feedLayoutHeight)>2)feed.scrollTop=index*feedLayoutHeight;
 }
 function render(index,updateURL=true,fromScroll=false){
  if(!films.length){
   cancelTap();hideHeart();currentId=null;currentIndex=0;clearMedia();watchAnalytics();theater.hidden=true;window.reelPanels?.select(null);window.reelEngagement?.select(null);
   setState('reels_empty');return;
  }
  const normalized=((index%films.length)+films.length)%films.length;
  const oldIndex=currentIndex,oldId=currentId;
  currentIndex=normalized;const reel=films[normalized];currentId=reel.id;window.reelPanels?.select(currentId);window.reelEngagement?.select(currentId);
  if(oldId&&oldId!==currentId){
   cancelTap();hideHeart();
   surface.classList.remove('reel-enter-next','reel-enter-prev');
   if(!reduced.matches){void surface.offsetWidth;surface.classList.add(normalized>=oldIndex?'reel-enter-next':'reel-enter-prev')}
  }
  theater.hidden=false;setState('');layoutFeed(normalized,fromScroll);
  title.textContent=reel.title;
  const pkg=packageForReel(reel,packages),type=$('.reel-service-type');type.textContent=packageServiceType(pkg,serviceTypes);type.hidden=!type.textContent;fillSpecialBadge($('.reel-special'),pkg);fillOriginalPrice($('.reel-original-price'),pkg,packages);
  category.textContent=pkg?.name||reel.section||'';category.hidden=!category.textContent;
  const amount=reelAmount(reel,pkg);
  price.hidden=amount===null;fillVideoPrice(price,amount);
  const place=$('.reel-place'),description=$('.reel-description');
  place.textContent=reel.place||'';place.hidden=!place.textContent.trim();
  const terms=description.querySelector('.reel-offer-terms'),offer=isSpecial(pkg);
  description.hidden=!reel.description?.trim()&&amount===null;const body=description.querySelector('p');body.textContent=reel.description||'';body.hidden=!reel.description?.trim();
  if(terms){terms.hidden=amount===null;terms.textContent=amount===null?'':offer?specialPriceLabel()+' · '+videoPrice(pkg.price)+' · '+specialAdvanceText(pkg)+' · '+specialValidityText():'Listed package price applies to each video.';}
  if(oldId!==currentId)description.open=false;
  window.reelPanels?.refreshDescription();
  if(description.hidden)window.reelPanels?.close('description',false);
  count.textContent=String(normalized+1).padStart(2,'0')+' / '+String(films.length).padStart(2,'0');
  previous.disabled=next.disabled=films.length<2;
  bindEnquiry($('.reel-enquire'),()=>reelEnquiry(reel,packageForReel(reel,publicPackages(packages))||pkg,packages));
  if(updateURL){const url=new URL(location.href);url.searchParams.set('reel',reel.id);history.replaceState(null,'',url)}
  buildPlayer(reel);
  queueLandscapeFit();
  watchAnalytics();
  if(player instanceof HTMLVideoElement)player.setAttribute('aria-label','Video: '+reel.title);else if(player instanceof HTMLIFrameElement)player.title=reel.title;
 }
 function scheduleOffers(){
  clearTimeout(offerTimer);offerSignature=specialSignature(packages);
  const delay=specialRefreshDelay(packages);
  if(delay!==null)offerTimer=setTimeout(tickOffers,delay);
 }
 function tickOffers(){
  const active=publicPackages(packages),expired=active.length!==packages.length;
  packages=active;
  const signature=specialSignature(packages);
  if((expired||signature!==offerSignature)&&ready)render(currentIndex,false);
  scheduleOffers();
 }
 function step(delta){
  if(films.length<2||panelOpen())return;
  if(touchLayout.matches){
   const target=Math.max(0,Math.min(films.length-1,currentIndex+delta));
   if(target!==currentIndex)render(target);
  }else render(currentIndex+delta);
 }
 async function sync(){
  if(busy||document.hidden)return;
  busy=true;retry.disabled=true;
  try{
   const [filmResult,packageResult,typeResult]=await Promise.allSettled([loadReels(),readTable('packages','position.asc,id.asc'),loadServiceTypes()]);
   if(typeResult.status==='fulfilled')serviceTypes=typeResult.value;
   if(packageResult.status==='fulfilled'&&Array.isArray(packageResult.value)){
    packages=publicPackages(packageResult.value);
   }
   if(filmResult.status==='fulfilled'&&Array.isArray(filmResult.value)){
    const target=first?initialId:currentId;
    films=shuffleFeed(filmResult.value.filter(r=>r.movie||/^[\w-]{11}$/.test(r.youtube||'')));
    ready=true;first=false;
    const match=films.findIndex(r=>r.id===target);
    render(match>=0?match:Math.min(currentIndex,Math.max(0,films.length-1)));window.reelEngagement?.refresh();
   }else if(!ready){setState('reels_error',true)}else render(currentIndex,false);
   scheduleOffers();
  }catch(error){if(!ready)setState('reels_error',true);console.warn('Reels unavailable',error)}
  finally{busy=false;retry.disabled=false}
 }
 play.addEventListener('click',()=>{cancelTap();togglePlay()});
 mute.addEventListener('click',()=>{
  cancelTap();
  if(player instanceof HTMLVideoElement){soundMuted=!player.muted;player.muted=soundMuted;updateControls();if(player.paused&&!userPaused)requestPlay(player)}
 });
 share.addEventListener('click',async()=>{
  if(!currentId)return;
  const url=reelShareURL(currentId);
  try{
   if(navigator.share){await navigator.share({title:title.textContent,url});return}
   if(navigator.clipboard){await navigator.clipboard.writeText(url)}
   else {window.prompt(siteCopy.get('reels_share','Share reel'),url);return}
   clearTimeout(toastTimer);siteCopy.bind(toast,'reels_copied','Link copied');toast.hidden=false;toastTimer=setTimeout(()=>toast.hidden=true,1800)
  }catch(error){if(error.name!=='AbortError')window.prompt(siteCopy.get('reels_share','Share reel'),url)}
 });
 seek.addEventListener('input',()=>{
  cancelTap();
  if(player instanceof HTMLVideoElement&&Number.isFinite(player.duration)&&player.duration>0){
   player.currentTime=Number(seek.value)*player.duration/100;updateControls()
  }
 });
 previous.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));retry.addEventListener('click',sync);
 const tapDelay=300,tapDistance=56;
 let pointer=null,swiped=false,pendingTap=null,heartTimer=0,heartEpoch=0;
 const interactive=target=>target.closest?.('button,a,input,iframe,summary,.reel-description');
 function hideHeart(){heartEpoch++;clearTimeout(heartTimer);heart.hidden=true;heart.classList.remove('show')}
 function showHeart(){
  clearTimeout(heartTimer);heart.hidden=false;heart.classList.remove('show');
  void heart.offsetWidth;heart.classList.add('show');
  heartTimer=setTimeout(()=>{heart.hidden=true;heart.classList.remove('show')},700);
 }
 function cancelTap(){if(pendingTap){clearTimeout(pendingTap.timer);pendingTap=null}}
 function pauseVideo(video){
  if(player!==video)return;
  userPaused=true;playAttempt++;video.autoplay=false;video.pause();
 }
 function finishTap(tap){
  if(!tap||tap.id!==currentId||tap.video!==player)return;
  // Playing video waits briefly for a possible second tap. Starting a paused
  // video happens in the original gesture so Safari can authorize playback.
  if(!tap.wasPaused&&!player.paused)pauseVideo(player);
 }
 function beginTap(e){
  const video=player,tap={id:currentId,video,x:e.clientX,y:e.clientY,at:performance.now(),wasPaused:video.paused,priorPaused:userPaused};
  pendingTap=tap;
  if(tap.wasPaused)togglePlay();
  tap.timer=setTimeout(()=>{if(pendingTap===tap){pendingTap=null;finishTap(tap)}},tapDelay);
 }
 async function likeGesture(tap){
  if(tap.wasPaused&&player===tap.video){
   // The first click was an authorized Play gesture. Once a double tap is
   // recognized, restore the pre-gesture paused state without another toggle.
   playAttempt++;userPaused=tap.priorPaused;player.autoplay=false;player.pause();
  }
  const epoch=++heartEpoch,target=tap.id;
  if(await window.reelEngagement?.likeOnly(target)&&currentId===target&&heartEpoch===epoch)showHeart();
 }
 surface.addEventListener('pointerdown',e=>{
  if(panelOpen()||!e.isPrimary||e.button!==0){pointer=null;swiped=true;cancelTap();return}
  if(interactive(e.target)){pointer=null;swiped=false;cancelTap();return}
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY};swiped=false;
 });
 surface.addEventListener('pointermove',e=>{
  if(pointer?.id!==e.pointerId)return;
  if(Math.max(Math.abs(e.clientX-pointer.x),Math.abs(e.clientY-pointer.y))>12){swiped=true;cancelTap()}
 },{passive:true});
 surface.addEventListener('pointerup',e=>{
  if(pointer?.id!==e.pointerId)return;
  const x=e.clientX-pointer.x,y=e.clientY-pointer.y;pointer=null;
  if(Math.max(Math.abs(x),Math.abs(y))>12){swiped=true;cancelTap()}
  if(!touchLayout.matches&&Math.max(Math.abs(x),Math.abs(y))>45)step((Math.abs(y)>=Math.abs(x)?y:x)<0?1:-1);
 });
 surface.addEventListener('pointercancel',()=>{pointer=null;swiped=true;cancelTap()});
 surface.addEventListener('click',e=>{
  if(swiped){swiped=false;return}
  if(interactive(e.target)||!(player instanceof HTMLVideoElement)||!currentId||panelOpen())return;
  if(!e.target.closest?.('.reel-media')){cancelTap();togglePlay();return}
  const tap=pendingTap;
  if(tap&&tap.id===currentId&&tap.video===player&&performance.now()-tap.at<=tapDelay&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=tapDistance){
   cancelTap();void likeGesture(tap);return;
  }
  if(tap){cancelTap();finishTap(tap)}
  beginTap(e);
 });
 document.addEventListener('keydown',e=>{
  if(theater.hidden||panelOpen()||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
  if(['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(e.key)){
   e.preventDefault();step(['ArrowDown','ArrowRight'].includes(e.key)?1:-1);
  }else if(e.key===' '&&!e.target.closest?.('button,a')){
   e.preventDefault();cancelTap();togglePlay();
  }
 });
 let lastWheel=0;
 theater.addEventListener('wheel',e=>{
  if(panelOpen()||touchLayout.matches||films.length<2||Math.abs(e.deltaY)<15||e.ctrlKey||e.target.closest?.('input,.reel-description'))return;
  e.preventDefault();const now=performance.now();
  if(now-lastWheel>500){lastWheel=now;step(e.deltaY>0?1:-1)}
 },{passive:false});
 feed.addEventListener('scroll',()=>{
  if(!touchLayout.matches||theater.hidden||panelOpen()||!feed.clientHeight||scrollFrame)return;
  // During rotation the old scroll offset may temporarily describe another
  // slide at the new height. Realign the selected film before interpreting
  // any scroll event as user navigation.
  if(resizeFrame||feed.clientHeight!==feedLayoutHeight){resizeFeed();return}
  scrollFrame=requestAnimationFrame(()=>{
   scrollFrame=0;if(!touchLayout.matches||panelOpen()||!feed.clientHeight)return;
   if(resizeFrame||feed.clientHeight!==feedLayoutHeight){resizeFeed();return}
   const index=Math.max(0,Math.min(films.length-1,Math.round(feed.scrollTop/feed.clientHeight)));
   if(index!==currentIndex)render(index,true,true);
  });
 },{passive:true});
 function resizeFeed(){
  if(scrollFrame){cancelAnimationFrame(scrollFrame);scrollFrame=0}
  if(resizeFrame)cancelAnimationFrame(resizeFrame);
  resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;if(ready&&films.length)layoutFeed(currentIndex)});
 }
 touchLayout.addEventListener('change',()=>{if(ready&&films.length)layoutFeed(currentIndex)});
 window.addEventListener('resize',resizeFeed);
 sideways.addEventListener('change',resizeFeed);
 const feedResize=new ResizeObserver(()=>{if(touchLayout.matches&&feed.clientHeight&&feed.clientHeight!==feedLayoutHeight)resizeFeed()});feedResize.observe(feed);
 window.addEventListener('vw-reel-panel-change',()=>{cancelTap();pointer=null;resizeFeed()});
 function pauseInBackground(){
  cancelTap();hideHeart();playAttempt++;
  if(player instanceof HTMLVideoElement){player.autoplay=false;player.pause()}
  // Browser/YouTube handles its own media state; don't send pause commands
  // that we cannot distinguish from explicit user pauses in the iframe.
 }
 function resumeVisible(){
  if(document.hidden)return;
  if(player instanceof HTMLVideoElement&&!userPaused&&player.paused&&!player.error){
   player.autoplay=true;requestPlay(player);
  }
  tickOffers();sync();
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseInBackground();else resumeVisible()});
 window.addEventListener('pagehide',pauseInBackground);
 window.addEventListener('pageshow',e=>{if(e.persisted)resumeVisible()});
 window.addEventListener('sitecopychange',()=>{if(ready)render(currentIndex,false);updateControls()});
 window.addEventListener('focus',()=>{tickOffers();sync()});setInterval(sync,30000);sync();
})();
