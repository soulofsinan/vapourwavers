(()=>{
 const like=$('.reel-like'),comments=$('.reel-comments'),panel=$('.engagement-dialog');
 if(!like||!comments||!panel)return;
 const likeCount=$('.reel-like-count'),commentCount=$('.reel-comment-count'),list=$('.engagement-comments-list'),status=$('.engagement-status');
 const form=$('.engagement-form'),name=$('#engagement-name'),body=$('#engagement-body'),submit=$('.engagement-submit'),close=$('.engagement-close'),refresh=$('.engagement-refresh'),notice=$('.reel-engagement-notice');
 let id=null,current=null,sequence=0,loading=false,writeable=false,noticeTimer,commentsError=false;
 const pendingLikes=new Set(),pendingComments=new Set();
 const setText=(element,key)=>{element.hidden=!key;if(key)siteCopy.bind(element,key);else siteCopy.clear(element)};
 function inform(key){
  clearTimeout(noticeTimer);setText(notice,key);noticeTimer=setTimeout(()=>setText(notice,''),4500);
 }
 function controls(){
  const active=vwEngagement.validId(id),liked=current?.liked===true;
  like.hidden=comments.hidden=!active;
  like.disabled=!active||!current||!writeable||loading||pendingLikes.has(id);
  comments.disabled=!active;
  like.setAttribute('aria-pressed',String(liked));
  siteCopy.attr(like,'aria-label',liked?'engagement_unlike':'engagement_like');
  siteCopy.attr(like,'title',liked?'engagement_unlike':'engagement_like');
  siteCopy.clear(likeCount,current?String(current.like_count):'');likeCount.hidden=!current;
  siteCopy.clear(commentCount,current?String(current.comment_count):'');commentCount.hidden=!current;
  submit.disabled=!writeable||!id||pendingComments.has(id)||!body.value.trim()||Array.from(body.value.trim()).length>500;
  refresh.disabled=loading||pendingComments.has(id);
  name.disabled=body.disabled=!writeable||pendingComments.has(id);
 }
 function renderList(){
  if(!panel.open)return;
  list.replaceChildren();
  if(!current){setText(status,loading?'engagement_loading':'engagement_unavailable');return}
  if(!current.comments.length){
   const p=document.createElement('p');p.className='engagement-empty';siteCopy.bind(p,'engagement_no_comments');list.append(p);
  }
  for(const item of current.comments){
   if(!item||typeof item.body!=='string')continue;
   const article=document.createElement('article'),avatar=document.createElement('span'),detail=document.createElement('div'),author=document.createElement('strong'),text=document.createElement('p');
   const displayName=typeof item.name==='string'&&item.name.trim()?item.name:'Anonymous';
   avatar.className='engagement-avatar';avatar.setAttribute('aria-hidden','true');avatar.textContent=Array.from(displayName.trim())[0]?.toLocaleUpperCase()||'•';
   author.textContent=displayName;text.textContent=item.body;
   detail.append(author,text);
   const date=new Date(item.created_at);if(Number.isFinite(date.getTime())){
    const stamp=document.createElement('time');stamp.dateTime=date.toISOString();stamp.textContent=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'}).format(date);detail.append(stamp);
   }
   article.append(avatar,detail);list.append(article);
  }
  if(current.comment_count>current.comments.length){
   const limited=document.createElement('p');limited.className='engagement-empty';siteCopy.bind(limited,'engagement_recent_comments');list.append(limited);
  }
  if(commentsError)setText(status,'engagement_unavailable');else if(!writeable)setText(status,'engagement_storage');else if(!pendingComments.has(id))setText(status,'');
 }
 async function read({showError=true}={}){
  if(!vwEngagement.validId(id)||pendingLikes.has(id)||pendingComments.has(id))return;
  const target=id,request=++sequence;loading=true;commentsError=false;controls();
  if(panel.open&&!current)renderList();
  try{
   const result=await vwEngagement.read(target);if(id!==target||request!==sequence)return;
   current=result;commentsError=false;renderList();
  }catch{
   if(id!==target||request!==sequence)return;
   commentsError=true;
   if(panel.open&&showError) setText(status,'engagement_unavailable');
   else if(showError&&!current)inform('engagement_load_error');
  }finally{
   if(id===target&&request===sequence){loading=false;controls();if(panel.open&&!current)renderList()}
  }
 }
 function select(reelId){
  const valid=vwEngagement.validId(reelId)?reelId:null;
  if(valid===id)return;
  if(panel.open)panel.close();
  id=valid;current=null;sequence++;loading=false;commentsError=false;body.value='';setText(notice,'');setText(status,'');
  try{writeable=!!id&&vwEngagement.browserIdentity().writable}catch{writeable=false}
  controls();if(id){if(!writeable)inform('engagement_storage');read()}
 }
 function open(){
  if(!id)return;
  panel.showModal();setText(status,'');renderList();controls();read();
 }
 function viewport(){
  const vv=window.visualViewport;
  panel.style.setProperty('--engagement-viewport-height',(vv?.height||window.innerHeight)+'px');
  panel.style.setProperty('--engagement-keyboard-offset',Math.max(0,window.innerHeight-(vv?.height||window.innerHeight)-(vv?.offsetTop||0))+'px');
 }
 async function setLiked(desired,target=id){
  if(target!==id||!vwEngagement.validId(target)||!writeable||pendingLikes.has(target))return false;
  // Double tap is an idempotent LIKE, while the explicit button still toggles.
  if(current?.liked===desired)return desired;
  // An intentional double tap may arrive during an initial count refresh.
  // Invalidate that read before the idempotent write, then re-read if needed.
  if(loading){sequence++;loading=false}
  pendingLikes.add(target);controls();setText(notice,'');
  try{
   const result=await vwEngagement.like(target,desired);
   if(id===target&&current){current={...current,...result};controls()}
   return result.liked===desired;
  }catch(error){if(id===target)inform(error.rateLimited?'engagement_rate':'engagement_like_error');return false}
  finally{pendingLikes.delete(target);if(id===target){controls();if(!current)read()}}
 }
 like.addEventListener('click',()=>{if(!like.disabled&&current)void setLiked(!current.liked)});
 comments.addEventListener('click',open);close.addEventListener('click',()=>panel.close());
 panel.addEventListener('click',event=>{if(event.target===panel){const r=panel.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)panel.close()}});
 panel.addEventListener('close',()=>{if(id)comments.focus({preventScroll:true})});
 refresh.addEventListener('click',()=>read());body.addEventListener('input',controls);
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const text=body.value.trim(),displayName=name.value.trim();
  if(!id||!writeable||!text||Array.from(text).length>500||Array.from(displayName).length>60||pendingComments.has(id))return;
  const target=id;pendingComments.add(target);sequence++;loading=false;controls();setText(status,'engagement_posting');
  try{
   await vwEngagement.comment(target,displayName,text);
   pendingComments.delete(target);
   if(id!==target)return;
   body.value='';await read({showError:false});
   if(id===target)setText(status,commentsError?'engagement_posted_refresh':'engagement_posted');
  }catch(error){if(id===target)setText(status,error.rateLimited?'engagement_rate':'engagement_comment_error')}
  finally{pendingComments.delete(target);if(id===target)controls()}
 });
 window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',viewport);window.addEventListener('resize',viewport);viewport();
 window.addEventListener('sitecopychange',controls);
 window.reelEngagement={select,refresh:()=>{if(id&&!loading&&!panel.open)read({showError:false})},isOpen:()=>panel.open,likeOnly:target=>setLiked(true,target)};
 controls();
})();
