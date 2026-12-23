(()=>{
 const gallery=$('.gallery'),home=$('.intro'),rows=$('.rows'),booking=$('.form select');
 const dots=all('.dots button'),order=$('#sort'),search=$('#search');
 const star=home?.querySelector('.star');
 let reels=[],list=[],copy=null,section='',last='',busy=false,filmsReady=false,packagesReady=false;
 const enquire=p=>chatURL('Can I check availability for '+p.name+' ('+money(p.price)+')?');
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
   player.onerror=()=>$('.info small').textContent='Playback unavailable. Try another browser.';
  }
  $('#media').replaceChildren(player);
  $('#film').textContent=reel.title;
  $('.info small').textContent=pkg?pkg.name+' · '+money(pkg.price):reel.section;
  $('.info a').href=pkg?enquire(pkg):chatURL('I’m interested in a reel like '+reel.title+'.');
  dialog.showModal();
  player.play?.().catch(()=>{});
 }
 function renderGallery(){
  if(!gallery || !filmsReady)return;
  const groups=['',...new Set(reels.map(r=>r.section))];
  if(!groups.includes(section))section='';
  const filters=$('.filters');
  if(JSON.stringify(groups)!==filters.dataset.groups){
   filters.replaceChildren();
   for(const group of groups){
    const button=document.createElement('button');
    button.type='button';button.textContent=group||'All videos';button.dataset.section=group;
    button.onclick=()=>{section=group;renderGallery()};
    filters.append(button);
   }
   filters.dataset.groups=JSON.stringify(groups);
  }
  all('.filters button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.section===section)));
  const query=search.value.trim().toLowerCase();
  const filtered=reels.filter(r=>(!section||r.section===section)&&(r.title+' '+r.section).toLowerCase().includes(query));
  if(order.value==='title')filtered.sort((a,b)=>a.title.localeCompare(b.title));
  if(order.value==='latest'||order.value==='oldest')filtered.sort((a,b)=>(Date.parse(b.created_at)-Date.parse(a.created_at))*(order.value==='latest'?1:-1));
  $('#empty').hidden=!!filtered.length;
  $('#empty').textContent=reels.length?'No videos match your search.':'Our first films will appear here soon.';
  gallery.setAttribute('aria-busy','false');gallery.replaceChildren();
  for(const reel of filtered){
   const button=document.createElement('button');button.type='button';
   const img=new Image();img.loading='lazy';img.src=reel.cover;img.alt='';
   img.onerror=()=>{img.hidden=true;button.classList.add('no-cover')};
   const title=document.createElement('strong');title.textContent=reel.title;
   const tag=document.createElement('small');tag.textContent='▶︎  '+reel.section;
   button.append(img,title,tag);button.onclick=()=>watch(reel);
   gallery.append(button);
  }
 }
 if(gallery){order.onchange=renderGallery;search.oninput=renderGallery}
 function packageList(items){
  if(!packagesReady)return;
  window.updateChoices?.(items);
  if(booking)$('.booking-status').textContent='';
  if(!rows)return;
  rows.setAttribute('aria-busy','false');rows.replaceChildren();
  for(const p of items){
   const a=document.createElement('a'),amount=document.createElement('span');
   a.href=enquire(p);a.textContent=p.name;amount.textContent=money(p.price)+' ↗';
   a.append(amount);rows.append(a);
  }
 }
 function fitTitle(){
  if(!home)return;
  const title=home.querySelector('h1');
  title.style.fontSize='';
  const max=Math.max(...[...title.children].map(s=>s.scrollWidth));
  if(max>title.clientWidth)title.style.fontSize=parseFloat(getComputedStyle(title).fontSize)*title.clientWidth/max*.98+'px';
 }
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
  const used=new Set(),featured=[];
  const add=(reel,pkg,primary)=>{
   if(!reel||!(reel.movie||reel.youtube)||used.has(reel.id)||featured.length>=cards.length)return;
   used.add(reel.id);
   featured.push({id:pkg?.id??null,stageKey:reel.id,name:primary?pkg.name:reel.title,price:pkg?.price??null,
    package:pkg||null,reel,cover:reel.cover||null,movie:reel.movie||null,youtube:reel.youtube||null});
  };
  if(filmsReady){
   for(const pkg of items){
    const reel=reels.find(r=>r.id===pkg.reel_id)||reels.filter(r=>r.package_id===pkg.id).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||String(a.id).localeCompare(String(b.id)))[0];
    add(reel,pkg,true);
   }
   for(const reel of reels)add(reel,items.find(p=>p.id===reel.package_id),false);
  }
  const priorId=window.stageItems?.[active]?.stageKey;
  window.stageItems=featured;
  cards.forEach((button,i)=>{
   const p=featured[i],img=button.querySelector('img');
   if(!p){
    img.hidden=true;img.removeAttribute('src');img.onerror=null;button.disabled=true;button.onclick=null;
    button.querySelector('b').textContent='';button.querySelector('.card-price').textContent='';button.removeAttribute('aria-label');
    return;
   }
   const price=p.price===null?'':money(p.price), title=[p.name,price].filter(Boolean).join(' · ');
   button.querySelector('b').textContent=p.name;
   button.querySelector('.card-price').textContent=price;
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
    watch(p.reel,p.package);
   };
  });
  $('.deck').setAttribute('aria-busy',String(!filmsReady));
  const replacement=featured.findIndex(p=>p.stageKey===priorId);
  showReel(replacement>=0?replacement:Math.min(active,Math.max(0,featured.length-1)));
  $('.showcase-status').textContent=packagesReady
   ? (filmsReady?(featured.length?'Tap a film to watch.':'New films coming soon.')
     :'Films are temporarily unavailable.')
   :'Loading packages…';
  window.dispatchEvent(new CustomEvent('stageitems',{detail:featured}));
  requestAnimationFrame(fitTitle);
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
   const needPackages=!!(home||rows||booking),needFilms=!!(home||gallery);
   const [packResult,reelResult,copyResult]=await Promise.allSettled([
    needPackages?readTable('packages','position.asc,id.asc'):Promise.resolve([]),
    needFilms?loadReels():Promise.resolve([]),
    home?readTable('homepage','id.asc'):Promise.resolve([])
   ]);
   if(needPackages){
    if(packResult.status==='fulfilled'&&packResult.value.length===9){
     list=packResult.value;packagesReady=true;
    }else if(!packagesReady){
     if(rows){rows.textContent='Prices unavailable. Contact us for a quote.';rows.setAttribute('aria-busy','false')}
     if(booking)$('.booking-status').textContent='Packages unavailable. You can still send a general enquiry.';
    }
   }
   if(needFilms){
    if(reelResult.status==='fulfilled'){reels=reelResult.value;filmsReady=true}
    else if(!filmsReady&&gallery){$('#empty').textContent='Unable to load videos. Refresh to try again.';gallery.setAttribute('aria-busy','false')}
   }
   if(copyResult.status==='fulfilled'&&copyResult.value[0])copy=copyResult.value[0];
   const key=JSON.stringify([list,reels,copy,packagesReady,filmsReady]);
   if(last!==key){
    renderGallery();packageList(list);
    renderHome(packagesReady?list:[],copy);
    last=key;
   }
   if(home&&packagesReady&&!filmsReady){$('.deck').setAttribute('aria-busy','false')}
   if(home&&!packagesReady){
    $('.deck').setAttribute('aria-busy','false');
    $('.showcase-status').textContent=window.stageItems.length?'Tap a film to watch. Package prices temporarily unavailable.':'Packages unavailable. Please refresh or contact us for a quote.';
   }
  }catch(error){
   console.warn('Website data unavailable',error);
  }finally{busy=false}
 }
 if(home||gallery||rows||booking){
  sync();window.addEventListener('focus',sync);
  document.addEventListener('visibilitychange',sync);setInterval(sync,30000);
 }
})();
