-- Additive compatible image mirror marker. Existing cover filenames and
-- their Supabase objects stay untouched. A stale marker after an old Studio
-- replacement is harmless: new clients only use R2 when both paths match.
alter table public.reels
  add column cover_r2_path text
  check (cover_r2_path is null or cover_r2_path ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|jpeg|png|webp)$');
