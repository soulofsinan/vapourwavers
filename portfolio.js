(()=>{
 const gallery=$('.gallery'),home=$('.intro'),rows=$('.rows'),booking=$('.form select');
 const dots=all('.dots button'),order=$('#sort'),search=$('#search'),placeFilter=$('#place-filter'),packageFilter=$('#package-filter'),clearPackage=$('#gallery-clear-package'),resetFilters=$('#gallery-reset');
 const filterToggle=$('#gallery-toggle-filters'),filterPanel=$('#gallery-filter-panel'),filterCount=$('#gallery-active-filters');
 const star=home?.querySelector('.star');
 let reels=[],list=[],placeRows=[],serviceTypes=[],copy=null,section='',last='',busy=false,filmsReady=false,packagesReady=false,placesReady=false;
 let selectedPlace=placeKey(new URLSearchParams(location.search).get('place')),selectedPackage=new URLSearchParams(location.search).get('package')||'';
 let engagementCounts=new Map(),engagementSequence=0,offerTimer=0,offerSignature='',watchedReel=null;
 const enquire=p=>chatURL('Can I check availability for '+p.name+' ('+money(p.price)+')?'+specialPrebookMessage(p));
 function watch(reel,pkg){
  if(!reel)return;
  const player=document.createElement(reel.youtube?'iframe':'video');
  if(reel.youtube){
   player.title=reel.title;
   player.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';
   player.allowFullscreen=true;
   player.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(reel.youtube)+'?autoplay=1';
  }else{
   player.controls=true;player.playsInline=true;
   player.poster=reel.cover;player.src=reel.movie;
   player.onerror=()=>siteCopy.bind($('.info small'),'playback_unavailable','Playback unavailable. Try another browser.');
  }
  $('#media').replaceChildren(player);
  $('#film').textContent=reel.title;
  watchedReel=reel;updateWatchedOffer(pkg);
  const desc=$('.film-description');if(desc){desc.hidden=!reel.description?.trim();desc.textContent=reel.description||'';}
  dialog.showModal();
  player.play?.().catch(()=>{});
 }
 function updateWatchedOffer(pkg){
  if(!watchedReel)return;
  const reel=watchedReel,amount=reelAmount(reel,pkg);
  const info=$('.info small'),parts=[packageServiceType(pkg,serviceTypes),pkg?.name||reel.section];
  if(specialOriginalPrice(pkg,list)!==null)parts.push(originalPriceBadge(pkg,list));
  if(amount!==null)parts.push(money(amount));
  parts.push(reel.place,specialText(pkg),...(isSpecial(pkg)?[specialAdvanceText(pkg),specialValidityText()]:[]));siteCopy.clear(info);
  parts.filter(Boolean).forEach((item,index)=>{if(index)info.append(' · ');info.append(item)});
  $('.info a').href=reelEnquiry(reel,pkg);
 }
 function writePlaceURL(name){
  const url=new URL(location.href);if(name)url.searchParams.set('place',name);else url.searchParams.delete('place');
  if(url.href!==location.href)history.replaceState(null,'',url);
 }
 function updatePlaceOptions(){
  if(!placeFilter)return;
  const options=knownPlaces(placeRows,reels),match=options.find(p=>p.key===selectedPlace);
  if(selectedPlace&&!match&&filmsReady){selectedPlace='';writePlaceURL('')}
  const signature=JSON.stringify(options);
  if(placeFilter.dataset.options!==signature){
   const any=new Option(siteCopy.get('gallery_all_places','All places'),'');any.dataset.copy='gallery_all_places';
   placeFilter.replaceChildren(any);
   for(const p of options)placeFilter.add(new Option(p.name,p.key));
   placeFilter.dataset.options=signature;
  }
  placeFilter.value=match?.key||'';
  if(match)writePlaceURL(match.name);
 }
 // Filter by package ID, never a title substring. A linked active offer
 // also includes its base package's films; regular packages keep their own
 // exact association even when an active promotion affects the displayed rate.
 function writePackageURL(id){
  const url=new URL(location.href);if(id!=='')url.searchParams.set('package',id);else url.searchParams.delete('package');
  if(url.href!==location.href)history.replaceState(null,'',url);
 }
 function packageMatchesReel(pkg,reel){
  if(!packageIsActive(pkg))return false;
  const attached=p=>p&&(p.id===reel.package_id||p.reel_id===reel.id);
  return !!(attached(pkg)||attached(specialBase(pkg,list)));
 }
 function updatePackageOptions(){
  if(!packageFilter)return null;
  const active=list.filter(p=>packageIsActive(p)),match=active.find(p=>String(p.id)===selectedPackage)||null;
  const opts=active.map(p=>[String(p.id),p.name]),signature=JSON.stringify(opts);
  if(packageFilter.dataset.options!==signature){
   const any=new Option(siteCopy.get('gallery_all_packages','All packages'),'');any.dataset.copy='gallery_all_packages';
   packageFilter.replaceChildren(any);
   for(const [id,name] of opts)packageFilter.add(new Option(name,id));
   packageFilter.dataset.options=signature;
  }
  packageFilter.value=match?String(match.id):'';
  const banner=$('.gallery-package-banner'),name=$('.gallery-selected-package'),unavailable=$('.gallery-package-unavailable');
  banner.hidden=!selectedPackage;name.hidden=!match;name.textContent=match?.name||'';
  unavailable.hidden=!!match;
  if(!match&&selectedPackage)siteCopy.bind(unavailable,packagesReady?'gallery_package_unavailable':'gallery_package_check_failed');
  return match;
 }
 function renderGallery(){
  if(!gallery || !filmsReady)return;
  updatePlaceOptions();const chosenPackage=updatePackageOptions();
  const packageReels=selectedPackage?reels.filter(r=>packageMatchesReel(chosenPackage,r)):reels;
  const groups=['',...new Set(packageReels.map(r=>r.section))];
  if(!groups.includes(section))section='';
  const filters=$('.filters');
  if(JSON.stringify(groups)!==filters.dataset.groups){
   filters.replaceChildren();
   for(const group of groups){
    const button=document.createElement('button');
    button.type='button';button.dataset.section=group;
    if(group)button.textContent=group;else siteCopy.bind(button,'gallery_all','All videos');
    button.onclick=()=>{section=group;renderGallery()};
    filters.append(button);
   }
   filters.dataset.groups=JSON.stringify(groups);
  }
  all('.filters button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.section===section)));
  const query=search.value.trim().toLowerCase();
  const filtered=packageReels.filter(r=>(!section||r.section===section)&&(!selectedPlace||placeKey(r.place)===selectedPlace)&&[r.title,r.section,r.place,r.description,packageForReel(r,list)?.name,packageServiceType(packageForReel(r,list),serviceTypes)].filter(Boolean).join(' ').toLowerCase().includes(query));
  if(order.value==='title')filtered.sort((a,b)=>a.title.localeCompare(b.title));
  if(order.value==='latest'||order.value==='oldest')filtered.sort((a,b)=>(Date.parse(b.created_at)-Date.parse(a.created_at))*(order.value==='latest'?1:-1));
  if(filterCount){const active=Number(!!selectedPackage)+Number(!!selectedPlace)+Number(!!section)+Number(order.value!=='studio');filterCount.textContent=active;filterCount.hidden=!active}
  if(resetFilters)resetFilters.disabled=!selectedPackage&&!selectedPlace&&!section&&!search.value&&order.value==='studio';
  $('#empty').hidden=!!filtered.length;
  const emptyKey=selectedPackage&&!chosenPackage?(packagesReady?'gallery_package_unavailable':'gallery_package_check_failed'):
   selectedPackage&&!packageReels.length?'gallery_package_empty':reels.length?'gallery_no_results':'gallery_empty';
  siteCopy.bind($('#empty'),emptyKey);
  gallery.setAttribute('aria-busy','false');gallery.replaceChildren();
  for(const reel of filtered){
   const button=document.createElement('button');button.type='button';
   const img=new Image();img.loading='lazy';img.alt='';
   button.dataset.previewUnavailable=siteCopy.get('preview_unavailable','Preview unavailable');
   img.onerror=()=>{img.hidden=true;button.classList.add('no-cover')};
   if(reel.cover)img.src=reel.cover;else img.onerror();
   const title=document.createElement('strong');title.textContent=reel.title;
   const pkg=isSpecial(chosenPackage)?chosenPackage:packageForReel(reel,list),amount=reelAmount(reel,pkg);
   const serviceLabel=document.createElement('small');serviceLabel.className='gallery-service-type';serviceLabel.textContent=packageServiceType(pkg,serviceTypes);serviceLabel.hidden=!serviceLabel.textContent;
   const packageLabel=document.createElement('small');packageLabel.className='gallery-reel-package';packageLabel.textContent=pkg?.name||'';packageLabel.hidden=!pkg;
   const amountLabel=document.createElement('span');amountLabel.className='gallery-reel-price';amountLabel.textContent=amount===null?'':money(amount);amountLabel.hidden=amount===null;
   const tag=document.createElement('small');tag.className='gallery-reel-place';tag.textContent=cleanPlace(reel.place);tag.hidden=!tag.textContent;
   const stat=document.createElement('span');stat.className='gallery-engagement';stat.dataset.reelId=reel.id;stat.hidden=true;
   const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.8');icon.setAttribute('aria-hidden','true');
   const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z');icon.append(path);
   const number=document.createElement('span');number.className='gallery-like-count';
   const label=document.createElement('span');siteCopy.bind(label,'engagement_likes','Likes');
   stat.append(icon,number,label);button.append(img,serviceLabel,title,packageLabel,originalPriceBadge(pkg,list),amountLabel,tag,specialBadge(pkg),stat);button.setAttribute('aria-label',siteCopy.get('gallery_watch_label','Watch')+' '+reel.title);
   button.onclick=()=>{location.href='reels.html?reel='+encodeURIComponent(reel.id)};
   gallery.append(button);
  }
  showEngagementCounts();
 }
 function showEngagementCounts(){
  if(!gallery)return;
  for(const stat of gallery.querySelectorAll('.gallery-engagement')){
   const record=engagementCounts.get(stat.dataset.reelId);stat.hidden=!record;
   if(record)stat.querySelector('.gallery-like-count').textContent=String(record.like_count);
  }
 }
 async function refreshEngagement(){
  if((!gallery&&!home)||!window.vwEngagement)return;
  const seq=++engagementSequence,ids=home?window.stageItems.map(item=>item.stageKey):reels.map(r=>r.id);
  const counts=await vwEngagement.gallery(ids);if(seq!==engagementSequence)return;
  engagementCounts=counts;showEngagementCounts();
  if(home&&window.stageItems.some(item=>(counts.get(item.stageKey)?.like_count??null)!==item.likeCount))renderHome(packagesReady?list:[],copy);
 }
 if(gallery){
  order.onchange=renderGallery;search.oninput=renderGallery;
  const setFiltersOpen=open=>{if(!filterPanel||!filterToggle)return;filterPanel.hidden=!open;filterToggle.setAttribute('aria-expanded',String(open))};
  filterToggle?.addEventListener('click',()=>setFiltersOpen(filterPanel.hidden));
  filterPanel?.addEventListener('keydown',e=>{if(e.key==='Escape'){setFiltersOpen(false);filterToggle.focus()}});

  placeFilter?.addEventListener('change',()=>{selectedPlace=placeFilter.value;writePlaceURL(placeFilter.selectedOptions[0]?.value?placeFilter.selectedOptions[0].textContent:'');renderGallery()});
  packageFilter?.addEventListener('change',()=>{selectedPackage=packageFilter.value;writePackageURL(selectedPackage);renderGallery()});
  clearPackage?.addEventListener('click',()=>{selectedPackage='';writePackageURL('');renderGallery();(filterPanel?.hidden?filterToggle:packageFilter)?.focus()});
  resetFilters?.addEventListener('click',()=>{section='';selectedPlace='';selectedPackage='';search.value='';order.value='studio';writePlaceURL('');writePackageURL('');renderGallery()});
 }
 function packageList(items){
  if(!packagesReady)return;
  window.updateChoices?.(items);
  if(booking){if(items.length)siteCopy.clear($('.booking-status'));else siteCopy.bind($('.booking-status'),'contact_no_packages','No packages are listed right now. Use the separate contact links for general enquiries.')}
  if(!rows)return;
  const sharedTerms=$('.package-catalog-terms');if(sharedTerms)sharedTerms.hidden=!items.some(p=>isSpecial(p));
  const openDetails=new Set(Array.from(rows.querySelectorAll('.package-description-more[open]'),d=>d.dataset.package));
  rows.setAttribute('aria-busy','false');rows.replaceChildren();
  if(!items.length){
   const empty=document.createElement('p');empty.className='package-empty';empty.setAttribute('role','status');
   siteCopy.bind(empty,'packages_empty','No packages are listed right now. Contact us for a custom quote.');rows.append(empty);return;
  }
  for(const p of [...items].sort((a,b)=>Number(isSpecial(b))-Number(isSpecial(a)))){
   const a=document.createElement('a'),details=document.createElement('div'),name=document.createElement('strong'),amount=document.createElement('span');
   a.href=enquire(p);name.textContent=p.name;name.className='package-name';
   const serviceName=packageServiceType(p,serviceTypes);if(serviceName){const type=document.createElement('small');type.className='package-service-type';type.textContent=serviceName;a.classList.add('has-service-type');details.append(type)}
   details.append(name);
   if(isSpecial(p)){a.classList.add('package-special');details.append(specialBadge(p))}
   const descriptionText=p.description?.trim()||'',longDescription=Array.from(descriptionText).length>110||descriptionText.includes('\n');
   if(descriptionText&&!longDescription){const description=document.createElement('small');description.textContent=descriptionText;description.className='package-description';details.append(description)}
   amount.className='package-price';amount.textContent=money(p.price)+' ↗';
   if(isSpecial(p)){const prices=document.createElement('div');prices.className='package-price-stack';if(specialOriginalPrice(p,items)!==null)prices.append(originalPriceBadge(p,items));amount.setAttribute('aria-label',specialPriceLabel()+' '+money(p.price));prices.append(amount);a.append(details,prices)}else a.append(details,amount);
   const row=document.createElement('div');row.className='package-row';
   const galleryButton=document.createElement('button');galleryButton.type='button';galleryButton.className='package-gallery-button';
   galleryButton.setAttribute('aria-label',siteCopy.get('packages_gallery_aria','View gallery for')+' '+p.name);galleryButton.title=galleryButton.getAttribute('aria-label');
   const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.8');icon.setAttribute('aria-hidden','true');
   for(const [x,y] of [[3,3],[14,3],[3,14],[14,14]]){const tile=document.createElementNS('http://www.w3.org/2000/svg','rect');tile.setAttribute('x',x);tile.setAttribute('y',y);tile.setAttribute('width',7);tile.setAttribute('height',7);tile.setAttribute('rx',1.5);icon.append(tile)}
   const label=document.createElement('span');siteCopy.bind(label,'packages_gallery_button','Gallery');galleryButton.append(icon,label);
   galleryButton.addEventListener('click',()=>{location.href='gallery.html?package='+encodeURIComponent(String(p.id))});
   row.append(a,galleryButton);
   if(longDescription){const disclosure=document.createElement('details'),summary=document.createElement('summary'),description=document.createElement('p');
    disclosure.className='package-description-more';disclosure.dataset.package=String(p.id);disclosure.open=openDetails.has(String(p.id));siteCopy.bind(summary,'packages_details','Package details');
    description.className='package-description';description.textContent=descriptionText;disclosure.append(summary,description);row.append(disclosure);
   }
   rows.append(row);
  }
 }
 function fitTitle(){
  if(!home)return;
  const title=home.querySelector('h1');
  title.style.fontSize='';
  const max=Math.max(...[...title.children].map(s=>s.scrollWidth));
  if(max>title.clientWidth)title.style.fontSize=parseFloat(getComputedStyle(title).fontSize)*title.clientWidth/max*.98+'px';
 }
 const shuffleHomePackages=createPageShuffle(p=>p.id),shuffleHomeReels=createPageShuffle(r=>r.id),shuffleDeck=createPageShuffle(r=>r.stageKey);
 function renderHome(items,settings){
  if(!home)return;
  if(settings){
   settings.headline.split('\n').slice(0,4).forEach((line,i)=>{
    const span=home.querySelector('h1').children[i];span.textContent=line;
    if(i===2&&line.length<8&&star)span.append(' ',star);
   });
   home.querySelector('p').textContent=settings.intro;
   home.querySelector('a').firstChild.textContent=settings.cta+' ';
  }
  // Each populated package gets its selected/latest uploaded film first.
  // Fill unused showcase slots with other published uploads, even when a
  // package already has its featured film. The full Gallery keeps every film.
  const used=new Set();let featured=[];
  const add=(reel,pkg)=>{
   if(!reel||!(reel.movie||reel.youtube)||used.has(reel.id)||featured.length>=cards.length)return;
   used.add(reel.id);
   featured.push({id:pkg?.id??null,stageKey:reel.id,name:reel.title,packageName:pkg?.name||'',serviceType:packageServiceType(pkg,serviceTypes),price:reelAmount(reel,pkg),originalPrice:specialOriginalPrice(pkg,items),likeCount:engagementCounts.get(reel.id)?.like_count??null,
    specialLabel:specialLabel(pkg),specialTime:isSpecial(pkg)?specialRemaining(pkg)+' '+siteCopy.get('special_remaining','left'):'',package:pkg||null,reel,cover:reel.cover||null,movie:reel.movie||null,youtube:reel.youtube||null});
  };
  if(filmsReady){
   const associated=p=>reels.filter(r=>r.package_id===p.id).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||String(a.id).localeCompare(String(b.id)));
   // All real seasonal films get first access to the limited carousel.
   for(const pkg of shuffleHomePackages(items.filter(p=>isSpecial(p)))){
    const appendCandidate=reel=>{if(reel&&packageForReel(reel,items)?.id===pkg.id)add(reel,pkg)};
    appendCandidate(reels.find(r=>r.id===pkg.reel_id));
    for(const reel of associated(pkg))appendCandidate(reel);
    const base=specialBase(pkg,items);
    if(base){appendCandidate(reels.find(r=>r.id===base.reel_id));for(const reel of associated(base))appendCandidate(reel)}
   }
   for(const pkg of shuffleHomePackages(items.filter(p=>!isSpecial(p)))){
    const reel=reels.find(r=>r.id===pkg.reel_id)||associated(pkg)[0];if(reel)add(reel,packageForReel(reel,items)||pkg);
   }
   for(const reel of shuffleHomeReels(reels))add(reel,packageForReel(reel,items));
  }
  featured=shuffleDeck(featured);
  const priorId=window.stageItems?.[active]?.stageKey;
  renderHomeSpecials(items);
  window.stageItems=featured;
  cards.forEach((button,i)=>{
   const p=featured[i],img=button.querySelector('img'),typeLabel=button.querySelector('.card-service-type');
   typeLabel.textContent=p?.serviceType||'';typeLabel.hidden=!typeLabel.textContent;
   fillSpecialBadge(button.querySelector('.card-special'),p?.package);fillOriginalPrice(button.querySelector('.card-original-price'),p?.package,items);
   if(!p){
    img.hidden=true;img.removeAttribute('src');img.onerror=null;button.disabled=true;button.onclick=null;
    button.querySelector('b').textContent='';button.querySelector('.card-package').textContent='';button.querySelector('.card-package').hidden=true;button.querySelector('.card-price').textContent='';button.querySelector('.card-price').hidden=true;button.querySelector('.card-likes').hidden=true;button.querySelector('.card-likes em').textContent='';button.removeAttribute('aria-label');
    return;
   }
   const price=p.price===null?'':money(p.price),original=p.originalPrice===null?'':siteCopy.get('special_original_price')+' '+money(p.originalPrice),likes=p.likeCount===null?'':String(p.likeCount),title=[p.serviceType,p.name,p.packageName,original,price,likes?likes+' '+siteCopy.get('engagement_likes','Likes'):null,specialText(p.package)].filter(Boolean).join(' · ');
   button.querySelector('b').textContent=p.name;
   const packageLabel=button.querySelector('.card-package');packageLabel.textContent=p.packageName;packageLabel.hidden=!p.packageName;
   const priceLabel=button.querySelector('.card-price');priceLabel.textContent=price;priceLabel.hidden=!price;
   const likeLabel=button.querySelector('.card-likes');likeLabel.hidden=likes==='';likeLabel.querySelector('em').textContent=likes;
   button.querySelector('span').textContent='▶︎';
   button.dataset.empty=p.cover?'false':'true';
   button.disabled=false;
   button.setAttribute('aria-label',title+' · Play film');
   dots[i].setAttribute('aria-label',title);dots[i].title=title;
   if(p.cover){
    img.src=p.cover;img.hidden=false;
    img.onerror=()=>{img.hidden=true;button.dataset.empty='true'};
   }else{img.hidden=true;img.removeAttribute('src')}
   button.onclick=()=>{
    if(active!==i)return showReel(i);
    watch(p.reel,packageIsActive(p.package)?p.package:packageForReel(p.reel,list));
   };
  });
  $('.deck').setAttribute('aria-busy',String(!filmsReady));
  const replacement=featured.findIndex(p=>p.stageKey===priorId);
  showReel(replacement>=0?replacement:Math.min(active,Math.max(0,featured.length-1)));
  const status=$('.showcase-status');
  if(packagesReady)siteCopy.bind(status,filmsReady?(featured.length?'home_films_ready':'home_films_empty'):'films_unavailable');
  else if(filmsReady)siteCopy.clear(status,featured.length
    ?siteCopy.get('home_films_ready')+' '+siteCopy.get('home_price_warning','Package prices temporarily unavailable.')
    :siteCopy.get('packages_unavailable'));
  else siteCopy.bind(status,'home_loading','Loading films…');
  window.dispatchEvent(new CustomEvent('stageitems',{detail:featured}));
  requestAnimationFrame(fitTitle);
 }
 function renderHomeSpecials(items){
  const container=$('.home-specials'),cards=$('.home-specials-list');if(!container||!cards)return;
  const specials=items.filter(p=>isSpecial(p));container.hidden=!specials.length;
  const terms=container.querySelector('.home-specials-terms'),advances=terms?.querySelector('.home-specials-advances');
  const priorFocus=cards.contains(document.activeElement)?document.activeElement.getAttribute('href'):null;
  const nextCards=document.createDocumentFragment(),nextAdvances=document.createDocumentFragment();
  for(const pkg of specials){
   const link=document.createElement('a'),label=document.createElement('strong');
   label.textContent=pkg.name;link.href='contact.html?package='+encodeURIComponent(pkg.id);
   const prices=document.createElement('div');prices.className='home-specials-prices';
   const amount=document.createElement('b');amount.textContent=money(pkg.price);
   if(specialOriginalPrice(pkg,items)!==null)prices.append(originalPriceBadge(pkg,items));
   prices.append(amount);link.append(label,prices,specialBadge(pkg));nextCards.append(link);
   const advance=specialAdvance(pkg);
   if(advance!==null){
    const entry=document.createElement('li'),name=document.createElement('span'),price=document.createElement('b');
    name.textContent=pkg.name;price.textContent=advanceMoney(advance);
    entry.append(name,price);nextAdvances.append(entry);
   }
  }
  cards.replaceChildren(nextCards);
  if(priorFocus)Array.from(cards.children).find(link=>link.getAttribute('href')===priorFocus)?.focus({preventScroll:true});
  if(terms){
   terms.querySelector('.home-specials-validity').textContent=specialValidityText();
   advances.replaceChildren(nextAdvances);terms.querySelector('.home-specials-advance-label').hidden=!advances.children.length;
   if(!specials.length)terms.open=false;
  }
 }
 function scheduleOffers(){
  clearTimeout(offerTimer);offerSignature=specialSignature(list);
  const delay=specialRefreshDelay(list);
  if(delay!==null)offerTimer=setTimeout(tickOffers,delay);
 }
 function tickOffers(){
  const activeItems=publicPackages(list),expired=activeItems.length!==list.length;
  list=activeItems;
  const signature=specialSignature(list);
  if(expired||signature!==offerSignature){
   renderGallery();packageList(list);renderHome(packagesReady?list:[],copy);
   if(dialog?.open&&watchedReel){const relevant=packageForReel(watchedReel,list)||window.stageItems.find(item=>item.stageKey===watchedReel.id)?.package;updateWatchedOffer(relevant)}
   if(expired){last='';if((home||gallery)&&filmsReady)refreshEngagement()}
  }
  scheduleOffers();
 }
 if(home){
  renderHome([]);
  window.addEventListener('resize',fitTitle);document.fonts.ready.then(fitTitle);
 }
 // Fetch each necessary public table independently. A temporary media error
 // must not take down pricing, or replace previously loaded content.
 async function sync(){
  if(busy||document.hidden)return;
  busy=true;
  try{
   const needPackages=!!(home||gallery||rows||booking),needFilms=!!(home||gallery);
   const [packResult,reelResult,copyResult,placeResult,typeResult]=await Promise.allSettled([
    needPackages?readTable('packages','position.asc,id.asc'):Promise.resolve([]),
    needFilms?loadReels():Promise.resolve([]),
    home?readTable('homepage','id.asc'):Promise.resolve([]),
    gallery?readTable('places','name.asc'):Promise.resolve([]),
    needPackages?loadServiceTypes():Promise.resolve([])
   ]);
   if(needPackages){
    if(packResult.status==='fulfilled'&&Array.isArray(packResult.value)){
     list=publicPackages(packResult.value);packagesReady=true;
    }else if(!packagesReady){
     if(rows){rows.replaceChildren();const error=document.createElement('p');error.setAttribute('role','status');siteCopy.bind(error,'prices_unavailable','Prices unavailable. Contact us for a quote.');rows.append(error);rows.setAttribute('aria-busy','false')}
     if(booking)siteCopy.bind($('.booking-status'),'booking_unavailable','Packages unavailable. Use the separate contact links for general enquiries.');
    }
   }
   if(needFilms){
    if(reelResult.status==='fulfilled'){reels=reelResult.value;filmsReady=true}
    else if(!filmsReady&&gallery){siteCopy.bind($('#empty'),'gallery_unavailable','Unable to load videos. Refresh to try again.');gallery.setAttribute('aria-busy','false')}
   }
   if(copyResult.status==='fulfilled'&&copyResult.value[0])copy=copyResult.value[0];
   if(gallery&&placeResult.status==='fulfilled'&&Array.isArray(placeResult.value)){placeRows=placeResult.value;placesReady=true}
   if(typeResult.status==='fulfilled')serviceTypes=typeResult.value;
   const key=JSON.stringify([list,reels,placeRows,serviceTypes,copy,packagesReady,filmsReady,placesReady]);
   if(last!==key){
    renderGallery();packageList(list);
    renderHome(packagesReady?list:[],copy);
    last=key;
   }
   scheduleOffers();
   if(dialog?.open&&watchedReel){const relevant=packageForReel(watchedReel,list)||window.stageItems.find(item=>item.stageKey===watchedReel.id)?.package;updateWatchedOffer(relevant)}
   if((home||gallery)&&filmsReady)refreshEngagement();
   if(home&&packagesReady&&!filmsReady){$('.deck').setAttribute('aria-busy','false')}
   if(home&&!packagesReady){
    $('.deck').setAttribute('aria-busy','false');
    const status=$('.showcase-status');
    if(window.stageItems.length)siteCopy.clear(status,siteCopy.get('home_films_ready')+' '+siteCopy.get('home_price_warning','Package prices temporarily unavailable.'));else siteCopy.bind(status,'packages_unavailable');
   }
  }catch(error){
   console.warn('Website data unavailable',error);
  }finally{busy=false}
 }
 if(home||gallery||rows||booking){
  window.addEventListener('sitecopychange',()=>{renderGallery();packageList(list);if(home&&(packagesReady||filmsReady||copy))renderHome(packagesReady?list:[],copy);if(home&&!packagesReady&&!busy){const status=$('.showcase-status');if(!window.stageItems.length)siteCopy.bind(status,'packages_unavailable')}});
  sync();window.addEventListener('focus',()=>{tickOffers();sync()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){tickOffers();sync()}});setInterval(sync,30000);
 }
})();
