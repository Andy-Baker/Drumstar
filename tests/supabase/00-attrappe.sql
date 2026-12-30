-- Nachbau von auth/storage für ein leeres lokales Postgres. Ablauf: psql -f 00-attrappe.sql, dann alle supabase/migrations/*.sql der Reihe nach, dann 10-rechte.sql
create role anon; create role authenticated; create schema auth; create schema storage;
create table auth.users(id uuid primary key,email text);
create function auth.uid() returns uuid language sql stable as $$select (current_setting('request.jwt.claims',true)::json->>'sub')::uuid$$;
create table storage.buckets(id text,name text,public bool,file_size_limit bigint);
create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;
grant usage on schema auth,storage to anon,authenticated; grant all on storage.objects to anon,authenticated;
