const kindLabel={booking:'Quick Booking',talk:'Talk to us',callback:'Callback'};
const stateLabel={new:'New',contacted:'Contacted',confirmed:'Confirmed',closed:'Closed'};
const transitions={new:['contacted','confirmed','closed'],contacted:['confirmed','closed'],confirmed:['closed'],closed:[]};
const dateFormat=new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
const dateText=value=>{const d=new Date(value);return Number.isFinite(+d)?dateFormat.format(d)+' IST':'—';};
const currency=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(value);
export function mountBookingInbox(host,api){
 const doc=host.ownerDocument, find=s=>host.querySelector(s);
 const status=find('[role=status]'),list=find('.booking-inbox-list'),refresh=find('[data-booking-refresh]'),more=find('[data-booking-more]');
 let active=false,epoch=0,cursor=null,busy=false;
 status.tabIndex=-1;
 function el(tag,content){
  const n=doc.createElement(tag);if(content)n.textContent=content;return n;
 }
 function sync(){refresh.disabled=more.disabled=busy;more.hidden=!cursor;list.querySelectorAll('button').forEach(b=>b.disabled=busy);list.setAttribute('aria-busy',String(busy));}
 function draw(row){
  const item=el('article'), head=el('div'), badge=el('span',stateLabel[row.status]||'Unknown');
  item.className='booking-request-card';head.className='booking-card-heading';
  badge.className='booking-state';badge.dataset.state=row.status;
  const identity=el('div');identity.append(el('small',kindLabel[row.request_kind]||'Quick Booking'),el('h2',row.name));
  head.append(identity,badge);
  const tel=el('a',row.phone);tel.className='booking-call';
  if(/^\+[1-9][0-9]{9,14}$/.test(row.phone)){tel.href='tel:'+row.phone;tel.textContent='Call '+row.phone;}
  const details=el('dl');details.className='booking-facts';
  function fact(label,value){const cell=el('div');cell.append(el('dt',label),el('dd',value));details.append(cell);}
  if(row.shoot_at)fact('Shoot · India time',dateText(row.shoot_at));
  if(row.package_name)fact('Package',row.package_name);
  if(Number.isInteger(row.price_rupees))fact('Quoted price per video',currency(row.price_rupees));
  const contacts=el('div');contacts.className='booking-contacts';contacts.append(tel);
  if(/^\+[1-9][0-9]{9,14}$/.test(row.phone)){
   const wa=el('a','WhatsApp client');wa.className='booking-call booking-whatsapp';wa.target='_blank';wa.rel='noopener noreferrer';
   const value=x=>String(x??'').replace(/[\r\n\t]+/g,' ').trim();
   const lines=['*VAPOURWAVERS BOOKING*'];
   if(row.package_name)lines.push('Package: '+value(row.package_name));
   if(row.shoot_at)lines.push('Date & time: '+dateText(row.shoot_at));
   if(row.offer_until&&row.offer_event)lines.push('Offer: '+value(row.offer_event));
   if(Number.isInteger(row.price_rupees))lines.push((row.offer_until?'Quoted Offer Price: ':'Price: ')+(row.offer_until?'*₹'+row.price_rupees.toLocaleString('en-IN')+'*':'₹'+row.price_rupees.toLocaleString('en-IN'))+' / video');
   if(!row.package_name)lines.push('Request: '+(kindLabel[row.request_kind]||'Enquiry'));
   const message=lines.join('\n');
   wa.href='https://wa.me/'+row.phone.slice(1)+'?text='+encodeURIComponent(message);
   contacts.append(wa);
  }
  item.append(head,contacts);
  if(details.children.length)item.append(details);
  if(row.offer_until){
   const offer=el('div');offer.className='booking-extra';
   offer.append(el('strong','Offer at time of request'),el('p',(row.offer_event?row.offer_event+' · ':'')+(Date.parse(row.offer_until)<=Date.now()?'Offer ended ':'Offer ends ')+dateText(row.offer_until)+' · 10% advance '+currency(row.advance_paise/100)+'. Confirmed price valid for one year from booking.'));
   item.append(offer);
  }
  if(row.notes){const note=el('div');note.className='booking-extra';note.append(el('strong','Client notes'),el('p',row.notes));item.append(note);}
  const received=el('small','Received '+dateText(row.created_at));received.className='booking-received';item.append(received);
  const actions=el('div');actions.className='booking-actions';
  for(const next of transitions[row.status]||[]){
   const b=el('button','Mark '+stateLabel[next].toLowerCase());b.type='button';b.dataset.action=next;
   b.onclick=async()=>{
    if(!active||busy)return;
    const token=epoch;
    busy=true;sync();status.textContent='Updating request…';
    try{
     const r=await api.rpc('set_booking_request_status',{p_id:row.id,p_expected:row.status,p_next:next});
     if(!active||token!==epoch)return;
     if(r.error)throw Error();
     if(r.data!==true){status.textContent='This request changed. Refresh to get the latest status.';return;}
     row.status=next;const newItem=draw(row);item.replaceWith(newItem);
     status.textContent='Marked '+stateLabel[next].toLowerCase()+'. No automatic message was sent.';
     newItem.tabIndex=-1;newItem.focus();
    }catch{if(active&&token===epoch)status.textContent='Could not update this request. Try again.';}
    finally{if(active&&token===epoch){busy=false;sync();}}
   };
   actions.append(b);
  }
  const remove=el('button','Delete request');remove.type='button';remove.dataset.action='delete';
  remove.setAttribute('aria-label','Delete request for '+row.name+' ('+(stateLabel[row.status]||'Unknown')+')');
  remove.onclick=async()=>{
   if(!active||busy)return;
   // The named client remains visible in the selected card, not in the native dialog.
   if(!doc.defaultView.confirm('Permanently delete this '+(stateLabel[row.status]||'booking')+' request? Its details will be removed. This cannot be undone.'))return;
   const token=epoch;
   busy=true;sync();status.textContent='Deleting request…';
   try{
    const r=await api.rpc('delete_booking_request',{p_id:row.id,p_expected:row.status});
    if(!active||token!==epoch)return;
    if(r.error)throw Error();
    if(r.data!==true){status.textContent='Request changed or was already removed. Refresh to check before deleting.';return;}
    const next=item.nextElementSibling||item.previousElementSibling;
    item.remove();
    status.textContent=list.children.length?'Request deleted. Showing '+list.children.length+' requests.':'Request deleted. No more requests on this page.'+(cursor?' Load older requests to continue.':'');
    if(next){next.tabIndex=-1;next.focus();}
    else status.focus();
   }catch{if(active&&token===epoch)status.textContent='Could not delete this request. Check your access and connection, then retry.';}
   finally{if(active&&token===epoch){busy=false;sync();}}
  };
  actions.append(remove);
  if(actions.children.length)item.append(actions);
  return item;
 }
 async function load(older){
  if(!active||busy||(older&&!cursor))return;
  const token=++epoch;busy=true;if(!older){cursor=null;list.replaceChildren();}sync();
  status.textContent='Loading booking requests…';
  try{
   const r=await api.rpc('list_booking_requests',older?{p_before:cursor.created_at,p_id:cursor.id}:{});
   if(!active||epoch!==token)return;
   if(r.error||!Array.isArray(r.data))throw Error();
   const entries=r.data.slice(0,25);
   list.append(...entries.map(draw));cursor=r.data.length>25?entries.at(-1):null;
   status.textContent=list.children.length?'Showing '+list.children.length+' requests.':'No booking requests yet.';
  }catch{if(active&&epoch===token)status.textContent='Could not load requests. Check your Studio access and try again.';}
  finally{if(active&&epoch===token){busy=false;sync();}}
 }
 refresh.onclick=()=>load(false);more.onclick=()=>load(true);
 return {
  open(){if(active)return;active=true;void load(false);},
  close(){active=false;epoch++;busy=false;cursor=null;list.replaceChildren();status.textContent='';sync();},
 };
}
