/* Native multi-page navigation. No click delay, History rewriting, fetch, or
   continuous animation loop. Store only page IDs in the current tab. */
(()=>{
 const pages=['index','gallery','reels','packages','places','contact'],root=document.documentElement,nav=document.querySelector('.mobile-nav');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),directory=new URL('.',location.href).pathname;
 const pendingKey='vw.nav.motion.pending',lastKey='vw.nav.motion.last';
 function pageFor(value){
  if(!value)return null;
  try{const u=new URL(value,location.href);if(u.origin!==location.origin||new URL('.',u.href).pathname!==directory)return null;
   const file=u.pathname.split('/').pop(),id=file?file.replace(/\.html$/,''):'index';return pages.includes(id)&&(!file||file===id+'.html')?id:null;
  }catch{return null}
 }
 const current=pageFor(location.href);
 if(!current||!nav)return;
 const marker=document.createElement('span');marker.className='nav-motion-indicator';marker.setAttribute('aria-hidden','true');marker.hidden=true;nav.prepend(marker);
 const links=[...nav.querySelectorAll('a')],active=()=>nav.querySelector('a[aria-current=page]');
 const linkFor=id=>links.find(a=>pageFor(a.href)===id);
 let fallbackTimer=0,markerMotion=null,revealHandled=false,resizeFrame=0;
 const read=key=>{try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}};
 const write=(key,value)=>{try{sessionStorage.setItem(key,JSON.stringify(value))}catch{}};
 const remove=key=>{try{sessionStorage.removeItem(key)}catch{}};
 const direction=(from,to)=>pages.includes(from)&&pages.includes(to)&&from!==to?(pages.indexOf(to)>pages.indexOf(from)?'forward':'backward'):null;
 const navigateType=()=>performance.getEntriesByType('navigation')[0]?.type;
 function rectFor(link){
  if(!link||!nav.getClientRects().length||!link.getClientRects().length)return null;
  const n=nav.getBoundingClientRect(),r=link.getBoundingClientRect();
  if(r.width<1||r.height<1)return null;
  return {x:r.left-n.left+nav.scrollLeft-nav.clientLeft,y:r.top-n.top+nav.scrollTop-nav.clientTop,w:r.width,h:r.height,radius:getComputedStyle(link).borderRadius};
 }
 function position(){
  const r=rectFor(active());
  marker.hidden=!r;nav.classList.toggle('nav-motion-ready',!!r);
  if(r){Object.assign(marker.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',borderRadius:r.radius});}
  return r;
 }
 function schedulePosition(){
  if(resizeFrame)return;
  resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;position()});
 }
 position();
 if('ResizeObserver'in window){const observer=new ResizeObserver(schedulePosition);observer.observe(nav);links.forEach(link=>observer.observe(link))}
 window.addEventListener('resize',schedulePosition,{passive:true});nav.addEventListener('scroll',schedulePosition,{passive:true});
 document.fonts?.ready.then(schedulePosition).catch(()=>{});
 function setDirection(from,to){
  const d=direction(from,to);if(d)root.dataset.vwMotionDirection=d;else delete root.dataset.vwMotionDirection;return d;
 }
 function clearFallback(){
  clearTimeout(fallbackTimer);root.classList.remove('vw-motion-fallback');markerMotion?.cancel();markerMotion=null;
 }
 function rememberCurrent(){write(lastKey,{page:current,at:Date.now()})}
 function originFor({traverse=false}={}){
  const activation=window.navigation?.activation;
  if(activation?.navigationType==='reload'||(!traverse&&navigateType()==='reload'))return null;
  const from=pageFor(activation?.from?.url),to=pageFor(activation?.entry?.url);
  if(from&&to===current)return from;
  const pending=read(pendingKey);
  if(pending?.to===current&&pages.includes(pending.from)&&Date.now()-pending.at>=0&&Date.now()-pending.at<60000)return pending.from;
  if(traverse||navigateType()==='back_forward'){
   const last=read(lastKey);if(pages.includes(last?.page))return last.page;
  }
  return pageFor(document.referrer);
 }
 function fallback(from){
  clearFallback();const d=setDirection(from,current);
  root.dataset.vwMotionMode=!reduce.matches&&d?'fallback':'none';
  const end=position();if(!d||reduce.matches)return;
  root.classList.add('vw-motion-fallback');
  const start=rectFor(linkFor(from));
  if(start&&end&&typeof marker.animate==='function'){
   markerMotion=marker.animate([
    {transform:'translate('+ (start.x-end.x)+'px,'+(start.y-end.y)+'px) scale('+start.w/end.w+','+start.h/end.h+')',borderRadius:start.radius},
    {transform:'translate(0,0) scale(1)',borderRadius:end.radius}
   ],{duration:300,easing:'cubic-bezier(.22,.8,.26,1)'});
  }
  fallbackTimer=setTimeout(()=>{root.classList.remove('vw-motion-fallback');markerMotion=null},340);
 }
 // Store direction as a local fallback only. Never take over navigation.
 document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const a=event.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
  const to=pageFor(a.href);if(direction(current,to))write(pendingKey,{from:current,to,at:Date.now()});
 },{passive:true});
 window.addEventListener('pageswap',event=>{
  clearFallback();position();
  const activation=event.activation,pending=read(pendingKey),from=pageFor(activation?.from?.url)||current;
  const to=pageFor(activation?.entry?.url)||(pending?.from===current&&Date.now()-pending.at>=0&&Date.now()-pending.at<60000?pending.to:null);
  const d=setDirection(from,to);
  if(reduce.matches||!d)event.viewTransition?.skipTransition();
  else event.viewTransition?.types?.add(d);
 });
 window.addEventListener('pagereveal',event=>{
  revealHandled=true;clearFallback();position();
  const from=originFor(),d=setDirection(from,current);
  remove(pendingKey);
  if(event.viewTransition&&d&&!reduce.matches){
   root.dataset.vwMotionMode='native';event.viewTransition.types?.add(d);
  }else{
   event.viewTransition?.skipTransition();fallback(from);
  }
  rememberCurrent();
 });
 window.addEventListener('pageshow',event=>{
  // Older engines and BFCache can reveal without the transition events.
  requestAnimationFrame(()=>{
   if(!revealHandled){const from=originFor({traverse:event.persisted});remove(pendingKey);fallback(from);rememberCurrent();revealHandled=true}
   position();
  });
 });
 window.addEventListener('pagehide',()=>{clearFallback();revealHandled=false;rememberCurrent()});
 reduce.addEventListener('change',()=>{if(reduce.matches){clearFallback();root.dataset.vwMotionMode='none'}position()});
 // Direction already known when a supported browser takes the new snapshot,
 // even if pagereveal is delivered before the first frame.
 setDirection(originFor(),current);
 root.classList.add('vw-navigation-motion');
})();
