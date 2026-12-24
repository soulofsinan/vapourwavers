/* CSS stage fallback. Keep a playing decoder and a muted standby which plays during the 2s lead-in;
   the WebGL stage takes ownership only when its completed frame is visible. */
(()=>{
 const deck=document.querySelector('.deck');
 if(!deck)return;
 const body=document.body,modal=document.querySelector('dialog'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let video=null,key='',standby=null,standbyKey='',standbyIndex=-1,prerolling=false,timer=0,visible=true;
 function release(v){if(v){v.pause();v.removeAttribute('src');v.load();v.remove()}}
 function clearStandby(){release(standby);standby=null;standbyKey='';standbyIndex=-1;prerolling=false}
 function clear(next=null,all=false){
  if(video){if(next)window.vwHomeAmbient?.setSource(next);else window.vwHomeAmbient?.clearSource(video);release(video);video=null;key=''}
  if(all)clearStandby();
 }
 function make(item){
  const v=document.createElement('video');v.className='css-stage-preview';v.muted=true;v.defaultMuted=true;v.playsInline=true;
  v.loop=true;v.preload='auto';v.setAttribute('aria-hidden','true');v.tabIndex=-1;
  v.src=item.movie;v.load();return v;
 }
 const itemKey=item=>JSON.stringify([item?.stageKey,item?.movie]);
 function warmNext(index){
  const items=window.stageItems||[],next=items.length>1?items[(index+1)%items.length]:null;
  if(!next?.movie){clearStandby();return}
  const wanted=itemKey(next);if(standby&&standbyKey===wanted)return;
  clearStandby();standby=make(next);standbyKey=wanted;standbyIndex=(index+1)%items.length;
 }
 function syncPreroll(){
  if(!standby)return;
  if(deck.dataset.preRoll===String(standbyIndex)){
   if(prerolling)return;prerolling=true;
   const next=standby,card=deck.querySelector('[data-film="'+standbyIndex+'"]');
   if(!card)return;card.append(next);
   next.addEventListener('playing',()=>{if(standby===next&&prerolling)next.classList.add('is-playing')},{once:true});
   next.addEventListener('timeupdate',()=>{if(standby===next&&prerolling&&!next.paused&&next.currentTime>=1.8)deck.dataset.preRollReady=String(standbyIndex)});
   next.play().catch(()=>{});
  }else if(prerolling){
   prerolling=false;standby.pause();try{standby.currentTime=0}catch{}
   standby.classList.remove('is-playing');standby.remove();
  }
 }
 function eligible(){return !deck.classList.contains('lit')&&!deck.dataset.stageResizing&&!deck.hidden&&!document.hidden&&!reduced.matches&&!body.classList.contains('paused')&&!modal?.open&&visible}
 function sync(){
  clearTimeout(timer);timer=0;
  if(!eligible()){clear(null,true);return}
  const card=deck.querySelector('[data-slot="front"]'),index=Number(card?.dataset.film),item=window.stageItems?.[index];
  if(!card||!item?.movie){clear(null,true);return}
  const nextKey=itemKey(item);
  if(key===nextKey&&video){warmNext(index);syncPreroll();return}
  const handoff=()=>{
   if(!eligible()||deck.querySelector('[data-slot="front"]')!==card)return;
   const next=standby&&standbyKey===nextKey?standby:make(item);
   if(next===standby){standby=null;standbyKey='';standbyIndex=-1;prerolling=false}else clearStandby();
   clear(next);video=next;key=nextKey;card.append(next);
   window.vwHomeAmbient?.setSource(next);
   next.addEventListener('playing',()=>{if(video===next)next.classList.add('is-playing')});
   next.addEventListener('error',()=>{if(video===next)clear(null,true)});
   if(next.paused)next.play().catch(()=>{if(video===next)clear(null,true)});else next.classList.add('is-playing');
   warmNext(index);
  };
  // A warm next film begins at the slide, without a per-card 450ms delay.
  // Only initial entry/renderer fallback waits for an asynchronous GPU mount.
  if(video||standby)handoff();else timer=setTimeout(handoff,450);
 }
 const observer=new MutationObserver(sync);
 observer.observe(deck,{attributes:true,subtree:true,attributeFilter:['class','data-slot','data-pre-roll','data-stage-resizing','hidden']});
 observer.observe(body,{attributes:true,attributeFilter:['class']});
 if(modal)observer.observe(modal,{attributes:true,attributeFilter:['open']});
 const intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting===true;sync()},{threshold:0.05});
 intersection.observe(deck);
 window.addEventListener('stageitems',sync);document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',()=>{clearTimeout(timer);clear(null,true)});reduced.addEventListener('change',sync);
 sync();
})();
