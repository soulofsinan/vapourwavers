// Keep the public gallery in sync without interrupting a playing video.
(()=>{
 const gallery=document.querySelector('.gallery');
 const description=gallery?.previousElementSibling;
 const initial=description?.textContent;
 const concepts=gallery?[...gallery.children]:[];
 const filters=document.createElement('div');
 filters.className='filters';
 gallery?.before(filters);
 let key='', section='',busy=false;
 function watch(reel){
  const player=document.createElement(reel.youtube?'iframe':'video');
  if(reel.youtube){
   player.title=reel.title;
   player.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';
   player.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(reel.youtube)+'?autoplay=1';
  }else{
  player.controls=true;player.playsInline=true;
  player.poster=reel.cover;player.src=reel.movie;
  player.onerror=()=>{document.querySelector('.info small').textContent='Could not play this file. Try a different browser.'};
  }
  document.querySelector('#media').replaceChildren(player);
  document.querySelector('#film').textContent=reel.title;
  document.querySelector('.info small').textContent=reel.section;
  document.querySelector('.info a').href='https://wa.me/919746968953?text='+encodeURIComponent('Hi Vapourwavers! I’m interested in a reel like '+reel.title+'.');
  document.querySelector('dialog').showModal();
  player.play?.().catch(()=>{});
 }
 function render(reels){
  if(!gallery)return;
  filters.replaceChildren();gallery.replaceChildren();
  if(!reels.length){
   gallery.append(...concepts);description.textContent=initial;return;
  }
  description.textContent='Choose a section or tap a thumbnail to watch a reel.';
  const groups=['',...new Set(reels.map(r=>r.section))];
  if(!groups.includes(section))section='';
  for(const group of groups){
   const button=document.createElement('button');
   button.textContent=group||'All reels';
   button.setAttribute('aria-pressed',String(group===section));
   button.onclick=()=>{section=group;render(reels)};
   filters.append(button);
  }
  for(const reel of reels.filter(r=>!section||r.section===section)){
   const button=document.createElement('button');
   const img=new Image();img.loading='lazy';img.src=reel.cover;img.alt='';
   const title=document.createElement('strong');title.textContent=reel.title+' ↗';
   const tag=document.createElement('small');tag.textContent='▶ '+reel.section;
   button.append(img,title,tag);button.onclick=()=>watch(reel);
   gallery.append(button);
  }
 }
 async function sync(){
  if(busy||document.hidden||!window.loadReels)return;
  busy=true;
  try{
   const reels=await window.loadReels();
   const next=JSON.stringify(reels);
   if(key!==next){render(reels);key=next}
   document.querySelectorAll('.deck [data-film]').forEach((card,i)=>{
    const label=card.querySelector('b').textContent.toLowerCase();
    const reel=reels.find(r=>r.section.toLowerCase().startsWith(label));
    if(!card.preview)card.preview=card.onclick;
    card.onclick=()=>reel && card.dataset.slot==='front'?watch(reel):card.preview();
   });
  }catch(error){console.warn('Reel gallery unavailable',error)}
  finally{busy=false}
 }
 sync();window.addEventListener('focus',sync);
 document.addEventListener('visibilitychange',sync);
 setInterval(sync,60000);
})();
