'use strict';
(() => {
 const form=document.querySelector('#booking');
 if(!form)return;
 const fields=form.elements, submit=form.querySelector('button[type=submit]'), result=document.querySelector('#bookingResult');
 const terms=form.querySelector('.booking-offer');
 const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
 let packages=[],loaded=false,quote='',pending=false,succeeded=false,retry=null;
 const requested=new URLSearchParams(location.search).get('package');
 const selected=()=>packages.find(p=>String(p.id)===fields.package.value&&packageIsActive(p));
 function update(){
  const pkg=selected(),sig=pkg?[pkg.id,pkg.price,pkg.special_until].join('|'):'';
  if(sig!==quote){quote=sig;fields.confirmed.checked=false;}
  terms.hidden=!pkg||!isSpecial(pkg);
  if(pkg){
   const deal=isSpecial(pkg);
   terms.querySelector('.booking-offer-price').textContent=(deal?specialPriceLabel():'Listed price')+' · '+money(pkg.price);
   terms.querySelector('.booking-offer-advance').textContent=deal?specialAdvanceText(pkg):'';
   terms.querySelector('.booking-offer-validity').textContent=deal?specialValidityText()+' Sending this request does not reserve the offer.':'Subject to availability and confirmation.';
  }
  submit.disabled=pending||succeeded||!pkg;
 }
 window.updateChoices=items=>{
  const choice=loaded?fields.package.value:requested;loaded=true;
  packages=items.filter(p=>packageIsActive(p)&&validPrice(p.price));
  fields.package.replaceChildren(new Option('Choose a package',''));
  for(const pkg of [...packages].sort((a,b)=>Number(isSpecial(b))-Number(isSpecial(a)))){
   fields.package.add(new Option(pkg.name+' · '+(isSpecial(pkg)?specialPriceLabel()+' ':'')+money(pkg.price),pkg.id));
  }
  fields.package.value=packages.some(p=>String(p.id)===choice)?choice:'';
  update();
 };
 form.addEventListener('change',update);
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(pending||succeeded||!form.reportValidity())return;
  const pkg=selected(), name=fields.name.value.trim(),phone=fields.phone.value.trim();
  if(!pkg||!fields.confirmed.checked){update();return;}
  if(name.length<2||!(/^[+0-9 ()-]+$/.test(phone))){result.textContent='Enter your name and a valid callback number.';result.focus();return;}
  const sent={p_name:name,p_phone:phone,p_package:Number(pkg.id),p_day:fields.day.value,p_time:fields.time.value,
   p_notes:fields.notes.value.trim(),p_quote:pkg.price,p_offer_until:pkg.special_until??null,p_confirmed:true};
  const signature=JSON.stringify(sent);
  if(retry?.signature!==signature)retry={signature,id:crypto.randomUUID()};
  pending=true;update();form.querySelector('fieldset').disabled=true;result.textContent='Sending your request…';
  try{
   const {url,key}=window.vapour;
   const response=await fetch(url+'/rest/v1/rpc/submit_booking_request',{
    method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({...sent,p_id:retry.id}),
    referrerPolicy:'no-referrer',cache:'no-store',
   });
   if(!response.ok)throw Error();
   const answer=await response.json();
   switch(answer){
    case 'accepted': succeeded=true;form.reset();retry=null;result.textContent='Request received. Vapourwavers will contact you on the number you entered. Your booking is not confirmed yet.';break;
    case 'busy':result.textContent='Too many requests right now. Try later or contact us using the general contact details.';break;
    case 'invalid_date':result.textContent='Choose a future shoot date and time (India time), within the next year.';break;
    case 'quote_changed':
     result.textContent='The package or offer changed. Check the updated price before sending again.';
     fields.confirmed.checked=false;
     try{window.updateChoices(publicPackages(await readTable('packages','position.asc,id.asc')));}catch{}
     break;
    case 'invalid':result.textContent='Check your name and phone number, then try again.';break;
    default:throw Error();
   }
  }catch{result.textContent='We couldn’t confirm receipt. Try again with the same details to avoid a duplicate request.';}
  finally{pending=false;form.querySelector('fieldset').disabled=succeeded;update();result.focus();}
 });
 fields.day.min=today();
 form.querySelector('fieldset').disabled=false;
})();
