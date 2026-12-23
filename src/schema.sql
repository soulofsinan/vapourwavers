create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.editors(email text primary key);
create function public.is_editor() returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select from auth.users u join private.editors e on lower(u.email)=e.email where u.id=(select auth.uid()) and u.email_confirmed_at is not null)
$$;
revoke all on function public.is_editor() from public,anon;
grant execute on function public.is_editor() to authenticated;
create table public.reels(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 80),
 section text not null check(length(trim(section)) between 1 and 40),
 movie text check(movie ~ '^[a-f0-9-]{36}[.]mp4$'),
 youtube text check(youtube ~ '^[a-zA-Z0-9_-]{11}$'),
 cover text not null check(cover ~ '^[a-f0-9-]{36}[.](jpg|webp|png)$'),
 created_at timestamptz not null default now(),
 check(num_nonnulls(movie,youtube)=1)
);
alter table public.reels enable row level security;
revoke all on public.reels from anon,authenticated;
grant select on public.reels to anon,authenticated;
grant insert,update,delete on public.reels to authenticated;
create policy "Public portfolio" on public.reels for select to anon,authenticated using(true);
create policy "Publish" on public.reels for insert to authenticated with check((select public.is_editor()));
create policy "Edit" on public.reels for update to authenticated using((select public.is_editor())) with check((select public.is_editor()));
create policy "Remove" on public.reels for delete to authenticated using((select public.is_editor()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('films','films',true,50000000,array['image/jpeg','image/png','image/webp','video/mp4']);
create policy "Media upload" on storage.objects for insert to authenticated with check(bucket_id='films' and (select public.is_editor()) and name ~ '^[a-f0-9-]{36}[.](mp4|jpg|webp|png)$');
create policy "Media manage" on storage.objects for select to authenticated using(bucket_id='films' and (select public.is_editor()));
create policy "Media cleanup" on storage.objects for delete to authenticated using(bucket_id='films' and (select public.is_editor()));
