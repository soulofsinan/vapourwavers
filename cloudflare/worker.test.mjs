import assert from 'node:assert/strict';
import worker from './worker.mjs';
const origin='https://soulofsinan.github.io',base='https://mock.workers.dev';
const key='00000000-0000-4000-8000-000000000001.mp4',key2='00000000-0000-4000-8000-000000000002.mp4';
const objects=new Map();
const bucket={
 async put(key,body,opts){
  if(opts?.onlyIf?.get('If-None-Match')==='*'&&objects.has(key))return null;
  const bytes=new Uint8Array(body),obj={key,size:bytes.length,bytes,httpEtag:'"etag"',storageClass:opts.storageClass};
  objects.set(key,obj);return obj;
 },
 async head(k){return objects.get(k)||null},
 async get(k,opts){const o=objects.get(k);if(!o)return null;const r=opts?.range;return {...o,body:r?o.bytes.slice(r.offset,r.offset+r.length):o.bytes}},
 async delete(k){objects.delete(k)},
 async list({limit=1000,cursor}={}){const rows=[...objects.values()],offset=cursor?Number(cursor):0;return {objects:rows.slice(offset,offset+limit),truncated:offset+limit<rows.length,cursor:String(offset+limit)}}
};
let editor=false,used=false,authCount=0;
globalThis.fetch=async (url,opts)=>{
 if(url.includes('/rpc/is_editor')){authCount++;return Response.json(editor)}
 if(url.includes('/rest/v1/reels?'))return Response.json(used?[{id:1}]:[]);
 throw Error('Unexpected subrequest');
};
const request=(path,method='GET',headers={},body)=>worker.fetch(new Request(base+path,{method,headers,body}),{MEDIA:bucket});
const get=await request('/usage');assert.equal(get.status,403);assert.equal(authCount,0);
const auth={Authorization:'Bearer mock.token',Origin:origin};
assert.equal((await request('/usage','GET',auth)).status,403);
editor=true;assert.deepEqual(await (await request('/usage','GET',auth)).json(),{usedBytes:0,limitBytes:8_000_000_000,objectCount:0});
assert.equal((await request('/usage','GET',{...auth,Origin:'https://untrusted.invalid'})).status,403);
const mp4=new Uint8Array([0,0,0,16,102,116,121,112,105,115,111,109,1,2,3,4]);
const opts={...auth,'Content-Type':'video/mp4','Content-Length':String(mp4.length)};
assert.equal((await request('/upload/'+key,'PUT',opts,mp4)).status,201);
assert.equal(objects.get(key).storageClass,'Standard');
assert.equal((await request('/upload/'+key,'PUT',opts,mp4)).status,409);
assert.equal((await request('/upload/'+key2,'PUT',{...opts,'Content-Length':'17'},mp4)).status,400);
assert.equal((await request('/upload/'+key2,'PUT',{...opts,'Content-Type':'image/png'},mp4)).status,415);
assert.equal((await request('/usage','GET',auth).then(r=>r.json())).usedBytes,16);
assert.equal((await request('/videos')).status,403);editor=false;assert.equal((await request('/videos','GET',auth)).status,403);editor=true;
assert.equal((await request('/videos','GET',{...auth,Origin:'https://untrusted.invalid'})).status,403);
assert.deepEqual(await (await request('/videos','GET',auth)).json(),{files:[{path:key,size:16}],nextCursor:null});
assert.equal((await request('/videos?cursor=','GET',auth)).status,400);
assert.equal((await request('/videos','DELETE',auth)).status,405);
objects.set('__vapourwavers_upload_lock',{key:'__vapourwavers_upload_lock',size:0});
objects.set('private.txt',{key:'private.txt',size:8});
const inventoryKeys=[];
for(let i=0;i<251;i++){const path='10000000-0000-4000-8000-'+String(i).padStart(12,'0')+'.mp4';inventoryKeys.push(path);objects.set(path,{key:path,size:i+1,bytes:new Uint8Array(0)})}
const first=await (await request('/videos','GET',auth)).json();assert.equal(first.files.length,248);assert(first.nextCursor);assert(first.files.every(row=>Object.keys(row).sort().join(',')==='path,size'));
const second=await (await request('/videos?cursor='+encodeURIComponent(first.nextCursor),'GET',auth)).json();assert.equal(second.nextCursor,null);assert.equal(first.files.length+second.files.length,252);
for(const path of inventoryKeys)objects.delete(path);objects.delete('__vapourwavers_upload_lock');objects.delete('private.txt');
const full=await request('/media/'+key);assert.equal(full.status,200);assert.equal(full.headers.get('Access-Control-Allow-Origin'),'*');assert.deepEqual(new Uint8Array(await full.arrayBuffer()),mp4);
const range=await request('/media/'+key,'GET',{Range:'bytes=4-7'});assert.equal(range.status,206);assert.equal(range.headers.get('Content-Range'),'bytes 4-7/16');assert.equal(await range.text(),'ftyp');
const suffix=await request('/media/'+key,'GET',{Range:'bytes=-4'});assert.equal(suffix.status,206);assert.equal(suffix.headers.get('Content-Range'),'bytes 12-15/16');
assert.equal((await request('/media/'+key,'GET',{Range:'bytes=16-'})).status,416);
assert.equal((await request('/media/'+key,'GET',{Range:'bytes=4-7','If-Range':'"new"'})).status,200);
const head=await request('/media/'+key,'HEAD');assert.equal(head.headers.get('Content-Length'),'16');assert.equal(await head.text(),'');
assert.equal((await request('/media/__vapourwavers_upload_lock')).status,404);
used=true;assert.equal((await request('/upload/'+key,'DELETE',auth)).status,409);assert(objects.has(key));used=false;
assert.equal((await request('/upload/'+key,'DELETE',auth)).status,200);assert(!objects.has(key));
objects.set('another-object',{key:'another-object',size:7_999_999_990});
assert.equal((await request('/upload/'+key,'PUT',opts,mp4)).status,507);
assert(!objects.has(key));assert(!objects.has('__vapourwavers_upload_lock'));
objects.set('__vapourwavers_upload_lock',{key:'__vapourwavers_upload_lock',size:0});
assert.equal((await request('/upload/'+key,'PUT',opts,mp4)).status,409);assert(objects.has('__vapourwavers_upload_lock'));
console.log('PASS mocked R2 auth, usage, upload MIME and signature, 8GB quota, concurrent lock, range/HEAD/media response, reference-safe deletion, authenticated metadata-only paginated video inventory.');
