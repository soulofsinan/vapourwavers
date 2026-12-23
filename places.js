(()=>{
 const grid=$('.places-grid'),status=$('.places-status');
 if(!grid)return;
 let entries=[],films=[],placesReady=false,filmsReady=false,busy=false,signature='';
 const latestFirst=(a,b)=>(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0)||String(a.id).localeCompare(String(b.id));
 function render(force=false){
  const places=knownPlaces(entries,films),next=JSON.stringify([places,films,placesReady,filmsReady]);
  if(!force&&next===signature)return;signature=next;grid.replaceChildren();
  status.hidden=false;
  if(!placesReady&&!filmsReady)siteCopy.bind(status,'places_unavailable');
  else if(!places.length)siteCopy.bind(status,placesReady?'places_empty':'places_unavailable');
  else if(!placesReady||!filmsReady)siteCopy.bind(status,'places_partial');
  else status.hidden=true;
  grid.setAttribute('aria-busy','false');
  for(const place of places){
   const link=document.createElement('a');link.className='place-card';link.href='gallery.html?place='+encodeURIComponent(place.name);
   const related=films.filter(r=>placeKey(r.place)===place.key).sort(latestFirst),latest=related[0];
   const preview=document.createElement('div');preview.className='place-preview';
   const noCover=()=>{
    preview.replaceChildren();preview.classList.add('place-no-preview');
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.5');icon.setAttribute('aria-hidden','true');
    const pin=document.createElementNS('http://www.w3.org/2000/svg','path');pin.setAttribute('d','M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z');const center=document.createElementNS('http://www.w3.org/2000/svg','circle');center.setAttribute('cx','12');center.setAttribute('cy','10');center.setAttribute('r','2.8');icon.append(pin,center);
    const label=document.createElement('span');siteCopy.bind(label,!filmsReady?'preview_unavailable':related.length?'preview_unavailable':'places_no_films');preview.append(icon,label);
   };
   if(latest?.cover){const img=new Image();img.alt='';img.loading='lazy';img.decoding='async';img.onerror=noCover;img.src=latest.cover;preview.append(img)}
   else noCover();
   const details=document.createElement('div');details.className='place-details';
   const name=document.createElement('h2');name.textContent=place.name;
   const count=document.createElement('p');count.className='place-film-count';
   if(filmsReady){const number=document.createElement('strong');number.textContent=String(related.length);const label=document.createElement('span');siteCopy.bind(label,related.length===1?'places_film_singular':'places_film_plural');count.append(number,' ',label)}else siteCopy.bind(count,'places_count_unavailable');
   const action=document.createElement('span');action.className='place-action';const label=document.createElement('span');siteCopy.bind(label,'places_view_films');action.append(label,' →');
   details.append(name,count,action);link.append(preview,details);grid.append(link);
  }
 }
 async function sync(){
  if(busy||document.hidden)return;busy=true;
  try{
   const [placeResult,filmResult]=await Promise.allSettled([readTable('places','name.asc'),loadReels()]);
   if(placeResult.status==='fulfilled'&&Array.isArray(placeResult.value)){entries=placeResult.value;placesReady=true}
   if(filmResult.status==='fulfilled'&&Array.isArray(filmResult.value)){films=filmResult.value;filmsReady=true}
   render();
  }finally{busy=false}
 }
 window.addEventListener('sitecopychange',()=>{if(placesReady||filmsReady)render(true)});
 window.addEventListener('focus',sync);document.addEventListener('visibilitychange',sync);setInterval(sync,30000);sync();
})();
