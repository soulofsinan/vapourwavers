-- Apply after src/booking-requests.sql. Delete is editor-only and does not send notifications.
begin;
create function booking_private.delete_request(p_id uuid,p_expected text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_editor() then raise exception 'Editor access required' using errcode='42501'; end if;
 if p_id is null or p_expected is null or p_expected not in ('new','contacted','confirmed','closed') then return false; end if;
 -- Request fields are immutable; the exposed status transitions are strictly
 -- forward with no same-status update, so the expected status is a CAS token.
 delete from booking_private.requests where id=p_id and status=p_expected;
 return found;
end;
$$;
create function public.delete_booking_request(p_id uuid,p_expected text)
returns boolean language sql security invoker set search_path='' as $$
 select booking_private.delete_request(p_id,p_expected)
$$;
revoke execute on function booking_private.delete_request(uuid,text),public.delete_booking_request(uuid,text)
 from public,anon,authenticated;
grant execute on function booking_private.delete_request(uuid,text),public.delete_booking_request(uuid,text) to authenticated;
commit;
