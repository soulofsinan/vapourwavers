-- Read-only current media storage estimate for approved Studio editors.
-- The Free plan comparison is done in the frontend, not as a billing quota.
-- Supabase's own organization billing usage is a time-weighted average.
create function public.media_storage_usage()
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare
  usage jsonb;
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  select jsonb_build_object(
    'bytes_used', coalesce(sum(case when metadata->>'size' ~ '^[0-9]{1,18}$' then (metadata->>'size')::numeric end),0),
    'object_count', count(*),
    'unknown_count', count(*) filter(where (metadata->>'size' is null or metadata->>'size' !~ '^[0-9]{1,18}$'))
  ) into usage from storage.objects where bucket_id='films';
  return usage;
end
$$;
revoke execute on function public.media_storage_usage() from public,anon;
grant execute on function public.media_storage_usage() to authenticated;
