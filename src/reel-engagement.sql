-- Anonymous public engagement. Browser tokens are random identifiers, not accounts
-- or verified people. All public writes and aggregate reads use bounded RPCs.
-- No visitor IP addresses, emails, or other identity information are collected.
create table private.reel_likes(
  reel_id uuid not null references public.reels(id) on delete cascade,
  browser_token uuid not null,
  created_at timestamptz not null default now(),
  primary key(reel_id,browser_token)
);
alter table private.reel_likes enable row level security;
revoke all on private.reel_likes from public,anon,authenticated;

create table public.reel_comments(
  id uuid primary key default gen_random_uuid(),
  reel_id uuid not null references public.reels(id) on delete cascade,
  browser_token uuid not null,
  name text not null default '' check(length(name)<=60),
  body text not null check(length(body) between 1 and 500 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  status text not null default 'approved' check(status='approved')
);
create index reel_comments_reel_status_idx on public.reel_comments(reel_id,status,created_at desc);
create index reel_comments_status_created_idx on public.reel_comments(status,created_at desc);
alter table public.reel_comments enable row level security;
revoke all on public.reel_comments from public,anon,authenticated;
grant select(id,reel_id,name,body,created_at,status),delete on public.reel_comments to authenticated;
create policy "Editors view comments" on public.reel_comments
  for select to authenticated using((select public.is_editor()));
create policy "Editors remove comments" on public.reel_comments
  for delete to authenticated using((select public.is_editor()));

-- A rolling one-hour quota bounds mutation volume, including unlikes and rejected
-- submissions that were published. Old events are pruned on
-- writes. A short transaction advisory lock makes checks atomic across requests.
create table private.engagement_events(
  kind text not null check(kind in ('like','comment')),
  reel_id uuid not null references public.reels(id) on delete cascade,
  browser_token uuid not null,
  created_at timestamptz not null default now()
);
create index engagement_events_time_idx on private.engagement_events(created_at);
alter table private.engagement_events enable row level security;
revoke all on private.engagement_events from public,anon,authenticated;

create function private.engagement_check_input(p_reel_id uuid,p_token uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if p_token is null or p_token='00000000-0000-0000-0000-000000000000'::uuid then
    raise exception 'A valid browser token is required';
  end if;
  if p_reel_id is null or not exists(select 1 from public.reels where id=p_reel_id) then
    raise exception 'Reel not found';
  end if;
end $$;
revoke execute on function private.engagement_check_input(uuid,uuid) from public,anon,authenticated;

create function private.engagement_rate_limit(p_kind text,p_reel_id uuid,p_token uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare
  token_limit integer;
  reel_limit integer;
  global_limit integer;
  token_count bigint;
  reel_count bigint;
  global_count bigint;
begin
  if p_kind='like' then
    token_limit:=120; reel_limit:=400; global_limit:=1000;
  elsif p_kind='comment' then
    token_limit:=5; reel_limit:=20; global_limit:=80;
  else
    raise exception 'Unknown engagement type';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(627340119);
  delete from private.engagement_events where created_at < now()-interval '1 hour';
  select count(*) filter(where browser_token=p_token),
    count(*) filter(where reel_id=p_reel_id), count(*)
    into token_count,reel_count,global_count
    from private.engagement_events where kind=p_kind;
  if token_count>=token_limit or reel_count>=reel_limit or global_count>=global_limit then
    raise exception 'Too many interactions. Please try again later.';
  end if;
  insert into private.engagement_events(kind,reel_id,browser_token) values(p_kind,p_reel_id,p_token);
end $$;
revoke execute on function private.engagement_rate_limit(text,uuid,uuid) from public,anon,authenticated;

-- Security-definer RPCs deliberately expose only computed aggregates, the
-- supplied browser token's own liked state, and approved public comment fields.
create function public.reel_engagement(p_reel_id uuid,p_token uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  likes bigint;
  comments_count bigint;
  approved_comments jsonb;
  liked boolean;
begin
  perform private.engagement_check_input(p_reel_id,p_token);
  select count(*),coalesce(bool_or(browser_token=p_token),false)
    into likes,liked from private.reel_likes where reel_id=p_reel_id;
  select count(*) into comments_count from public.reel_comments
    where reel_id=p_reel_id and status='approved';
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'name',case when c.name='' then 'Anonymous' else c.name end,
    'body',c.body,'created_at',c.created_at) order by c.created_at,c.id),'[]'::jsonb)
    into approved_comments from (
      select id,name,body,created_at from public.reel_comments
      where reel_id=p_reel_id and status='approved' order by created_at desc,id desc limit 100
    ) c;
  return jsonb_build_object('like_count',likes,'liked',liked,'comment_count',comments_count,'comments',approved_comments);
end $$;

create function public.gallery_engagement(p_reel_ids uuid[])
returns table(reel_id uuid,like_count bigint,comment_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  if p_reel_ids is null or cardinality(p_reel_ids)>100 or array_position(p_reel_ids,null::uuid) is not null then
    raise exception 'Request up to 100 valid reel IDs';
  end if;
  return query select r.id,
    (select count(*) from private.reel_likes l where l.reel_id=r.id),
    (select count(*) from public.reel_comments c where c.reel_id=r.id and c.status='approved')
    from public.reels r where r.id=any(p_reel_ids);
end $$;

create function public.set_reel_like(p_reel_id uuid,p_token uuid,p_liked boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare current_liked boolean; likes bigint;
begin
  perform private.engagement_check_input(p_reel_id,p_token);
  if p_liked is null then raise exception 'A desired like state is required'; end if;
  perform pg_catalog.pg_advisory_xact_lock(627340119);
  select exists(select 1 from private.reel_likes where reel_id=p_reel_id and browser_token=p_token) into current_liked;
  if current_liked is distinct from p_liked then
    perform private.engagement_rate_limit('like',p_reel_id,p_token);
    if p_liked then
      if (select count(*) from private.reel_likes)>=100000 or
         (select count(*) from private.reel_likes where reel_id=p_reel_id)>=10000 then
        raise exception 'Like capacity reached';
      end if;
      insert into private.reel_likes(reel_id,browser_token) values(p_reel_id,p_token)
        on conflict(reel_id,browser_token) do nothing;
    else
      delete from private.reel_likes where reel_id=p_reel_id and browser_token=p_token;
    end if;
  end if;
  select count(*) into likes from private.reel_likes where reel_id=p_reel_id;
  return jsonb_build_object('like_count',likes,'liked',p_liked);
end $$;

create function public.submit_reel_comment(p_reel_id uuid,p_token uuid,p_name text,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare clean_name text; clean_body text;
begin
  perform private.engagement_check_input(p_reel_id,p_token);
  -- Check raw length first to reject oversized padded requests cheaply.
  if length(coalesce(p_name,''))>60 or p_body is null or length(p_body)>500 then
    raise exception 'Comment name must be at most 60 characters and body 1–500 characters';
  end if;
  clean_name:=btrim(coalesce(p_name,''));clean_body:=btrim(p_body);
  if clean_name !~ '[^[:space:]]' then clean_name:=''; end if;
  if clean_body !~ '[^[:space:]]' then raise exception 'Enter a comment'; end if;
  perform private.engagement_rate_limit('comment',p_reel_id,p_token);
  if (select count(*) from public.reel_comments)>=50000 then
    raise exception 'Comment capacity reached. Please try again later.';
  end if;
  insert into public.reel_comments(reel_id,browser_token,name,body)
    values(p_reel_id,p_token,clean_name,clean_body);
  return jsonb_build_object('status','published');
end $$;

revoke execute on function public.reel_engagement(uuid,uuid) from public,anon,authenticated;
revoke execute on function public.gallery_engagement(uuid[]) from public,anon,authenticated;
revoke execute on function public.set_reel_like(uuid,uuid,boolean) from public,anon,authenticated;
revoke execute on function public.submit_reel_comment(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.reel_engagement(uuid,uuid) to anon,authenticated;
grant execute on function public.gallery_engagement(uuid[]) to anon,authenticated;
grant execute on function public.set_reel_like(uuid,uuid,boolean) to anon,authenticated;
grant execute on function public.submit_reel_comment(uuid,uuid,text,text) to anon,authenticated;


-- Explicit admin reset only; no comment deletion, no change to other reels or
-- to interaction-rate history. The same lock serializes visitor likes.
create function public.reset_reel_likes(p_reel_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not public.is_editor() then raise exception 'Editor access required'; end if;
  if p_reel_id is null or not exists(select 1 from public.reels where id=p_reel_id) then
    raise exception 'Reel not found';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(627340119);
  delete from private.reel_likes where reel_id=p_reel_id;
  return jsonb_build_object('like_count',0);
end $$;
revoke execute on function public.reset_reel_likes(uuid) from public,anon,authenticated;
grant execute on function public.reset_reel_likes(uuid) to authenticated;
