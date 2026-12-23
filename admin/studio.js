'use strict';
const $=s=>document.querySelector(s);
const api=window.studioClient(vapour.url,vapour.key);
const storage=api.storage.from('films');
const form=$('#upload'), access=$('#access'), fields=form.elements;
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
 const buttons=[...document.querySelectorAll('button')];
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
access.onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  await checked(api.auth.signInWithPassword(credentials()));
  access.elements.password.value='';
  if(!await checked(api.rpc('is_editor'))){
   await api.auth.signOut({scope:'local'});
   throw Error('This account does not have studio access.');
  }
  await refresh();
  $('#login').hidden=true;
  $('#studio').hidden=false;$('#out').hidden=false;
  $('#notice').hidden=true;
 });
};
$('#out').onclick=async()=>{
 await api.auth.signOut({scope:'local'}).catch(()=>{});
 location.reload();
};
function preview(el,url){
 if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src);
 el.hidden=!url;
 if(url)el.src=url;else el.removeAttribute('src');
}
fields.cover.onchange=()=>preview($('.previews img'),fields.cover.files.length?URL.createObjectURL(fields.cover.files[0]):null);
const sizeText=$('#size'),meter=$('#processing progress');
const mb=bytes=>(bytes/1000000).toFixed(2)+' MB';
const target=()=>Number(fields.sizeMB.value)*1000000;
let pending=null,prepared=null;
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
$('#clearVideo').onclick=()=>{fields.movie.value='';prepare()};
function edit(row){
 form.reset();
 editing=row;
 fields.title.value=row.title;fields.section.value=row.section;fields.youtube.value=row.youtube||'';
 preview($('.previews img'),storage.getPublicUrl(row.cover).data.publicUrl);
 preview($('video'),row.movie?storage.getPublicUrl(row.movie).data.publicUrl:null);
 $('form#upload h2').textContent='Edit reel';
 $('#upload [type=submit]').textContent='Save changes';
 fields.title.focus();
}
form.onreset=()=>{
 editing=null;
 preview($('.previews img'),null);discardVideo();
 queueMicrotask(updatePublish);
 $('#upload h2').textContent='New reel';
 $('#upload [type=submit]').textContent='Publish reel ↗';
};
// A different device may have replaced the media since this form was opened.
function matching(request,row){
 let q=request.eq('id',row.id).eq('cover',row.cover).eq('title',row.title).eq('section',row.section);
 return row.movie?q.eq('movie',row.movie):q.eq('youtube',row.youtube);
}
async function refresh(){
 const rows=await checked(api.from('reels').select('*').order('created_at',{ascending:false}));
 const sections=new Set(['Wedding','Haldi','Mehandi','Events','Birthday','Baby Shower',...rows.map(r=>r.section)]);
 $('#sections').replaceChildren(...[...sections].map(section=>new Option(section,section)));
 $('#library').replaceChildren();
 $('#empty').hidden=!!rows.length;
 for(const row of rows){
  const article=document.createElement('article'),img=new Image(),info=document.createElement('div');
  img.alt='';img.src=storage.getPublicUrl(row.cover).data.publicUrl;
  const name=document.createElement('b'),tag=document.createElement('small');
  name.textContent=row.title;tag.textContent=row.section;
  const update=document.createElement('button'),remove=document.createElement('button');
  update.textContent='Edit';update.onclick=()=>{if(!locked)edit(row)};
  remove.textContent='Remove';
  remove.onclick=()=>run(async()=>{
   if(!confirm('Remove “'+row.title+'” from the site and delete its uploaded files?'))return;
   await checked(matching(api.from('reels').delete(),row).select().single());
   if(editing?.id===row.id)form.reset();
   await refresh();
   await cleanup([row.movie,row.cover]);notify('Reel removed.');
  });
  info.append(tag,name,update,remove);article.append(img,info);$('#library').append(article);
 }
}
async function cleanup(paths){
 const files=paths.filter(Boolean);
 if(files.length){
  const {error}=await storage.remove(files);
  if(error)throw Error('Gallery updated. Check Supabase Storage for leftover files.');
 }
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
  const title=fields.title.value.trim(),section=fields.section.value.trim();
  const source=fields.movie.files[0],image=fields.cover.files[0];
  if(source&&(prepared?.source!==source||prepared.limit!==target()))throw Error('Finish preparing the video or remove it first.');
  const file=source?prepared.file:null;
  const youtube=youtubeID(fields.youtube.value.trim());
  if(!title||!section)throw Error('Enter a title and section.');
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
  form.inert=true;
  try{
   notify('Uploading files… Keep this tab open.');
   const cover=image?await upload(image,ext):prior.cover;
   const movie=youtube?null:file?await upload(file,'mp4'):prior.movie;
   row={title,section,youtube,cover,movie};
   const db=api.from('reels');
   const result=await (prior?matching(db.update(row),prior):db.insert(row)).select().single();
   if(result.error)throw result.error;
  }catch(error){
   // Only remove files confirmed to be unreferenced after a failed request.
   const {data}=await api.from('reels').select('cover,movie');
   if(data)await cleanup(added.filter(path=>!data.some(r=>r.cover===path||r.movie===path)));
   throw error;
  }finally{form.inert=false}
  form.reset();
  await refresh();
  if(prior)await cleanup([prior.movie,prior.cover].filter(p=>p!==row.movie&&p!==row.cover));
  notify('Published. Your reel is now in Our Work.');
 });
};
