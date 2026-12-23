-- Backward-compatible provider marker. Existing videos and YouTube rows
-- remain on Supabase; no media are migrated or deleted.
alter table public.reels
  add column movie_provider text not null default 'supabase'
  check (movie_provider in ('supabase','r2') and (movie is not null or movie_provider='supabase'));
