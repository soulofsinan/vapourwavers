'use strict';
(() => {
 const form=document.querySelector('#booking');
 if(!form)return;
 const fields=form.elements, submit=form.querySelector('button[type=submit]'), result=document.querySelector('#bookingResult');
 const terms=form.querySelector('.booking-offer');
 const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
 let packages=[],loaded=false,quote='',pending=false,succeeded=false,retry=null,kind='booking';
 const requested=new URLSearchParams(location.search).get('package');
 const selected=()=>packages.find(p=>String(p.id)===fields.package.value&&packageIsActive(p));
 const modeButtons=[...form.querySelectorAll('[data-request-kind]')];
 const packageFields=form.querySelector('#bookingPackageFields'),purpose=form.querySelector('#bookingPurpose'),consentText=form.querySelector('#bookingConsentText'),wa=form.querySelector('#bookingWhatsApp');
 const purposes={booking:'Share the shoot details and we’ll contact you. Sending a request doesn’t confirm your date or collect a payment.',talk:'Share your name and number so we can follow up about your enquiry. You can choose to open WhatsApp after sending.',callback:'Leave your name and phone number. We’ll call you back.'};
 const modeLabel={booking:'Send booking request',talk:'Send enquiry',callback:'Request a callback'};
 function setKind(next){
  if(pending||succeeded||!Object.hasOwn(purposes,next))return;
  kind=next;fields.confirmed.checked=false;retry=null;result.textContent='';wa.hidden=true;
  modeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.requestKind===kind)));
  packageFields.hidden=kind!=='booking';
  for(const field of packageFields.querySelectorAll('input,select'))field.disabled=kind!=='booking';
  purpose.textContent=purposes[kind];consentText.textContent='Use these details to contact me about this '+(kind==='booking'?'booking request':kind==='talk'?'enquiry':'callback request')+'.';
  submit.textContent=modeLabel[kind];update();
 }
 modeButtons.forEach(b=>b.onclick=()=>setKind(b.dataset.requestKind));
 function update(){
  const pkg=selected(),sig=pkg?[pkg.id,pkg.price,pkg.special_until].join('|'):'';
  if(sig!==quote){quote=sig;if(kind==='booking')fields.confirmed.checked=false;}
  terms.hidden=!pkg||!isSpecial(pkg);
  if(pkg){
   const deal=isSpecial(pkg);
   terms.querySelector('.booking-offer-price').textContent=(deal?specialPriceLabel():'Listed price')+' · '+money(pkg.price);
   terms.querySelector('.booking-offer-advance').textContent=deal?specialAdvanceText(pkg):'';
   terms.querySelector('.booking-offer-validity').textContent=deal?specialValidityText()+' Sending this request does not reserve the offer.':'Subject to availability and confirmation.';
  }
  submit.disabled=pending||succeeded||(kind==='booking'&&!pkg);modeButtons.forEach(b=>b.disabled=pending||succeeded);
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
  if((kind==='booking'&&!pkg)||!fields.confirmed.checked){update();return;}
  if(name.length<2||!(/^[+0-9 ()-]+$/.test(phone))){result.textContent='Enter your name and a valid callback number.';result.focus();return;}
  const shared={p_name:name,p_phone:phone,p_notes:fields.notes.value.trim(),p_confirmed:true};
  const sent=kind==='booking'?{...shared,p_package:Number(pkg.id),p_day:fields.day.value,p_time:fields.time.value,p_quote:pkg.price,p_offer_until:pkg.special_until??null}:{...shared,p_kind:kind};
  const signature=JSON.stringify(sent);
  if(retry?.signature!==signature)retry={signature,id:crypto.randomUUID()};
  pending=true;update();form.querySelector('fieldset').disabled=true;result.textContent='Sending your request…';
  try{
   const {url,key}=window.vapour;
   const response=await fetch(url+'/rest/v1/rpc/'+(kind==='booking'?'submit_booking_request':'submit_contact_request'),{
    method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({...sent,p_id:retry.id}),
    referrerPolicy:'no-referrer',cache:'no-store',
   });
   if(!response.ok)throw Error();
   const answer=await response.json();
   switch(answer){
    case 'accepted': {
     const reference=retry.id.slice(0,8).toUpperCase();
     succeeded=true;form.reset();retry=null;
     result.textContent=(kind==='booking'?'Request received. Vapourwavers will contact you on the number you entered. Your booking is not confirmed yet.':'Request received. We will contact you soon.')+' Reference: '+reference+'.';
     if(kind==='talk'){wa.href=chatURL('I sent an enquiry. Reference: '+reference+'.');wa.hidden=false;}
     break;
    }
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
