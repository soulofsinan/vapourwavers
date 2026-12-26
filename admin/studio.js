'use strict';
const $=s=>document.querySelector(s);
const api=window.studioClient(vapour.url,vapour.key);
void import('./analytics-dashboard.js?v=44').then(m=>m.mountAnalyticsDashboard($('#analytics'),api)).catch(()=>{$('#analyticsStatus').textContent='Analytics couldn’t start. Reload Studio to try again.'});
let bookingModule;
function showBookingInbox(){
 bookingModule??=import('./booking-inbox.js?v=79').then(m=>{
  return window.vwBookingInbox=m.mountBookingInbox($('#bookings'),api);
 }).catch(()=>{bookingModule=null;$('#bookings [role=status]').textContent='Could not open Booking Requests. Reload Studio to try again.';});
 bookingModule.then(inbox=>{if(inbox&&currentView==='bookings'&&!$('#studio').hidden)inbox.open();});
}
window.vwShowBookingInbox=showBookingInbox;
void import('./bulk-sender.js?v=58').then(m=>{window.vwBulkSender=m.mountBulk($('#bulkSender'));window.addEventListener('pagehide',()=>window.vwBulkSender?.reset());}).catch(()=>{$('#bulkStatus').textContent='Bulk Sender could not start. Reload Studio.'});
const storage=api.storage.from('films');
const studioCoverURL=row=>!row?.cover?null:(coverMirrored(row)?r2MediaURL(row.cover):null)||storage.getPublicUrl(row.cover).data.publicUrl;
const form=$('#upload'), access=$('#access'), fields=form.elements;
const NEW_PLACE='__vapourwavers_create_new_place_in_catalog__'+String('x').repeat(121);
// Keep the existing database section for compatibility, derived automatically from the selected package.
function selectedSection(prior,packageId){
 const selected=packages.find(p=>p.id===packageId);
 return (selected?.name||prior?.section||'General').trim().slice(0,40);
}
let editing=null,locked=false,timer,wizardStep=1,videoDrop=null;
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
 try{await job()}catch(e){
  const message=e.message||'Request failed. Check the connection and try again.';
  if(engagementDialog.open)$('#commentStatus').textContent=message;else notify(message,true);
 }
 finally{locked=false;buttons.forEach(b=>b.disabled=false);updatePublish();if(copyReady)copyChanged();if(engagementDialog.open)syncEngagementButtons()}
}
async function checked(request){
 const {data,error}=await request;
 if(error)throw error;
 return data;
}
function credentials(){
 return {email:access.elements.email.value.trim(),password:access.elements.password.value};
}
// The fixed Studio recovery URL accepts only verified email recovery tokens.
const recoveryKey='vw-studio-password-recovery';
let recoveryUser=null;
const recoveryUrl=()=>new URL('./?recovery=1',location.href).href;
const recoveryLink=new URLSearchParams(location.search).get('recovery')==='1';
const recoveryFragment=recoveryLink?new URLSearchParams(location.hash.slice(1)):null;
if(recoveryLink)history.replaceState(null,'',location.pathname);
function passwordValue(form){
 const password=form.elements.password.value;
 if(password.length<10||password.length>128)throw Error('Choose a password with 10–128 characters.');
 if(password!==form.elements.confirm.value)throw Error('Passwords do not match.');
 return password;
}
function passwordStatus(id,message,error=false){
 const node=$(id);node.textContent=message;node.classList.toggle('error',error);
}
$('#forgotPassword').onclick=()=>{
 const email=access.elements.email;
 if(!email.reportValidity())return;
 run(async()=>{
  try{
   await checked(api.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:recoveryUrl()}));
   notify('If this email is registered, a password reset link will arrive in your inbox.');
  }catch{notify('Unable to request a reset right now. Please wait and try again.',true)}
 });
};
async function verifiedEditor(){
 const {user}=await checked(api.auth.getUser());
 if(!user?.id||!user.email||!user.email_confirmed_at||!await checked(api.rpc('is_editor')))throw Error('This verified account does not have Studio access.');
 return user;
}
async function showRecovery(){
 const user=await verifiedEditor();
 recoveryUser=user.id;
 sessionStorage.setItem(recoveryKey,user.id);
 $('#sessionCheck').hidden=true;$('#login').hidden=true;$('#studio').hidden=true;$('#out').hidden=true;$('#accountToggle').disabled=true;
 $('#recoverPassword').hidden=false;
}
async function restoreRecovery(){
 const previous=sessionStorage.getItem(recoveryKey);
 if(!recoveryLink&&!previous)return false;
 try{
  if(recoveryLink){
   if(recoveryFragment.get('type')!=='recovery'||!recoveryFragment.get('access_token')||!recoveryFragment.get('refresh_token'))throw Error('This password reset link is invalid or expired.');
   const {user}=await checked(api.auth.setSession({access_token:recoveryFragment.get('access_token'),refresh_token:recoveryFragment.get('refresh_token')}));
   if(!user?.id)throw Error('This password reset link is invalid or expired.');
   sessionStorage.setItem(recoveryKey,user.id);
  }
  const expected=sessionStorage.getItem(recoveryKey),user=await verifiedEditor();
  if(expected!==user.id)throw Error('The reset session no longer matches your account.');
  await showRecovery();
 }catch{
  sessionStorage.removeItem(recoveryKey);
  if((recoveryLink&&recoveryFragment.get('type')==='recovery')||previous){
   try{await api.auth.signOut({scope:'local'})}catch{}
  }
  showLogin('This password reset link is unavailable. Request a new link and try again.');
 }
 return true;
}
$('#recoveryForm').onsubmit=e=>{
 e.preventDefault();const form=e.currentTarget;
 run(async()=>{
  try{
   const password=passwordValue(form);
   const user=await verifiedEditor();
   if(!recoveryUser||user.id!==recoveryUser)throw Error('Reset session expired. Request a new link.');
   await checked(api.auth.updateUser({password}));
   form.reset();
   // Password recovery should revoke every refresh session. If global logout
   // fails, try local logout and distinguish the result from a failed reset.
   let allSignedOut=true;
   try{await checked(api.auth.signOut({scope:'global'}))}
   catch{
    allSignedOut=false;
    try{await checked(api.auth.signOut({scope:'local'}))}
    catch{passwordStatus('#recoveryStatus','Password updated, but sign-out failed. Choose Cancel and sign out to finish before signing in again.',true);return}
   }
   recoveryUser=null;sessionStorage.removeItem(recoveryKey);$('#recoverPassword').hidden=true;
   showLogin();notify(allSignedOut?'Password updated. Sign in with your new password.':'Password updated and signed out on this device. Other sessions could not be revoked.');
  }catch(error){passwordStatus('#recoveryStatus',error.message||'Password could not be updated.',true)}
 });
};
$('#cancelRecovery').onclick=()=>run(async()=>{
 await checked(api.auth.signOut({scope:'local'}));
 recoveryUser=null;sessionStorage.removeItem(recoveryKey);$('#recoveryForm').reset();$('#recoverPassword').hidden=true;showLogin();
});
$('#changePasswordForm').onsubmit=e=>{
 e.preventDefault();const form=e.currentTarget;
 run(async()=>{
  try{
   const password=passwordValue(form),user=await verifiedEditor();
   const current=form.elements.current.value;
   if(password===current)throw Error('Choose a different password.');
   const signed=await checked(api.auth.signInWithPassword({email:user.email,password:current}));
   if(signed.user?.id!==user.id||!await checked(api.rpc('is_editor')))throw Error('Could not verify your current account.');
   await checked(api.auth.updateUser({password}));
   form.reset();passwordStatus('#changePasswordStatus','Password changed successfully.');
  }catch(error){passwordStatus('#changePasswordStatus',error.message||'Password could not be changed.',true)}
 });
};
function showLogin(message,canRetry=false){
 window.vwBookingInbox?.close();window.vwBulkSender?.reset();
 $('#sessionCheck').hidden=true;
 $('#studio').hidden=true;$('#out').hidden=true;$('#accountToggle').disabled=true;
 $('#login').hidden=false;$('#recoverPassword').hidden=true;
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
 void refreshStorage();
 $('#sessionCheck').hidden=true;$('#login').hidden=true;
 $('#studio').hidden=false;$('#out').hidden=false;$('#accountToggle').disabled=false;
 $('#notice').hidden=true;
 if(currentView==='bookings')showView('reels');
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
  if(recoveryUser||sessionStorage.getItem(recoveryKey))return;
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
// Current files are measured in decimal bytes, separate from the organization's averaged billing usage.
const FREE_STORAGE_REFERENCE=1000000000;
let storageRequest=0;
function storageAmount(bytes){
 if(bytes===0)return '0 MB';
 if(bytes<1000000)return (bytes/1000).toLocaleString(undefined,{maximumFractionDigits:1})+' KB';
 if(bytes>=1000000000)return (bytes/1000000000).toLocaleString(undefined,{maximumFractionDigits:3})+' GB';
 return (bytes/1000000).toLocaleString(undefined,{maximumFractionDigits:2})+' MB';
}
async function refreshStorage(){
 const request=++storageRequest,status=$('#storageStatus'),button=$('#refreshStorage');
 button.disabled=true;status.classList.remove('error');status.textContent='Checking current media storage…';
 try{
  const data=await checked(api.rpc('media_storage_usage'));
  if(request!==storageRequest)return;
  const bytes=Number(data?.bytes_used),count=Number(data?.object_count),unknown=Number(data?.unknown_count);
  if(!Number.isSafeInteger(bytes)||bytes<0||!Number.isSafeInteger(count)||count<0||unknown!==0)throw Error('Incomplete storage measurement');
  const remaining=Math.max(0,FREE_STORAGE_REFERENCE-bytes),percent=100*bytes/FREE_STORAGE_REFERENCE;
  $('#storageUsed').textContent=storageAmount(bytes);
  $('#storageRemaining').textContent=storageAmount(remaining);
  const bar=$('#storageBar');bar.value=Math.min(100,percent);bar.classList.toggle('near-limit',percent>=90);
  $('#storageSummary').textContent=count+' '+(count===1?'file':'files')+' · '+percent.toLocaleString(undefined,{maximumFractionDigits:2})+'% of 1 GB reference'+(bytes>=FREE_STORAGE_REFERENCE?' · At or above reference limit':'');
  $('#storageValues').hidden=false;
  status.textContent='Updated '+new Date().toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
 }catch(error){
  if(request!==storageRequest)return;
  $('#storageValues').hidden=true;
  status.classList.add('error');status.textContent='Storage usage unavailable. Try Refresh.';
 }finally{if(request===storageRequest)button.disabled=false}
}
$('#refreshStorage').onclick=refreshStorage;

// R2 is deliberately disconnected until its owner deploys an authenticated
// Worker. This read-only request never changes the current upload provider.
const PLANNED_R2_LIMIT=8000000000;
let r2Request=0,r2Controller=null;
function r2UsageURL(){
 const configured=window.VW_R2_ENDPOINT;
 if(configured==null||configured==='')return null;
 if(typeof configured!=='string')throw Error('Invalid R2 configuration');
 const base=new URL(configured);
 if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw Error('Invalid R2 configuration');
 base.pathname=base.pathname.replace(/\/+$/,'')+'/usage';
 return base.href;
}
async function refreshR2Storage(){
 const request=++r2Request,status=$('#r2StorageStatus'),button=$('#refreshR2Storage');
 r2Controller?.abort();r2Controller=null;
 $('#r2StorageValues').hidden=true;$('#r2AppLimit').textContent=storageAmount(PLANNED_R2_LIMIT)+' (planned)';
 status.classList.remove('error');
 button.disabled=true;
 let expiry;
 try{
  const url=r2UsageURL();
  if(!url){status.textContent='Not connected. R2 usage is not available.';return}
  status.textContent='Checking current R2 storage…';
  const controller=new AbortController();r2Controller=controller;
  expiry=setTimeout(()=>controller.abort(),12000);
  const {session}=await checked(api.auth.getSession());
  if(request!==r2Request)return;
  const token=session?.access_token;
  if(typeof token!=='string'||!token.trim())throw Error('R2 usage authorization unavailable');
  const response=await fetch(url,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
  if(!response.ok)throw Error('R2 usage request failed');
  const result=await response.json();
  if(request!==r2Request)return;
  const used=result?.usedBytes,limit=result?.limitBytes;
  if(!Number.isSafeInteger(used)||used<0||!Number.isSafeInteger(limit)||limit<=0)throw Error('Invalid R2 usage measurement');
  const remaining=Math.max(0,limit-used),percent=100*used/limit;
  $('#r2AppLimit').textContent=storageAmount(limit);
  $('#r2StorageUsed').textContent=storageAmount(used);
  $('#r2StorageRemaining').textContent=storageAmount(remaining);
  const bar=$('#r2StorageBar');bar.value=Math.min(100,percent);bar.classList.toggle('near-limit',percent>=90);
  $('#r2StorageSummary').textContent=percent.toLocaleString(undefined,{maximumFractionDigits:2})+'% of application limit'+(used>=limit?' · At or above application limit':'')+(limit>PLANNED_R2_LIMIT?' · Limit exceeds planned 8 GB ceiling':'');
  $('#r2StorageValues').hidden=false;
  status.textContent='Updated '+new Date().toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
 }catch(error){
  if(request!==r2Request)return;
  status.classList.add('error');status.textContent='R2 usage unavailable. Try Refresh.';
 }finally{
  clearTimeout(expiry);
  if(request===r2Request){r2Controller=null;button.disabled=false}
 }
}
$('#refreshR2Storage').onclick=refreshR2Storage;
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!$('#studio').hidden){
  void refreshStorage();
  if(!$('#settings').hidden)void refreshR2Storage();
 }
});
function preview(el,url){
 if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src);
 el.hidden=!url;
 if(url)el.src=url;else el.removeAttribute('src');
}
const thumbStatus=$('#thumbnailStatus'),thumbnailMode=fields.thumbnail_mode;
const keepLegacy=()=>!!(editing?.youtube&&!editing?.movie&&!fields.movie.files[0]);
const providerRadios=[...form.querySelectorAll('input[name=storage_provider]')];
const providerName=provider=>provider==='r2'?'Cloudflare R2':'Supabase';
const defaultProvider=()=>window.VW_R2_ENDPOINT?'r2':'supabase';
function resetStorageChoice(){fields.storage_provider.value=editing?.movie?movieProvider(editing):defaultProvider()}
function syncStorageChoice(){
 const upload=!keepLegacy(),keep=upload&&editing?.movie&&!fields.movie.files[0],configured=!!window.VW_R2_ENDPOINT;
 $('#storageChoice').hidden=!upload;
 if(keep)fields.storage_provider.value=movieProvider(editing);
 else if(!configured&&fields.storage_provider.value==='r2')fields.storage_provider.value='supabase';
 for(const radio of providerRadios)radio.disabled=!upload||!!keep||locked||(radio.value==='r2'&&!configured);
 $('#storageChoiceHint').textContent=keep?'Existing video stays in '+providerName(movieProvider(editing))+'. Select a replacement file to choose storage.':!configured?'R2 is not connected. Supabase is available. Thumbnails are saved in Supabase.':'Thumbnails use R2 when available, with a Supabase compatibility copy.';
}
function selectedVideoProvider(){
 const choice=fields.storage_provider.value;
 if(choice!=='supabase'&&choice!=='r2')throw Error('Choose video storage.');
 if(choice==='r2'&&!window.VW_R2_ENDPOINT)throw Error('Cloudflare R2 is not connected. Choose Supabase or refresh.');
 return choice;
}
for(const radio of providerRadios)radio.onchange=()=>updatePublish();
let frameJob=null,frameCover=null,frameCoverSource=null,frameChosenTime=null,lastVideoSource=null,customJob=null,customCover=null,customSource=null;
const frameVideo=$('#thumbnailFrameVideo'),frameSlider=$('#thumbnailFrameTime'),frameClock=$('#thumbnailFrameClock'),frameStatus=$('#framePickerStatus'),useFrame=$('#useThumbnailFrame');
let frameSource=null,frameURL='',frameLoad=null,frameSeek=null,frameSeekReady=false;
function unloadFramePicker(){
 frameLoad?.abort();frameSeek?.abort();frameLoad=frameSeek=null;frameSource=null;frameSeekReady=false;
 frameVideo.pause();frameVideo.removeAttribute('src');frameVideo.load();
 if(frameURL)URL.revokeObjectURL(frameURL);frameURL='';frameSlider.disabled=useFrame.disabled=true;
}
function invalidateFrame(){
 frameJob?.controller.abort();frameJob=null;frameCover=null;frameCoverSource=null;frameChosenTime=null;
 if(thumbnailMode.value==='frame')preview($('.cover-preview img'),null);
}
function resetManualThumbnail(){invalidateFrame();unloadFramePicker();$('#retryThumbnail').hidden=true;}
function stopCustomThumbnail(){
 customJob?.controller.abort();customJob=null;customCover=null;customSource=null;
}
function thumbnailMessage(message,error=false){
 thumbStatus.textContent=message;thumbStatus.classList.toggle('error',error);
 for(const key of ['originalBytes','compressedBytes','targetBytes','metTarget'])delete thumbStatus.dataset[key];
}
const thumbnailBytes=n=>n>=1000000?(n/1000000).toFixed(2)+' MB':n>=1000?(n/1000).toFixed(1)+' KB':n+' B';
function thumbnailReady(label,result){
 const {blob,originalBytes,targetBytes,metTarget}=result;
 const ratio=100*blob.size/originalBytes;
 thumbnailMessage(label+' · '+thumbnailBytes(originalBytes)+' → '+thumbnailBytes(blob.size)+' ('+ratio.toFixed(1)+'% of original) · '+(metTarget?'2% target met':'Best usable size · 2% target not feasible'));
 Object.assign(thumbStatus.dataset,{originalBytes,compressedBytes:blob.size,targetBytes,metTarget});
}
function validThumbnailFile(file){return !!file?.size&&file.size<=5000000&&['image/jpeg','image/png','image/webp'].includes(file.type)}

function mediaReady(video,event,ready,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new DOMException('Cancelled','AbortError'));return}
  if(video.error){reject(Error('Video cannot be decoded.'));return}
  if(ready()){resolve();return}
  let timeout;
  const cleanup=()=>{clearTimeout(timeout);video.removeEventListener(event,done);video.removeEventListener('error',fail);signal.removeEventListener('abort',abort)};
  const done=()=>{if(ready()){cleanup();resolve()}};
  const fail=()=>{cleanup();reject(Error('Video cannot be decoded.'))};
  const abort=()=>{cleanup();reject(new DOMException('Cancelled','AbortError'))};
  video.addEventListener(event,done);video.addEventListener('error',fail);signal.addEventListener('abort',abort,{once:true});
  timeout=setTimeout(()=>{cleanup();reject(Error('Thumbnail capture timed out.'))},12000);
 });
}
const frameTimeText=t=>{
 const ms=Math.max(0,Math.round(t*1000)),seconds=Math.floor(ms/1000);
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
};
function updateFrameClock(t){
 frameClock.textContent=frameTimeText(t);frameSlider.setAttribute('aria-valuetext',frameTimeText(t));
}
async function seekFrame(time,invalidate=true){
 if(!frameSource||!Number.isFinite(time))return;
 if(invalidate){invalidateFrame();$('#retryThumbnail').hidden=true;thumbnailMessage('Select a frame, then tap Use this frame.')}
 frameSeek?.abort();const job=new AbortController();frameSeek=job;
 const requested=Math.max(0,Math.min(Number(frameSlider.max),time));
 frameSeekReady=false;useFrame.disabled=true;updateFrameClock(requested);frameStatus.textContent='Seeking…';
 try{
  if(Math.abs(frameVideo.currentTime-requested)>.001||frameVideo.seeking){frameVideo.currentTime=requested;await mediaReady(frameVideo,'seeked',()=>!frameVideo.seeking&&Math.abs(frameVideo.currentTime-requested)<.08,job.signal)}
  await mediaReady(frameVideo,'loadeddata',()=>frameVideo.readyState>=2&&!frameVideo.seeking,job.signal);
  if(frameSeek!==job||job.signal.aborted)return;
  frameSeekReady=true;updateFrameClock(frameVideo.currentTime);useFrame.disabled=!!frameJob||locked;
  frameStatus.textContent='Preview ready.';
 }catch(error){if(frameSeek===job&&!job.signal.aborted)frameStatus.textContent='Could not preview this frame. Move the timeline or choose Custom image.'}
 finally{if(frameSeek===job)frameSeek=null;updatePublish()}
}
async function openFramePicker(source){
 if(!source||frameSource===source)return;
 unloadFramePicker();frameSource=source;frameURL=URL.createObjectURL(source);
 const job=new AbortController();frameLoad=job;
 frameVideo.muted=true;frameVideo.src=frameURL;frameVideo.load();
 frameSlider.max='0';frameSlider.value='0';updateFrameClock(0);frameStatus.textContent='Loading video preview…';
 try{
  await mediaReady(frameVideo,'loadedmetadata',()=>frameVideo.readyState>=1&&frameVideo.videoWidth>0,job.signal);
  if(!Number.isFinite(frameVideo.duration)||frameVideo.duration<=0)throw Error('Video has no duration.');
  if(frameLoad!==job||job.signal.aborted)return;
  const max=Math.max(0,frameVideo.duration-Math.min(.04,frameVideo.duration/2));
  frameSlider.max=String(max);frameSlider.value=String(Math.min(max,frameChosenTime??0));frameSlider.disabled=false;
  await seekFrame(Number(frameSlider.value),false);
 }catch(error){if(frameLoad===job&&!job.signal.aborted){frameStatus.textContent='This video cannot be previewed on this device. Choose Custom image.';frameSlider.disabled=useFrame.disabled=true;thumbnailMessage('Video frame unavailable. Choose Custom image.',true)}}
 finally{if(frameLoad===job)frameLoad=null;updatePublish()}
}
frameSlider.oninput=()=>{void seekFrame(Number(frameSlider.value))};
function chooseDisplayedFrame(){
 const source=fields.movie.files[0];
 if(locked||wizardStep!==3||thumbnailMode.value!=='frame'||!source||frameSource!==source||!frameSeekReady||frameVideo.seeking||frameVideo.readyState<2||frameJob)return;
 const time=frameVideo.currentTime,canvas=document.createElement('canvas'),scale=Math.min(1,1080/Math.max(frameVideo.videoWidth,frameVideo.videoHeight));
 canvas.width=Math.max(1,Math.round(frameVideo.videoWidth*scale));canvas.height=Math.max(1,Math.round(frameVideo.videoHeight*scale));
 const ctx=canvas.getContext('2d');if(!ctx){thumbnailMessage('Could not create a frame. Choose Custom image.',true);return}
 try{ctx.drawImage(frameVideo,0,0,canvas.width,canvas.height)}catch{thumbnailMessage('Could not capture this frame. Choose Custom image.',true);return}
 invalidateFrame();$('#retryThumbnail').hidden=true;const job={controller:new AbortController(),source,time};frameJob=job;
 const signal=job.controller.signal;frameSlider.disabled=useFrame.disabled=true;
 thumbnailMessage('Compressing selected frame to 2% of original size…');
 void (async()=>{
  try{
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
   if(signal.aborted)return;
   if(!blob?.size||blob.type!=='image/jpeg'||blob.size>5000000)throw Error('Could not create a valid JPEG thumbnail.');
   const result=await window.compressThumbnail(blob,{signal,image:canvas});
   if(frameJob!==job||signal.aborted||thumbnailMode.value!=='frame'||fields.movie.files[0]!==source)return;
   frameCover=result;frameCoverSource=source;frameChosenTime=time;
   preview($('.cover-preview img'),URL.createObjectURL(result.blob));thumbnailReady('Selected frame ready at '+frameTimeText(time),result);
  }catch(error){if(frameJob===job&&!signal.aborted){thumbnailMessage('Could not capture or compress this frame. Try again or choose Custom image.',true);$('#retryThumbnail').hidden=false}}
  finally{canvas.width=canvas.height=1;if(frameJob===job){frameJob=null;if(frameSource===source&&wizardStep===3){frameSlider.disabled=false;useFrame.disabled=!frameSeekReady||locked}updatePublish()}}
 })();
}
useFrame.onclick=chooseDisplayedFrame;
function applyThumbnailMode(){
 const mode=thumbnailMode.value,custom=mode==='custom',manual=mode==='frame';
 $('#frameThumbnailField').hidden=!manual;
 $('#customThumbnailField').hidden=!custom;fields.cover.disabled=!custom;
 if(!custom)stopCustomThumbnail();
 if(mode==='keep'){
  resetManualThumbnail();preview($('.cover-preview img'),editing?studioCoverURL(editing):null);thumbnailMessage('The existing thumbnail will be kept.');
 }else if(custom){
  resetManualThumbnail();
  const file=fields.cover.files[0];
  if(!validThumbnailFile(file)){
   stopCustomThumbnail();preview($('.previews img'),null);
   thumbnailMessage(file?'Choose a valid JPG, PNG or WebP image, up to 5 MB.':'Choose a JPG, PNG or WebP image, up to 5 MB.',!!file);
  }else if(customCover&&customSource===file){
   thumbnailReady('Custom thumbnail ready',customCover);
  }else if(customJob?.file!==file){
   stopCustomThumbnail();preview($('.previews img'),null);
   const job={controller:new AbortController(),file};customJob=job;
   thumbnailMessage('Compressing custom thumbnail to 2% of original size…');
   window.compressThumbnail(file,{signal:job.controller.signal}).then(result=>{
    if(customJob!==job||thumbnailMode.value!=='custom'||fields.cover.files[0]!==file)return;
    customSource=file;customCover=result;preview($('.previews img'),URL.createObjectURL(result.blob));thumbnailReady('Custom thumbnail ready',result);
   }).catch(()=>{if(customJob===job){thumbnailMessage('Could not compress this image. Choose another or try again.',true);$('#retryThumbnail').hidden=false}}).finally(()=>{if(customJob===job){customJob=null;updatePublish()}});
  }
 }else{
  const source=fields.movie.files[0];
  if(!source){resetManualThumbnail();thumbnailMessage('Choose a local video file first, or select Custom image.');}
  else{
   if(frameCoverSource&&frameCoverSource!==source)resetManualThumbnail();
   if(frameCover&&frameCoverSource===source){thumbnailReady('Selected frame ready at '+frameTimeText(frameChosenTime),frameCover);}
   else if(!frameJob){preview($('.cover-preview img'),null);if(!frameSource||frameSeekReady)thumbnailMessage('Select a frame, then tap Use this frame.');}
   if(wizardStep===3)void openFramePicker(source);else if(frameSource)unloadFramePicker();
  }
 }
 updatePublish();
}
function setThumbnailMode(mode){
 const keep=thumbnailMode.querySelector('option[value=keep]');keep.hidden=!editing;keep.disabled=!editing;
 thumbnailMode.value=mode==='keep'&&!editing?'frame':mode==='frame'&&editing&&!fields.movie.files[0]?'keep':mode;applyThumbnailMode();
}
thumbnailMode.onchange=fields.cover.onchange=applyThumbnailMode;
$('#retryThumbnail').onclick=()=>{if(thumbnailMode.value==='frame')chooseDisplayedFrame();else applyThumbnailMode()};
function chosenThumbnail(){return thumbnailMode.value==='custom'&&customSource===fields.cover.files[0]?customCover?.blob:thumbnailMode.value==='frame'&&frameCoverSource===fields.movie.files[0]?frameCover?.blob:null;}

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

function syncFileCards(){
 const movie=fields.movie.files[0],cover=fields.cover.files[0];
 $('#videoFileName').textContent=movie?.name||(editing?.movie?'Replace video':'Drop a video here');
 $('#videoFileDetail').textContent=movie?mb(movie.size)+' · Tap to replace':editing?.movie?'Existing video retained unless replaced':'MP4 or MOV · or tap to browse';
 $('#coverFileName').textContent=cover?.name||'Choose image';
 $('#coverFileDetail').textContent=cover?mb(cover.size)+' · Tap to replace':'JPG, PNG or WebP · up to 5 MB';
}
function updatePublish(){
 syncFileCards();syncStorageChoice();
 const source=fields.movie.files[0];
 const ready=!!source&&prepared?.source===source&&prepared.limit===target();
 $('#clearVideo').hidden=!source;
 $('#prepareVideo').disabled=locked||!!pending||!source||ready;
 $('#prepareVideo').textContent=pending?'Preparing…':ready?'Video ready':'Prepare video';
 $('#compressionFields').hidden=wizardStep!==4||!source;
 const hasThumbnail=thumbnailMode.value==='keep'?!!editing:!!chosenThumbnail();
 $('#upload [type=submit]').disabled=locked||wizardStep!==4||!hasThumbnail||!!(source&&!ready);
}
function discardVideo(){
 pending?.abort();
 pending=null;prepared=null;
 preview($('.video-preview video'),null);
 $('#processing').hidden=true;
 meter.hidden=$('#cancel').hidden=$('#retry').hidden=true;
 sizeText.classList.remove('error');
}
async function prepare(){
 if(wizardStep!==4)return;
 const source=fields.movie.files[0],limit=target(),changed=source!==lastVideoSource;lastVideoSource=source;
 discardVideo();
 if(changed&&editing&&source&&thumbnailMode.value==='keep')thumbnailMode.value='frame';
 if(changed&&editing&&!source&&thumbnailMode.value==='frame')thumbnailMode.value='keep';
 applyThumbnailMode();
 if(!source){
  if(editing?.movie)preview($('.video-preview video'),movieURL(editing));
  return;
 }
 $('#processing').hidden=false;
 const job=new AbortController();
 pending=job;updatePublish();
 try{
  if(!source.size)throw Error('The video is empty.');
  let file=source;
  const convert=source.size>limit||source.type!=='video/mp4'||/\.mov$/i.test(source.name);
  if(convert){
   if(!window.compressReel)throw Error('Compression did not load. Refresh the page and try again.');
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
  if(!file?.size||file.type!=='video/mp4'||file.size>limit)throw Error('The file could not fit this target. Choose a larger target size.');
  preview($('.video-preview video'),URL.createObjectURL(file));
  prepared={source,limit,file};
  applyThumbnailMode();
  sizeText.textContent=(convert?mb(source.size)+' → '+mb(file.size):mb(file.size)+' · Already within target')+' · Ready to preview';
 }catch(e){
  if(pending!==job)return;
  sizeText.classList.add('error');
  sizeText.textContent=e.message||'Compression failed. Try a larger target size.';
  $('#retry').hidden=false;
 }finally{
  if(pending===job){
   pending=null;
   meter.hidden=$('#cancel').hidden=true;
   updatePublish();
  }
 }
}
// Existing linked reels remain editable, but new reels must use a local file.
function syncSourceMode(){
 const legacy=keepLegacy();
 fields.movie.required=!editing?.movie&&!editing?.youtube;
 $('#existingVideoHelp').hidden=!editing?.movie;
 $('#legacyVideoHelp').hidden=!legacy;
 const manual=thumbnailMode.querySelector('option[value=frame]'),noLocal=!!editing&&!fields.movie.files[0];
 manual.disabled=manual.hidden=noLocal;
 if(noLocal&&thumbnailMode.value==='frame')setThumbnailMode('keep');
 else applyThumbnailMode();
 updatePublish();
}
function sourceFileChanged(){
 const source=fields.movie.files[0],changed=source!==lastVideoSource;lastVideoSource=source;
 if(changed)resetManualThumbnail();
 if(!$('#wizardResult').hidden)resetWizardResult();
 discardVideo();
 if(changed&&editing&&source&&thumbnailMode.value==='keep')thumbnailMode.value='frame';
 if(changed&&editing&&!source&&thumbnailMode.value==='frame')thumbnailMode.value='keep';
 if(source&&(source.type==='video/mp4'||/\.mov$/i.test(source.name)&&$('.video-preview video').canPlayType('video/quicktime')))preview($('.video-preview video'),URL.createObjectURL(source));
 else if(!source&&editing?.movie)preview($('.video-preview video'),movieURL(editing));
 syncSourceMode();
}
videoDrop=window.vwVideoDrop?.mount(fields.movie,{zone:$('#videoDropZone'),status:$('#videoDropStatus'),onChange:sourceFileChanged});
if(!videoDrop)fields.movie.onchange=sourceFileChanged;
fields.sizeMB.onchange=()=>{discardVideo();applyThumbnailMode();updatePublish()};
$('#prepareVideo').onclick=$('#retry').onclick=prepare;
$('#cancel').onclick=()=>{
 discardVideo();applyThumbnailMode();
 $('#processing').hidden=$('#retry').hidden=false;
 sizeText.textContent='Compression cancelled. Retry or remove this video.';
};
$('#clearVideo').onclick=()=>{fields.movie.value='';videoDrop?.reset();sourceFileChanged()};
const thumbPanel=$('[data-wizard-step="3"]'),thumbState=$('.thumbnail-state'),coverPreview=$('.cover-preview');
const videoPreview=$('.video-preview'),filePanel=$('[data-wizard-step="1"]');
function resetWizardResult(){
 $('#notice').hidden=true;$('#wizardResult').hidden=true;
 if(publicationBox.parentNode===$('#wizardResult')) $('[data-wizard-step="4"]').insertBefore(publicationBox,$('#upload [type=submit]'));
 publicationBox.hidden=true;
}
function showWizardStep(step,scroll=true){
 wizardStep=step;
 for(const panel of form.querySelectorAll('[data-wizard-step]'))panel.hidden=Number(panel.dataset.wizardStep)!==step;
 $('#wizardStepLabel').textContent='Step '+step+' of 4';
 [...document.querySelectorAll('.wizard-track i')].forEach((el,i)=>el.classList.toggle('filled',i<step));
 $('#wizardBack').hidden=step===1;$('#wizardNext').hidden=step===4;
 $('#clearReel').hidden=step===1&&!editing&&!fields.movie.files[0];
 if(step===4){
  const packageName=fields.package_id.selectedOptions[0]?.textContent||'No package';
  const provider=keepLegacy()?'Existing linked video':providerName(fields.movie.files[0]?selectedVideoProvider():movieProvider(editing))+' storage';
  $('#reviewSummary').textContent=[fields.title.value.trim(),packageName,selectedPlace(),provider].filter(Boolean).join(' · ');
  $('#reviewPreview').append(videoPreview,thumbState,coverPreview);
 }else{
  filePanel.append(videoPreview);thumbPanel.append(thumbState,coverPreview);
 }
 if(step===3)applyThumbnailMode();else if(frameSource)unloadFramePicker();
 updatePublish();
 if(scroll)window.scrollTo(0,0);
}
function validWizardStep(step){
 if(step===1){
  if(!fields.movie.files[0]&&!editing?.movie&&!keepLegacy()){notify('Choose a video first.',true);return false}
  if(fields.movie.files[0]&&!fields.movie.files[0].size){notify('The selected video is empty.',true);return false}
  if(fields.movie.files[0])try{selectedVideoProvider()}catch(error){notify(error.message,true);return false}
 }
 if(step===2){
  for(const f of [fields.title,fields.package_id,fields.place,fields.new_place,fields.description])if(!f.disabled&&!f.checkValidity()){f.reportValidity();return false}
  if(!fields.title.value.trim()||((!editing||editing.place!=null)&&!selectedPlace())){notify('Complete the required reel details.',true);return false}
 }
 if(step===3){
  if(thumbnailMode.value==='custom'){
   const file=fields.cover.files[0];
   if(!file||!file.size||file.size>5000000||!['image/jpeg','image/png','image/webp'].includes(file.type)){notify('Choose a JPG, PNG or WebP thumbnail up to 5 MB.',true);return false}
  }else if(thumbnailMode.value==='frame'&&!chosenThumbnail()){notify('Select a video frame and tap Use this frame before continuing.',true);return false}
 }
 return true;
}
function nextWizard(){
 if(locked||wizardStep<1||wizardStep>=4)return;
 if(validWizardStep(wizardStep))showWizardStep(wizardStep+1);
}
$('#wizardNext').onclick=nextWizard;
$('#wizardBack').onclick=()=>{
 if(locked||wizardStep===1)return;
 if(pending){discardVideo();applyThumbnailMode()}
 showWizardStep(wizardStep-1);
};
function edit(row){
 form.reset();videoDrop?.reset();
 editing=row;updateUploadPackageChoices();fields.package_id.value=row.package_id??'';
 fields.title.value=row.title;fields.description.value=row.description??'';updateReelDetailsMode();updatePlaceChoices();fields.place.value=row.place??'';updatePlaceMode();
 resetStorageChoice();
 syncSourceMode();setThumbnailMode('keep');
 preview($('.video-preview video'),movieURL(row));
 $('#editorTitle').textContent='Edit Reel';
 $('#clearReel').textContent='Cancel edit';
 showView('new');
 $('#upload [type=submit]').textContent='Save changes';
 queueMicrotask(()=>showWizardStep(1,false));
}
form.onreset=()=>{
 $('#notice').hidden=true;editing=null;lastVideoSource=null;
 preview($('.cover-preview img'),null);stopCustomThumbnail();resetManualThumbnail();discardVideo();
 queueMicrotask(()=>{resetStorageChoice();updateUploadPackageChoices();updateReelDetailsMode();updatePlaceChoices();syncSourceMode();setThumbnailMode(editing?'keep':'frame');showWizardStep(1,false)});
 $('#editorTitle').textContent='New Reel';$('#clearReel').textContent='Clear';
 $('#upload [type=submit]').textContent='Publish reel →';
 publicationBox.hidden=true;$('#wizardResult').hidden=true;
};
// A different device may have replaced the media since this form was opened.
function matching(request,row){
 let q=request.eq('id',row.id).eq('cover',row.cover).eq('title',row.title).eq('section',row.section);
 if(row.movie_provider)q=q.eq('movie_provider',row.movie_provider);
 if(Object.prototype.hasOwnProperty.call(row,'cover_r2_path'))q=row.cover_r2_path==null?q.is('cover_r2_path',null):q.eq('cover_r2_path',row.cover_r2_path);
 for(const key of ['package_id','place','description']){q=row[key]==null?q.is(key,null):q.eq(key,row[key]);}
 return row.movie?q.eq('movie',row.movie):q.eq('youtube',row.youtube);
}
let campaigns=[],campaignsReady=false,serviceTypes=[],serviceTypesReady=false;
let packages=[],reels=[],places=[],selectedPackage=null,selectedPackageRow=null,homeLoaded=false;
const visiblePackage=p=>p.special_merged_into==null;
const activePackage=p=>p.active!==false&&visiblePackage(p);
const offerLive=p=>!!p?.special_until&&Date.parse(p.special_until)>Date.now();
const packagePrice=p=>p.special_price!=null&&offerLive(p)?p.special_price:p.price;
const expiredPackage=p=>p?.special_price==null&&!!p?.special_until&&Date.parse(p.special_until)<=Date.now();
const availablePackage=p=>activePackage(p)&&!expiredPackage(p);
const packageLabel=p=>p.name+(!activePackage(p)?' (Archived)':expiredPackage(p)?' (Expired)':offerLive(p)?' (Special)':'');
function seasonText(p){
 if(!p?.special_until)return 'Regular package · no automatic expiry';
 const time=Date.parse(p.special_until),date=new Date(time).toLocaleString();
 const seconds=Math.max(0,Math.ceil((time-Date.now())/1000));
 const countdown=seconds>=86400?Math.floor(seconds/86400)+'d '+Math.floor(seconds%86400/3600)+'h remaining':seconds>=3600?Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m remaining':seconds>=60?Math.floor(seconds/60)+'m '+seconds%60+'s remaining':seconds+'s remaining';
 return seconds?'Special · '+countdown+' · Ends '+date:'Offer ended · Normal price restored · '+date;
}
function seasonDuration(field){
 const days=Number(field.value);
 if(!field.value.trim()||!Number.isInteger(days)||days<1||days>365)throw Error('Choose a duration of 1–365 days.');
 return days;
}
const labelPrice=n=>'₹'+Number(n).toLocaleString('en-IN');
const packageForm=$('#packageForm'),homeForm=$('#homeForm');
let currentView='reels',priorView='reels';
const settingsViews=new Set(['settings','home','content','seasons','analytics','places','password']);
function showView(id){
 if(id!=='password'){$('#changePasswordForm').reset();passwordStatus('#changePasswordStatus','');}
 if(id!=='new'&&frameSource)unloadFramePicker();
 if(id==='settings'&&!settingsViews.has(currentView))priorView=currentView;
 if(id!=='bookings')window.vwBookingInbox?.close();
 if($('#packageEditor').open&&id!==currentView)$('#packageEditor').close();
 currentView=id;
 $('#accountToggle').setAttribute('aria-pressed',String(settingsViews.has(id)));
 for(const view of document.querySelectorAll('.view'))view.hidden=view.id!==id;
 for(const item of document.querySelectorAll('nav button'))item.setAttribute('aria-pressed',String(item.dataset.view===id));
 window.scrollTo(0,0);
 if(id==='new'&&wizardStep===3)applyThumbnailMode();
 if(id==='content')loadCopy();
 if(id==='home')void loadHomeDeckSize();
 if(id==='seasons')void loadSeasonTheme();
 if(id==='settings'){void refreshStorage();void refreshR2Storage();void refreshVideoInventory('supabase');void refreshVideoInventory('r2');}
 if(id==='reels')void refreshEngagement();
 if(id==='bookings')window.vwShowBookingInbox?.();
}
for(const btn of document.querySelectorAll('nav button'))btn.onclick=()=>showView(btn.dataset.view);
$('#accountToggle').onclick=()=>{if(!$('#studio').hidden)showView('settings')};
$('#settingsBack').onclick=()=>showView(priorView);
for(const b of document.querySelectorAll('[data-settings-view]'))b.onclick=()=>showView(b.dataset.settingsView);
for(const b of document.querySelectorAll('[data-settings-back]'))b.onclick=()=>showView('settings');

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
const deckForm=$('#homeDeckForm'),deckSizeField=$('#homeDeckSize'),deckMobileField=$('#homeDeckMobileSize'),deckSizeAPI=window.vwHomeDeckSize;
let deckSizeSaved={desktop:100,mobile:100},deckSizeLoading=false,deckSizeReady=false;
function deckDraft(){return deckSizeAPI.preferences(deckSizeField.value,deckMobileField.value)}
function disableDeckFields(disabled){deckSizeField.disabled=deckMobileField.disabled=disabled}
function deckStatus(){return 'Saved: Mobile '+deckSizeSaved.mobile+'% · Desktop / iPad '+deckSizeSaved.desktop+'%.'}
function drawHomeDeckSize(){
 const draft=deckDraft();
 for(const [kind,display,control] of [['desktop','#homeDeckSizeValue','#homeDeckDesktopControl'],['mobile','#homeDeckMobileSizeValue','#homeDeckMobileControl']]){
  const n=draft[kind],layout=deckSizeAPI.layout(n);$(display).textContent=n+'%';
  $(control).style.setProperty('--sample-card-size',String(layout.scale));
  $(control).style.setProperty('--sample-card-spread',String(layout.spread));
 }
 $('#homeDeckSave').disabled=!deckSizeReady||locked||(draft.desktop===deckSizeSaved.desktop&&draft.mobile===deckSizeSaved.mobile);
 $('#homeDeckReset').disabled=!deckSizeReady||locked||(draft.desktop===100&&draft.mobile===100);
}
async function loadHomeDeckSize(){
 if(deckSizeLoading)return;deckSizeLoading=true;deckSizeReady=false;disableDeckFields(true);drawHomeDeckSize();
 $('#homeDeckStatus').textContent='Loading current settings…';$('#homeDeckRetry').hidden=true;
 try{
  const [desktop,mobile]=await Promise.all([deckSizeAPI.key,deckSizeAPI.mobileKey].map(key=>checked(api.from('site_copy').select('key,value').eq('key',key))));
  deckSizeSaved=deckSizeAPI.preferences(desktop?.find(r=>r.key===deckSizeAPI.key)?.value,mobile?.find(r=>r.key===deckSizeAPI.mobileKey)?.value);
  deckSizeField.value=deckSizeSaved.desktop;deckMobileField.value=deckSizeSaved.mobile;
  deckSizeReady=true;disableDeckFields(false);$('#homeDeckStatus').textContent=deckStatus();
 }catch(error){
  $('#homeDeckStatus').textContent=error.message||'Size settings could not be loaded.';$('#homeDeckRetry').hidden=false;
 }finally{deckSizeLoading=false;drawHomeDeckSize()}
}
deckSizeField.oninput=deckMobileField.oninput=drawHomeDeckSize;
$('#homeDeckReset').onclick=()=>{deckSizeField.value=deckMobileField.value=100;drawHomeDeckSize()};
$('#homeDeckRetry').onclick=loadHomeDeckSize;
deckForm.onsubmit=async e=>{
 e.preventDefault();if(!deckSizeReady||locked)return;disableDeckFields(true);
 await run(async()=>{
  const draft=deckDraft();
  // Materialize both preferences in one upsert: changing either can never change the other.
  await checked(api.from('site_copy').upsert([{key:deckSizeAPI.key,value:String(draft.desktop)},{key:deckSizeAPI.mobileKey,value:String(draft.mobile)}],{onConflict:'key'}));
  deckSizeSaved=draft;$('#homeDeckStatus').textContent=deckStatus();
  try{localStorage.setItem('vw.home.deck.changed',String(Date.now()))}catch{}
  notify('3D carousel sizes saved.');
 });
 disableDeckFields(!deckSizeReady);drawHomeDeckSize();
};
const copyForm=$('#copyForm'),copyDefaults=window.vwCopyDefaults||{};
const copyInputs=new Map(),copySaved=new Map();
let copyReady=false,copyLoading=false;
function copyChanges(){
 return [...copyInputs].filter(([key,input])=>input.value!==copySaved.get(key)).map(([key,input])=>({key,value:input.value}));
}
function copyChanged(){
 const count=copyChanges().length;
 $('#copyDirty').textContent=count?count+' unsaved '+(count===1?'change':'changes')+'.':'No unsaved changes.';
 for(const button of copyForm.querySelectorAll('.copy-save'))button.disabled=!count||locked;
}
function resetCopyField(key){const input=copyInputs.get(key);if(input){input.value=copyDefaults[key].value;input.removeAttribute('aria-invalid');copyChanged()}}
let copyOpenBeforeSearch=null;
function filterCopy(){
 const term=$('#copySearch').value.trim().toLowerCase(),groups=[...document.querySelectorAll('.copy-group')];
 if(term&&copyOpenBeforeSearch===null)copyOpenBeforeSearch=new Map(groups.map(group=>[group,group.open]));
 let count=0;
 for(const group of groups){
  let matched=0;
  for(const row of group.querySelectorAll('.copy-row')){
   const input=row.querySelector('[data-copy-key]'),key=input.dataset.copyKey,spec=copyDefaults[key];
   const visible=!term||[spec.group,spec.label,input.value,key].join(' ').toLowerCase().includes(term);
   row.hidden=!visible;if(visible){matched++;count++}
  }
  group.hidden=!matched;
  if(term&&matched)group.open=true;
  if(!term&&copyOpenBeforeSearch)group.open=copyOpenBeforeSearch.get(group)??group.open;
 }
 if(!term)copyOpenBeforeSearch=null;
 $('#copySearchStatus').textContent=term?(count?count+' matching fields.':'No matching website text.') : '';
}
$('#copySearch').oninput=filterCopy;
function invalidCopy(key,message){
 const input=copyInputs.get(key);$('#copySearch').value='';filterCopy();input.closest('details').open=true;
 input.setAttribute('aria-invalid','true');input.focus();throw Error(message);
}
function drawCopy(rows){
 const overrides=new Map(rows.map(row=>[row.key,row.value]));
 copyInputs.clear();copySaved.clear();
 const groups=new Map();
 for(const [key,spec] of Object.entries(copyDefaults)){
  if(!groups.has(spec.group))groups.set(spec.group,[]);
  groups.get(spec.group).push([key,spec]);
 }
 const target=$('#copyFields');target.replaceChildren();
 for(const [group,entries] of groups){
  const details=document.createElement('details'),summary=document.createElement('summary'),heading=document.createElement('span'),count=document.createElement('small'),body=document.createElement('div');
  details.className='copy-group';body.className='copy-body';heading.textContent=group;count.textContent=entries.length+' fields';summary.append(heading,count);details.append(summary,body);details.open=target.childElementCount===0;
  for(const [key,spec] of entries){
   const row=document.createElement('div'),label=document.createElement('label'),input=document.createElement(spec.multiline?'textarea':'input'),reset=document.createElement('button');
   row.className='copy-row';label.textContent=spec.label;input.maxLength=Math.min(1000,Number(spec.max)||1000);input.required=true;if(spec.multiline)input.rows=3;if(spec.phone){input.type='tel';input.inputMode='tel';input.autocomplete='tel';}
   input.dataset.copyKey=key;input.oninput=()=>input.removeAttribute('aria-invalid');input.value=overrides.has(key)?overrides.get(key):spec.value;copyInputs.set(key,input);copySaved.set(key,input.value);
   reset.type='button';reset.className='copy-reset';reset.textContent='Reset to default';reset.setAttribute('aria-label','Reset '+spec.label+' to default');reset.onclick=()=>resetCopyField(key);
   label.append(input);row.append(label,reset);body.append(row);
  }
  const resetGroup=document.createElement('button');resetGroup.type='button';resetGroup.className='copy-reset-group';resetGroup.textContent='Reset '+group+' to defaults';resetGroup.onclick=()=>{for(const [key] of entries)resetCopyField(key)};body.append(resetGroup);target.append(details);
 }
 copyChanged();filterCopy();
}
async function loadCopy(){
 if(copyReady||copyLoading)return;
 copyLoading=true;$('#copyLoad').hidden=false;$('#copyLoadMessage').textContent='Loading website text…';$('#retryCopy').hidden=true;
 try{
  if(!Object.keys(copyDefaults).length)throw Error('Website text settings could not be loaded. Refresh the page and try again.');
  const rows=await checked(api.from('site_copy').select('key,value'));
  drawCopy(rows||[]);copyReady=true;$('#copyLoad').hidden=true;copyForm.hidden=false;
 }catch(error){$('#copyLoadMessage').textContent=error.message||'Website text could not be loaded. Please try again.';$('#retryCopy').hidden=false;}
 finally{copyLoading=false}
}
$('#retryCopy').onclick=loadCopy;
$('#resetCopy').onclick=()=>{for(const key of copyInputs.keys())resetCopyField(key)};
copyForm.oninput=copyChanged;
copyForm.onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  const changes=copyChanges();if(!changes.length)return;
  for(const {key,value} of changes){
   const spec=copyDefaults[key];
   if(!value.trim())invalidCopy(key,spec.label+' cannot be empty.');
   if(value.length>Math.min(1000,Number(spec.max)||1000))invalidCopy(key,spec.label+' is too long.');
   if(spec.phone){const digits=value.replace(/\D/g,'');if(!/^\+[1-9][0-9 ()-]{6,23}$/.test(value)||digits.length<7||digits.length>15)invalidCopy(key,'Enter a valid international phone number, including the + country code.');}
  }
  await checked(api.from('site_copy').upsert(changes,{onConflict:'key'}));
  for(const {key,value} of changes)copySaved.set(key,value);
  copyChanged();notify('Website text saved.');
 });
};
// Saved presets are independent from the applied website snapshot. The legacy
// marker stays readable by older pages; active config is published atomically.
const themeCatalog=$('.theme-catalog'),themeAPI=window.vwCustomTheme,MAX_CUSTOM_THEMES=12;
let selectedTheme='default',activeThemeConfig=themeAPI.builtin('default'),seasonReady=false,seasonLoading=false,editingThemeId=null;
let themePresets=new Map(themeAPI.builtinIDs.map(id=>[id,themeAPI.builtin(id)]));
const customThemeCount=()=>[...themePresets.keys()].filter(id=>!themeAPI.builtinIDs.includes(id)).length;
const themeName=value=>value===selectedTheme&&activeThemeConfig?activeThemeConfig.name:themePresets.get(value)?.name||themeAPI.builtin(value)?.name||'Custom theme';
function renderThemeCards(){
 const template=themeCatalog.querySelector('[data-theme-card="custom"]'),additional=$('#additionalThemeCards');
 additional.replaceChildren();
 for(const id of themePresets.keys()){
  if(themeAPI.builtinIDs.includes(id)||id==='custom')continue;
  const card=template.cloneNode(true);
  for(const el of card.querySelectorAll('[id]'))el.removeAttribute('id');
  card.dataset.themeCard=id;card.querySelector('.theme-apply').dataset.theme=id;
  card.querySelector('.theme-edit').dataset.themeEdit=id;additional.append(card);
 }
 for(const card of themeCatalog.querySelectorAll('.theme-card')){
  const id=card.dataset.themeCard,v=themePresets.get(id),preview=card.querySelector('.theme-preview'),label=card.querySelector('.theme-card-heading h2');
  const stock=v&&themeAPI.stock(id,v);
  label.textContent=v?.name||'Custom theme';
  card.querySelector('.theme-edit').textContent=v?'Edit theme':'Create theme';
  preview.classList.toggle('preview-customized',!!v&&!stock);
  if(v&&!stock)renderThemePreview(preview,v);
  else{
   previewThemeBackground(preview,'',78);previewThemeVideo(preview,{videoBackdrop:false});window.vwFestivalEffects?.render(preview,'none',true);
   const greeting=preview.querySelector('.theme-preview-festive');
   if(greeting){greeting.textContent=id==='christmas'?'✦ Merry Christmas ✦':id==='new-year'?'✦ Happy New Year ✦':id==='custom'?'Your custom theme':'';greeting.hidden=!greeting.textContent;}
  }
  if(id==='custom'&&!v){const greeting=preview.querySelector('.theme-preview-festive');if(greeting)greeting.hidden=false}
 }
}
function syncSeasonControls(){
 for(const button of themeCatalog.querySelectorAll('.theme-apply')){
  const id=button.dataset.theme,v=themePresets.get(id),active=seasonReady&&id===selectedTheme,same=active&&themeAPI.equal(v,activeThemeConfig);
  button.disabled=!seasonReady||seasonLoading||locked||same;
  button.setAttribute('aria-pressed',String(active));
  button.textContent=same?'Active theme':active?'Apply saved changes':!v?'Create theme':'Apply theme';
  const card=button.closest('.theme-card');card.classList.toggle('theme-current',active);card.querySelector('.theme-active').hidden=!active;
 }
 for(const button of themeCatalog.querySelectorAll('.theme-edit'))button.disabled=!seasonReady||seasonLoading||locked;
 $('#newCustomTheme').disabled=!seasonReady||seasonLoading||locked||customThemeCount()>=MAX_CUSTOM_THEMES;
 for(const id of ['saveCustomTheme','saveThemeDraft'])$('#'+id).disabled=!seasonReady||seasonLoading||locked||!themeBackgroundReady();
}
async function readSeasonTheme(){
 const rows=await checked(api.from('site_copy').select('key,value'));
 if(!Array.isArray(rows))throw Error('Theme settings unavailable.');
 const value=rows.find(r=>r.key==='season_theme')?.value;
 const marker=['default','christmas','new-year','custom'].includes(value)?value:'default';
 const legacy=themeAPI.validate(rows.find(r=>r.key==='season_custom')?.value);
 themePresets=new Map(themeAPI.builtinIDs.map(id=>[id,themeAPI.builtin(id)]));
 if(legacy)themePresets.set('custom',legacy);
 for(const row of rows){
  const id=themeAPI.idFromKey(row?.key),config=themeAPI.isID(id)?themeAPI.validate(row.value):null;
  if(!config)continue;
  if(!themeAPI.builtinIDs.includes(id)&&!themePresets.has(id)&&customThemeCount()>=MAX_CUSTOM_THEMES)continue;
  themePresets.set(id,config);
 }
 const snapshot=themeAPI.active(rows.find(r=>r.key==='season_active')?.value,marker);
 if(snapshot){
  selectedTheme=snapshot.id;activeThemeConfig=snapshot.config;
  // Preserve the active snapshot even if a historic saved row was missing.
  if(!themePresets.has(snapshot.id))themePresets.set(snapshot.id,snapshot.config);
 }else if(marker==='custom'&&legacy){selectedTheme='custom';activeThemeConfig=legacy}
 else{selectedTheme=themeAPI.builtinIDs.includes(marker)?marker:'default';activeThemeConfig=themeAPI.builtin(selectedTheme)}
 renderThemeCards();
 return selectedTheme;
}
async function loadSeasonTheme(){
 if(seasonLoading||$('#studio').hidden)return;
 seasonLoading=true;seasonReady=false;
 $('#websiteThemeStatus').textContent='Loading current website theme…';$('#retrySeason').hidden=true;syncSeasonControls();
 try{
  selectedTheme=await readSeasonTheme();seasonReady=true;
  $('#websiteThemeStatus').textContent=themeName(selectedTheme)+' is active on the website.';
 }catch{
  $('#websiteThemeStatus').textContent='Could not verify the current website theme. Try again.';$('#retrySeason').hidden=false;
 }finally{seasonLoading=false;syncSeasonControls()}
}
const customForm=$('#customThemeForm');
const themeImageInput=$('#themeBackgroundFile');
let themeImage={path:'',blob:null,url:'',processing:false,error:false,generation:0,controller:null};
const THEME_IMAGE_LIMIT=400000,THEME_IMAGE_DIMENSION=1600;
function themeBackgroundReady(){return !themeImage.processing&&!themeImage.error}
function customValues(){
 const v=Object.fromEntries(new FormData(customForm));
 v.backgroundImage=themeImage.path||'';v.videoBackdrop=!!customForm.elements.videoBackdrop.checked;
 v.videoOpacity=Number(customForm.elements.videoOpacity.value);v.videoDarkness=Number(customForm.elements.videoDarkness.value);v.videoBlur=Number(customForm.elements.videoBlur.value);return v;
}
function setThemeBackgroundStatus(message,error=false){
 const status=$('#themeBackgroundStatus');status.textContent=message;status.classList.toggle('error',error);
 $('#removeThemeBackground').disabled=!(themeImage.path||themeImage.blob||themeImage.processing||themeImage.error);
 $('#keepThemeBackground').hidden=!themeImage.error;
}
function resetThemeBackground(path=''){
 themeImage.controller?.abort();if(themeImage.url)URL.revokeObjectURL(themeImage.url);
 themeImage={path,blob:null,url:'',processing:false,error:false,generation:themeImage.generation+1,controller:null};
 themeImageInput.value='';
 setThemeBackgroundStatus(path?'Saved background image (unchanged).':'No background image selected.');
}
function themeImageURL(path){
 if(!window.vwCustomTheme.imagePath.test(path||''))return '';
 return vapour.url+'/storage/v1/object/public/films/'+encodeURIComponent(path);
}
function previewThemeBackground(element,url,overlay){
 let layer=element.querySelector('.theme-preview-background');
 if(!url){layer?.remove();return}
 if(!layer){
  layer=document.createElement('div');layer.className='theme-preview-background';layer.setAttribute('aria-hidden','true');
  const img=document.createElement('img');img.alt='';img.decoding='async';img.onload=()=>layer.classList.add('ready');img.onerror=()=>layer.classList.remove('ready');layer.append(img);element.prepend(layer);
 }
 const img=layer.querySelector('img');
 if(img.getAttribute('src')!==url){layer.classList.remove('ready');img.src=url;}
 layer.style.setProperty('--preview-overlay',String(overlay/100));
}
function throwIfThemeAborted(signal){if(signal.aborted)throw new DOMException('Cancelled','AbortError')}
async function decodeThemeBackground(file,signal){
 throwIfThemeAborted(signal);
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{
   let timer;
   const finish=()=>{clearTimeout(timer);img.onload=img.onerror=null;signal.removeEventListener('abort',cancel)};
   const cancel=()=>{finish();reject(new DOMException('Cancelled','AbortError'))};
   img.onload=()=>{finish();resolve()};img.onerror=()=>{finish();reject(Error('The image cannot be decoded.'))};
   signal.addEventListener('abort',cancel,{once:true});
   timer=setTimeout(()=>{finish();reject(Error('Image decoding timed out. Try another image.'))},12000);
   img.src=url;
  });
  throwIfThemeAborted(signal);return img;
 }finally{URL.revokeObjectURL(url)}
}
async function compressThemeBackground(file,signal){
 if(!file?.size||file.size>15000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP up to 15 MB.');
 const img=await decodeThemeBackground(file,signal),w=img.naturalWidth,h=img.naturalHeight;
 if(!w||!h||w*h>64000000)throw Error('Image is too large to prepare safely. Choose a smaller image.');
 let scale=Math.min(1,THEME_IMAGE_DIMENSION/Math.max(w,h));
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Cannot prepare this image.');
 try{
  for(let pass=0;pass<5;pass++){
   canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   ctx.fillStyle='#16121b';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.85,.72,.58,.43,.3]){
    throwIfThemeAborted(signal);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    throwIfThemeAborted(signal);
    if(blob?.type==='image/jpeg'&&blob.size>0&&blob.size<=THEME_IMAGE_LIMIT)return {blob,width:canvas.width,height:canvas.height};
   }
   scale*=.75;
  }
  throw Error('Could not compress the image to 400 KB. Choose a smaller image.');
 }finally{canvas.width=canvas.height=1}
}
themeImageInput.onchange=async()=>{
 const file=themeImageInput.files[0];if(!file)return;
 themeImage.controller?.abort();
 const generation=++themeImage.generation,controller=new AbortController();themeImage.controller=controller;
 themeImage.processing=true;themeImage.error=false;setThemeBackgroundStatus('Preparing background image on this device…');updateCustomDraft();
 try{
  const ready=await compressThemeBackground(file,controller.signal);
  if(generation!==themeImage.generation)return;
  if(themeImage.url)URL.revokeObjectURL(themeImage.url);
  themeImage.blob=ready.blob;themeImage.url=URL.createObjectURL(ready.blob);
  // Keep the previous saved path until save actually uploads this replacement.
  setThemeBackgroundStatus('Ready to save · '+ready.width+' × '+ready.height+' · '+storageAmount(ready.blob.size)+'.');
 }catch(error){
  if(generation!==themeImage.generation)return;
  themeImage.error=true;setThemeBackgroundStatus((error.message||'Image preparation failed.')+' Existing image retained. Choose another or keep the saved image.',true);
 }finally{
  if(generation===themeImage.generation){themeImage.processing=false;themeImage.controller=null;updateCustomDraft()}
 }
};
$('#removeThemeBackground').onclick=()=>{resetThemeBackground();updateCustomDraft()};
$('#keepThemeBackground').onclick=()=>{resetThemeBackground(themePresets.get(editingThemeId)?.backgroundImage||'');updateCustomDraft()};
async function saveThemeBackground(v){
 if(!themeImage.blob)return v;
 const path=crypto.randomUUID()+'.jpg';
 if(!window.vwCustomTheme.imagePath.test(path))throw Error('Unable to create a safe image filename.');
 let result;
 try{result=await checked(storage.upload(path,themeImage.blob,{contentType:'image/jpeg',cacheControl:'31536000',upsert:false}))}
 finally{void refreshStorage()}
 if(result?.path!==path)throw Error('Could not verify background image upload. Previous theme was not changed.');
 // If saving the preset fails, reuse this verified upload on retry. Never
 // delete image objects speculatively; old presets or reels may reference them.
 themeImage.path=path;themeImage.blob=null;
 return {...v,backgroundImage:path};
}
function previewThemeVideo(preview,v){
 let sample=preview.querySelector('.theme-preview-video-sample');
 const {videoOpacity,videoDarkness,videoBlur}=themeAPI.videoSettings(v);
 if(!v.videoBackdrop||videoOpacity===0){sample?.remove();return}
 if(!sample){sample=document.createElement('div');sample.className='theme-preview-video-sample';sample.setAttribute('aria-hidden','true');preview.append(sample)}
 sample.style.setProperty('--preview-video-opacity',String(videoOpacity/100));
 sample.style.setProperty('--preview-video-brightness',String((100-videoDarkness)/100));
 sample.style.setProperty('--preview-video-blur',videoBlur+'px');
}
function renderThemePreview(preview,v,draftURL=''){
 const colors=themeAPI.readable(v);
 preview.style.setProperty('--preview-custom-bg',colors.background);preview.style.setProperty('--preview-custom-bg2',colors.background2);
 preview.style.setProperty('--preview-accent',colors.accent);preview.style.setProperty('--preview-button',colors.button);
 previewThemeBackground(preview,draftURL||themeImageURL(v.backgroundImage),Number(v.backgroundOverlay??78));previewThemeVideo(preview,v);window.vwFestivalEffects?.render(preview,v.effect,true);
 let greeting=preview.querySelector('.theme-preview-festive');
 if(!greeting){greeting=document.createElement('div');greeting.className='theme-preview-festive';preview.querySelector('.theme-preview-brand').after(greeting)}
 greeting.textContent=v.greeting||v.name||'Your theme';greeting.hidden=!greeting.textContent;
}
function updateCustomDraft(){
 const v=customValues();renderThemePreview($('#customDraftPreview'),v,themeImage.url);$('#themeOverlayValue').textContent=String(v.backgroundOverlay??78)+'%';
 const video=themeAPI.videoSettings(v);
 $('#themeVideoControls').disabled=!v.videoBackdrop;
 $('#themeVideoOpacityValue').textContent=video.videoOpacity+'%';
 $('#themeVideoDarknessValue').textContent=video.videoDarkness+'%';
 $('#themeVideoBlurValue').textContent=video.videoBlur+' px';
 const valid=themeAPI.validate(v),readable=themeAPI.readable(v);
 const adjusted=valid&&['background','background2','accent','button'].some(k=>readable[k]!==v[k]);
 $('#customThemeValidation').textContent=!valid?'Enter a valid theme name and colors.':adjusted?'Colors automatically toned for readable text. Preview shows the result.':'Colors and details are ready.';
 for(const id of ['saveCustomTheme','saveThemeDraft'])$('#'+id).disabled=!themeBackgroundReady()||!seasonReady||seasonLoading||locked;
}
function fillThemeForm(v){
 for(const [key,value] of Object.entries(v))if(customForm.elements[key]){
  if(key==='videoBackdrop')customForm.elements[key].checked=!!value;
  else customForm.elements[key].value=value;
 }
 resetThemeBackground(v.backgroundImage||'');
 updateCustomDraft();
}
function openThemeEditor(id){
 if(!seasonReady||seasonLoading||locked||!themeAPI.isID(id))return;
 if(!themePresets.has(id)&&!themeAPI.builtinIDs.includes(id)&&customThemeCount()>=MAX_CUSTOM_THEMES){notify('You can save up to '+MAX_CUSTOM_THEMES+' custom themes.',true);return}
 editingThemeId=id;
 const v=themePresets.get(id)||themeAPI.builtin(id)||{...themeAPI.initial,name:'My theme'};
 $('#themeEditorTitle').textContent=themePresets.has(id)?'Edit '+v.name:'Create custom theme';
 $('#resetThemeDraft').hidden=!themeAPI.builtinIDs.includes(id);
 customForm.hidden=false;fillThemeForm(v);customForm.scrollIntoView({block:'nearest'});customForm.elements.name.focus();
}
function createTheme(){
 if(customThemeCount()>=MAX_CUSTOM_THEMES)return;
 openThemeEditor(themePresets.has('custom')?'custom_'+crypto.randomUUID().replace(/-/g,''):'custom');
}
$('#newCustomTheme').onclick=createTheme;
customForm.addEventListener('input',updateCustomDraft);customForm.addEventListener('change',updateCustomDraft);
$('#resetThemeDraft').onclick=()=>{
 const config=themeAPI.builtin(editingThemeId);if(!config)return;
 fillThemeForm(config);$('#customThemeValidation').textContent='Original built-in settings restored in this draft. Save to keep them or Save & apply to publish.';
};
$('#cancelCustomTheme').onclick=()=>{resetThemeBackground(themePresets.get(editingThemeId)?.backgroundImage||'');editingThemeId=null;customForm.hidden=true};
function themeRows(id,config,apply){
 const key=themeAPI.presetKey(id),value=JSON.stringify(config);
 if(!key||!(/^[a-z][a-z0-9_]{1,59}$/).test(key)||value.length>1000)throw Error('Theme cannot be stored.');
 const rows=[{key,value}];
 if(apply)rows.push(...activeThemeRows(id,config));
 return rows;
}
function activeThemeRows(id,config){
 const value=JSON.stringify({id,config});
 if(!themeAPI.isID(id)||value.length>1000)throw Error('Theme cannot be applied.');
 return [{key:'season_theme',value:themeAPI.marker(id)},{key:'season_active',value}];
}
function signalThemeChange(){try{localStorage.setItem('vw.season.changed',String(Date.now()))}catch{}}
customForm.onsubmit=async event=>{
 event.preventDefault();let v=themeAPI.validate(customValues()),id=editingThemeId;
 const apply=event.submitter?.id!=='saveThemeDraft';
 if(!v){$('#customThemeValidation').textContent='Enter a valid theme name and colors before saving.';return}
 if(!themeAPI.isID(id)||!themeBackgroundReady()||!seasonReady||seasonLoading||locked||$('#studio').hidden)return;
 if(!themePresets.has(id)&&!themeAPI.builtinIDs.includes(id)&&customThemeCount()>=MAX_CUSTOM_THEMES){notify('Custom theme limit reached.',true);return}
 await run(async()=>{
  seasonLoading=true;syncSeasonControls();$('#websiteThemeStatus').textContent=apply?'Saving and applying website theme…':'Saving theme without changing the live website…';
  const editable=[...customForm.querySelectorAll('input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')];editable.forEach(el=>el.disabled=true);
  try{
   v=await saveThemeBackground(v);
   await checked(api.from('site_copy').upsert(themeRows(id,v,apply),{onConflict:'key'}));
   selectedTheme=await readSeasonTheme();
   if(!themeAPI.equal(themePresets.get(id),v)||(apply&&(selectedTheme!==id||!themeAPI.equal(activeThemeConfig,v))))throw Error('Could not verify the theme save.');
   resetThemeBackground(v.backgroundImage);editingThemeId=null;customForm.hidden=true;seasonReady=true;
   $('#websiteThemeStatus').textContent=themeName(selectedTheme)+' is active on the website.'+(apply?'':' Saved changes are not live until applied.');
   if(apply)signalThemeChange();
   notify(apply?'Theme saved and applied.':'Theme saved for later. The website is unchanged.');
  }catch(error){seasonReady=false;$('#websiteThemeStatus').textContent='Could not verify the theme save. Refresh to check.';$('#retrySeason').hidden=false;throw error}
  finally{editable.forEach(el=>el.disabled=false);seasonLoading=false}
 });
 syncSeasonControls();
};
$('#retrySeason').onclick=loadSeasonTheme;
themeCatalog.addEventListener('click',async event=>{
 const button=event.target.closest('button');if(!button)return;
 const edit=button.dataset.themeEdit;if(edit){openThemeEditor(edit);return}
 const id=button.dataset.theme;
 if(!seasonReady||seasonLoading||locked||$('#studio').hidden||!themeAPI.isID(id))return;
 const config=themePresets.get(id);
 if(!config){openThemeEditor(id);return}
 if(id===selectedTheme&&themeAPI.equal(config,activeThemeConfig))return;
 await run(async()=>{
  $('#websiteThemeStatus').textContent='Applying '+config.name+'…';$('#retrySeason').hidden=true;seasonLoading=true;syncSeasonControls();
  try{
   await checked(api.from('site_copy').upsert(activeThemeRows(id,config),{onConflict:'key'}));
   selectedTheme=await readSeasonTheme();
   if(selectedTheme!==id||!themeAPI.equal(activeThemeConfig,config))throw Error('Could not verify the theme switch. Refresh and try again.');
   signalThemeChange();seasonReady=true;$('#websiteThemeStatus').textContent=themeName(selectedTheme)+' is active on the website.';notify(themeName(selectedTheme)+' website theme applied.');
  }catch(error){seasonReady=false;$('#websiteThemeStatus').textContent='Could not verify the theme change. Refresh to check the active theme.';$('#retrySeason').hidden=false;throw error}
  finally{seasonLoading=false}
 });
 syncSeasonControls();
});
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
 if(reel){block.querySelector('img').src=studioCoverURL(reel);block.querySelector('span').textContent=(f.featured.value?'Selected: ':'Automatic: ')+reel.title;}
 else block.querySelector('img').removeAttribute('src');
}
packageForm.elements.featured.onchange=updateFeaturedPreview;
const DEFAULT_SERVICE='00000000-0000-4000-8000-000000000101',NEW_SERVICE='__new_service__';
function drawServiceTypeChoices(form,prefix){
 const field=form.elements.serviceType,previous=field.value,prior=prefix==='campaign'?campaigns.find(c=>c.id===form.elements.campaign.value):selectedPackageRow;
 options(field,[[prefix==='campaign'?'All service types':'Not specified',''],...serviceTypes.map(t=>[t.name,t.id]),['＋ Create service type…',NEW_SERVICE]]);
 if(prior?.service_type_id&&!serviceTypes.some(t=>t.id===prior.service_type_id)){field.add(new Option('Saved service type unavailable',prior.service_type_id));field.value=prior.service_type_id;}
 else if(previous===NEW_SERVICE)field.value=NEW_SERVICE;
 field.disabled=!serviceTypesReady;field.title=serviceTypesReady?'':'Service types unavailable. Refresh to retry.';
}
function serviceTypeValue(form){
 if(form.elements.serviceType.value===NEW_SERVICE)throw Error('Add the new service type or choose an existing option.');
 return form.elements.serviceType.value||null;
}
function setupServicePicker(form,prefix,changed=()=>{}){
 const field=form.elements.serviceType,box=$('#'+prefix+'ServiceCreate'),input=form.elements.customService;
 let previous='';
 field.addEventListener('change',()=>{
  if(field.value===NEW_SERVICE){box.hidden=false;input.focus();}
  else{previous=field.value;box.hidden=true;input.value='';changed();}
 });
 $('#'+prefix+'CancelService').onclick=()=>{field.value=previous;box.hidden=true;input.value='';changed()};
 $('#'+prefix+'CreateService').onclick=()=>run(async()=>{
  const name=input.value.trim();if(!name||name.length>60)throw Error('Enter a service type of 1–60 characters.');
  const data=await checked(api.rpc('create_service_type',{p_name:name}));
  const row=Array.isArray(data)?data[0]:data;
  serviceTypes=await checked(api.from('service_types').select('*').order('name'));
  drawServiceTypeChoices(packageForm,'package');drawServiceTypeChoices(campaignForm,'campaign');
  field.value=row.id;previous=row.id;box.hidden=true;input.value='';changed();notify('Service type added.');
 });
 // Clear the inline create form when selecting a different package/campaign.
 return value=>{field.value=value||'';previous=field.value;box.hidden=true;input.value=''};
}
const campaignForm=$('#campaignForm');
const setCampaignService=setupServicePicker(campaignForm,'campaign');
const setPackageService=setupServicePicker(packageForm,'package',()=>{updateOfferCampaignChoices();updateSeasonEdit()});
const campaignLive=c=>Date.parse(c.ends_at)>Date.now();
function campaignLabel(c){return c.name+(campaignLive(c)?'':' · Ended')+' · '+new Date(c.ends_at).toLocaleDateString()}
function campaignCount(c){return packages.filter(p=>p.special_campaign_id===c.id).length}
let campaignDraft=null;
function campaignCountdown(c){
 const seconds=Math.max(0,Math.ceil((Date.parse(c.ends_at)-Date.now())/1000));
 if(!seconds)return 'Ended';
 const days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60);
 return 'Active · '+(days?days+'d ':'')+(hours?hours+'h ':'')+(minutes?minutes+'m':'<1m')+' left';
}
function campaignDeadline(c){return new Date(c.ends_at).toLocaleString()}
function campaignServiceLabel(c){return !c.service_type_id?'All service types':serviceTypes.find(t=>t.id===c.service_type_id)?.name||'Saved service type'}
function updateCampaignClock(){
 for(const el of document.querySelectorAll('[data-campaign-clock]')){
  const c=campaigns.find(c=>c.id===el.dataset.campaignClock);if(c){el.textContent=campaignCountdown(c);el.classList.toggle('ended',!campaignLive(c))}
 }
 if(campaignDraft&&!campaignForm.hidden){
  $('#campaignStatus').textContent=campaignCountdown(campaignDraft)+' · '+(campaignLive(campaignDraft)?'Ends ':'Ended ')+campaignDeadline(campaignDraft)+' · '+campaignCount(campaignDraft)+' linked packages';
  $('#endCampaign').hidden=!campaignLive(campaignDraft);
 }
}
function openCampaignEditor(c=null){
 if(locked||!campaignsReady)return;
 campaignDraft=c?{...c}:null;
 const f=campaignForm.elements;
 f.campaign.value=c?.id||'';f.name.value=c?.name||'';f.days.value='';f.days.required=!c;setCampaignService(c?.service_type_id);
 $('#campaignFormTitle').textContent=c?'Edit campaign':'New campaign';
 $('#saveCampaign').textContent=c?'Save campaign':'Create campaign';
 $('#campaignDurationLabel').textContent=c?'Change duration (days from today)':'Duration (days)';
 f.days.placeholder=c?'Leave blank to keep deadline':'1–365';
 $('#campaignDurationHelp').textContent=c?'Leave blank to keep the exact current deadline. Enter a number only to restart the countdown from today.':'Choose 1–365 days.';
 $('#campaignStatus').textContent=c?'':'A new campaign starts when you save it.';
 $('#endCampaign').hidden=!c||!campaignLive(c);
 campaignForm.hidden=false;updateCampaignClock();
 campaignForm.scrollIntoView({block:'nearest'});f.name.focus({preventScroll:true});
}
function closeCampaignEditor(){
 campaignForm.hidden=true;campaignDraft=null;campaignForm.reset();setCampaignService('');
}
function drawCampaigns(){
 const list=$('#campaignList');list.replaceChildren();
 $('#campaignListStatus').textContent=!campaignsReady?'Campaigns unavailable. Refresh to retry.':campaigns.length?'':'No campaigns yet.';
 $('#newCampaign').disabled=!campaignsReady;
 for(const c of campaigns){
  const row=document.createElement('article');row.className='campaign-row';row.dataset.campaignId=c.id;
  const info=document.createElement('div');info.className='campaign-row-info';
  const title=document.createElement('strong');title.textContent=c.name;
  const status=document.createElement('span');status.dataset.campaignClock=c.id;status.className='campaign-clock';
  const detail=document.createElement('small');detail.textContent=campaignServiceLabel(c)+' · '+campaignCount(c)+' linked packages';
  const deadline=document.createElement('small');deadline.textContent='Deadline: '+campaignDeadline(c);
  info.append(title,status,detail,deadline);
  const edit=document.createElement('button');edit.type='button';edit.textContent='Edit';edit.setAttribute('aria-label','Edit campaign '+c.name);
  edit.onclick=()=>openCampaignEditor(c);row.append(info,edit);list.append(row);
 }
 updateCampaignClock();
}
$('#newCampaign').onclick=()=>openCampaignEditor();
$('#cancelCampaign').onclick=()=>{if(!locked)closeCampaignEditor()};
campaignForm.onsubmit=e=>{e.preventDefault();run(async()=>{
 if(!campaignsReady||campaignForm.hidden)throw Error('Campaigns unavailable. Refresh to retry.');
 const f=campaignForm.elements,c=campaignDraft;
 const name=f.name.value.trim();if(!name||name.length>80)throw Error('Enter an event name of 1–80 characters.');
 const days=f.days.value?seasonDuration(f.days):null;
 if(!c&&!days)throw Error('Enter campaign duration.');
 const type=serviceTypeValue(campaignForm);
 if(serviceTypesReady&&type&&c&&packages.some(p=>p.special_campaign_id===c.id&&p.service_type_id!==type))throw Error('Linked packages use a different service type. End their linked offers before changing this campaign.');
 if(c&&campaignCount(c)>0&&!confirm('Update this campaign for all '+campaignCount(c)+' linked packages?'))return;
 const result=await api.rpc(serviceTypesReady?'save_offer_campaign_typed':'save_offer_campaign',{p_id:c?.id??null,p_name:name,p_days:days,p_expected_updated_at:c?.updated_at??null,...(serviceTypesReady?{p_service_type:type}:{})});
 if(result.error){await refresh();throw result.error}
 await refresh();closeCampaignEditor();notify('Campaign saved.');
})};
$('#endCampaign').onclick=()=>run(async()=>{
 const c=campaignDraft;if(!c)return;
 const count=campaignCount(c);
 if(!confirm('End “'+c.name+'” for all '+count+' linked packages? Their regular prices will return.'))return;
 const result=await api.rpc('end_offer_campaign',{p_id:c.id,p_expected_updated_at:c.updated_at,p_expected_count:count});
 if(result.error){await refresh();throw result.error}
 await refresh();closeCampaignEditor();notify('Campaign ended. Regular prices restored.');
});
function updateOfferCampaignChoices(){
 const f=packageForm.elements,p=selectedPackageRow;
 options(f.offerCampaign,[['Individual offer',''],...campaigns.filter(c=>(campaignLive(c)&&(!c.service_type_id||c.service_type_id===(f.serviceType.value||null)))||c.id===p?.special_campaign_id).map(c=>[campaignLabel(c),c.id])]);
 if(p?.special_campaign_id&&!campaigns.some(c=>c.id===p.special_campaign_id))f.offerCampaign.add(new Option('Linked campaign unavailable',p.special_campaign_id));
}
packageForm.elements.offerCampaign.onchange=updateSeasonEdit;
function updateSeasonEdit(){
 const p=selectedPackageRow,f=packageForm.elements;
 $('#seasonStatus').textContent=seasonText(p);
 $('#applySeason').textContent=offerLive(p)?'Update offer':'Start special';
 $('#clearSeason').hidden=!p?.special_until;
 $('#applySeason').disabled=!!p&&(!activePackage(p)||(p.special_until&&p.special_price==null));
 f.offerPrice.disabled=!p||!activePackage(p);
 f.specialEvent.disabled=!p||!activePackage(p);
 const linked=!!f.offerCampaign.value;
 const campaign=campaigns.find(c=>c.id===f.offerCampaign.value);
 f.offerCampaign.disabled=!p||!activePackage(p)||!campaignsReady;
 $('#offerDuration').hidden=linked;f.renewDays.disabled=linked||!p;
 $('#offerCampaignInfo').hidden=!linked;
 $('#offerCampaignInfo').textContent=campaign?campaignLabel(campaign)+' · Campaign controls the deadline.':'Campaign unavailable.';
 if(linked&&(!campaign||!campaignLive(campaign)||(campaign.service_type_id&&campaign.service_type_id!==(f.serviceType.value||null))))$('#applySeason').disabled=true;
 f.specialEvent.disabled=linked||!p||!activePackage(p);
 const eventFields=$('#specialEventFields');eventFields.hidden=!p||linked;
 if(p&&eventFields.nextElementSibling!==f.offerPrice.closest('label'))f.offerPrice.closest('label').before(eventFields);
}
function packageFormMode(){
 const creating=selectedPackage===null;
 $('#packageFormTitle').textContent=creating?'New package':!activePackage(selectedPackageRow)?'Edit archived package':expiredPackage(selectedPackageRow)?'Edit expired package':'Edit package';

 $('#editSeasonFields').hidden=creating;packageForm.elements.renewDays.disabled=creating;
 updateSeasonEdit();
 $('#featuredFields').hidden=creating;
 packageForm.elements.featured.disabled=creating;
 $('#newPackageHelp').hidden=!creating;
 $('#newPackageHelp').textContent=packageEditorFromUpload?'Your new package will be automatically selected for this reel.':'Once created, choose this package when uploading a reel, or assign an existing featured reel.';
 $('#savePackage').textContent=creating?'Create package':'Save package';
 $('#clearPackage').textContent=creating?'Cancel':'Done';
}
function clearPackage(focus=false){
 selectedPackage=null;selectedPackageRow=null;
 const f=packageForm.elements;
 setPackageService(serviceTypesReady?DEFAULT_SERVICE:'');f.offerCampaign.value='';f.packageName.value='';f.price.value='';f.offerPrice.value='';f.description.value='';f.specialEvent.value='';f.featured.value='';f.renewDays.value='7';
 packageFormMode();updateFeaturedPreview();
 for(const item of document.querySelectorAll('#packageList article,#expiredPackageList article,#archivedPackageList article'))item.classList.remove('active');
 if(focus){packageForm.scrollIntoView({block:'center'});f.packageName.focus({preventScroll:true})}
}
const packageEditor=$('#packageEditor');
let packageEditorFromUpload=false;
function openPackageEditor(row=null,fromUpload=false){
 packageEditorFromUpload=fromUpload;
 if(row)choosePackage(row);else clearPackage();
 const notice=$('#notice');notice.hidden=true;packageEditor.append(notice);
 if(!packageEditor.open)packageEditor.showModal();
 packageEditor.scrollTop=0;packageForm.elements.packageName.focus({preventScroll:true});
}
function closePackageEditor(){if(!locked&&packageEditor.open)packageEditor.close()}
$('#newPackage').onclick=()=>openPackageEditor();
$('#newUploadPackage').onclick=()=>openPackageEditor(null,true);
$('#clearPackage').onclick=$('#closePackageEditor').onclick=closePackageEditor;
packageEditor.addEventListener('cancel',e=>{if(locked)e.preventDefault()});
packageEditor.addEventListener('close',()=>{
 document.querySelector('main').append($('#notice'));
 packageEditorFromUpload=false;
});

function choosePackage(p){
 if(!p){clearPackage();return}
 selectedPackage=p.id;selectedPackageRow=p;
 const f=packageForm.elements;
 setPackageService(p.service_type_id);updateOfferCampaignChoices();f.offerCampaign.value=p.special_campaign_id||'';
 f.packageName.value=p.name;
 f.price.value=p.price;f.offerPrice.value=(offerLive(p)||p.special_campaign_id)?p.special_price??p.price:'';
 f.description.value=p.description||'';f.specialEvent.value=offerLive(p)?p.special_event||'':'';
 f.featured.value=p.reel_id||'';f.renewDays.value=offerLive(p)?String(Math.max(1,Math.ceil((Date.parse(p.special_until)-Date.now())/86400000))):'7';
 packageFormMode();updateFeaturedPreview();
 for(const item of document.querySelectorAll('#packageList article,#expiredPackageList article,#archivedPackageList article'))item.classList.toggle('active',item.dataset.id===String(p.id));
}
function wholePrice(field){
 const price=Number(field.value);
 if(!field.value.trim()||!Number.isInteger(price)||price<0||price>999999)throw Error('Enter a whole rupee price between 0 and 999999.');
 return price;
}
function offerAmount(field,base){
 const price=wholePrice(field);
 if(base&&price>=Number(base.price))throw Error('Offer price must be lower than '+labelPrice(base.price)+'.');
 return price;
}
function eventName(f){
 const value=f.specialEvent.value.trim()||null;
 if(value&&value.length>80)throw Error('Event name must be 80 characters or fewer.');
 return value;
}
packageForm.onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  const f=packageForm.elements;
  const name=f.packageName.value.trim(),description=f.description.value.trim(),reel_id=f.featured.value||null;
  const price=wholePrice(f.price),type=serviceTypeValue(packageForm);
  if(!name||name.length>40)throw Error('Enter a package name of 1–40 characters.');
  if(description.length>500)throw Error('Description must be 500 characters or fewer.');
  if(!selectedPackageRow){
   const result=await checked(api.rpc(serviceTypesReady?'create_package_typed':'create_package',{p_name:name,p_price:price,p_description:description,...(serviceTypesReady?{p_service_type:type}:{})}));
   const row=Array.isArray(result)?result[0]:result;
   await refresh();
   if(packageEditorFromUpload){
    const created=packages.find(p=>String(p.id)===String(row?.id)&&availablePackage(p));
    if(!created){packageEditor.close();throw Error('Package was created but is not available for this reel. Select it after refreshing the list.')}
    fields.package_id.value=String(created.id);
    $('#uploadPackageHelp').textContent='';
    packageEditor.close();notify('Package created and selected.');return;
   }
   if(row?.id!=null)choosePackage(packages.find(p=>p.id===row.id));else clearPackage();
   notify('Package created. Edit this package to start a special offer.');return;
  }
  const prior=selectedPackageRow;
  const linkedCampaign=campaigns.find(c=>c.id===prior.special_campaign_id);
  if(serviceTypesReady&&linkedCampaign?.service_type_id&&linkedCampaign.service_type_id!==type)throw Error('This campaign requires a different service type. End the linked offer before changing the package service type.');
  if(prior.special_price!=null&&price<=prior.special_price)throw Error('End the offer first, or set a normal price higher than the special price.');
  let update=api.from('packages').update({name,price,description,reel_id,...(serviceTypesReady?{service_type_id:type}:{})}).eq('id',prior.id).eq('name',prior.name).eq('price',prior.price).eq('description',prior.description||'').eq('active',activePackage(prior));
  if(serviceTypesReady)update=prior.service_type_id?update.eq('service_type_id',prior.service_type_id):update.is('service_type_id',null);
  update=prior.reel_id?update.eq('reel_id',prior.reel_id):update.is('reel_id',null);
  update=prior.special_until?update.eq('special_until',prior.special_until):update.is('special_until',null);
  update=prior.special_price==null?update.is('special_price',null):update.eq('special_price',prior.special_price);
  const result=await update.select().single();
  if(result.error){if(result.error.code==='PGRST116'){await refresh();choosePackage(packages.find(p=>p.id===selectedPackage));throw Error('This package was edited elsewhere. The latest version has loaded; please try again.');}throw result.error;}
  await refresh();
  choosePackage(packages.find(p=>p.id===selectedPackage));
  notify('Package saved.');
 });
};
async function setSpecial(days){
 const p=selectedPackageRow,f=packageForm.elements;if(!p)return;
 if(days!=null&&((serviceTypesReady&&serviceTypeValue(packageForm)!==(p.service_type_id||null))||f.packageName.value.trim()!==p.name||Number(f.price.value)!==Number(p.price)||f.description.value.trim()!==(p.description||'')||(f.featured.value||null)!==(p.reel_id==null?null:String(p.reel_id))))throw Error('Save your regular package edits before updating the special offer.');
 const campaign=f.offerCampaign.value||null;
 const shared={p_id:p.id,p_expected_until:p.special_until??null,p_expected_price:p.price,p_expected_offer:p.special_price??null};
 let result;
 if(campaign||p.special_campaign_id){
  if(days!=null&&!campaign)throw Error('End the linked campaign offer first, then start an individual offer.');
  result=await api.rpc('set_package_campaign',{...shared,p_campaign:days==null?null:campaign,p_price:days==null?null:offerAmount(f.offerPrice,p),p_expected_campaign:p.special_campaign_id??null});
 }else result=await api.rpc('set_package_offer',{...shared,p_price:days==null?null:offerAmount(f.offerPrice,p),p_days:days,p_event:days==null?null:eventName(f)});

 if(result.error){await refresh();throw result.error}
 const value=Array.isArray(result.data)?result.data[0]:result.data;
 await refresh();choosePackage(packages.find(x=>x.id===value.id));
 notify(days==null?'Offer ended. Normal price restored.':'Special offer saved on this package. Normal price returns automatically.');
}
$('#applySeason').onclick=()=>run(()=>setSpecial(packageForm.elements.offerCampaign.value?1:seasonDuration(packageForm.elements.renewDays)));
$('#clearSeason').onclick=()=>run(()=>setSpecial(null));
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
async function togglePackage(p){
 const active=!activePackage(p);
 const result=await api.from('packages').update({active}).eq('id',p.id).eq('active',!active).select().single();
 if(result.error){if(result.error.code==='PGRST116'){await refresh();throw Error('This package changed elsewhere. Please try again.')}throw result.error}
 if(selectedPackageRow?.id===p.id)selectedPackageRow={...selectedPackageRow,active};
 await refresh();
 notify(active?(expiredPackage(p)?'Package restored but expired. Renew it or make it regular to show it again.':'Package restored.'):'Package archived. Its reels are unchanged.');
}
async function deletePackage(p){
 if(!confirm('Permanently delete package “'+p.name+'”? This removes only the package. Its published reels, thumbnails and videos will stay in the gallery; assigned reels will become unassigned. This cannot be undone.'))return;
 let request=api.from('packages').delete().eq('id',p.id).eq('name',p.name).eq('price',p.price).eq('description',p.description||'').eq('active',activePackage(p));
 request=p.reel_id?request.eq('reel_id',p.reel_id):request.is('reel_id',null);
 request=p.special_until?request.eq('special_until',p.special_until):request.is('special_until',null);
 request=p.special_event?request.eq('special_event',p.special_event):request.is('special_event',null);
  request=p.special_original_price==null?request.is('special_original_price',null):request.eq('special_original_price',p.special_original_price);
 const result=await request.select().single();
 if(result.error){
  if(result.error.code==='PGRST116'){await refresh();throw Error('This package changed elsewhere. Review the latest list before deleting.')}
  throw result.error;
 }
 if(selectedPackage===p.id)clearPackage();
 // Preserve any unsaved reel edits; only the confirmed foreign-key change is known.
 if(editing?.package_id===p.id)editing={...editing,package_id:null};
 await refresh();
 notify('Package deleted. Published reels are unchanged and have no deleted package assignment.');
}
$('#packageSearch').oninput=drawPackages;
let lastAvailability='';
function drawPackages(){
 const term=$('#packageSearch').value.trim().toLowerCase();
 const allActive=packages.filter(availablePackage),allExpired=packages.filter(p=>activePackage(p)&&expiredPackage(p)),allArchived=packages.filter(p=>visiblePackage(p)&&!activePackage(p));
 lastAvailability=packages.map(p=>availablePackage(p)+':'+offerLive(p)).join(',');
 const matches=p=>[p.name,p.description||''].join(' ').toLowerCase().includes(term);
 const visibleActive=allActive.filter(matches),visibleExpired=allExpired.filter(matches),visibleArchived=allArchived.filter(matches);
 $('#activePackageCount').textContent=String(visibleActive.length)+(term?' / '+allActive.length:'');
 $('#expiredPackageCount').textContent=String(visibleExpired.length)+(term?' / '+allExpired.length:'');
 $('#emptyExpired').hidden=!!visibleExpired.length;$('#emptyExpired').textContent=term?'No matching expired packages.':'No expired packages.';
 $('#archivedPackageCount').textContent=String(visibleArchived.length)+(term?' / '+allArchived.length:'');
 $('#emptyPackages').hidden=!!visibleActive.length;$('#emptyPackages').textContent=term?'No matching active packages.':'No active packages. Create one to get started.';
 $('#emptyArchive').hidden=!!visibleArchived.length;$('#emptyArchive').textContent=term?'No matching archived packages.':'No archived packages.';
 $('#packageOrderHelp').textContent=term?'Clear search to change the public package order.':'Move active packages up or down to change their order on the website.';
 $('#packageList').replaceChildren();$('#expiredPackageList').replaceChildren();$('#archivedPackageList').replaceChildren();
 for(const p of [...visibleActive,...visibleExpired,...visibleArchived]){
  const article=document.createElement('article'),info=document.createElement('div');
  article.dataset.id=p.id;
  article.classList.toggle('active',p.id===selectedPackage);
  const title=document.createElement('b'),tag=document.createElement('small'),button=document.createElement('button');
  title.textContent=p.name;
  const reel=featuredForPackage(p);
  tag.textContent=(offerLive(p)&&p.special_price!=null?labelPrice(p.price)+' → ':'')+labelPrice(packagePrice(p))+' / video'+(offerLive(p)&&p.special_event?' · '+p.special_event:'')+' · '+(reel?(p.reel_id?'Featured: ':'Automatic: ')+reel.title:'No video yet');
  const thumb=reel?new Image():document.createElement('span');
  if(reel){thumb.src=studioCoverURL(reel);thumb.alt='';thumb.loading='lazy';}else{thumb.className='reel-placeholder';thumb.textContent='◇';thumb.setAttribute('aria-hidden','true');}
  button.textContent='Edit';
  button.onclick=()=>{
   openPackageEditor(p);
  };
  info.append(tag,title);
  if(offerLive(p)||expiredPackage(p)){const season=document.createElement('span');season.className='season-chip'+(expiredPackage(p)?' expired':'');season.dataset.seasonId=p.id;season.textContent=seasonText(p);info.append(season);}
  const original=packages.find(row=>row.id===p.special_base_id);
  if(original){const linked=document.createElement('p');linked.className='linked-offer-caption';linked.textContent='Discount on '+original.name+' · Original '+labelPrice(original.price)+' / video';info.append(linked);}
  if(p.description){const description=document.createElement('p');description.className='package-description';description.textContent=p.description;info.append(description);}
  const toggle=document.createElement('button');toggle.type='button';toggle.textContent=activePackage(p)?'Archive':'Restore';toggle.className=activePackage(p)?'archive-package':'restore-package';toggle.setAttribute('aria-label',toggle.textContent+' '+p.name);toggle.onclick=()=>run(()=>togglePackage(p));
  const remove=document.createElement('button');remove.type='button';remove.textContent='Delete';remove.className='delete-package';remove.setAttribute('aria-label','Delete '+p.name);remove.onclick=()=>run(()=>deletePackage(p));
  const actions=document.createElement('div');actions.className='package-actions';actions.append(button,toggle,remove);info.append(actions);
  article.append(thumb,info);
  if(availablePackage(p)&&!term)article.append(orderControls('packages',packages,p,allActive));
  $(!activePackage(p)?'#archivedPackageList':expiredPackage(p)?'#expiredPackageList':'#packageList').append(article);
 }
}
// Reassign group and selector eligibility when a special expires while Studio is open.
function refreshSeasonClock(){
 if($('#studio').hidden||locked)return;
 updateCampaignClock();
 const availability=packages.map(p=>availablePackage(p)+':'+offerLive(p)).join(',');
 if(availability!==lastAvailability){
  updateUploadPackageChoices();
  options($('#packageFilter'),[['All packages',''],['No package','none'],...packages.filter(visiblePackage).map(p=>[packageLabel(p),p.id])]);
  packageFormMode();drawPackages();drawReels();
 }else{
  for(const el of document.querySelectorAll('[data-season-id]')){
   const p=packages.find(p=>String(p.id)===el.dataset.seasonId);
   if(p)el.textContent=seasonText(p);
  }
  if(selectedPackage!==null)updateSeasonEdit();
 }
}
setInterval(refreshSeasonClock,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSeasonClock()});
function options(select,list){
 const previous=select.value;
 select.replaceChildren(...list.map(([title,id])=>new Option(title,id)));
 if(list.some(([,id])=>String(id)===previous))select.value=previous;
}
function updatePlaceMode(focus=false){
 const isNew=fields.place.value===NEW_PLACE;
 $('#newPlaceField').hidden=!isNew;
 fields.new_place.disabled=!isNew;fields.new_place.required=isNew;
 if(isNew&&focus)fields.new_place.focus();
}
fields.place.onchange=()=>updatePlaceMode(true);
function updatePlaceChoices(){
 const previous=fields.place.value;
 fields.place.required=!editing||editing.place!=null;
 const names=places.map(p=>p.name);
 if(editing?.place&&!names.includes(editing.place))names.push(editing.place);
 options(fields.place,[[fields.place.required?'Select a place…':'No place',''],...names.sort((a,b)=>a.localeCompare(b)).map(name=>[name,name]),['＋ New Place…',NEW_PLACE]]);
 $('#placeHelp').textContent=names.length?'':'No saved places. Select New Place.';
 if(previous===NEW_PLACE)fields.place.value=NEW_PLACE;
 updatePlaceMode();
}
function selectedPlace(){
 const name=fields.place.value===NEW_PLACE?fields.new_place.value.trim():fields.place.value.trim();
 return places.find(p=>p.name.toLowerCase()===name.toLowerCase())?.name||name||null;
}
const placeForm=$('#placeForm');
$('#placeSearch').oninput=drawPlaces;
function drawPlaces(){
 const term=$('#placeSearch').value.trim().toLowerCase(),visible=places.filter(p=>p.name.toLowerCase().includes(term));
 $('#placeCount').textContent=String(visible.length)+(term?' / '+places.length:'');
 $('#emptyPlaces').hidden=!!visible.length;$('#emptyPlaces').textContent=term?'No matching places.':'No saved places yet.';
 $('#placeList').replaceChildren();
 for(const p of visible){
  const item=document.createElement('article'),name=document.createElement('b'),count=document.createElement('small');
  name.textContent=p.name;const n=reels.filter(r=>r.place===p.name).length;count.textContent=n+' '+(n===1?'reel':'reels');
  const info=document.createElement('div');info.className='place-row-info';info.append(name,count);
  const remove=document.createElement('button');remove.type='button';remove.className='delete-place';remove.textContent='Delete';remove.setAttribute('aria-label','Delete '+p.name);
  remove.onclick=()=>run(async()=>{
   const explanation=n?' This will remove the place label from '+n+' '+(n===1?'reel':'reels')+'. The videos will stay published.':' No reels use this place.';
   if(!confirm('Delete place “'+p.name+'”?'+explanation+' You can add the place again later.'))return;
   const result=await api.rpc('delete_place',{p_name:p.name,p_expected_reels:n});
   if(result.error){await refresh();throw result.error}
   if(editing?.place===p.name)editing={...editing,place:null};
   if(fields.place.value===p.name)fields.place.value='';
   await refresh();
   notify('Place deleted. '+(n?'The '+(n===1?'reel is':'reels are')+' still published.':''));
  });
  item.append(info,remove);$('#placeList').append(item);
 }
}
placeForm.onsubmit=e=>{
 e.preventDefault();run(async()=>{
  const field=placeForm.elements.placeName,name=field.value.trim();
  if(!name||name.length>120)throw Error('Enter a place of 1–120 characters.');
  const existing=places.some(p=>p.name.toLowerCase()===name.toLowerCase());
  const result=await checked(api.rpc('register_place',{p_name:name}));
  const row=Array.isArray(result)?result[0]:result;
  await refresh();field.value='';
  notify(existing?'Place already saved as '+row.name+'.':'Place added: '+row.name+'.');
 });
};
function updateReelDetailsMode(){
 // A legacy reel may have unknown details; preserve unknown values until filled in.
 fields.place.required=!editing||editing.place!=null;
 fields.package_id.required=!editing||editing.package_id!=null;
 $('#reelDetailsHelp').textContent='Per-video price comes from the selected package.';
}
function updateUploadPackageChoices(){
 const previous=fields.package_id.value;
 const choices=packages.filter(p=>availablePackage(p)||p.id===editing?.package_id);
 updateReelDetailsMode();
 options(fields.package_id,[[fields.package_id.required?'Select a package…':'No package',''],...choices.map(p=>[packageLabel(p),p.id])]);
 const unavailable=previous&&!choices.some(p=>String(p.id)===previous);
 $('#uploadPackageHelp').textContent=unavailable?'The selected package is no longer available. Choose another package.':choices.length?'':(fields.package_id.required?'No active packages yet. Tap New package to continue.':'No active packages yet. This existing reel may remain unassigned.');
}
async function refresh(){
 const initial=!homeLoaded;
 const [rows,offers,home,locationRows,campaignRows,serviceRows]=await Promise.all([
  checked(api.from('reels').select('*').order('sort_order').order('created_at',{ascending:false})),
  checked(api.from('packages').select('*').order('position').order('id')),
  initial?checked(api.from('homepage').select('*').eq('id',1).single()):null,
  checked(api.from('places').select('name').order('name')),
 Promise.resolve().then(()=>checked(api.from('offer_campaigns').select('*').order('ends_at',{ascending:false}))).catch(()=>null),
 Promise.resolve().then(()=>checked(api.from('service_types').select('*').order('name'))).catch(()=>null)
 ]);
 const isPackageClean=selectedPackageRow&&(packageForm.elements.serviceType.value||null)===(selectedPackageRow.service_type_id||null)&&packageForm.elements.packageName.value===selectedPackageRow.name&&Number(packageForm.elements.price.value)===selectedPackageRow.price&&packageForm.elements.description.value===(selectedPackageRow.description||'')&&(packageForm.elements.offerCampaign.value||null)===(selectedPackageRow.special_campaign_id||null)&&(packageForm.elements.featured.value||null)===(selectedPackageRow.reel_id||null)&&packageForm.elements.offerPrice.value===((offerLive(selectedPackageRow)||selectedPackageRow.special_campaign_id)?String(selectedPackageRow.special_price??selectedPackageRow.price):'')&&packageForm.elements.specialEvent.value===(offerLive(selectedPackageRow)?selectedPackageRow.special_event||'':'');

 reels=rows;packages=offers;places=locationRows;campaignsReady=Array.isArray(campaignRows);campaigns=campaignRows||[];serviceTypesReady=Array.isArray(serviceRows);serviceTypes=serviceRows||[];drawServiceTypeChoices(packageForm,'package');drawServiceTypeChoices(campaignForm,'campaign');drawCampaigns();updateOfferCampaignChoices();

 updatePlaceChoices();drawPlaces();
 if(initial){
  for(const key of ['headline','intro','cta'])homeForm.elements[key].value=home[key];
  previewHome();homeLoaded=true;
 }
 options($('#filter'),[['All sections',''],...[...new Set(rows.map(r=>r.section))].sort().map(s=>[s,s])]);
 options($('#packageFilter'),[['All packages',''],['No package','none'],...packages.filter(visiblePackage).map(p=>[packageLabel(p),p.id])]);
 updateUploadPackageChoices();
 options(packageForm.elements.featured,[['Automatic',''],...rows.map(r=>[r.title+' · '+r.section,r.id])]);
 if(initial)clearPackage();
 else if(isPackageClean)choosePackage(packages.find(p=>p.id===selectedPackage));
 else {packageFormMode();updateFeaturedPreview();}
 drawPackages();
 drawReels();
 void refreshEngagement();
}
function setGalleryFilters(open){
 $('#galleryFilters').hidden=!open;
 $('#toggleGalleryFilters').setAttribute('aria-expanded',String(open));
}
$('#toggleGalleryFilters').onclick=()=>setGalleryFilters($('#galleryFilters').hidden);
$('#resetGalleryFilters').onclick=()=>{$('#filter').value='';$('#packageFilter').value='';$('#reelSort').value='manual';drawReels()};
$('#search').oninput=$('#filter').onchange=$('#packageFilter').onchange=$('#reelSort').onchange=drawReels;
function drawReels(){
 const term=$('#search').value.toLowerCase().trim();
 const section=$('#filter').value;
 const category=$('#packageFilter').value,sort=$('#reelSort').value;
 const filters=Number(!!section)+Number(!!category)+Number(sort!=='manual');
 $('#filterCount').textContent=filters;$('#filterCount').hidden=!filters;
 const rows=reels.filter(r=>(!section||section===r.section)&&(!category||(category==='none'?r.package_id==null:String(r.package_id)===category))&&[r.title,r.section,r.place,r.description,packages.find(p=>p.id===r.package_id)?.name].join(' ').toLowerCase().includes(term));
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
  img.alt='';img.src=studioCoverURL(row);
  const name=document.createElement('b'),tag=document.createElement('small');
  name.textContent=row.title;const assignedPackage=packages.find(p=>p.id===row.package_id);tag.textContent=assignedPackage?packageLabel(assignedPackage):row.section;
  const details=document.createElement('div');details.className='reel-meta';
  const place=document.createElement('span');place.textContent=row.place||'Place not set';details.append(place);
  const pricePackage=packages.find(p=>p.id===row.package_id&&availablePackage(p));
  if(pricePackage){const amount=document.createElement('span');amount.className='reel-amount';amount.textContent=labelPrice(packagePrice(pricePackage))+' / video';details.append(amount);}
  const badge=document.createElement('div');badge.className='reel-engagement-count';badge.dataset.engagementId=row.id;badge.textContent=formatEngagement(engagementCounts.get(row.id));
  const manage=document.createElement('button');manage.type='button';manage.textContent='Engagement';manage.setAttribute('aria-label','Manage engagement for '+row.title);manage.onclick=()=>{if(!locked)openEngagement(row)};
  const update=document.createElement('button'),remove=document.createElement('button');
  update.textContent='Edit';update.onclick=()=>{if(!locked)edit(row)};
  remove.className='remove';remove.textContent='Remove';
  remove.onclick=()=>run(async()=>{
   if(!confirm('Remove “'+row.title+'” from the site and delete its uploaded files?'))return;
   await removePublishedReel(row);notify('Reel removed.');
  });
  info.append(tag,name,details,badge,update,manage,remove);article.append(img,info);if(canOrder)article.append(orderControls('reels',reels,row));$('#library').append(article);
 }
}
// Engagement data is aggregate-only; never fetch private visitor tokens.
const engagementCounts=new Map();
let engagementRequest=0,selectedEngagement=null,commentRequest=0,commentOffset=0,managedPrev=false,managedNext=false;
const PAGE_SIZE=50;
const engagementDialog=$('#engagementDialog'),commentList=$('#commentList');
const formatEngagement=data=>data?data.like_count.toLocaleString()+' likes · '+data.comment_count.toLocaleString()+' comments':'Likes and comments unavailable';
function parseCounts(row){
 if(!row||row.like_count==null||row.comment_count==null)return null;
 const like_count=Number(row.like_count),comment_count=Number(row.comment_count);
 return Number.isSafeInteger(like_count)&&like_count>=0&&Number.isSafeInteger(comment_count)&&comment_count>=0?{like_count,comment_count}:null;
}
function updateEngagementBadges(){
 for(const badge of document.querySelectorAll('[data-engagement-id]'))badge.textContent=formatEngagement(engagementCounts.get(badge.dataset.engagementId));
}
async function refreshEngagement(){
 const request=++engagementRequest,button=$('#refreshEngagement');button.disabled=true;
 const ids=reels.map(r=>r.id),fresh=new Map();
 try{
  for(let i=0;i<ids.length;i+=100){
   const data=await checked(api.rpc('gallery_engagement',{p_reel_ids:ids.slice(i,i+100)}));
   if(!Array.isArray(data))throw Error('Engagement counts unavailable');
   for(const row of data){const counts=parseCounts(row);if(counts&&ids.includes(row.reel_id))fresh.set(row.reel_id,counts)}
  }
  if(request!==engagementRequest)return;
  engagementCounts.clear();for(const [id,counts] of fresh)engagementCounts.set(id,counts);
 }catch(error){
  if(request!==engagementRequest)return;
  engagementCounts.clear();
 }finally{if(request===engagementRequest){button.disabled=false;updateEngagementBadges()}}
}
$('#refreshEngagement').onclick=refreshEngagement;
async function openEngagement(row){
 selectedEngagement=row;$('#engagementTitle').textContent='Engagement';$('#engagementSubtitle').textContent=row.title;
 commentOffset=0;
 if(!engagementDialog.open)engagementDialog.showModal();
 await loadComments();
}
function updateManagedCounts(row,counts){
 if(counts)engagementCounts.set(row.id,counts);else engagementCounts.delete(row.id);
 updateEngagementBadges();
 $('#managedLikes').textContent=counts?counts.like_count.toLocaleString():'—';
 $('#managedComments').textContent=counts?counts.comment_count.toLocaleString():'—';
 $('#resetLikes').disabled=!counts||counts.like_count===0||locked;
}
function syncEngagementButtons(){
 const counts=selectedEngagement&&engagementCounts.get(selectedEngagement.id);
 $('#resetLikes').disabled=locked||!counts||counts.like_count===0;
 $('#prevComments').disabled=locked||!managedPrev;$('#nextComments').disabled=locked||!managedNext;
}
async function loadComments(){
 const row=selectedEngagement;if(!row)return;
 const request=++commentRequest;
 $('#commentStatus').textContent='Loading comments…';
 commentList.replaceChildren();
 $('#managedLikes').textContent=$('#managedComments').textContent='—';
 managedPrev=managedNext=false;$('#resetLikes').disabled=$('#prevComments').disabled=$('#nextComments').disabled=true;
 $('#commentPage').textContent='';$('#refreshComments').disabled=true;
 try{
  const [countsResult,comments]=await Promise.all([
   checked(api.rpc('gallery_engagement',{p_reel_ids:[row.id]})),
   checked(api.from('reel_comments').select('id,reel_id,name,body,created_at,status').eq('reel_id',row.id).order('created_at',{ascending:false}).order('id',{ascending:false}).range(commentOffset,commentOffset+PAGE_SIZE-1))
  ]);
  if(request!==commentRequest||selectedEngagement?.id!==row.id)return;
  const counts=parseCounts(countsResult?.find(r=>r.reel_id===row.id));
  if(!counts||!Array.isArray(comments))throw Error('Engagement unavailable');
  if(commentOffset>0&&!comments.length){commentOffset=Math.max(0,commentOffset-PAGE_SIZE);return loadComments()}
  updateManagedCounts(row,counts);
  $('#commentStatus').textContent=comments.length?'Comments are public immediately. Remove unwanted comments below.':'No comments yet.';
  for(const c of comments){
   const item=document.createElement('article');item.className='managed-comment';
   const body=document.createElement('div'),author=document.createElement('b'),date=document.createElement('small'),text=document.createElement('p');
   author.textContent=c.name||'Anonymous';date.textContent=new Date(c.created_at).toLocaleString();text.textContent=c.body;
   body.append(author,date,text);
   const remove=document.createElement('button');remove.type='button';remove.className='engagement-delete';remove.textContent='Remove';remove.setAttribute('aria-label','Remove comment by '+author.textContent);
   remove.onclick=()=>run(async()=>{
    if(!confirm('Remove this public comment by '+author.textContent+'? This cannot be undone.'))return;
    await checked(api.from('reel_comments').delete().eq('id',c.id).eq('reel_id',row.id).select('id').single());
    await loadComments();$('#commentStatus').textContent='Comment removed.';
   });
   item.append(body,remove);commentList.append(item);
  }
  $('#commentPage').textContent=counts.comment_count?Math.min(commentOffset+1,counts.comment_count)+'–'+Math.min(commentOffset+comments.length,counts.comment_count)+' of '+counts.comment_count:'0 comments';
  managedPrev=commentOffset>0;managedNext=commentOffset+comments.length<counts.comment_count;syncEngagementButtons();
 }catch(error){
  if(request!==commentRequest)return;
  $('#commentStatus').textContent='Could not load engagement. Tap Refresh to try again.';
  updateManagedCounts(row,null);
 }finally{if(request===commentRequest)$('#refreshComments').disabled=false}
}
$('#closeEngagement').onclick=()=>engagementDialog.close();
engagementDialog.addEventListener('close',()=>{selectedEngagement=null;commentRequest++;commentList.replaceChildren()});
$('#refreshComments').onclick=loadComments;
$('#prevComments').onclick=()=>{commentOffset=Math.max(0,commentOffset-PAGE_SIZE);void loadComments()};
$('#nextComments').onclick=()=>{commentOffset+=PAGE_SIZE;void loadComments()};
$('#resetLikes').onclick=()=>run(async()=>{
 const row=selectedEngagement;if(!row)return;
 if(!confirm('Reset all likes on “'+row.title+'” to zero? Comments and other reels will not change. This cannot be undone.'))return;
 await checked(api.rpc('reset_reel_likes',{p_reel_id:row.id}));
 await loadComments();$('#commentStatus').textContent='Likes reset for this reel.';
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('#studio').hidden&&!$('#reels').hidden)void refreshEngagement()});
setInterval(()=>{if(!document.hidden&&!$('#studio').hidden&&!$('#reels').hidden&&!engagementDialog.open&&!locked)void refreshEngagement()},30000);

const mediaFile=(path,provider='supabase')=>path?{path,provider}:null;
const ownedMovie=row=>mediaFile(row?.movie,movieProvider(row));
// Keep both known mirrored sources for old links and fail-closed image deletion.
const ownedCover=row=>coverMirrored(row)?null:mediaFile(row?.cover);
const sameMedia=(a,b)=>a?.path===b?.path&&a?.provider===b?.provider;
async function r2MediaRequest(method,path,blob){
 const endpoint=r2MediaURL(path);
 if(!endpoint)throw Error('Cloudflare R2 is not connected.');
 const {session}=await checked(api.auth.getSession());
 if(!session?.access_token)throw Error('Sign in again to access Cloudflare R2.');
 const url=endpoint.replace('/media/','/upload/');
 const headers={Authorization:'Bearer '+session.access_token};
 if(blob)headers['Content-Type']=blob.type;
 const response=await fetch(url,{method,headers,body:blob,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
 const result=await response.json().catch(()=>null);
 if(!response.ok)throw Error(typeof result?.error==='string'?result.error:'Cloudflare media request failed.');
 return result;
}
async function cleanup(files){
 const supabase=files.filter(file=>file.provider==='supabase').map(file=>file.path);
 const r2=files.filter(file=>file.provider==='r2'&&/\.mp4$/.test(file.path));
 if(supabase.length){
  const {error}=await storage.remove(supabase);
  void refreshStorage();
  if(error)throw Error('Gallery updated. Check Supabase Storage for leftover files.');
 }
 if(r2.length){
  try{for(const file of r2)await r2MediaRequest('DELETE',file.path)}
  catch(error){throw Error('Gallery updated. Check Cloudflare R2 for leftover files. '+error.message)}
  finally{void refreshR2Storage()}
 }
}
// Target references by exact provider/path. Never assume the first page of the
// public gallery represents every possible reference to a stored object.
async function movieReferences(file,limit=2){
 const rows=await checked(api.from('reels').select('*').eq('movie',file.path).eq('movie_provider',file.provider).range(0,limit-1));
 if(!Array.isArray(rows))throw Error('Cannot verify video references');
 return rows;
}
async function mediaStillUsed(file){
 if((await movieReferences(file,1)).length)return true;
 if(file.provider==='supabase'){
  const rows=await checked(api.from('reels').select('id').eq('cover',file.path).range(0,0));
  if(!Array.isArray(rows))throw Error('Cannot verify thumbnail references');
  if(rows.length)return true;
 }
 return false;
}
async function cleanupUnused(files){
 const candidates=files.filter(Boolean).filter(file=>file.provider!=='r2'||/\.mp4$/.test(file.path)).filter((file,i,all)=>all.findIndex(f=>sameMedia(f,file))===i);
 for(const file of candidates){
  if(!await mediaStillUsed(file))await cleanup([file]);
 }
}
async function removePublishedReel(row){
 await checked(matching(api.from('reels').delete(),row).select().single());
 if(editing?.id===row.id){form.reset();videoDrop?.reset();}
 await refresh();
 await cleanupUnused([ownedMovie(row),ownedCover(row)]);
}

// Storage inventories are metadata only. Both providers have hard pagination
// bounds; if a listing cannot be completed, do not label partial rows or allow
// a destructive operation using an incomplete inventory.
const STORAGE_VIDEO_KEY=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.mp4$/;
const STORAGE_PAGE=25;
const videoInventory={supabase:{generation:0,page:0,items:[]},r2:{generation:0,page:0,items:[]}};
const inventoryElement=(provider,suffix)=>$('#'+provider+'Files'+suffix);
function assertInventoryFile(path,size){
 if(typeof path!=='string'||!STORAGE_VIDEO_KEY.test(path)||!Number.isSafeInteger(size)||size<0)throw Error('Unknown or invalid video metadata');
 return {path,size};
}
function uniqueInventory(files){
 const names=new Set();
 for(const file of files){if(names.has(file.path))throw Error('Storage list changed while loading. Refresh and try again.');names.add(file.path)}
 return files;
}
async function listSupabaseVideoFiles(){
 const files=[],limit=100,allNames=new Set();
 for(let offset=0;offset<10000;offset+=limit){
  const rows=await checked(storage.list('',{limit,offset,sortBy:{column:'name',order:'asc'}}));
  if(!Array.isArray(rows)||rows.length>limit)throw Error('Incomplete Supabase video list');
  for(const row of rows){
   if(typeof row?.name!=='string'||allNames.has(row.name))throw Error('Storage list changed while loading. Refresh and try again.');
   allNames.add(row.name);
   if(STORAGE_VIDEO_KEY.test(row.name))files.push(assertInventoryFile(row.name,row.metadata?.size));
  }
  if(rows.length<limit)return uniqueInventory(files);
 }
 throw Error('Supabase inventory exceeds the safe enumeration limit');
}
async function listR2VideoFiles(){
 const usage=r2UsageURL();if(!usage)throw Error('Cloudflare R2 is not connected');
 const url=new URL(usage);url.pathname=url.pathname.replace(/\/usage$/,'/videos');
 const {session}=await checked(api.auth.getSession());
 if(!session?.access_token)throw Error('Sign in again to access Cloudflare R2');
 const files=[],cursors=new Set();
 for(let page=0;page<40;page++){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  let json;
  try{
   const response=await fetch(url.href,{method:'GET',headers:{Authorization:'Bearer '+session.access_token,Accept:'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   if(!response.ok)throw Error('R2 video list unavailable');
   json=await response.json();
  }finally{clearTimeout(timeout)}
  if(!Array.isArray(json?.files)||json.files.length>250)throw Error('Incomplete R2 video list');
  for(const file of json.files)files.push(assertInventoryFile(file?.path,file?.size));
  if(json.nextCursor===null)return uniqueInventory(files);
  if(typeof json.nextCursor!=='string'||!json.nextCursor||json.nextCursor.length>4096||cursors.has(json.nextCursor))throw Error('Incomplete R2 video list');
  cursors.add(json.nextCursor);url.searchParams.set('cursor',json.nextCursor);
 }
 throw Error('R2 inventory exceeds the safe enumeration limit');
}
function readVideoFiles(provider){return provider==='r2'?listR2VideoFiles():listSupabaseVideoFiles()}
async function reelLinkInventory(){
 const result=[],ids=new Set(),limit=250;
 for(let offset=0;offset<10000;offset+=limit){
  const rows=await checked(api.from('reels').select('id,title,movie,movie_provider').order('id').range(offset,offset+limit-1));
  if(!Array.isArray(rows)||rows.length>limit)throw Error('Cannot verify reel links');
  for(const row of rows){if(!row?.id||ids.has(row.id))throw Error('Gallery changed while loading');ids.add(row.id);result.push(row)}
  if(rows.length<limit)return result;
 }
 throw Error('Reel list exceeds the safe enumeration limit');
}
function drawVideoInventory(provider){
 const state=videoInventory[provider],list=inventoryElement(provider,'List'),pages=inventoryElement(provider,'Pages');
 list.replaceChildren();pages.hidden=state.items.length<=STORAGE_PAGE;
 const totalPages=Math.max(1,Math.ceil(state.items.length/STORAGE_PAGE));state.page=Math.min(state.page,totalPages-1);
 inventoryElement(provider,'Page').textContent=(state.page+1)+' / '+totalPages;
 inventoryElement(provider,'Prev').disabled=state.page===0;
 inventoryElement(provider,'Next').disabled=state.page>=totalPages-1;
 for(const file of state.items.slice(state.page*STORAGE_PAGE,(state.page+1)*STORAGE_PAGE)){
  const article=document.createElement('article'),details=document.createElement('div'),title=document.createElement('b'),key=document.createElement('small'),meta=document.createElement('p'),remove=document.createElement('button');
  article.dataset.videoPath=file.path;details.className='inventory-file-details';
  title.textContent=file.links.length===1?file.links[0].title:file.links.length>1?'Shared video ('+file.links.length+' reels)':'Unreferenced video';
  key.textContent=file.path;
  meta.textContent=providerName(provider)+' · '+storageAmount(file.size)+' · '+(file.links.length===1?'Published reel':file.links.length>1?'Remove individual reels in Gallery first':'Not linked to a published reel');
  remove.type='button';remove.textContent='Delete';
  remove.setAttribute('aria-label','Delete '+providerName(provider)+' video '+(file.links.length===1?file.links[0].title:file.path));
  remove.disabled=file.links.length>1;
  remove.onclick=()=>run(()=>deleteInventoryVideo(provider,file));
  details.append(title,key,meta);article.append(details,remove);list.append(article);
 }
}
async function refreshVideoInventory(provider){
 const state=videoInventory[provider],generation=++state.generation,status=inventoryElement(provider,'Status'),button=inventoryElement(provider,'Refresh');
 state.items=[];drawVideoInventory(provider);button.disabled=true;status.classList.remove('error');
 status.textContent='Checking '+providerName(provider)+' video metadata…';
 try{
  if(provider==='r2'&&!window.VW_R2_ENDPOINT){status.textContent='Not connected. R2 video list is unavailable.';return false}
  if(!await checked(api.rpc('is_editor')))throw Error('Editor access required');
  const [files,links]=await Promise.all([readVideoFiles(provider),reelLinkInventory()]);
  if(generation!==state.generation)return false;
  const byPath=new Map();
  for(const row of links){if(movieProvider(row)!==provider||!row.movie)continue;if(!byPath.has(row.movie))byPath.set(row.movie,[]);byPath.get(row.movie).push(row)}
  state.items=files.map(file=>({...file,links:byPath.get(file.path)||[]}));
  drawVideoInventory(provider);
  status.textContent=files.length?files.length+' '+(files.length===1?'video':'videos')+' · Only files verified in this storage listing.':'No uploaded videos in this provider.';
  return true;
 }catch(error){
  if(generation!==state.generation)return false;
  status.classList.add('error');status.textContent='Could not load a complete '+providerName(provider)+' video list. Try Refresh.';
  return false;
 }finally{if(generation===state.generation)button.disabled=false}
}
for(const provider of ['supabase','r2']){
 inventoryElement(provider,'Refresh').onclick=()=>refreshVideoInventory(provider);
 inventoryElement(provider,'Prev').onclick=()=>{videoInventory[provider].page--;drawVideoInventory(provider)};
 inventoryElement(provider,'Next').onclick=()=>{videoInventory[provider].page++;drawVideoInventory(provider)};
}
async function deleteInventoryVideo(provider,file){
 if(file.links.length>1)return;
 const linked=file.links[0]||null,named=providerName(provider);
 const message=linked?'Remove the published reel “'+linked.title+'” from the website and delete its unused uploaded files? This '+named+' video ('+storageAmount(file.size)+') will be removed only if no other reel uses it.':'Permanently delete this unreferenced '+named+' video? '+file.path+' ('+storageAmount(file.size)+'). Check the filename: this cannot be undone.';
 if(!confirm(message))return;
 let failure=null;
 try{
  if(!await checked(api.rpc('is_editor')))throw Error('Editor access required');
  // Verify the exact object still exists at the displayed size, then check
  // current references just before the action (the R2 Worker rechecks too).
  const current=(await readVideoFiles(provider)).find(item=>item.path===file.path);
  if(!current||current.size!==file.size)throw Error('The storage file changed or is missing. Refresh and review it again.');
  const target={path:file.path,provider},refs=await movieReferences(target);
  if(linked){
   if(refs.length!==1||refs[0].id!==linked.id||refs[0].title!==linked.title)throw Error('This video’s reel links changed. Refresh and review it again.');
   await removePublishedReel(refs[0]);
  }else{
   if(refs.length||await mediaStillUsed(target))throw Error('This video is now used by a reel. Refresh and review it again.');
   await cleanup([target]);
  }
 }catch(error){failure=error}
 const verified=await refreshVideoInventory(provider);
 void refreshStorage();void refreshR2Storage();
 if(linked)void refreshVideoInventory(provider==='r2'?'supabase':'r2');
 if(failure)throw failure;
 if(!verified||videoInventory[provider].items.some(item=>item.path===file.path))throw Error('Removal could not be verified in storage. Refresh and check the file before trying again.');
 notify(linked?'Reel removed and video deletion verified.':'Video deletion verified.');
}
form.onsubmit=e=>{
 e.preventDefault();
 if(wizardStep!==4){nextWizard();return}
 run(async()=>{
  const prior=editing;
  const title=fields.title.value.trim();
  const place=selectedPlace(),description=fields.description.value.trim();
  const package_id=fields.package_id.value===''?null:Number(fields.package_id.value);
  const section=selectedSection(prior,package_id);
  if((!prior||prior.place!=null)&&!place)throw Error('Enter a place.');
  if(place&&place.length>120)throw Error('Place must be 120 characters or fewer.');
  if(description.length>1000)throw Error('Description must be 1000 characters or fewer.');
  if((!prior||prior.package_id!=null)&&package_id==null)throw Error('Choose a package.');
  if(package_id!=null&&!packages.some(p=>p.id===package_id&&(availablePackage(p)||p.id===prior?.package_id)))throw Error('Choose an available package.');
  const source=fields.movie.files[0],image=chosenThumbnail();
  if(source&&(prepared?.source!==source||prepared.limit!==target()))throw Error('Finish preparing the video or remove it first.');
  const file=source?prepared.file:null;
  const youtube=!file&&keepLegacy()?prior.youtube:null;
  if(!title)throw Error('Enter a title.');
  if(!image&&(thumbnailMode.value!=='keep'||!prior))throw Error('Choose or generate a thumbnail before publishing.');
  if(!file&&!prior?.movie&&!youtube)throw Error('Choose a video to upload.');
  if(file&&(!file.size||file.size>50000000||file.type!=='video/mp4'))throw Error('Choose an MP4 up to 50 MB.');
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[image?.type];
  if(image&&(!ext||!image.size||image.size>5000000))throw Error('Choose a JPG, PNG or WebP thumbnail up to 5 MB.');
  const chosenProvider=file?selectedVideoProvider():null;
  const added=[];
  async function upload(blob,suffix,provider='supabase',path=crypto.randomUUID()+'.'+suffix){
   // Remember the candidate before network I/O: a lost response may still
   // have committed the object. Cleanup checks that no saved reel uses it.
   added.push(mediaFile(path,provider));
   if(provider==='r2'){
    try{
     const result=await r2MediaRequest('PUT',path,blob);
     if(result?.key!==path||result.size!==blob.size)throw Error('Cloudflare did not confirm the entire media upload.');
    }finally{void refreshR2Storage()}
   }else{
    try{await checked(storage.upload(path,blob,{contentType:blob.type,cacheControl:'31536000',upsert:false}));}
    finally{void refreshStorage()}
   }
   return path;
  }
  let row;
  resetWizardResult();beginPublication(1+Number(!!image)+Number(!!file));
  const editable=[...form.querySelectorAll('input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')];
  editable.forEach(el=>el.disabled=true);
  try{
   let cover=prior?.cover,cover_r2_path=coverMirrored(prior)?prior.cover:null,movie=prior?.movie??null,movie_provider=movieProvider(prior);
   if(image){
    publicationPhase('Uploading thumbnail…',mb(image.size)+' · Keep this tab open.');
    // Always keep the compatibility copy so an older cached website/share
    // Worker still renders newly uploaded thumbnails. R2 is primary only
    // after its upload has confirmed the exact same filename and byte size.
    cover=await upload(image,ext);cover_r2_path=null;
    if(window.VW_R2_ENDPOINT){
     try{await upload(image,ext,'r2',cover);cover_r2_path=cover}
     catch{publicationPhase('Thumbnail saved…','R2 unavailable; using the Supabase compatibility copy.')}
    }
    publicationStepDone();
   }
   if(file){
    movie_provider=chosenProvider;
    publicationPhase('Uploading video…',mb(file.size)+' · '+(movie_provider==='r2'?'Cloudflare R2':'Supabase')+' · Keep this tab open.');
    movie=await upload(file,'mp4',movie_provider);publicationStepDone();
   }
   publicationPhase(prior?'Saving reel changes…':'Publishing reel…','Waiting for the gallery database.');
   row={title,section,youtube,cover,cover_r2_path,movie,movie_provider,package_id,place,description};
   if(!prior)row.sort_order=Math.max(-1,...reels.map(r=>r.sort_order||0))+1;
   const db=api.from('reels');
   const result=await (prior?matching(db.update(row),prior):db.insert(row)).select().single();
   if(result.error)throw result.error;
   publicationStepDone();
  }catch(error){
   publicationFinished(false,'Publication not confirmed',publishDone+' of '+publishTotal+' steps confirmed. Check your connection and Gallery before retrying.');
   // Only remove files confirmed to be unreferenced after a failed request.
   if(added.length)await cleanupUnused(added);
   throw error;
  }finally{editable.forEach(el=>el.disabled=false);updatePlaceMode();syncSourceMode()}
  form.reset();videoDrop?.reset();
  publicationFinished(true,prior?'Reel updated':'Reel published',publishTotal+' of '+publishTotal+' steps confirmed. Your changes are saved.');
  $('#wizardResult').append(publicationBox);$('#wizardResult').hidden=false;
  await refresh();
  if(prior)await cleanupUnused([ownedMovie(prior),ownedCover(prior)].filter(p=>p&&!sameMedia(p,ownedMovie(row))&&!sameMedia(p,ownedCover(row))));
  notify(prior?'Reel updated in Gallery.':'Published. Your reel is now in Gallery.');
 });
};

// Restore only after all Studio functions and controls are initialized.
resetStorageChoice();syncSourceMode();setThumbnailMode('frame');showWizardStep(1,false);void restoreRecovery().then(handled=>{if(!handled)restoreSession()});
