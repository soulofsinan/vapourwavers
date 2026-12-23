import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../cloudflare/share-links/_worker.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const base='https://vapourwavers.pages.dev',real='https://soulofsinan.github.io/vapourwavers/';
const id='35b64931-8850-451e-845c-4d769644ce79',short=Buffer.from(id.replaceAll('-',''),'hex').toString('base64url');
const cover='b6527ae0-682c-4866-b32d-51a85d0c2020.jpg';
const row={id,title:'Magale & <script>unsafe</script>',description:'"quote" <img>',cover};
let rows=[row],failure=false,requests=0;
globalThis.fetch=async(url,options)=>{
 requests++;assert.equal(url.hostname,'hcxxcqytnkdvdztnonjw.supabase.co');assert.equal(url.searchParams.get('id'),'eq.'+id);assert.equal(url.searchParams.get('select'),'id,title,description,cover');assert(!options.headers.Authorization);
 if(failure)throw Error('unavailable');
 return Response.json(rows)
};
const handle=(path,options)=>worker.fetch(new Request(base+path,options),{ASSETS:{fetch:()=>Response.redirect(real,302)}});
for(const path of ['/r/'+short,'/r/'+id]){
 const res=await handle(path),body=await res.text();
 assert.equal(res.status,200);assert(body.includes('og:image'));assert(body.includes(cover));assert(body.includes('Magale &amp; &lt;script&gt;unsafe&lt;/script&gt;'));
 assert(body.includes(real+'reels.html?reel='+id));assert(body.includes(base+'/r/'+short));assert(body.includes('&quot;quote&quot; &lt;img&gt;'));assert(!body.includes('<script>unsafe'));
}
assert.equal((await handle('/r/'+short,{method:'HEAD'})).status,200);
const previous=requests;assert.equal((await handle('/r/invalid')).status,404);assert.equal(requests,previous);
assert.equal((await handle('/r/'+short,{method:'POST'})).status,405);
rows=[];assert.equal((await handle('/r/'+short)).status,404);
failure=true;const fallback=await handle('/r/'+short);assert.equal(fallback.status,302);assert.equal(fallback.headers.get('location'),real+'reels.html?reel='+id);
assert.equal((await handle('/')).headers.get('location'),real);
console.log('PASS compact /r UUID, accessible OG thumbnail/title, XSS escaping, correct redirect, no false previews for missing reels, graceful data outage, static routes.');
