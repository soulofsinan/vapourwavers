window.vapour={url:'https://hcxxcqytnkdvdztnonjw.supabase.co',key:'sb_publishable_4q2xwGO4aDCN3xZXa9Ru5A_tdsmHLn6'};
// Public, owner-controlled Worker endpoint. No R2 or service credentials.
window.VW_R2_ENDPOINT = 'https://vapourwavers-media.m-sinu2005-3.workers.dev';
// Public share aliases. All site navigation stays on GitHub Pages.
const shareOrigin='https://vapourwavers.pages.dev';
function reelShareURL(id){
 const value=String(id);
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value))return new URL('reels.html?reel='+encodeURIComponent(value),location.href).href;
 const bytes=String.fromCharCode(...value.replace(/-/g,'').match(/../g).map(h=>parseInt(h,16)));
 return shareOrigin+'/r/'+btoa(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
const movieProvider=row=>row?.movie_provider==='r2'?'r2':'supabase';
function r2MediaURL(path){
 const endpoint=window.VW_R2_ENDPOINT;
 if(typeof endpoint!=='string'||!endpoint||!path)return null;
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Invalid R2 endpoint');
 return url.href.replace(/\/+$/,'')+'/media/'+encodeURIComponent(path);
}
const movieURL=row=>!row?.movie?null:movieProvider(row)==='r2'?r2MediaURL(row.movie):vapour.url+'/storage/v1/object/public/films/'+encodeURIComponent(row.movie);
// A mirror marker must equal the current cover filename: an older Studio
// can change cover without knowing this column, which safely reverts to the
// Supabase image rather than pointing at a missing R2 object.
const COVER_IMAGE_KEY=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpg|jpeg|png|webp)$/;
const coverMirrored=row=>typeof row?.cover==='string'&&row.cover===row.cover_r2_path&&COVER_IMAGE_KEY.test(row.cover);
const coverURL=row=>!row?.cover?null:(coverMirrored(row)?r2MediaURL(row.cover):null)||vapour.url+'/storage/v1/object/public/films/'+encodeURIComponent(row.cover);

const money=n=>'₹'+Number(n).toLocaleString('en-IN');
// Package rates apply to one video, not an entire multi-video booking.
const videoPrice=n=>money(n)+' / video';
function fillVideoPrice(element,amount,arrow=false){
 element.replaceChildren();
 if(amount===null||amount===undefined)return;
 const unit=document.createElement('em');unit.className='price-unit';unit.textContent=' / video';
 element.append(document.createTextNode(money(amount)),unit);
 if(arrow)element.append(document.createTextNode(' ↗'));
}
// Choose a fresh random rank for each item once per page visit. Retain ranks
// through background data refreshes so the viewer does not jump or reshuffle.
function createPageShuffle(key,random=Math.random){
 const ranks=new Map();
 return rows=>{
  for(const row of rows){const id=key(row);if(!ranks.has(id))ranks.set(id,random())}
  return [...rows].sort((a,b)=>ranks.get(key(a))-ranks.get(key(b)));
 };
}
// Reel prices are derived exclusively from their currently active package.
const validPrice=value=>Number.isInteger(value)&&value>=0;
const reelAmount=(_reel,pkg)=>packageIsActive(pkg)&&validPrice(pkg.price)?pkg.price:null;
const chatURL=(lines=[])=>'https://wa.me/'+(window.siteCopy?.phoneDigits()||'919746968953')+'?text='+encodeURIComponent(['*WEBSITE ENQUIRY*',...(Array.isArray(lines)?lines:[])].join('\n'));
const enquiryValue=value=>String(value??'').replace(/[\r\n\t]+/g,' ').trim();
function packageEnquiry(pkg,items=[],now=Date.now()){
 const current=publicPackages(pkg?[pkg]:[],now)[0];
 if(!current)return chatURL(pkg?.name?['Package: '+enquiryValue(pkg.name)]:[]);
 const lines=['Package: '+enquiryValue(current.name)];
 if(isSpecial(current,now)){
  lines.push('Offer: '+(enquiryValue(current.special_event)||'Special offer'));
  const original=specialOriginalPrice(current,items,now);
  if(original!==null)lines.push('Original Price: ~'+money(original)+'~ / video');
  if(validPrice(current.price))lines.push('Offer Price: *'+money(current.price)+'* / video');
 }else if(validPrice(current.price))lines.push('Price: '+videoPrice(current.price));
 return chatURL(lines);
}
const reelEnquiry=(reel,pkg,items=[])=>pkg?packageEnquiry(pkg,items):chatURL(reel?.title?['Reel: '+enquiryValue(reel.title)]:[]);
function bindEnquiry(link,build){
 const refresh=()=>{link.href=build();};
 refresh();
 // Re-evaluate the deadline when the user actually opens the link, even if
 // a mobile browser delayed the scheduled offer countdown in the background.
 link.onpointerdown=refresh;link.onclick=refresh;link.onfocus=refresh;
}
window.stageItems=[];
async function readTable(name,order,columns='*',signal){
 const {url,key}=window.vapour;
 const res=await fetch(url+'/rest/v1/'+name+'?select='+encodeURIComponent(columns)+'&order='+encodeURIComponent(order),{headers:{apikey:key},cache:'no-store',signal});
 if(!res.ok)throw Error('Cannot load '+name);
 return res.json();
}
// The public API exposes only labels linked to already-public packages.
window.loadServiceTypes=async()=>{
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3500);
 try{const result=await readTable('service_types','name.asc,id.asc','id,name',controller.signal);
 return Array.isArray(result)?result.filter(t=>typeof t?.id==='string'&&typeof t?.name==='string'&&t.name.trim()&&Array.from(t.name).length<=60).map(t=>({id:t.id,name:t.name})): [];}finally{clearTimeout(timeout)}
};
const packageServiceType=(pkg,types)=>pkg?.service_type_id?(types||[]).find(t=>t.id===pkg.service_type_id)?.name||'':'';
window.loadReels=async()=>{
 return (await readTable('reels','sort_order.asc,created_at.desc,id.asc')).map(({amount:legacyAmount,...r})=>({...r,cover:coverURL(r),movie:movieURL(r)}));
};

// Seasonal packages expire at the server-provided deadline. The public RLS
// also hides them server-side; this client check keeps an already-open tab
// from displaying an expired offer while network requests are delayed.
// Expose one package ID throughout a sale, then automatically restore regular price.
function publicPackages(rows,now=Date.now()){
 return rows.filter(p=>p.active!==false&&p.special_merged_into==null).map(p=>{
  if(p.special_price==null)return p;
  const regular=p.regular_price??p.price;
  const live=Number.isFinite(Date.parse(p.special_until))&&Date.parse(p.special_until)>now;
  return {...p,regular_price:regular,price:live?p.special_price:regular,
   special_original_price:live?regular:null,special_until:live?p.special_until:null,special_event:live?p.special_event:null};
 }).filter(p=>packageIsActive(p,now));
}
const specialDeadline=p=>p?.special_until==null?null:Date.parse(p.special_until);
const packageIsActive=(p,now=Date.now())=>{
 const deadline=specialDeadline(p);
 return !!p&&p.active!==false&&(deadline===null||(Number.isFinite(deadline)&&deadline>now));
};
const isSpecial=(p,now=Date.now())=>specialDeadline(p)!==null&&packageIsActive(p,now);
const specialAdvance=(p,now=Date.now())=>isSpecial(p,now)&&validPrice(p.price)?p.price/10:null;
const advanceMoney=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
const offerCopy=(key,fallback)=>window.siteCopy?.get(key,fallback)||fallback;
const specialAdvanceText=(p,now=Date.now())=>specialAdvance(p,now)===null?'':offerCopy('special_advance_label','10% advance')+' · '+advanceMoney(specialAdvance(p,now));
const specialValidityText=()=>offerCopy('special_validity','Pay the 10% advance before the offer ends. Your confirmed offer price is valid for 1 year from booking.');
const specialPriceLabel=()=>offerCopy('special_price_label','Special price');
const specialBase=(offer,items,now=Date.now())=>isSpecial(offer,now)&&offer.special_base_id!=null?
 items.find(p=>p.id===offer.special_base_id&&packageIsActive(p,now)&&specialDeadline(p)===null)||null:null;
const specialOriginalPrice=(offer,items,now=Date.now())=>{
 if(!isSpecial(offer,now)||!validPrice(offer.price))return null;
 const base=specialBase(offer,items,now);
 const original=offer.special_base_id!=null?base?.price:offer.special_original_price;
 return validPrice(original)&&original>offer.price?original:null;
};
const packageForReel=(reel,items,now=Date.now())=>{
 const direct=items.find(p=>p.id===reel.package_id&&packageIsActive(p,now));
 if(isSpecial(direct,now))return direct;
 return items.find(p=>p.reel_id===reel.id&&isSpecial(p,now))||
 items.find(p=>{const base=specialBase(p,items,now);return base&&(base.id===reel.package_id||base.reel_id===reel.id)})||direct||
 items.find(p=>p.reel_id===reel.id&&packageIsActive(p,now)&&specialDeadline(p)===null)||null;
};
function specialRemaining(p,now=Date.now()){
 if(!isSpecial(p,now))return '';
 const ms=specialDeadline(p)-now,minutes=Math.floor(ms/60000),hours=Math.floor(minutes/60),days=Math.floor(hours/24);
 const copy=(key,fallback)=>window.siteCopy?.get(key,fallback)||fallback;
 if(days>0)return days+' '+copy(days===1?'special_day':'special_days',days===1?'day':'days')+(hours%24?' '+hours%24+' '+copy('special_hours','h'):'');
 if(hours>0)return hours+' '+copy('special_hours','h');
 if(minutes>0)return minutes+' '+copy('special_minutes','min');
 return copy('special_less_minute','Less than 1 min');
}
const specialEvent=p=>typeof p?.special_event==='string'?Array.from(p.special_event.trim()).slice(0,80).join(''):'';
const specialLabel=p=>isSpecial(p)?specialEvent(p)||(window.siteCopy?.get('special_badge','Special')||'Special'):'';
const specialText=p=>isSpecial(p)?specialLabel(p)+' · '+specialRemaining(p):'';
const specialSignature=items=>JSON.stringify(items.filter(p=>isSpecial(p)).map(p=>[p.id,specialRemaining(p)]));
// Countdown resolution is hours (minutes during the final hour), with an
// exact expiry wake plus a one-minute heartbeat for device clock changes.
function specialRefreshDelay(items,now=Date.now()){
 let next=Infinity;
 for(const p of items){
  const deadline=specialDeadline(p);if(deadline===null||!Number.isFinite(deadline))continue;
  const left=deadline-now;if(left<=0)return 0;
  const unit=left>=3600000?3600000:60000;
  next=Math.min(next,left, left>=60000?left%unit+25:left,60000);
 }
 return Number.isFinite(next)?Math.max(0,Math.ceil(next)):null;
}
function fillSpecialBadge(element,p){
 if(!element)return;
 const remaining=specialRemaining(p),label=element.querySelector('.special-time'),badge=element.firstElementChild;
 if(badge){if(remaining&&specialEvent(p))window.siteCopy.clear(badge,specialEvent(p));else window.siteCopy.bind(badge,'special_badge','Special')}
 element.hidden=!remaining;
 if(label){
  label.textContent=remaining?remaining+' '+(window.siteCopy?.get('special_remaining','left')||'left'):'';
  if(label instanceof HTMLTimeElement){if(remaining)label.dateTime=p.special_until;else label.removeAttribute('datetime')}
 }
}
function specialBadge(p,className='special-chip'){
 const chip=document.createElement('span'),label=document.createElement('em'),time=document.createElement('time');
 chip.className=className;window.siteCopy.bind(label,'special_badge','Special');
 time.className='special-time';chip.append(label,time);fillSpecialBadge(chip,p);return chip;
}

function fillOriginalPrice(element,offer,items){
 if(!element)return;
 const amount=specialOriginalPrice(offer,items);element.hidden=amount===null;element.textContent=amount===null?'':money(amount);
 delete element.dataset.copyAria;
 if(amount!==null)element.setAttribute('aria-label',(window.siteCopy?.get('special_original_price','Original price')||'Original price')+' '+videoPrice(amount));else element.removeAttribute('aria-label');
}
function originalPriceBadge(offer,items,className='original-price'){
 const element=document.createElement('del');element.className=className;
 window.siteCopy.attr(element,'aria-label','special_original_price','Original price');fillOriginalPrice(element,offer,items);
 return element;
}

// Place names are canonical case-insensitive labels, not synthetic destinations.
const cleanPlace=value=>typeof value==='string'?value.trim():'';
const placeKey=value=>cleanPlace(value).toLowerCase();
function knownPlaces(rows=[],reels=[]){
 const byKey=new Map();
 for(const row of rows){const name=cleanPlace(row?.name),key=placeKey(name);if(key&&!byKey.has(key))byKey.set(key,{id:row.id??null,name,key})}
 // Use actual published locations as a fallback when the place directory is
 // catching up or temporarily unavailable; never add imaginary destinations.
 for(const reel of reels){const name=cleanPlace(reel?.place),key=placeKey(name);if(key&&!byKey.has(key))byKey.set(key,{id:null,name,key})}
 return [...byKey.values()].sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'}));
}
