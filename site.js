const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

// Touch-first public navigation; the desktop header remains unchanged.
const touchLayout=matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse) and (max-width: 1366px)');
const navIcons={
 nav_home:'<path d="m3 10 9-7 9 7v10H15v-6H9v6H3z"/>',
 nav_gallery:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
 nav_reels:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 9h18M7 3l4 6m3-6 4 6m-8 4 5 3-5 3z"/>',
 nav_packages:'<path d="M3 4h10l8 8-9 9-9-9z"/><circle cx="8" cy="9" r="1"/>',
 nav_places:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
 nav_contact:'<path d="M21 11.5a9 9 0 0 1-9 9 9 9 0 0 1-4-.9L3 21l1.4-5a9 9 0 1 1 16.6-4.5z"/><path d="M8 12h8"/>'
};
const mobileNav=document.createElement('div');
mobileNav.className='mobile-nav';mobileNav.setAttribute('role','navigation');mobileNav.setAttribute('aria-label','Website navigation');
for(const source of all('header #nav a[data-copy]')){
 const key=source.dataset.copy;if(!navIcons[key])continue;
 const link=document.createElement('a');link.href=source.href;
 if(source.getAttribute('aria-current')==='page')link.setAttribute('aria-current','page');
 link.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+navIcons[key]+'</svg>';
 const label=document.createElement('span');siteCopy.bind(label,key,source.textContent);link.append(label);mobileNav.append(link);
}
document.body.append(mobileNav);
function markTouchLayout(){document.body.classList.toggle('touch-layout',touchLayout.matches)}
touchLayout.addEventListener('change',markTouchLayout);markTouchLayout();

const aboutToggle=$('.about-toggle');
if(aboutToggle){
 const about=$('#home-about');
 aboutToggle.addEventListener('click',()=>{about.hidden=!about.hidden;aboutToggle.setAttribute('aria-expanded',String(!about.hidden))});
}
function menu(open){
 $('nav').classList.toggle('open',open);
 $('.menu').setAttribute('aria-expanded',String(open));
 $('.menu').textContent=open?'×':'☰';
}
$('.menu').onclick=()=>menu(!$('nav').classList.contains('open'));
document.addEventListener('keydown',e=>{if(e.key==='Escape') menu(false)});
document.addEventListener('click',e=>{if(!e.target.closest('.menu')) menu(false)});

const dialog=$('dialog:not(.engagement-dialog)');
if(dialog){$('.close').onclick=()=>dialog.close();
 dialog.onclose=()=>$('#media').replaceChildren();
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()};}
if($('.form select')){
 const select=$('.form select');
 const id=new URLSearchParams(location.search).get('package');
 let choicesLoaded=false,bookingPackages=[];

 function draft(){
  const date=$('input[type=date]').value;
  const time=$('input[type=time]')?.value||'';
  const validTime=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
  const [hours,minutes]=validTime?time.split(':'):[];
  const clock=validTime?(Number(hours)%12||12)+':'+minutes+' '+(Number(hours)<12?'AM':'PM'):'';
  const venue=$('input[type=text]').value.trim();
  const item=select.value?select.selectedOptions[0].textContent:'an event';
  const pkg=bookingPackages.find(p=>String(p.id)===select.value);
  const terms=$('.booking-offer'),advance=specialAdvance(pkg);
  if(terms){terms.hidden=advance===null;
   if(advance!==null){$('.booking-offer-price').textContent=specialPriceLabel()+' · '+money(pkg.price);
    $('.booking-offer-advance').textContent=specialAdvanceText(pkg);
    $('.booking-offer-validity').textContent=specialValidityText();
   }
  }
  const message='Can I check availability for '+item+(date?' on '+date.split('-').reverse().join('/'):'')+(clock?' at '+clock:'')+(venue?' at '+venue:'')+'?'+specialPrebookMessage(pkg);
  all('.chat').forEach(a=>a.href=chatURL(message));
 }
 $('.form').oninput=draft;$('.form').onchange=draft;
 window.updateChoices=packages=>{
  const choice=choicesLoaded?select.value:id;choicesLoaded=true;bookingPackages=packages;
  const general=new Option(siteCopy.get('contact_general_label','General enquiry'),'');general.dataset.copy='contact_general_label';select.replaceChildren(general);
  for(const item of [...packages].sort((a,b)=>Number(isSpecial(b))-Number(isSpecial(a))))select.add(new Option(item.name+' · '+(isSpecial(item)?specialPriceLabel()+' ':'')+money(item.price)+(specialOriginalPrice(item,packages)!==null?' ('+siteCopy.get('special_original_price')+' '+money(specialOriginalPrice(item,packages))+')':'')+(isSpecial(item)?' · '+specialText(item)+' '+siteCopy.get('special_remaining','left'):''),item.id));
  select.value=packages.some(p=>String(p.id)===String(choice))?String(choice):'';
  draft();
 };
 window.addEventListener('sitecopychange',draft);draft();
}

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const cards=all('.deck button');
let active=0,lastMove=Date.now();
const cardCount=()=>window.stageItems?.length||0;
function showReel(index){
 const count=cardCount(),deck=$('.deck');
 if(deck)deck.dataset.layers=String(Math.min(7,count));
 active=count?((index%count)+count)%count:0;
 cards.forEach((card,i)=>{
  const available=i<count;
  const offset=available?(i-active+count)%count:0;
  const distance=offset>Math.floor(count/2)?offset-count:offset;
  card.hidden=!available;
  const side=distance<0?'left':'right',layer=Math.abs(distance);
  card.dataset.slot=!available||layer>3?'hidden':layer===0?'front':layer===1?side:side+'-'+layer;
  card.tabIndex=offset===0?0:-1;
  card.setAttribute('aria-hidden',String(card.dataset.slot==='hidden'));
  card.setAttribute('aria-expanded',String(available&&i===active));
 });
 $('output').textContent=count?String(active+1).padStart(2,'0')+' / '+String(count).padStart(2,'0'):'';
 all('.dots button').forEach((b,i)=>{
  b.hidden=i>=count;
  b.setAttribute('aria-pressed',String(i===active&&i<count));
 });
 $('.deck').hidden=!count;
 $('.transport').hidden=!count;
 $('.dots').hidden=count<2;
 const [prev,next]=all('.transport button');
 prev.hidden=next.hidden=count<2;
 lastMove=Date.now();
}
if(cards.length){
 all('.star b').forEach((layer,i)=>layer.style.setProperty('--z',(i-3.5)*1.25+'px'));
 const deck=$('.deck');
 cards.forEach((card,i)=>{
  const dot=document.createElement('button');
  dot.type='button';dot.onclick=()=>showReel(i);
  dot.setAttribute('aria-label','Package '+(i+1));
  $('.dots').append(dot);
 });
 showReel(0);
 setInterval(()=>{
  const rect=deck.getBoundingClientRect();
  // Only keyboard-style focus pauses the motion: a tap on a phone must not
  // leave the deck permanently stopped. All user/editor/offscreen pauses
  // restart the dwell instead of unexpectedly jumping as soon as they end.
  const blocked=cardCount()<2||reduced.matches||document.hidden||document.body.classList.contains('paused')||dialog?.open||
   !!$('.showcase').querySelector(':focus-visible')||rect.bottom<80||rect.top>innerHeight||deck.matches(':active');
  if(blocked){lastMove=Date.now();return}
  if(Date.now()-lastMove>=4000)showReel(active+1);
 },250);
 document.addEventListener('visibilitychange',()=>{lastMove=Date.now()});
 reduced.addEventListener('change',()=>{lastMove=Date.now()});
 const [prev,next,pause]=all('.transport button');
 prev.onclick=()=>showReel(active-1);
 next.onclick=()=>showReel(active+1);
 pause.onclick=()=>{
  const stopped=document.body.classList.toggle('paused');lastMove=Date.now();
  siteCopy.attr(pause,'aria-label',stopped?'home_resume':'home_pause',stopped?'Resume motion':'Pause motion');
  pause.textContent=stopped?'▶':'Ⅱ';
 };
 $('.showcase').onkeydown=e=>{
  if(cardCount()>1&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
   e.preventDefault();
   showReel(active+(e.key==='ArrowRight'?1:-1));
   if(!cards[active].disabled)cards[active].focus({preventScroll:true});
  }
 };
 let start,swiped=false;
 deck.onpointerdown=e=>{
  if(!e.isPrimary)return;
  swiped=false;
  start={x:e.clientX,y:e.clientY};
 };
 deck.onpointercancel=()=>start=null;
 deck.onpointerup=e=>{
  if(!start||!e.isPrimary)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  start=null;
  if(cardCount()>1&&Math.abs(dx)>32 && Math.abs(dx)>Math.abs(dy)){
   swiped=true;
   showReel(active+(dx<0?1:-1));
  }
 };
 deck.addEventListener('click',e=>{
  if(swiped && e.detail){e.stopImmediatePropagation();swiped=false}
 },true);
}
for(const item of all('.deck,.gallery img,.service img')){
 const tilt=(x,y)=>{
  item.style.setProperty('--rx',y+'deg');
  item.style.setProperty('--ry',x+'deg');
 };
 item.onpointermove=e=>{
  if(item.classList.contains("lit")||e.pointerType!=='mouse'||reduced.matches||document.body.classList.contains('paused'))return;
  const rect=item.getBoundingClientRect();
  tilt(14*((e.clientX-rect.left)/rect.width-.5),12*(.5-(e.clientY-rect.top)/rect.height));
 };
 item.onpointerleave=()=>tilt(0,0);
}
const reveal=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  entry.target.classList.add('visible');
  reveal.unobserve(entry.target);
 }
},{threshold:.12});
all('.light,.service,.rows a').forEach(el=>reveal.observe(el));

// Aggregate-only, first-party site analytics; independent of navigation and content.
void import('./analytics.js?v=44').catch(()=>{});
