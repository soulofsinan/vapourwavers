window.vapour={url:'https://hcxxcqytnkdvdztnonjw.supabase.co',key:'sb_publishable_4q2xwGO4aDCN3xZXa9Ru5A_tdsmHLn6'};
window.loadReels=async()=>{
 const {url,key}=window.vapour;
 if(!url)return [];
 const res=await fetch(url+'/rest/v1/reels?select=*&order=created_at.desc',{headers:{apikey:key},cache:'no-store'});
 if(!res.ok)throw Error('Cannot load reels');
 const root=url+'/storage/v1/object/public/films/';
 return (await res.json()).map(row=>({...row,cover:root+row.cover,movie:row.movie?root+row.movie:null}));
};
