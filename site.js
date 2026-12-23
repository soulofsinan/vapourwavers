const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
$('aside button').onclick = () => $('aside').remove();
function menu(open){
 $('nav').classList.toggle('open',open);
 $('.menu').setAttribute('aria-expanded',String(open));
 $('.menu').textContent=open?'×':'☰';
}
$('.menu').onclick=()=>menu(!$('nav').classList.contains('open'));
document.addEventListener('keydown',e=>{if(e.key==='Escape') menu(false)});
document.addEventListener('click',e=>{if(!e.target.closest('.menu')) menu(false)});

// Add local MP4 paths here when the final reels are ready.
const projects = [
 {name:'Wedding',video:''},
 {name:'Haldi',video:''},
 {name:'Mehandi',video:''}
];
const dialog=$('dialog');
all('[data-film]').forEach(button=>{
 const project=projects[button.dataset.film];
 if(project.video && button.querySelector('small'))button.querySelector('small').textContent='Watch reel';
 button.onclick=()=>{
  if(button.getAttribute('aria-expanded')==='false'){
   showReel(Number(button.dataset.film));
   return;
  }
  const media=document.createElement(project.video?'video':'img');
  media.src=project.video||button.querySelector('img').src;
  media.controls=true;
  media.playsInline=true;
  media.alt=project.name;
  $('#media').replaceChildren(media);
  $('#film').textContent=project.name+' Reel';
  $('.info small').textContent=project.video?'Vapourwavers':'AI concept preview';
  $('.info a').href='https://wa.me/919746968953?text='+encodeURIComponent('Hi Vapourwavers! Can I check availability for a '+project.name+' Reel?');
  dialog.showModal();
 };
});
$('.close').onclick=()=>dialog.close();
dialog.onclose=()=>$('#media').replaceChildren();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
if($('select')){
 const select=$('select');
 const id=new URLSearchParams(location.search).get('package');
 if(/^[0-8]$/.test(id))select.value=id;
 function draft(){
  const date=$('input[type=date]').value;
  const venue=$('input[type=text]').value.trim();
  const item=select.value?select.selectedOptions[0].textContent:'an event';
  const message='Hi Vapourwavers! Can I check availability for '+item+(date?' on '+date.split('-').reverse().join('/'):'')+(venue?' at '+venue:'')+'?';
  all('.chat').forEach(a=>a.search='?text='+encodeURIComponent(message));
 }
 $('.form').oninput=draft;
 draft();
}

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const cards=all('.deck button');
let active=0;
function showReel(index){
 active=(index+cards.length)%cards.length;
 cards.forEach((card,i)=>{
  card.dataset.slot=['front','right','left'][(i-active+cards.length)%cards.length];
  card.setAttribute('aria-expanded',String(i===active));
 });
 $('output').textContent='0'+(active+1)+' / 03';
}
if(cards.length){
 all('.star b').forEach((layer,i)=>layer.style.setProperty('--z',(i-3.5)*1.25+'px'));
 const deck=$('.deck');
 const [prev,next,pause]=all('.transport button');
 prev.onclick=()=>showReel(active-1);
 next.onclick=()=>showReel(active+1);
 pause.onclick=()=>{
  const stopped=document.body.classList.toggle('paused');
  pause.setAttribute('aria-label',stopped?'Resume motion':'Pause motion');
  pause.textContent=stopped?'▶':'Ⅱ';
 };
 $('.showcase').onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();
   showReel(active+(e.key==='ArrowRight'?1:-1));
   cards[active].focus({preventScroll:true});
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
  if(Math.abs(dx)>32 && Math.abs(dx)>Math.abs(dy)){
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
