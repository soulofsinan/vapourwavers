window.vapour={url:'https://hcxxcqytnkdvdztnonjw.supabase.co',key:'sb_publishable_4q2xwGO4aDCN3xZXa9Ru5A_tdsmHLn6'};
const money=n=>'₹'+Number(n).toLocaleString('en-IN');
const chatURL=text=>'https://wa.me/919746968953?text='+encodeURIComponent('Hi Vapourwavers! '+text);
const emptyPackages=Array.from({length:9},(_,id)=>({id,name:'Package '+String(id+1).padStart(2,'0'),price:null,position:id,unavailable:true}));
window.stageItems=emptyPackages;
async function readTable(name,order){
 const {url,key}=window.vapour;
 const res=await fetch(url+'/rest/v1/'+name+'?select=*&order='+encodeURIComponent(order),{headers:{apikey:key},cache:'no-store'});
 if(!res.ok)throw Error('Cannot load '+name);
 return res.json();
}
window.loadReels=async()=>{
 const root=vapour.url+'/storage/v1/object/public/films/';
 return (await readTable('reels','sort_order.asc,created_at.desc,id.asc')).map(r=>({...r,cover:r.cover?root+encodeURIComponent(r.cover):null,movie:r.movie?root+encodeURIComponent(r.movie):null}));
};
