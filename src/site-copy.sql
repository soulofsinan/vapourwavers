-- Website Content is a public catalog of visible marketing text only.
-- The shared copy-defaults.js supplies defaults for keys not yet customized.
create table public.site_copy(
  key text primary key check(key ~ '^[a-z][a-z0-9_]{1,59}$'),
  value text not null check(length(btrim(value)) between 1 and 1000),
  constraint site_copy_phone_valid check(
    key <> 'contact_phone' or (
      value ~ '^\+[0-9][0-9 ()-]{6,23}$' and
      length(regexp_replace(value,'[^0-9]','','g')) between 7 and 15
    )
  )
);
alter table public.site_copy enable row level security;
revoke all on public.site_copy from anon,authenticated;
grant select on public.site_copy to anon,authenticated;
grant insert(key,value),update(value) on public.site_copy to authenticated;
-- PostgREST ON CONFLICT DO UPDATE may include key in its update columns.
grant update(key) on public.site_copy to authenticated;
create policy "Public website copy" on public.site_copy for select to anon,authenticated using(true);
create policy "Editor inserts copy" on public.site_copy for insert to authenticated with check((select public.is_editor()));
create policy "Editor edits copy" on public.site_copy for update to authenticated using((select public.is_editor())) with check((select public.is_editor()));
