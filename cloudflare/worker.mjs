// Vapourwavers private Standard R2 bucket binding: MEDIA.
const CAP=8_000_000_000, MAX_UPLOAD=50_000_000;
const LOCK='__vapourwavers_upload_lock';
const ORIGIN='https://soulofsinan.github.io';
const SUPABASE='https://hcxxcqytnkdvdztnonjw.supabase.co';
const APIKEY='sb_publishable_4q2xwGO4aDCN3xZXa9Ru5A_tdsmHLn6';
const KEY=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.mp4$/;
const IMAGE_KEY=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpg|jpeg|png|webp)$/;
const validMedia=key=>typeof key==='string'&&(KEY.test(key)||IMAGE_KEY.test(key));
const mediaType=key=>KEY.test(key)?'video/mp4':key.endsWith('.png')?'image/png':key.endsWith('.webp')?'image/webp':'image/jpeg';
const mediaCache=key=>KEY.test(key)?'public, max-age=3600':'public, max-age=31536000, immutable';
const MAX_IMAGE_UPLOAD=5_000_000;
const newOnly=()=>new Headers({'If-None-Match':'*'});
const publicHeaders=()=>new Headers({'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'Content-Length,Content-Range,Accept-Ranges,ETag','X-Content-Type-Options':'nosniff'});
const adminHeaders=()=>new Headers({'Access-Control-Allow-Origin':ORIGIN,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'});
function json(status,content){const h=adminHeaders();h.set('Content-Type','application/json');return new Response(JSON.stringify(content),{status,headers:h})}
function publicProblem(status,content,headers=publicHeaders()){return new Response(content,{status,headers})}
async function authorized(request){
 const token=request.headers.get('Authorization');
 if(!token||!/^Bearer [A-Za-z0-9._-]+$/.test(token))return null;
 const response=await fetch(SUPABASE+'/rest/v1/rpc/is_editor',{method:'POST',headers:{apikey:APIKEY,Authorization:token,'Content-Type':'application/json'},body:'{}',redirect:'error'});
 if(!response.ok||await response.json()!==true)return null;
 return token;
}
async function usage(bucket){
 let used=0,cursor,count=0;
 for(let page=0;page<40;page++){
  const result=await bucket.list({limit:1000,cursor});
  for(const entry of result.objects){
   if(!Number.isSafeInteger(entry.size)||entry.size<0)throw Error('Unknown bucket size');
   if(entry.key!==LOCK){used+=entry.size;count++}
  }
  if(!Number.isSafeInteger(used))throw Error('Invalid bucket size');
  if(!result.truncated)return {usedBytes:used,limitBytes:CAP,objectCount:count};
  if(!result.cursor||result.cursor===cursor)throw Error('Incomplete bucket listing');
  cursor=result.cursor;
 }
 throw Error('Bucket listing exceeds safety limit');
}
async function videoInventory(bucket,cursor){
 if(cursor!=null&&(typeof cursor!=='string'||!cursor||cursor.length>4096))return json(400,{error:'Invalid inventory cursor'});
 const page=await bucket.list({limit:250,cursor:cursor||undefined});
 if(!Array.isArray(page.objects))throw Error('Incomplete video listing');
 const files=[];
 for(const object of page.objects){
  if(!KEY.test(object.key))continue;
  if(!Number.isSafeInteger(object.size)||object.size<0)throw Error('Unknown video size');
  files.push({path:object.key,size:object.size});
 }
 if(page.truncated&&(!page.cursor||page.cursor===cursor))throw Error('Incomplete video listing');
 return json(200,{files,nextCursor:page.truncated?page.cursor:null});
}
async function locked(bucket,operation){
 // Fail closed on a stale lock; no automatic expiry during in-flight uploads.
 const lock=await bucket.put(LOCK,new Uint8Array(0),{onlyIf:newOnly(),storageClass:'Standard'});
 if(!lock)return json(409,{error:'Another upload or removal is in progress. Retry later.'});
 try{return await operation()}finally{await bucket.delete(LOCK)}
}
function parseRange(value,total){
 if(!value)return null;
 const m=/^bytes=(\d*)-(\d*)$/.exec(value);
 if(!m||(!m[1]&&!m[2]))return null;
 if(!m[1]){
  const suffix=Number(m[2]);
  if(!Number.isSafeInteger(suffix)||suffix<=0||total===0)return false;
  const length=Math.min(total,suffix);return {offset:total-length,length};
 }
 const offset=Number(m[1]),end=m[2]?Number(m[2]):total-1;
 if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(end)||offset>=total||end<offset)return false;
 return {offset,length:Math.min(end,total-1)-offset+1};
}
function mediaHeaders(obj,range,key){
 const h=publicHeaders();
 h.set('Content-Type',mediaType(key));h.set('Cache-Control',mediaCache(key));
 h.set('Accept-Ranges','bytes');h.set('ETag',obj.httpEtag);
 h.set('Content-Length',String(range?range.length:obj.size));
 if(range)h.set('Content-Range','bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+obj.size);
 return h;
}
async function serve(request,bucket,key){
 if(request.method==='HEAD'){
  const obj=await bucket.head(key);return obj?new Response(null,{headers:mediaHeaders(obj,null,key)}):publicProblem(404,'Not found');
 }
 const rangeHeader=request.headers.get('Range');let range=null;
 if(rangeHeader){
  const meta=await bucket.head(key);if(!meta)return publicProblem(404,'Not found');
  const ifRange=request.headers.get('If-Range');
  if(!ifRange||ifRange===meta.httpEtag)range=parseRange(rangeHeader,meta.size);
  if(range===false){const h=publicHeaders();h.set('Content-Range','bytes */'+meta.size);return publicProblem(416,'Range unsatisfiable',h)}
 }
 const object=await bucket.get(key,range?{range}:undefined);
 if(!object)return publicProblem(404,'Not found');
 return new Response(object.body,{status:range?206:200,headers:mediaHeaders(object,range,key)});
}
async function upload(request,bucket,key){
 const video=KEY.test(key),type=mediaType(key),max=video?MAX_UPLOAD:MAX_IMAGE_UPLOAD;
 const header=request.headers.get('Content-Length'),len=Number(header);
 if(header===null||!Number.isSafeInteger(len)||len<12||len>max)return json(413,{error:video?'Choose an MP4 up to 50 MB.':'Choose a JPEG, PNG or WebP up to 5 MB.'});
 if(request.headers.get('Content-Type')?.toLowerCase().split(';')[0]!==type)return json(415,{error:video?'MP4 required':'Image type must match its file extension'});
 return locked(bucket,async()=>{
  const info=await usage(bucket);
  if(info.usedBytes+len>CAP)return json(507,{error:'8 GB upload ceiling reached.'});
  const body=await request.arrayBuffer();
  if(body.byteLength!==len)return json(400,{error:'Invalid upload size'});
  const bytes=new Uint8Array(body),ascii=(start,end)=>String.fromCharCode(...bytes.subarray(start,end));
  const signature=video?ascii(4,8)==='ftyp':type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:type==='image/png'?[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v):ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP';
  if(!signature)return json(415,{error:video?'Invalid MP4 container':'Invalid image signature'});
  const object=await bucket.put(key,body,{onlyIf:newOnly(),storageClass:'Standard',httpMetadata:{contentType:type,cacheControl:mediaCache(key)}});
  if(!object)return json(409,{error:video?'Video already exists':'Image already exists'});
  return json(201,{key,size:object.size});
 });
}
async function remove(bucket,key,token){
 return locked(bucket,async()=>{
  const params=new URLSearchParams({select:'id',movie:'eq.'+key,movie_provider:'eq.r2',limit:'1'});
  const response=await fetch(SUPABASE+'/rest/v1/reels?'+params,{headers:{apikey:APIKEY,Authorization:token},redirect:'error'});
  if(!response.ok)return json(503,{error:'Could not verify that the video is unused'});
  const rows=await response.json();
  if(!Array.isArray(rows))return json(503,{error:'Could not verify that the video is unused'});
  if(rows.length)return json(409,{error:'Video is still used by a reel'});
  await bucket.delete(key);
  return json(200,{removed:true});
 });
}
export default {
 async fetch(request,env){
  const requestURL=new URL(request.url),path=requestURL.pathname;
  const route=/^\/(media|upload)\/([^/]+)$/.exec(path);
  const key=route?.[2],media=route?.[1]==='media';
  try{
   if(media&&validMedia(key)){
    if(request.method==='OPTIONS'){const h=publicHeaders();h.set('Access-Control-Allow-Methods','GET, HEAD, OPTIONS');h.set('Access-Control-Allow-Headers','Range, If-Range');return new Response(null,{status:204,headers:h})}
    if(request.method==='GET'||request.method==='HEAD')return await serve(request,env.MEDIA,key);
    return publicProblem(405,'Method not allowed');
   }
   const isUsage=path==='/usage',isInventory=path==='/videos',isUpload=route?.[1]==='upload'&&validMedia(key);
   if(!isUsage&&!isInventory&&!isUpload)return json(404,{error:'Not found'});
   const origin=request.headers.get('Origin');
   if(origin&&origin!==ORIGIN)return json(403,{error:'Origin not permitted'});
   if(request.method==='OPTIONS'){
    const h=adminHeaders();h.set('Access-Control-Allow-Methods','GET, PUT, DELETE, OPTIONS');h.set('Access-Control-Allow-Headers','Authorization, Content-Type');return new Response(null,{status:204,headers:h})
   }
   if((isUsage||isInventory)&&request.method!=='GET'||isUpload&&!['PUT','DELETE'].includes(request.method))return json(405,{error:'Method not allowed'});
   const token=await authorized(request);
   if(!token)return json(403,{error:'Approved editor required'});
   if(isUpload&&request.method==='DELETE'&&!KEY.test(key))return json(405,{error:'Image removal requires a verified reference check'});
   if(isUsage)return json(200,await usage(env.MEDIA));
   if(isInventory)return await videoInventory(env.MEDIA,requestURL.searchParams.get('cursor'));
   return request.method==='PUT'?await upload(request,env.MEDIA,key):await remove(env.MEDIA,key,token);
  }catch(error){console.error('Media request failed',error?.name||'Error');return media?publicProblem(503,'Media unavailable'):json(503,{error:'Media storage temporarily unavailable'})}
 }
};
