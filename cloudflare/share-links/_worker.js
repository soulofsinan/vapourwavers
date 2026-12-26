// Only the public share-card metadata is generated here. All website and
// playback HTML, assets and application logic remain on GitHub Pages.
const SITE = 'https://soulofsinan.github.io/vapourwavers/';
const PUBLIC = 'https://vapourwavers.pages.dev';
const DB = 'https://hcxxcqytnkdvdztnonjw.supabase.co';
const MEDIA='https://vapourwavers-media.m-sinu2005-3.workers.dev';
const KEY = 'sb_publishable_4q2xwGO4aDCN3xZXa9Ru5A_tdsmHLn6'; // public anon key, RLS enforced
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function decodeID(code){
 if(UUID.test(code))return code.toLowerCase();
 if(!/^[A-Za-z0-9_-]{22}$/.test(code))return null;
 try{
  const bytes=atob(code.replace(/-/g,'+').replace(/_/g,'/')+'==');
  if(bytes.length!==16||btoa(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==code)return null;
  const h=Array.from(bytes,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
  return h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
 }catch{return null}
}
const codeID=id=>btoa(String.fromCharCode(...id.replace(/-/g,'').match(/../g).map(h=>parseInt(h,16)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const fallbackImage=SITE+'assets/website-app-512.png';
function card({title,description,image,type,url,dest}){
 // JS navigation keeps the OG document available to link preview crawlers.
 // A normal anchor handles script-disabled browsers; no UA-specific behavior.
 const t=esc(title),d=esc(description),im=esc(image),u=esc(url),to=esc(dest);
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<title>'+t+'</title><meta name="description" content="'+d+'"><meta property="og:type" content="website"><meta property="og:site_name" content="Vapourwavers"><meta property="og:title" content="'+t+'"><meta property="og:description" content="'+d+'"><meta property="og:url" content="'+u+'"><meta property="og:image" content="'+im+'"><meta property="og:image:secure_url" content="'+im+'"><meta property="og:image:type" content="'+esc(type)+'"><meta property="og:image:alt" content="'+t+'"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+t+'"><meta name="twitter:description" content="'+d+'"><meta name="twitter:image" content="'+im+'">'+
 '</head><body style="background:#21142e;color:#fff;font:18px system-ui;padding:24px"><img src="'+im+'" alt="" style="max-width:280px;max-height:300px;border-radius:12px"><h1>'+t+'</h1><p>'+d+'</p><a id="open" style="color:#efaee9" href="'+to+'">Watch reel on Vapourwavers</a><script>location.replace(document.getElementById("open").href)</script></body></html>';
}
function html(request,body,status=200){
 return new Response(request.method==='HEAD'?null:body,{status,headers:{
 'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, follow',
 'Content-Security-Policy':"default-src 'none'; img-src https:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
 }});
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(!url.pathname.startsWith('/r/'))return env.ASSETS.fetch(request);
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
 const code=url.pathname.match(/^\/r\/([A-Za-z0-9_-]+)\/?$/)?.[1],id=code&&decodeID(code);
 if(!id)return html(request,'<!doctype html><title>Reel not found</title><h1>Reel not found</h1><a href="'+SITE+'reels.html">Browse reels</a>',404);
 const dest=SITE+'reels.html?reel='+id;
 try{
  const endpoint=new URL(DB+'/rest/v1/reels');
  endpoint.searchParams.set('select','id,title,description,cover,cover_r2_path');
  endpoint.searchParams.set('id','eq.'+id);
  endpoint.searchParams.set('limit','1');
  const res=await fetch(endpoint,{headers:{apikey:KEY},signal:AbortSignal.timeout(5000)});
  if(!res.ok)throw Error('Reel lookup failed');
  const rows=await res.json();
  const reel=Array.isArray(rows)&&rows.find(r=>r.id===id);
  if(!reel)return html(request,'<!doctype html><title>Reel not found</title><h1>This reel is no longer available</h1><a href="'+SITE+'reels.html">Browse reels</a>',404);
  const cover=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpg|jpeg|png|webp)$/.test(reel.cover||'')?reel.cover:null;
  const mirrored=cover&&reel.cover_r2_path===cover;
  const type=/\.jpe?g$/.test(cover||'')?'image/jpeg':cover?.endsWith('.webp')?'image/webp':'image/png';
  return html(request,card({title:String(reel.title||'Vapourwavers Reel').slice(0,80)+' | Vapourwavers',
   description:String(reel.description||'Watch this reel by Vapourwavers.').trim().slice(0,200)||'Watch this reel by Vapourwavers.',
   image:cover?(mirrored?MEDIA+'/media/':DB+'/storage/v1/object/public/films/')+encodeURIComponent(cover):fallbackImage,type,
   url:PUBLIC+'/r/'+codeID(id),dest}));
 }catch{return Response.redirect(dest,302)}
}};
