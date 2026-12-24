// First-party daily counters: no visitor/session ID, no per-visit timeline.
const choiceKey='vw-analytics-choice-v1',legacyIDKey='vw-analytics-tab-v1';
const pages={'':'home','index.html':'home','work.html':'gallery','gallery.html':'gallery','reels.html':'reels','packages.html':'packages','places.html':'places','contact.html':'contact'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function deviceCategory(ua='',touch=0){
 if(/iPad/i.test(ua)||touch>1&&/Macintosh/i.test(ua)||/Android/i.test(ua)&&!/Mobile/i.test(ua))return 'tablet';
 if(/iPhone|iPod|Android.*Mobile/i.test(ua))return 'phone';
 if(/Windows|Macintosh|Mac OS X|CrOS|Linux/i.test(ua))return 'desktop';
 return 'other';
}
export function entryVisit(referrer,origin){
 if(!referrer)return true;
 try{return new URL(referrer).origin!==origin;}catch{return true;}
}
export function trackingDisabled(nav,choice,windowDnt){
 return choice==='deny'||nav.globalPrivacyControl===true||[nav.doNotTrack,nav.msDoNotTrack,windowDnt].some(x=>x==='1'||x==='yes');
}
export function installAnalytics(){
 const page=pages[location.pathname.split('/').at(-1)];
 if(!page||!window.vapour)return;
 let choice;
 try{choice=sessionStorage.getItem(choiceKey);sessionStorage.removeItem(legacyIDKey);}catch{choice='deny';}
 const denied=()=>trackingDisabled(navigator,choice,window.doNotTrack);
 const note=document.createElement('div');note.className='vw-analytics-note';
 const copy=document.createElement('span');copy.textContent='Site statistics use aggregate counts only, with no visitor identifiers.';
 const button=document.createElement('button');button.type='button';
 // Touch reel view hides its footer; mirror the privacy toggle into its
 // existing top controls, not a banner, dialog or popup.
 const reelTop=document.querySelector('.reel-top'),compact=reelTop?document.createElement('button'):null;
 if(compact){compact.type='button';compact.className='vw-analytics-inline';compact.title=copy.textContent;reelTop.append(compact);}
 const paint=()=>{
  const system=trackingDisabled(navigator,null,window.doNotTrack),label=system?'Privacy signal honored':denied()?'Enable anonymous counts':'Disable anonymous counts';
  button.disabled=system;button.textContent=label;button.setAttribute('aria-pressed',String(denied()));
  if(compact){compact.disabled=system;compact.textContent=denied()?'Stats off':'Stats on';compact.setAttribute('aria-label',label);compact.setAttribute('aria-pressed',String(denied()));}
 };
 note.append(copy,button);
 (document.querySelector('footer')||document.body).append(note);
 const stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href=new URL('./analytics.css?v=44',import.meta.url).href;document.head.append(stylesheet);
 let watch=null,epoch=0;
 const sent=new Set();
 let queue=Promise.resolve();
 function record(event,reel){
  if(denied()||document.hidden)return;
  const key=event+':'+(reel||'');if(sent.has(key)||sent.size>=42)return;sent.add(key);
  const version=epoch,body={event_code:event,page_code:page,reel_id:reel||null,device_code:deviceCategory(navigator.userAgent,navigator.maxTouchPoints)};
  const {url,key:apiKey}=window.vapour;
  queue=queue.then(()=>{if(denied()||epoch!==version)return;return fetch(url+'/rest/v1/rpc/analytics_count',{
    method:'POST',headers:{apikey:apiKey,'content-type':'application/json'},body:JSON.stringify(body),referrerPolicy:'no-referrer',credentials:'omit',keepalive:true
  });}).catch(()=>{});
 }
 function recordPage(){
  if(entryVisit(document.referrer,location.origin))record('visit');
  record('page');
 }
 function cleanWatch(){watch?.cleanup?.();if(watch)watch.cleanup=null;}
 function startWatch(){
  if(denied()||!watch||watch.cleanup||watch.done||!watch.media||!window.IntersectionObserver)return;
  const view=watch,video=view.media;
  let visible=false,baseline=null,watched=0;
  const observer=new IntersectionObserver(([entry])=>{visible=entry?.intersectionRatio>=.5;if(!visible){baseline=null;watched=0;}},{threshold:[.5]});
  observer.observe(video);
  function reset(){baseline=null;watched=0;}
  function tick(){
   if(denied()||view!==watch||!visible||document.hidden||video.seeking||video.paused||video.readyState<2){reset();return;}
   const now=performance.now(),current=video.currentTime,prev=baseline;baseline={current,now};
   if(!prev)return;
   const elapsed=(now-prev.now)/1000,played=current-prev.current;
   if(played<=0||elapsed>1.25||played>elapsed*Math.max(1,video.playbackRate)*1.5+.2){watched=0;return;}
   watched+=Math.min(played,elapsed);
   const goal=Number.isFinite(video.duration)?Math.min(3,Math.max(.6,video.duration*.75)):3;
   if(watched>=goal){recordPage();record('reel',view.id);cleanWatch();view.done=true;}
  }
  for(const name of ['pause','seeking','waiting','emptied'])video.addEventListener(name,reset);
  video.addEventListener('timeupdate',tick);document.addEventListener('visibilitychange',reset);
  view.cleanup=()=>{observer.disconnect();video.removeEventListener('timeupdate',tick);for(const name of ['pause','seeking','waiting','emptied'])video.removeEventListener(name,reset);document.removeEventListener('visibilitychange',reset);};
 }
 const toggle=()=>{
  if(trackingDisabled(navigator,null,window.doNotTrack))return;
  const next=denied()?'allow':'deny';
  try{sessionStorage.setItem(choiceKey,next);}catch{return;}
  choice=next;epoch++;cleanWatch();paint();
  if(!denied()){recordPage();startWatch();}
 };
 button.onclick=toggle;if(compact)compact.onclick=toggle;
 window.vwAnalytics={watchReel(id,media){
   const selected=media instanceof HTMLVideoElement&&uuid.test(id||'')?{id,media}:null;
   if(watch&&selected?.id===watch.id&&selected.media===watch.media)return;
   cleanWatch();watch=selected;if(watch)startWatch();
 }};
 document.dispatchEvent(new Event('vw-analytics-ready'));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!denied())recordPage();else cleanWatch();if(!document.hidden)startWatch();});
 paint();if(!denied())recordPage();
}
if(typeof window!=='undefined'&&typeof document!=='undefined')installAnalytics();
