/* Public copy uses a shared whitelist. Values are inserted only as text or
   plain attributes; never as HTML. A missing table or failed request leaves the
   built-in copy working, and a later refresh can pick up edits. */
(()=>{
 const defaults=window.vwCopyDefaults||{};
 const seasonChoices=new Set(['default','christmas','new-year','custom']);
 let values={},busy=false,signature='',seasonTheme='default',customTheme=null,refreshQueued=false;
 const get=(key,fallback='')=>Object.prototype.hasOwnProperty.call(values,key)?values[key]:(defaults[key]?.value??fallback);
 const normalizedPhone=value=>{
  const compact=String(value).replace(/[\s()-]/g,'');
  return /^\+[1-9]\d{6,14}$/.test(compact)?compact:null;
 };
 const phone=()=>normalizedPhone(get('contact_phone','+91 97469 68953'))||'+919746968953';
 function bind(element,key,fallback=''){
  if(!element)return;
  element.dataset.copy=key;element.textContent=get(key,fallback);
 }
 function attr(element,attribute,key,fallback=''){
  if(!element)return;
  const dataName={placeholder:'copyPlaceholder','aria-label':'copyAria',title:'copyTitle'}[attribute];
  if(dataName)element.dataset[dataName]=key;
  element.setAttribute(attribute,get(key,fallback));
 }
 function clear(element,value=''){
  if(!element)return;
  delete element.dataset.copy;element.textContent=value;
 }
 function refreshLinks(){
  for(const a of document.querySelectorAll('a[href^="https://wa.me/"],a[href^="tel:"]')){
   const url=new URL(a.href);
   if(url.protocol==='tel:')a.href='tel:'+phone();
   else{
    url.pathname='/'+phone().slice(1);
    if(a.dataset.chatTemplate)url.search='?text='+encodeURIComponent('Hi '+get('brand','Vapourwavers')+'! '+a.dataset.chatTemplate);
    a.href=url.href;
   }
  }
 }
 // The only theme values accepted from public settings are fixed built-in
 // names. Never turn a database value into injected CSS, HTML or a URL.
 // Decorative CSS motion has no animation loop in JavaScript. Reuse the
 // same DOM layer during copy refreshes and remove it on a theme change.
 function festiveMotion(){
  let layer=document.querySelector('.season-motion');
  const effect=seasonTheme==='christmas'?'snow':seasonTheme==='new-year'?'fireworks':seasonTheme==='custom'?customTheme?.effect:'none';
  if(!effect||effect==='none'){layer?.remove();return}
  if(layer?.dataset.theme===effect)return;
  layer?.remove();
  layer=document.createElement('div');layer.className='season-motion';
  layer.dataset.theme=effect;layer.setAttribute('aria-hidden','true');layer.inert=true;
  if(effect==='snow'){
   // Deterministic spacing avoids clusters and reload-dependent density.
   for(let i=0;i<30;i++){
    const flake=document.createElement('span');flake.className='season-flake'+(i%4===0?' season-flake-star':'');
    const duration=11+(i*7%13);
    flake.style.setProperty('--x',((i*37+3)%97)+'%');
    flake.style.setProperty('--size',(i%4===0?13+i%5:2+i%5)+'px');
    flake.style.setProperty('--duration',duration+'s');
    flake.style.setProperty('--delay',-(i*3.17%duration)+'s');
    flake.style.setProperty('--drift',((i*17%65)-32)+'px');
    layer.append(flake);
   }
  }else{
   for(let i=0;i<4;i++){
    const firework=document.createElement('span');firework.className='season-firework';
    const spark=document.createElement('i');spark.className='season-launch';
    const burst=document.createElement('b');burst.className='season-burst';
    firework.append(spark,burst);layer.append(firework);
   }
  }
  document.body.prepend(layer);
 }
 function applySeason(){
  document.body.dataset.seasonTheme=seasonTheme;
  const style=document.body.style;
  for(const key of ['background','background2','accent','button']){
   if(seasonTheme==='custom'&&customTheme)style.setProperty('--custom-'+key,customTheme[key]);else style.removeProperty('--custom-'+key);
  }
  festiveMotion();
  let year=document.querySelector('.season-year');
  if(seasonTheme==='new-year'){
   if(!year){year=document.createElement('div');year.className='season-year';year.setAttribute('aria-hidden','true');year.inert=true;document.body.prepend(year)}
   const chosen=get('season_new_year_year','2027').trim();
   year.textContent=/^\d{4}$/.test(chosen)?chosen:'2027';
  }else year?.remove();
  const themeColor=document.querySelector('meta[name=theme-color]');if(themeColor)themeColor.content=seasonTheme==='christmas'?'#2b182f':seasonTheme==='new-year'?'#201331':seasonTheme==='custom'&&customTheme?customTheme.background:'#180d22';
  let banner=document.querySelector('.season-banner');
  if(seasonTheme==='default'||(seasonTheme==='custom'&&!customTheme?.greeting)){banner?.remove();return}
  if(!banner){
   banner=document.createElement('div');banner.className='season-banner';
   const left=document.createElement('span'),label=document.createElement('span'),right=document.createElement('span');
   left.className=right.className='season-banner-motif';left.setAttribute('aria-hidden','true');right.setAttribute('aria-hidden','true');label.className='season-banner-label';
   banner.append(left,label,right);
   const header=document.querySelector('body>header');if(header)header.after(banner);else document.body.prepend(banner);
  }
  if(seasonTheme==='custom'){const label=banner.querySelector('.season-banner-label');clear(label,customTheme.greeting);return}
  const key=seasonTheme==='christmas'?'season_christmas_greeting':'season_new_year_greeting';
  bind(banner.querySelector('.season-banner-label'),key,seasonTheme==='christmas'?'Merry Christmas':'Happy New Year');
 }
 function apply(notify){
  for(const el of document.querySelectorAll('[data-copy]'))el.textContent=get(el.dataset.copy,el.textContent);
  for(const el of document.querySelectorAll('[data-copy-placeholder]'))el.setAttribute('placeholder',get(el.dataset.copyPlaceholder,el.getAttribute('placeholder')||''));
  for(const el of document.querySelectorAll('[data-copy-aria]'))el.setAttribute('aria-label',get(el.dataset.copyAria,el.getAttribute('aria-label')||''));
  for(const el of document.querySelectorAll('[data-copy-title]'))el.setAttribute('title',get(el.dataset.copyTitle,el.getAttribute('title')||''));
  const titleKey=document.body.dataset.pageTitle;
  if(titleKey)document.title=[get(titleKey,titleKey),get('brand','Vapourwavers')].join(' — ')+' | '+get('page_title_suffix','Wedding & Event Reels');
  refreshLinks();applySeason();
  if(notify)window.dispatchEvent(new Event('sitecopychange'));
 }
 window.siteCopy={get,bind,attr,clear,phoneDigits:()=>phone().slice(1)};
 async function syncCopy(){
  if(busy){refreshQueued=true;return}
  if(document.hidden||!window.vapour)return;
  busy=true;
  try{
   const rows=await readTable('site_copy','key.asc');
   if(!Array.isArray(rows))return;
   const next={};let nextSeason='default',nextCustom=null;
   for(const row of rows){
    if(row?.key==='season_custom'){nextCustom=window.vwCustomTheme?.validate(row.value)||null;continue}
    if(row?.key==='season_theme'){if(seasonChoices.has(row.value))nextSeason=row.value;continue}
    if(!row||!Object.prototype.hasOwnProperty.call(defaults,row.key)||typeof row.value!=='string')continue;
    const definition=defaults[row.key],value=row.value.trim();
    if(!value||Array.from(value).length>(definition.max||500))continue;
    if(definition.phone&&!normalizedPhone(value))continue;
    next[row.key]=value;
   }
   if(nextSeason==='custom'&&!nextCustom)nextSeason='default';
   const encoded=JSON.stringify([next,nextSeason,nextCustom]);
   if(encoded!==signature){values=next;seasonTheme=nextSeason;customTheme=nextCustom;signature=encoded;apply(true)}
  }catch(error){/* Built-in defaults and last successful copy remain usable. */}
  finally{busy=false;if(refreshQueued){refreshQueued=false;void syncCopy()}}
 }
 window.addEventListener('storage',event=>{if(event.key==='vw.season.changed')void syncCopy()});
 apply(false);syncCopy();window.addEventListener('focus',syncCopy);document.addEventListener('visibilitychange',syncCopy);setInterval(syncCopy,30000);
})();
