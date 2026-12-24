/* The WebGL stage owns video textures when lit. Otherwise a single muted,
   inline looping preview follows the active card in the CSS carousel. */
(()=>{
 const deck=document.querySelector('.deck');
 if(!deck)return;
 const body=document.body,modal=document.querySelector('dialog');
 let video=null,key='',timer=0,visible=true;
 function clear(){
  if(!video)return;
  window.vwHomeAmbient?.clearSource(video);video.pause();video.removeAttribute('src');video.load();video.remove();video=null;key='';
 }
 function sync(){
  clearTimeout(timer);
  if(deck.classList.contains('lit')||deck.hidden||document.hidden||reduced.matches||body.classList.contains('paused')||modal?.open||!visible){clear();return}
  const card=deck.querySelector('[data-slot="front"]'),item=window.stageItems?.[Number(card?.dataset.film)];
  if(!card||!item?.movie){clear();return}
  const nextKey=JSON.stringify([item.stageKey,item.movie]);
  if(key===nextKey&&video)return;
  clear();
  // Give an asynchronously mounting WebGL stage a chance to take ownership.
  timer=setTimeout(()=>{
   if(deck.classList.contains('lit')||deck.hidden||document.hidden||reduced.matches||body.classList.contains('paused')||modal?.open||!visible||deck.querySelector('[data-slot="front"]')!==card)return;
   video=document.createElement('video');const preview=video;
   preview.className='css-stage-preview';preview.muted=true;preview.defaultMuted=true;preview.playsInline=true;preview.loop=true;preview.preload='metadata';preview.setAttribute('aria-hidden','true');preview.tabIndex=-1;
   preview.src=item.movie;card.append(preview);key=nextKey;window.vwHomeAmbient?.setSource(preview);
   preview.addEventListener('playing',()=>{if(video===preview)preview.classList.add('is-playing')});
   preview.addEventListener('error',()=>{if(video===preview)clear()});
   preview.play().catch(()=>{if(video===preview)clear()});
  },450);
 }
 const observer=new MutationObserver(sync);
 observer.observe(deck,{attributes:true,subtree:true,attributeFilter:['class','data-slot','hidden']});
 observer.observe(body,{attributes:true,attributeFilter:['class']});
 if(modal)observer.observe(modal,{attributes:true,attributeFilter:['open']});
 const intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting===true;sync()},{threshold:0.05});
 intersection.observe(deck);
 window.addEventListener('stageitems',sync);document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',()=>{clearTimeout(timer);clear()});reduced.addEventListener('change',sync);
 sync();
})();
