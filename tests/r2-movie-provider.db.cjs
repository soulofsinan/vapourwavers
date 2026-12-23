const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb);alter table storage.objects enable row level security;grant usage on schema public to anon,authenticated;grant usage on schema storage to authenticated;grant select on storage.objects to authenticated;`);
 await db.exec(fs.readFileSync(path.resolve(__dirname,'../src/schema.sql'),'utf8'));
 const file='00000000-0000-4000-8000-000000000001';
 await db.query('insert into public.reels(title,section,movie,cover) values($1,$2,$3,$4)',['old','Wedding',file+'.mp4',file+'.jpg']);
 await db.exec(fs.readFileSync(path.resolve(__dirname,'../src/r2-movie-provider.sql'),'utf8'));
 assert.equal((await db.query('select movie_provider from public.reels')).rows[0].movie_provider,'supabase');
 await db.query('insert into public.reels(title,section,movie,cover,movie_provider) values($1,$2,$3,$4,$5)',['new','Wedding',file+'.mp4',file+'.jpg','r2']);
 await assert.rejects(db.query('insert into public.reels(title,section,youtube,cover,movie_provider) values($1,$2,$3,$4,$5)',['broken','Wedding','abcdefghijk',file+'.jpg','r2']));
 await assert.rejects(db.query('insert into public.reels(title,section,movie,cover,movie_provider) values($1,$2,$3,$4,$5)',['broken','Wedding',file+'.mp4',file+'.jpg','unknown']));
 await db.exec('set role anon');
 assert.equal((await db.query('select * from public.reels')).rows.length,2);
 await assert.rejects(db.query("update public.reels set movie_provider='r2'"));
 await db.exec('reset role');
 console.log('PASS additive R2 provider migration, existing media retained, invalid provider and YouTube route blocked, anonymous read-only preserved.');
}finally{await db.close()}})().catch(e=>{console.error(e);process.exitCode=1});
