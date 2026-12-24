/* Public copy uses a shared whitelist. Values are inserted only as text or
   plain attributes; never as HTML. A missing table or failed request leaves the
   built-in copy working, and a later refresh can pick up edits. */
(()=>{
 const defaults=window.vwCopyDefaults||{};
 const seasonChoices=new Set(['default','christmas','new-year','custom']);
 let values={},busy=false,signature='',seasonTheme='default',activePresetID='default',customTheme=null,deckSizes={desktop:100,mobile:100},refreshQueued=false;
 const boot=window.vwThemeBoot;
 // The early head script sets only safe display properties. Revalidate the
 // complete cached theme using the same whitelist as the live public data.
 function restoreTheme(){
  const c=boot?.cache,api=window.vwCustomTheme;if(!c||!api)return;
  const custom=c.custom?api.validate(c.custom):null;
  if(!seasonChoices.has(c.season)||!api.isID(c.preset)||api.marker(c.preset)!==c.season||(c.custom&&!custom)||(c.season==='custom'&&!custom))return;
  seasonTheme=c.season;activePresetID=c.preset;customTheme=custom;
  for(const key of ['season_new_year_year','season_new_year_greeting']){
   const value=c.copy?.[key];if(typeof value==='string'&&value.trim()&&value.length<=(defaults[key]?.max||70))values[key]=value;
  }
 }
 function rememberTheme(){
  if(!boot)return;
  const colors=customTheme?window.vwCustomTheme.readable(customTheme):null;
  const color=colors?colors.background:seasonTheme==='christmas'?'#2b182f':seasonTheme==='new-year'?'#201331':'#180d22';
  const copy={};for(const key of ['season_new_year_year','season_new_year_greeting'])if(typeof values[key]==='string')copy[key]=values[key];
  try{localStorage.setItem(boot.key,JSON.stringify({v:1,at:Date.now(),season:seasonTheme,preset:activePresetID,custom:customTheme,colors:colors?Object.fromEntries(['background','background2','accent','button'].map(k=>[k,colors[k]])):null,color,copy}))}catch{}
 }
 restoreTheme();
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
    if(!url.searchParams.has('text')||a.dataset.chatTemplate)url.search='?text='+encodeURIComponent('*WEBSITE ENQUIRY*');
    a.href=url.href;
   }
  }
 }
 // The only theme values accepted from public settings are fixed built-in
 // names. Never turn a database value into injected CSS, HTML or a URL.
 // Decorative CSS motion has no animation loop in JavaScript. Reuse the
 // same DOM layer during copy refreshes and remove it on a theme change.
 function festiveMotion(){
  const effect=customTheme?customTheme.effect:seasonTheme==='christmas'?'snow':seasonTheme==='new-year'?'fireworks':'none';
  window.vwFestivalEffects?.render(document.body,effect);
 }
 function customBackdrop(){
  let layer=document.querySelector('.custom-theme-backdrop');
  const path=customTheme?.backgroundImage||'';
  if(!path||!window.vwCustomTheme?.imagePath?.test(path)||!window.vapour){layer?.remove();return}
  const url=vapour.url+'/storage/v1/object/public/films/'+encodeURIComponent(path);
  if(!layer){
   layer=document.createElement('div');layer.className='custom-theme-backdrop';layer.setAttribute('aria-hidden','true');layer.inert=true;
   const image=document.createElement('img');image.alt='';image.decoding='async';image.onload=()=>layer.classList.add('ready');image.onerror=()=>layer.classList.remove('ready');
   layer.append(image);document.body.prepend(layer);
  }
  const image=layer.querySelector('img');
  if(image.getAttribute('src')!==url){layer.classList.remove('ready');image.src=url}
  layer.style.setProperty('--custom-image-overlay',String(customTheme.backgroundOverlay/100));
 }
 function applySeason(){
  document.body.dataset.seasonTheme=seasonTheme;
  document.body.dataset.seasonPreset=activePresetID;
  document.body.dataset.seasonCustomized=customTheme?'true':'false';
  document.body.dataset.videoBackdrop=customTheme?.videoBackdrop===true?'on':'off';
  const style=document.body.style,colors=customTheme&&window.vwCustomTheme.readable(customTheme);
  if(customTheme?.videoBackdrop===true){
   const video=window.vwCustomTheme.videoSettings(customTheme);
   style.setProperty('--video-backdrop-opacity',String(video.videoOpacity/100));
   style.setProperty('--video-backdrop-brightness',String((100-video.videoDarkness)/100));
   style.setProperty('--video-backdrop-blur',video.videoBlur+'px');
  }else{
   style.removeProperty('--video-backdrop-opacity');
   style.removeProperty('--video-backdrop-brightness');
   style.removeProperty('--video-backdrop-blur');
  }
  for(const key of ['background','background2','accent','button']){
   if(customTheme)style.setProperty('--custom-'+key,colors[key]);else style.removeProperty('--custom-'+key);
  }
  customBackdrop();festiveMotion();
  let year=document.querySelector('.season-year');
  if(seasonTheme==='new-year'){
   if(!year){year=document.createElement('div');year.className='season-year';year.setAttribute('aria-hidden','true');year.inert=true;document.body.prepend(year)}
   const chosen=get('season_new_year_year','2027').trim();
   year.textContent=/^\d{4}$/.test(chosen)?chosen:'2027';
  }else year?.remove();
  const color=customTheme?colors.background:seasonTheme==='christmas'?'#2b182f':seasonTheme==='new-year'?'#201331':'#180d22';
  const themeColor=document.querySelector('meta[name=theme-color]');if(themeColor)themeColor.content=color;document.documentElement.style.backgroundColor=color;
  let banner=document.querySelector('.season-banner');
  // Christmas is decoration-only; other seasonal greetings remain Home-only.
  if(seasonTheme==='christmas'||!document.body.classList.contains('index')||(customTheme?!customTheme.greeting:seasonTheme==='default')){banner?.remove();return}
  if(!banner){
   banner=document.createElement('div');banner.className='season-banner';
   const left=document.createElement('span'),label=document.createElement('span'),right=document.createElement('span');
   left.className=right.className='season-banner-motif';left.setAttribute('aria-hidden','true');right.setAttribute('aria-hidden','true');label.className='season-banner-label';
   banner.append(left,label,right);
   const header=document.querySelector('body>header');if(header)header.after(banner);else document.body.prepend(banner);
  }
  if(customTheme){const label=banner.querySelector('.season-banner-label');clear(label,customTheme.greeting);return}
  bind(banner.querySelector('.season-banner-label'),'season_new_year_greeting','Happy New Year');
 }
 let deckSizeObserver=null;
 // The same breakpoint as the navigation rail: iPads/desktop share the wide preference.
 const deckWide=matchMedia('(min-width: 761px) and (pointer: fine), (min-width: 740px) and (min-height: 600px)');
 function applyDeckSize(){
  const deck=document.querySelector('.index .deck');if(!deck)return;
  const api=window.vwHomeDeckSize,layout=api.layout(deckWide.matches?deckSizes.desktop:deckSizes.mobile);
  deck.dataset.homeDeckProfile=deckWide.matches?'desktop':'mobile';
  deck.dataset.homeDeckSize=String(layout.value);
  document.body.dataset.homeDeckExpanded=String(layout.expanded);
  deck.style.setProperty('--home-deck-size',String(layout.scale));
  deck.style.setProperty('--home-deck-spread',String(layout.spread));
  deck.style.setProperty('--home-expanded-max-width',String(layout.maxWidth*100)+'%');
  deck.style.setProperty('--home-deck-outer-extra',String(layout.outerExtra));
  document.body.style.setProperty('--home-stage-width',String(layout.width));
  document.body.style.setProperty('--home-stage-height',String(layout.height));
  const sizeCard=()=>{
   const current=api.layout(deck.dataset.homeDeckSize);
   if(current.expanded){const h=api.cardHeight(current,deck.clientWidth,deck.clientHeight);deck.style.setProperty('--home-expanded-card-height',h+'px')}
   else deck.style.removeProperty('--home-expanded-card-height');
  };
  if(!deckSizeObserver){deckSizeObserver=new ResizeObserver(sizeCard);deckSizeObserver.observe(deck)}
  sizeCard();
 }
 function apply(notify){
  for(const el of document.querySelectorAll('[data-copy]'))el.textContent=get(el.dataset.copy,el.textContent);
  for(const el of document.querySelectorAll('[data-copy-placeholder]'))el.setAttribute('placeholder',get(el.dataset.copyPlaceholder,el.getAttribute('placeholder')||''));
  for(const el of document.querySelectorAll('[data-copy-aria]'))el.setAttribute('aria-label',get(el.dataset.copyAria,el.getAttribute('aria-label')||''));
  for(const el of document.querySelectorAll('[data-copy-title]'))el.setAttribute('title',get(el.dataset.copyTitle,el.getAttribute('title')||''));
  const titleKey=document.body.dataset.pageTitle;
  if(titleKey)document.title=[get(titleKey,titleKey),get('brand','Vapourwavers')].join(' — ')+' | '+get('page_title_suffix','Wedding & Event Reels');
  refreshLinks();applySeason();applyDeckSize();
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
   const next={};let nextSeason='default',nextCustom=null,nextActiveRaw=null,nextDeckSize=100,nextMobileSize=null;
   for(const row of rows){
    if(row?.key===window.vwHomeDeckSize?.key){nextDeckSize=window.vwHomeDeckSize.normalize(row.value);continue}
    if(row?.key===window.vwHomeDeckSize?.mobileKey){nextMobileSize=row.value;continue}
    if(row?.key==='season_custom'){nextCustom=window.vwCustomTheme?.validate(row.value)||null;continue}
    if(row?.key==='season_theme'){if(seasonChoices.has(row.value))nextSeason=row.value;continue}
    if(row?.key==='season_active'){nextActiveRaw=row.value;continue}
    if(!row||!Object.prototype.hasOwnProperty.call(defaults,row.key)||typeof row.value!=='string')continue;
    const definition=defaults[row.key],value=row.value.trim();
    if(!value||Array.from(value).length>(definition.max||500))continue;
    if(definition.phone&&!normalizedPhone(value))continue;
    next[row.key]=value;
   }
   const snapshot=window.vwCustomTheme?.active(nextActiveRaw,nextSeason);
   let nextPreset=nextSeason;
   if(snapshot){
    nextPreset=snapshot.id;
    nextCustom=window.vwCustomTheme.stock(snapshot.id,snapshot.config)?null:snapshot.config;
   }else if(nextSeason==='custom'){
    if(!nextCustom){nextSeason='default';nextPreset='default'}
   }else nextCustom=null;
   const nextDeckSizes=window.vwHomeDeckSize.preferences(nextDeckSize,nextMobileSize);
   const encoded=JSON.stringify([next,nextSeason,nextPreset,nextCustom,nextDeckSizes]);
   if(encoded!==signature){values=next;seasonTheme=nextSeason;activePresetID=nextPreset;customTheme=nextCustom;deckSizes=nextDeckSizes;signature=encoded;apply(true)}
   rememberTheme();
  }catch(error){/* Built-in defaults and last successful copy remain usable. */}
  finally{boot?.finish();busy=false;if(refreshQueued){refreshQueued=false;void syncCopy()}}
 }
 window.addEventListener('storage',event=>{if(event.key==='vw.season.changed'||event.key==='vw.home.deck.changed')void syncCopy()});
 deckWide.addEventListener('change',applyDeckSize);
 apply(false);syncCopy();window.addEventListener('focus',syncCopy);document.addEventListener('visibilitychange',syncCopy);setInterval(syncCopy,30000);
})();
