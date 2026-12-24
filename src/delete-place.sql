-- Delete one place only after an approved editor confirms the number of
-- linked reels. Videos, media, and every other reel field are preserved.
create function public.delete_place(p_name text,p_expected_reels integer)
returns integer language plpgsql security definer set search_path='' as $$
declare linked integer;
begin
 if not public.is_editor() then raise exception 'Editor access required'; end if;
 if p_expected_reels is null or p_expected_reels<0 then raise exception 'Invalid reel count'; end if;
 perform 1 from public.places where name=p_name for update;
 if not found then raise exception 'Place no longer exists. Refresh and try again.'; end if;
 perform 1 from public.reels where place=p_name for update;
 select count(*)::integer into linked from public.reels where place=p_name;
 if linked<>p_expected_reels then raise exception 'The number of linked reels changed. Refresh and confirm again.'; end if;
 update public.reels set place=null where place=p_name;
 delete from public.places where name=p_name;
 return linked;
end $$;
revoke execute on function public.delete_place(text,integer) from public,anon,authenticated;
grant execute on function public.delete_place(text,integer) to authenticated;
