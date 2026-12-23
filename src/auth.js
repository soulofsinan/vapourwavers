import {createClient} from '@supabase/supabase-js';
window.studioClient=(url,key)=>createClient(url,key,{auth:{persistSession:false,detectSessionInUrl:false}});
