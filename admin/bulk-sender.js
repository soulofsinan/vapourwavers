// Local, deliberate WhatsApp drafts only. No network or persistent storage.
export const MAX_CONTACTS=80;
export function normalizePhone(raw){
 let p=String(raw??'').trim().replace(/^tel:/i,'');
 if(!/^[+\d() .-]+$/.test(p))return '';
 p=p.replace(/[() .-]/g,'');
 if(/^00\d{8,15}$/.test(p))p='+'+p.slice(2);
 if(/^0[6-9]\d{9}$/.test(p))p=p.slice(1);
 if(/^[6-9]\d{9}$/.test(p))p='+91'+p;
 else if(/^91[6-9]\d{9}$/.test(p))p='+'+p;
 if(!/^\+[1-9]\d{7,14}$/.test(p))return '';
 if(p.startsWith('+91')&&!/^\+91[6-9]\d{9}$/.test(p))return '';
 return p;
}
export function draftText(message){
 const plain=String(message??'').trim();
 if(plain.length>1000)throw Error('Use at most 1,000 characters.');
 return plain;
}
export function draftURL(phone,message){
 const verified=normalizePhone(phone),text=draftText(message);
 if(!verified||!text)throw Error('Add a valid number and write a message.');
 return 'https://wa.me/'+verified.slice(1)+'?text='+encodeURIComponent(text);
}
export function mountBulk(parent,{openDraft=url=>window.open(url,'_blank','noopener,noreferrer')}={}){
 const d=parent.ownerDocument,find=s=>parent.querySelector(s);
 const manual=find('#bulkManual'),phone=find('#bulkPhone');
 const list=find('#bulkContacts'),message=find('#bulkMessage'),consent=find('#bulkConsent'),preview=find('#bulkPreview'),count=find('#bulkCount'),status=find('#bulkStatus'),clear=find('#bulkClear');
 const contacts=new Set();
 let closed=false;
 const active=()=>!closed&&parent.open&&!parent.closest('#studio').hidden&&!parent.closest('#bookings').hidden;
 function el(tag,txt){const node=d.createElement(tag);if(txt)node.textContent=txt;return node;}
 function draft(){
  try{return {text:draftText(message.value),error:''};}
  catch(error){return {text:'',error:error.message};}
 }
 function update(){
  const {text,error}=draft();
  count.textContent=contacts.size+' contact'+(contacts.size===1?'':'s');
  preview.textContent=error||text||'Your draft appears here.';
  consent.disabled=contacts.size===0;
  for(const row of list.children){
   const button=row.querySelector('[data-open-draft]');
   button.disabled=closed||!consent.checked||!text||!!error;
  }
 }
 function changed(){consent.checked=false;update();}
 function render(){
  list.replaceChildren();
  for(const number of contacts){
   const row=el('li');row.dataset.phone=number;
   const label=el('span',number);label.className='bulk-contact-number';
   const actions=el('div');actions.className='bulk-actions';
   const open=el('button','Send');open.type='button';open.dataset.openDraft='true';
   open.setAttribute('aria-label','Send via WhatsApp for '+number);
   open.onclick=()=>{
    if(!active()||!contacts.has(number)||!consent.checked)return;
    try{openDraft(draftURL(number,message.value));status.textContent='Draft opens in WhatsApp; tap Send there.';}catch(e){status.textContent=e.message;}
   };
   const remove=el('button','×');remove.type='button';remove.setAttribute('aria-label','Remove '+number);
   remove.onclick=()=>{contacts.delete(number);render();changed();};
   actions.append(open,remove);row.append(label,actions);list.append(row);
  }
  update();
 }
 function add(p){
  if(!p)return false;
  if(contacts.has(p)){return false;}
  if(contacts.size>=MAX_CONTACTS)return false;
  contacts.add(p);return true;
 }
 manual.onsubmit=e=>{
  e.preventDefault();if(!active())return;
  const p=normalizePhone(phone.value);
  if(!p){status.textContent='Enter a valid Indian mobile or international number with country code.';return;}
  if(!add(p)){status.textContent='Number already added or the 80-number local limit was reached.';return;}
  manual.reset();status.textContent='Contact added.';render();changed();
 };
 message.oninput=update;consent.onchange=update;
 function reset(){
  contacts.clear();manual.reset();message.value='';consent.checked=false;status.textContent='';render();
 }
 clear.onclick=reset;
 reset();
 return {reset,close(){closed=true;reset();manual.onsubmit=message.oninput=consent.onchange=clear.onclick=null;}};
}
