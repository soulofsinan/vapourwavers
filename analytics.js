// Optional analytics. No ID or network calls until explicit consent.
const choiceKey='vw-analytics-choice-v1',sessionKey='vw-analytics-tab-v1',idle=30*60*1000;
const pages={'':'home','index.html':'home','work.html':'gallery','gallery.html':'gallery','reels.html':'reels','packages.html':'packages','places.html':'places','contact.html':'contact'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function deviceCategory(ua='',touch=0){
 const os=/iPad/i.test(ua)||touch>1&&/Macintosh/i.test(ua)?'iPad':/iPhone|iPod/i.test(ua)?'iPhone':/Android/i.test(ua)?'Android':/Windows/i.test(ua)?'Windows':/CrOS/i.test(ua)?'ChromeOS':/Macintosh|Mac OS X/i.test(ua)?'Mac':/Linux/i.test(ua)?'Linux':'Other';
 const device=os==='iPhone'||os==='Android'&&/Mobile/i.test(ua)?'phone':os==='iPad'||os==='Android'?'tablet':os==='Other'?'other':'desktop';
 const browser=/Instagram|FBAN|FBAV|WhatsApp/i.test(ua)?'In-app':/Edg/i.test(ua)?'Edge':/SamsungBrowser/i.test(ua)?'Samsung':/Firefox|FxiOS/i.test(ua)?'Firefox':/Chrome|CriOS/i.test(ua)?'Chrome':/Safari/i.test(ua)?'Safari':'Other';
 return {device_code:device,os_code:os,browser_code:browser};
}
export function referralCategory(raw,origin){
 if(!raw)return 'Direct';
 try{
  const url=new URL(raw),host=url.hostname.toLowerCase(),belongs=domain=>host===domain||host.endsWith('.'+domain);
  if(url.origin===origin)return 'Direct';
  if(belongs('instagram.com'))return 'Instagram';
  if(belongs('whatsapp.com')||belongs('wa.me'))return 'WhatsApp';
  if(/(?:^|\.)google\.(?:com|co\.in|in|co\.uk|com\.au)$/.test(host)||['bing.com','duckduckgo.com','search.yahoo.com','search.brave.com'].some(belongs))return 'Search';
  return 'Other';
 }catch{return 'Other'}
}
export function installAnalytics(){
 const page=pages[location.pathname.split('/').at(-1)];
 if(!page||!window.vapour||!crypto.randomUUID)return;
 let choice;
 try{choice=sessionStorage.getItem(choiceKey);}catch{return;}
 const documentRef=referralCategory(document.referrer,location.origin);
 const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
 const banner=el('section');banner.className='vw-analytics-banner';banner.hidden=true;banner.setAttribute('aria-label','Optional analytics');
 const title=el('strong','Optional site analytics');
 const explanation=el('p','Allow anonymous analytics for this tab? It counts pages and watched reels using broad device and referral categories, not your exact device model. Analytics records use a 30-day window. You can opt out anytime to stop new collection.');
 const buttons=el('div');const allow=el('button','Allow analytics'),decline=el('button','Decline');
 allow.type=decline.type='button';buttons.append(decline,allow);banner.append(title,explanation,buttons);
 const settings=el('button','Analytics settings');settings.type='button';settings.className='vw-analytics-settings';settings.setAttribute('aria-expanded','false');
 document.body.append(banner,settings);
 const stylesheet=el('link');stylesheet.rel='stylesheet';stylesheet.href=new URL('./analytics.css?v=42',import.meta.url).href;document.head.append(stylesheet);
 let watch=null,counter=0,loadedID=null,sent=new Set();
 function setBanner(open){banner.hidden=!open;settings.setAttribute('aria-expanded',String(open));}
 function cleanWatch(){watch?.cleanup?.();if(watch)watch.cleanup=null;}
 function pick(next){
  try{sessionStorage.setItem(choiceKey,next);if(next==='deny')sessionStorage.removeItem(sessionKey);}catch{return;}
  choice=next;setBanner(false);settings.focus();counter++;loadedID=null;sent.clear();cleanWatch();
  if(next==='allow'){recordPage();startWatch();}
 }
 allow.onclick=()=>pick('allow');decline.onclick=()=>pick('deny');settings.onclick=()=>{setBanner(banner.hidden);if(!banner.hidden)allow.focus();};
 function getSession(now){
  let old=null;
  try{old=JSON.parse(sessionStorage.getItem(sessionKey)||'null');}catch{}
  const reuse=old&&uuid.test(old.id)&&now>=old.last&&now-old.last<idle&&now-old.first<86400000;
  const current=reuse?old:{id:crypto.randomUUID(),first:now,referral:old?'Direct':documentRef};
  current.last=now;sessionStorage.setItem(sessionKey,JSON.stringify(current));return current;
 }
 let queue=Promise.resolve();
 function record(reel){
  if(choice!=='allow'||document.hidden)return;
  let current;try{current=getSession(Date.now());}catch{return;}
  if(current.id!==loadedID){loadedID=current.id;sent.clear();}
  const key=reel||'page';if(sent.has(key)||sent.size>=40)return;sent.add(key);
  const epoch=counter, body={session_id:current.id,page_code:page,reel_id:reel||null,referral_code:current.referral,...deviceCategory(navigator.userAgent,navigator.maxTouchPoints)};
  const {url,key:apiKey}=window.vapour;
  queue=queue.then(()=>{if(choice!=='allow'||epoch!==counter)return;return fetch(url+'/rest/v1/rpc/analytics_record',{
   method:'POST',headers:{apikey:apiKey,'content-type':'application/json'},body:JSON.stringify(body),referrerPolicy:'no-referrer',credentials:'omit',keepalive:true
  });}).catch(()=>{});
 }
 function recordPage(){record(null);}
 function startWatch(){
  if(choice!=='allow'||!watch||watch.cleanup||!watch.media||!window.IntersectionObserver)return;
  const view=watch,video=view.media;
  let visible=false,baseline=null,watched=0;
  const observer=new IntersectionObserver(([entry])=>{visible=entry?.intersectionRatio>=.5;if(!visible){baseline=null;watched=0;}},{threshold:[.5]});
  observer.observe(video);
  function reset(){baseline=null;watched=0;}
  function tick(){
   if(choice!=='allow'||view!==watch||!visible||document.hidden||video.seeking||video.paused||video.readyState<2){reset();return;}
   const now=performance.now(),current=video.currentTime,prev=baseline;baseline={current,now};
   if(!prev)return;
   const elapsed=(now-prev.now)/1000,played=current-prev.current;
   if(played<=0||elapsed>1.25||played>elapsed*Math.max(1,video.playbackRate)*1.5+.2){watched=0;return;}
   watched+=Math.min(played,elapsed);
   const goal=Number.isFinite(video.duration)?Math.min(3,Math.max(.6,video.duration*.75)):3;
   if(watched>=goal){recordPage();record(view.id);cleanWatch();view.done=true;}
  }
  for(const name of ['pause','seeking','waiting','emptied'])video.addEventListener(name,reset);
  video.addEventListener('timeupdate',tick);
  document.addEventListener('visibilitychange',reset);
  view.cleanup=()=>{observer.disconnect();video.removeEventListener('timeupdate',tick);for(const name of ['pause','seeking','waiting','emptied'])video.removeEventListener(name,reset);document.removeEventListener('visibilitychange',reset);};
 }
 window.vwAnalytics={watchReel(id,media){
  const selected=media instanceof HTMLVideoElement&&uuid.test(id||'')?{id,media}:null;
  if(watch&&selected?.id===watch.id&&selected.media===watch.media)return;
  cleanWatch();watch=selected;if(watch)startWatch();
 }};
 document.dispatchEvent(new Event('vw-analytics-ready'));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&choice==='allow')recordPage();});
 if(choice==='allow')recordPage();else if(choice!=='deny')setBanner(true);
}
if(typeof window!=='undefined'&&typeof document!=='undefined')installAnalytics();
