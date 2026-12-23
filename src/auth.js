import {createClient} from '@supabase/supabase-js';
window.studioClient=(url,key)=>createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'vapourwavers-studio-v1'}});
