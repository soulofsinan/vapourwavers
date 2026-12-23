'use strict';
const $=s=>document.querySelector(s);
const api=window.studioClient(vapour.url,vapour.key);
const storage=api.storage.from('films');
const form=$('#upload'), access=$('#access'), fields=form.elements;
// A section is limited to 40 characters in Supabase, so this reserved choice cannot collide with a real section.
const NEW_SECTION='__vapourwavers_create_a_brand_new_section_option__';
let availableSections=[];
function updateSectionMode(focus=false){
 const isNew=fields.section.value===NEW_SECTION;
 $('#newSectionField').hidden=!isNew;
 fields.new_section.disabled=!isNew;
 fields.new_section.required=isNew;
 if(isNew&&focus)fields.new_section.focus();
}
fields.section.onchange=()=>updateSectionMode(true);
function selectedSection(){
 if(fields.section.value!==NEW_SECTION)return fields.section.value.trim();
 const value=fields.new_section.value.trim();
 return availableSections.find(section=>section.toLowerCase()===value.toLowerCase())||value;
}
function updateSectionChoices(rows,offers){
 const selected=fields.section.value;
 const existing=[...new Set(rows.map(r=>r.section).filter(Boolean))];
 // Keep exact saved spelling; suggestions do not add duplicate case variants.
 const suggestions=['Wedding','Haldi','Mehandi','Events','Birthday','Baby Shower',...offers.map(p=>p.name)];
 const seen=new Set(existing.map(section=>section.toLowerCase()));
 for(const suggestion of suggestions){if(typeof suggestion==='string'&&suggestion.trim()&&!seen.has(suggestion.toLowerCase())){existing.push(suggestion);seen.add(suggestion.toLowerCase())}}
 if(selected&&selected!==NEW_SECTION&&!existing.includes(selected))existing.push(selected);
 availableSections=existing.sort((a,b)=>a.localeCompare(b));
 options(fields.section,[['Select a section…',''],...availableSections.map(section=>[section,section]),['＋ New Section…',NEW_SECTION]]);
 updateSectionMode();
}
function setSection(value){
 if(value&&!availableSections.includes(value)){availableSections.push(value);fields.section.add(new Option(value,value),fields.section.options[fields.section.options.length-1]);}
 fields.section.value=value||'';
 updateSectionMode();
}
let editing=null,locked=false,timer;
function notify(message,error=false){
 const el=$('#notice');
 el.textContent=message;el.hidden=false;el.classList.toggle('error',error);
 clearTimeout(timer);
 timer=setTimeout(()=>el.hidden=true,error?10000:6000);
}
async function run(job){
 if(locked)return;
 locked=true;
 const buttons=[...document.querySelectorAll('button:not(:disabled)')];
 buttons.forEach(b=>b.disabled=true);
 try{await job()}catch(e){notify(e.message||'Request failed. Check the connection and try again.',true)}
 finally{locked=false;buttons.forEach(b=>b.disabled=false);updatePublish()}
}
async function checked(request){
 const {data,error}=await request;
 if(error)throw error;
 return data;
}
function credentials(){
 return {email:access.elements.email.value.trim(),password:access.elements.password.value};
}
$('#activate').onclick=()=>{
 if(!access.reportValidity())return;
 run(async()=>{
  const login=credentials();
  if(login.password.length<10)throw Error('Choose at least 10 characters for your new password.');
  await checked(api.auth.signUp(login));
  access.elements.password.value='';
  notify('Check your email. Confirm the account, then return to this page to sign in.');
 });
};
function showLogin(message,canRetry=false){
 $('#sessionCheck').hidden=true;
 $('#studio').hidden=true;$('#out').hidden=true;
 $('#login').hidden=false;
 $('#restoreRetry').hidden=!canRetry;
 if(message)notify(message,true);
}
async function showStudio(){
 // Authentication alone is not permission: verify the editor role on every restore.
 if(!await checked(api.rpc('is_editor'))){
  await checked(api.auth.signOut({scope:'local'}));
  const error=Error('This account does not have studio access.');
  error.code='studio_access_revoked';throw error;
 }
 await refresh();
 $('#sessionCheck').hidden=true;$('#login').hidden=true;
 $('#studio').hidden=false;$('#out').hidden=false;
 $('#notice').hidden=true;
}
access.onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  await checked(api.auth.signInWithPassword(credentials()));
  access.elements.password.value='';
  await showStudio();
 });
};
let restoring=false;
async function restoreSession(){
 if(restoring||locked)return;
 restoring=true;
 $('#login').hidden=true;$('#sessionCheck').hidden=false;
 try{
  const {session}=await checked(api.auth.getSession());
  if(!session){showLogin();return}
  await showStudio();
 }catch(error){
  // A temporary connection failure must not erase a saved session. The next
  // online visit can restore it after independently verifying editor access.
  showLogin(error.message||'Unable to restore sign-in. Please try again when online.',error.code!=='studio_access_revoked');
 }finally{restoring=false}
}
$('#restoreRetry').onclick=restoreSession;
window.addEventListener('online',()=>{if(!$('#restoreRetry').hidden)restoreSession()});
$('#out').onclick=()=>run(async()=>{
 await checked(api.auth.signOut({scope:'local'}));
 location.reload();
});
// A sign-out in another tab or a revoked/expired refresh token removes this
// browser's session. Never leave the private Studio visible without it.
api.auth.onAuthStateChange((event)=>{
 if(event==='SIGNED_OUT'&&!$('#studio').hidden)location.reload();
});
function preview(el,url){
 if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src);
 el.hidden=!url;
 if(url)el.src=url;else el.removeAttribute('src');
}
fields.cover.onchange=()=>preview($('.previews img'),fields.cover.files.length?URL.createObjectURL(fields.cover.files[0]):editing?storage.getPublicUrl(editing.cover).data.publicUrl:null);
const sizeText=$('#size'),meter=$('#processing progress');
const mb=bytes=>(bytes/1000000).toFixed(2)+' MB';
const target=()=>Number(fields.sizeMB.value)*1000000;
let pending=null,prepared=null;
const publicationBox=$('#publicationProgress'),publicationBar=$('#publicationBar');
let publishTotal=0,publishDone=0;
function beginPublication(total){
 publishTotal=total;publishDone=0;
 publicationBox.hidden=false;publicationBox.classList.remove('error','success');
 publicationBar.max=total;publicationBar.removeAttribute('value');
 publicationPhase('Preparing publication','');
 publicationBox.scrollIntoView({block:'nearest'});
}
function publicationPhase(status,detail){
 publicationBar.removeAttribute('value'); // SDK only confirms a whole file; do not invent byte percentages.
 $('#publicationStatus').textContent=status;
 $('#publicationDetail').textContent=publishDone+' of '+publishTotal+' steps confirmed.'+(detail?' '+detail:'');
}
function publicationStepDone(){publishDone++;publicationBar.value=publishDone}
function publicationFinished(ok,status,detail){
 publicationBox.hidden=false;publicationBox.classList.toggle('error',!ok);publicationBox.classList.toggle('success',ok);
 publicationBar.max=Math.max(1,publishTotal);publicationBar.value=publishDone;
 $('#publicationStatus').textContent=status;
 $('#publicationDetail').textContent=detail;
}

function updatePublish(){
 const source=fields.movie.files[0];
 $('#upload [type=submit]').disabled=locked||!!(source&&(prepared?.source!==source||prepared.limit!==target()));
}
function discardVideo(){
 pending?.abort();
 pending=null;prepared=null;
 preview($('video'),null);
 $('#processing').hidden=true;
 meter.hidden=$('#cancel').hidden=$('#retry').hidden=true;
 sizeText.classList.remove('error');
}
async function prepare(){
 discardVideo();
 const source=fields.movie.files[0],limit=target();
 updatePublish();
 if(!source){
  if(editing?.movie)preview($('video'),storage.getPublicUrl(editing.movie).data.publicUrl);
  return;
 }
 $('#processing').hidden=false;
 if(editing?.youtube&&fields.youtube.value==='https://youtu.be/'+editing.youtube)fields.youtube.value='';
 const job=new AbortController();
 pending=job;
 try{
  if(!source.size)throw Error('The video is empty.');
  let file=source;
  const convert=source.size>limit||source.type!=='video/mp4'||/\.mov$/i.test(source.name);
  if(convert){
   if(!window.compressReel)throw Error('Compression did not load. Refresh the page or use a YouTube link.');
   meter.value=0;meter.hidden=$('#cancel').hidden=false;
   sizeText.textContent=mb(source.size)+' · Preparing video…';
   file=await window.compressReel(source,{
    targetBytes:limit,signal:job.signal,
    onProgress(fraction,pass){
     if(pending!==job)return;
     meter.value=Math.max(0,Math.min(1,fraction));
     const label=pass>1?'Pass '+pass:'Compressing';
     const text=mb(source.size)+' · '+label+' '+Math.floor(meter.value*100)+'%';
     if(sizeText.textContent!==text)sizeText.textContent=text;
    }
   });
  }
  if(pending!==job)return;
  if(!file?.size||file.type!=='video/mp4'||file.size>limit)throw Error('The file could not fit this target. Choose a larger size or use a YouTube link.');
  preview($('video'),URL.createObjectURL(file));
  prepared={source,limit,file};
  sizeText.textContent=(convert?mb(source.size)+' → '+mb(file.size):mb(file.size)+' · Already within target')+' · Ready to preview';
 }catch(e){
  if(pending!==job)return;
  sizeText.classList.add('error');
  sizeText.textContent=e.message||'Compression failed. Try a larger target or use YouTube.';
  $('#retry').hidden=false;
 }finally{
  if(pending===job){
   pending=null;
   meter.hidden=$('#cancel').hidden=true;
   updatePublish();
  }
 }
}
fields.movie.onchange=fields.sizeMB.onchange=$('#retry').onclick=prepare;
$('#cancel').onclick=()=>{
 discardVideo();updatePublish();
 $('#processing').hidden=$('#retry').hidden=false;
 sizeText.textContent='Compression cancelled. Retry or remove this video.';
};
$('#clearVideo').onclick=()=>{fields.movie.value='';if(editing?.youtube&&!fields.youtube.value)fields.youtube.value='https://youtu.be/'+editing.youtube;prepare()};
function edit(row){
 form.reset();
 editing=row;fields.package_id.value=row.package_id??'';
 fields.title.value=row.title;setSection(row.section);fields.youtube.value=row.youtube?'https://youtu.be/'+row.youtube:'';
 preview($('.previews img'),storage.getPublicUrl(row.cover).data.publicUrl);
 preview($('video'),row.movie?storage.getPublicUrl(row.movie).data.publicUrl:null);
 $('form#upload h2').textContent='Edit reel';
 $('#upload [type=submit]').textContent='Save changes';
 form.scrollIntoView({block:'start'});fields.title.focus({preventScroll:true});
}
form.onreset=()=>{
 editing=null;
 preview($('.previews img'),null);discardVideo();
 queueMicrotask(()=>{updateSectionMode();updatePublish()});
 $('#upload h2').textContent='New reel';
 $('#upload [type=submit]').textContent='Publish reel ↗';
 publicationBox.hidden=true;
};
// A different device may have replaced the media since this form was opened.
function matching(request,row){
 let q=request.eq('id',row.id).eq('cover',row.cover).eq('title',row.title).eq('section',row.section);
 q=row.package_id==null?q.is('package_id',null):q.eq('package_id',row.package_id);
 return row.movie?q.eq('movie',row.movie):q.eq('youtube',row.youtube);
}
let packages=[],reels=[],selectedPackage=null,selectedPackageRow=null;
const labelPrice=n=>'₹'+Number(n).toLocaleString('en-IN');
const packageForm=$('#packageForm'),homeForm=$('#homeForm');
for(const btn of document.querySelectorAll('nav button')){
 btn.onclick=()=>{
  for(const view of document.querySelectorAll('.view'))view.hidden=view.id!==btn.dataset.view;
  for(const item of document.querySelectorAll('nav button'))item.setAttribute('aria-pressed',String(item===btn));
  window.scrollTo(0,0);
 };
}
function previewHome(){
 const f=homeForm.elements;
 $('#sample h2').textContent=f.headline.value;
 $('#sample p').textContent=f.intro.value;
 $('#sample b').textContent=f.cta.value+' →';
}
homeForm.oninput=previewHome;
homeForm.onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  const f=homeForm.elements;
  const lines=f.headline.value.split('\n').map(line=>line.trim());
  const intro=f.intro.value.trim(),cta=f.cta.value.trim();
  if(lines.length!==4||lines.some(l=>!l||l.length>18))throw Error('Enter four lines of 1–18 characters each.');
  if(!intro||!cta)throw Error('Enter an introduction and button label.');
  await checked(api.from('homepage').update({headline:lines.join('\n'),intro,cta}).eq('id',1).select().single());
  notify('Homepage saved.');
 });
};
function latestForPackage(p){
 return reels.filter(r=>r.package_id===p.id).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))[0];
}
function featuredForPackage(p){
 return reels.find(r=>r.id===p.reel_id)||latestForPackage(p);
}
function updateFeaturedPreview(){
 const p=packages.find(p=>p.id===selectedPackage);
 const f=packageForm.elements;
 const reel=f.featured.value?reels.find(r=>r.id===f.featured.value):p?latestForPackage(p):null;
 const block=$('#featuredPreview');
 block.hidden=!reel;
 if(reel){block.querySelector('img').src=storage.getPublicUrl(reel.cover).data.publicUrl;block.querySelector('span').textContent=(f.featured.value?'Selected: ':'Automatic: ')+reel.title;}
 else block.querySelector('img').removeAttribute('src');
}
packageForm.elements.featured.onchange=updateFeaturedPreview;
function choosePackage(p){
 if(!p)return;
 selectedPackage=p.id;selectedPackageRow=p;
 const f=packageForm.elements;
 f.packageName.value=p.name;
 f.price.value=p.price;
 f.featured.value=p.reel_id||'';
 updateFeaturedPreview();
 for(const item of document.querySelectorAll('#packageList article'))item.classList.toggle('active',item.dataset.id===String(p.id));
}
packageForm.onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  const f=packageForm.elements;
  const name=f.packageName.value.trim(),price=Number(f.price.value),reel_id=f.featured.value||null;
  if(!name||name.length>40)throw Error('Enter a package name of 1–40 characters.');
  if(!f.price.value.trim()||!Number.isInteger(price)||price<0||price>999999)throw Error('Enter a whole rupee price between 0 and 999999.');
  if(!selectedPackageRow)throw Error('Select a package first.');
  const prior=selectedPackageRow;
  let update=api.from('packages').update({name,price,reel_id}).eq('id',prior.id).eq('name',prior.name).eq('price',prior.price);
  update=prior.reel_id?update.eq('reel_id',prior.reel_id):update.is('reel_id',null);
  const result=await update.select().single();
  if(result.error){if(result.error.code==='PGRST116'){await refresh();choosePackage(packages.find(p=>p.id===selectedPackage));throw Error('This package was edited elsewhere. The latest version has loaded; please try again.');}throw result.error;}
  await refresh();
  choosePackage(packages.find(p=>p.id===selectedPackage));
  notify('Package saved.');
 });
};
function orderControls(type,rows,row,visible=rows){
 const bar=document.createElement('aside');
 const i=visible.indexOf(row);
 for(const step of [-1,1]){
  const other=visible[i+step];
  const button=document.createElement('button');
  button.textContent=step<0?'↑':'↓';
  button.setAttribute('aria-label','Move '+(row.title||row.name)+(step<0?' up':' down'));
  button.disabled=!other;
  button.onclick=()=>run(async()=>{
   if(!other)return;
   const ids=rows.map(r=>r.id);
   const from=rows.indexOf(row),to=rows.indexOf(other);
   ids.splice(from,1);ids.splice(to,0,row.id);
   await checked(api.rpc('order_'+type,{ids}));
   await refresh();
   notify('Order updated.');
  });
  bar.append(button);
 }
 return bar;
}
function drawPackages(){
 $('#packageList').replaceChildren();
 for(const p of packages){
  const article=document.createElement('article'),info=document.createElement('div');
  article.dataset.id=p.id;
  article.classList.toggle('active',p.id===selectedPackage);
  const title=document.createElement('b'),tag=document.createElement('small'),button=document.createElement('button');
  title.textContent=p.name;
  const reel=featuredForPackage(p);
  tag.textContent=labelPrice(p.price)+' · '+(reel?(p.reel_id?'Featured: ':'Automatic: ')+reel.title:'No video yet');
  const thumb=reel?new Image():document.createElement('span');
  if(reel){thumb.src=storage.getPublicUrl(reel.cover).data.publicUrl;thumb.alt='';thumb.loading='lazy';}else{thumb.className='reel-placeholder';thumb.textContent='◇';thumb.setAttribute('aria-hidden','true');}
  button.textContent='Edit';
  button.onclick=()=>{
   choosePackage(p);
   packageForm.scrollIntoView({block:'center'});
   packageForm.elements.packageName.focus({preventScroll:true});
  };
  info.append(tag,title,button);
  article.append(thumb,info,orderControls('packages',packages,p));$('#packageList').append(article);
 }
}
function options(select,list){
 const previous=select.value;
 select.replaceChildren(...list.map(([title,id])=>new Option(title,id)));
 if(list.some(([,id])=>String(id)===previous))select.value=previous;
}
async function refresh(){
 const initial=selectedPackage===null;
 const [rows,offers,home]=await Promise.all([
  checked(api.from('reels').select('*').order('sort_order').order('created_at',{ascending:false})),
  checked(api.from('packages').select('*').order('position').order('id')),
  initial?checked(api.from('homepage').select('*').eq('id',1).single()):null
 ]);
 const isPackageClean=selectedPackageRow&&packageForm.elements.packageName.value===selectedPackageRow.name&&Number(packageForm.elements.price.value)===selectedPackageRow.price&&(packageForm.elements.featured.value||null)===selectedPackageRow.reel_id;
 reels=rows;packages=offers;
 if(initial){
  for(const key of ['headline','intro','cta'])homeForm.elements[key].value=home[key];
  previewHome();
 }
 updateSectionChoices(rows,offers);
 options($('#filter'),[['All sections',''],...[...new Set(rows.map(r=>r.section))].sort().map(s=>[s,s])]);
 options($('#packageFilter'),[['All packages',''],['No package','none'],...packages.map(p=>[p.name,p.id])]);
 options(fields.package_id,[['No package',''],...packages.map(p=>[p.name,p.id])]);
 options(packageForm.elements.featured,[['Automatic',''],...rows.map(r=>[r.title+' · '+r.section,r.id])]);
 if(initial)choosePackage(packages[0]);
 else if(isPackageClean)choosePackage(packages.find(p=>p.id===selectedPackage));
 else updateFeaturedPreview();
 drawPackages();
 drawReels();
}
$('#search').oninput=$('#filter').onchange=$('#packageFilter').onchange=$('#reelSort').onchange=drawReels;
function drawReels(){
 const term=$('#search').value.toLowerCase().trim();
 const section=$('#filter').value;
 const category=$('#packageFilter').value,sort=$('#reelSort').value;
 const rows=reels.filter(r=>(!section||section===r.section)&&(!category||(category==='none'?r.package_id==null:String(r.package_id)===category))&&[r.title,r.section,packages.find(p=>p.id===r.package_id)?.name].join(' ').toLowerCase().includes(term));
 if(sort==='title')rows.sort((a,b)=>a.title.localeCompare(b.title));
 if(sort==='newest'||sort==='oldest')rows.sort((a,b)=>(Date.parse(b.created_at)-Date.parse(a.created_at))*(sort==='newest'?1:-1));
 const canOrder=sort==='manual'&&!term&&!section&&!category;
 $('#orderHelp').textContent=canOrder?'Use the arrows to change the public gallery order.':'To rearrange the public gallery, clear filters and select Gallery order.';
 $('#reelCount').textContent=rows.length===reels.length?reels.length+' reels':rows.length+' of '+reels.length;
 $('#empty').textContent=reels.length?'No matching reels.':'Your published work will appear here.';
 $('#library').replaceChildren();
 $('#empty').hidden=!!rows.length;
 for(const row of rows){
  const article=document.createElement('article'),img=new Image(),info=document.createElement('div');
  img.alt='';img.src=storage.getPublicUrl(row.cover).data.publicUrl;
  const name=document.createElement('b'),tag=document.createElement('small');
  name.textContent=row.title;tag.textContent=[row.section,packages.find(p=>p.id===row.package_id)?.name].filter(Boolean).join(' · ');
  const update=document.createElement('button'),remove=document.createElement('button');
  update.textContent='Edit';update.onclick=()=>{if(!locked)edit(row)};
  remove.className='remove';remove.textContent='Remove';
  remove.onclick=()=>run(async()=>{
   if(!confirm('Remove “'+row.title+'” from the site and delete its uploaded files?'))return;
   await checked(matching(api.from('reels').delete(),row).select().single());
   if(editing?.id===row.id)form.reset();
   await refresh();
   await cleanupUnused([row.movie,row.cover]);notify('Reel removed.');
  });
  info.append(tag,name,update,remove);article.append(img,info);if(canOrder)article.append(orderControls('reels',reels,row));$('#library').append(article);
 }
}
async function cleanup(paths){
 const files=paths.filter(Boolean);
 if(files.length){
  const {error}=await storage.remove(files);
  if(error)throw Error('Gallery updated. Check Supabase Storage for leftover files.');
 }
}
async function cleanupUnused(paths){
 const candidates=[...new Set(paths.filter(Boolean))];
 if(!candidates.length)return;
 const {data,error}=await api.from('reels').select('cover,movie');
 if(error)throw Error('Gallery updated. Check Supabase Storage for leftover files.');
 await cleanup(candidates.filter(path=>!data.some(r=>r.cover===path||r.movie===path)));
}
function youtubeID(value){
 if(!value)return null;
 const url=new URL(value);
 const host=url.hostname.replace(/^(www\.|m\.)/,'');
 const id=host==='youtu.be'?url.pathname.slice(1):host==='youtube.com'?(url.searchParams.get('v')||url.pathname.match(/^\/(shorts|embed|live)\/([^/]+)/)?.[2]):'';
 if(!/^[\w-]{11}$/.test(id||''))throw Error('Please use a valid YouTube video or Shorts link.');
 return id;
}
form.onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  const prior=editing;
  const title=fields.title.value.trim(),section=selectedSection();
  const source=fields.movie.files[0],image=fields.cover.files[0];
  if(source&&(prepared?.source!==source||prepared.limit!==target()))throw Error('Finish preparing the video or remove it first.');
  const file=source?prepared.file:null;
  const youtube=youtubeID(fields.youtube.value.trim());
  if(!title)throw Error('Enter a title.');
  if(!section||section.length>40)throw Error('Choose a section or enter a new section of up to 40 characters.');
  if(!image&&!prior)throw Error('Choose a thumbnail.');
  if(!file&&!youtube&&!prior?.movie)throw Error('Choose an MP4 or enter a YouTube link.');
  if(file&&youtube)throw Error('Use either an MP4 or a YouTube link.');
  if(file&&(!file.size||file.size>50000000||file.type!=='video/mp4'))throw Error('Choose an MP4 up to 50 MB.');
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[image?.type];
  if(image&&(!ext||!image.size||image.size>5000000))throw Error('Choose a JPG, PNG or WebP thumbnail up to 5 MB.');
  const added=[];
  async function upload(blob,suffix){
   const path=crypto.randomUUID()+'.'+suffix;
   await checked(storage.upload(path,blob,{contentType:blob.type,cacheControl:'31536000',upsert:false}));
   added.push(path);
   return path;
  }
  let row;
  beginPublication(1+Number(!!image)+Number(!!file));
  const editable=[...form.querySelectorAll('input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')];
  editable.forEach(el=>el.disabled=true);
  try{
   let cover=prior?.cover,movie=youtube?null:prior?.movie;
   if(image){
    publicationPhase('Uploading thumbnail…',mb(image.size)+' · Keep this tab open.');
    cover=await upload(image,ext);publicationStepDone();
   }
   if(file){
    publicationPhase('Uploading video…',mb(file.size)+' · Keep this tab open.');
    movie=await upload(file,'mp4');publicationStepDone();
   }
   publicationPhase(prior?'Saving reel changes…':'Publishing reel…','Waiting for the gallery database.');
   row={title,section,youtube,cover,movie,package_id:fields.package_id.value===''?null:Number(fields.package_id.value)};
   if(!prior)row.sort_order=Math.max(-1,...reels.map(r=>r.sort_order||0))+1;
   const db=api.from('reels');
   const result=await (prior?matching(db.update(row),prior):db.insert(row)).select().single();
   if(result.error)throw result.error;
   publicationStepDone();
  }catch(error){
   publicationFinished(false,'Publication not confirmed',publishDone+' of '+publishTotal+' steps confirmed. Check your connection and Gallery before retrying.');
   // Only remove files confirmed to be unreferenced after a failed request.
   const {data}=await api.from('reels').select('cover,movie');
   if(data)await cleanup(added.filter(path=>!data.some(r=>r.cover===path||r.movie===path)));
   throw error;
  }finally{editable.forEach(el=>el.disabled=false);updateSectionMode()}
  form.reset();
  publicationFinished(true,prior?'Reel updated':'Reel published',publishTotal+' of '+publishTotal+' steps confirmed. Your changes are saved.');
  await refresh();
  if(prior)await cleanupUnused([prior.movie,prior.cover].filter(p=>p!==row.movie&&p!==row.cover));
  notify(prior?'Reel updated in Gallery.':'Published. Your reel is now in Gallery.');
 });
};

// Restore only after all Studio functions and controls are initialized.
restoreSession();
