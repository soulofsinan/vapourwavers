/* Anonymous browser engagement. Only the published API key and opaque random
   token are sent; no account, device fingerprint or personal identifier. */
(()=>{
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const validId=id=>typeof id==='string'&&uuid.test(id);
 const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
 let identity;
 function randomToken(){
  if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  const s=[...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');
  return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join('-');
 }
 function browserIdentity(){
  if(identity)return identity;
  const fresh=randomToken();let token=fresh;
  try{
   const key='vw.engagement.token';
   const stored=localStorage.getItem(key);if(validId(stored)&&stored!=='00000000-0000-0000-0000-000000000000')token=stored;
   localStorage.setItem(key,token);
   if(localStorage.getItem(key)!==token)throw Error('Storage unavailable');
   return identity={token,writable:true};
  }catch{return identity={token:fresh,writable:false}}
 }
 async function rpc(name,args){
  const {url,key}=window.vapour;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(args),cache:'no-store',signal:controller.signal});
   const payload=await response.json().catch(()=>null);
   if(!response.ok){
    const error=Error('Engagement unavailable');
    error.rateLimited=response.status===429||payload?.code==='PT429'||/too many interactions|rate limit/i.test(payload?.message||'');
    throw error;
   }
   return payload;
  }finally{clearTimeout(timer)}
 }
 async function gallery(ids){
  const result=new Map(),unique=[...new Set(ids.filter(validId))];
  for(let i=0;i<unique.length;i+=100){
   const batch=unique.slice(i,i+100);
   try{
    const rows=await rpc('gallery_engagement',{p_reel_ids:batch});
    if(!Array.isArray(rows))continue;
    for(const row of rows)if(batch.includes(row?.reel_id)&&count(row.like_count)!==null)result.set(row.reel_id,{like_count:row.like_count,comment_count:count(row.comment_count)});
   }catch{/* Failed batches remain unknown, never displayed as zeros. */}
  }
  return result;
 }
 async function read(id){
  const result=await rpc('reel_engagement',{p_reel_id:id,p_token:browserIdentity().token});
  if(!result||count(result.like_count)===null||count(result.comment_count)===null||typeof result.liked!=='boolean'||!Array.isArray(result.comments))throw Error('Invalid engagement response');
  return result;
 }
 async function like(id,liked){
  const identity=browserIdentity();if(!identity.writable)throw Error('Storage unavailable');
  const result=await rpc('set_reel_like',{p_reel_id:id,p_token:identity.token,p_liked:liked});
  if(count(result?.like_count)===null||typeof result.liked!=='boolean')throw Error('Invalid like response');
  return result;
 }
 async function comment(id,name,body){
  const identity=browserIdentity();if(!identity.writable)throw Error('Storage unavailable');
  const result=await rpc('submit_reel_comment',{p_reel_id:id,p_token:identity.token,p_name:name||null,p_body:body});
  if(result?.status!=='published')throw Error('Comment not confirmed');
 }
 window.vwEngagement={validId,browserIdentity,read,like,comment,gallery};
})();
