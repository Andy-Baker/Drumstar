-- Online-Speicher (#127), Projekt "drumstar" (Frankfurt).
-- items = Zweitschrift der gespeicherten Einträge, item_versions = alte Fassungen (letzte 10), Bucket samples = Audio.
-- Die App darf nie endgültig löschen (kein DELETE-Recht): Löschen setzt nur deleted_at (Papierkorb).
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('pattern','song','beat','rh','hm','pad','drumset','sample','pads')),
  id text not null check (length(id) between 1 and 200),
  name text not null default '',
  data jsonb not null check (octet_length(data::text) < 2000000),
  saved_at bigint not null default 0,          -- savedAt der App (ms)
  rev integer not null default 1,              -- zählt der Server
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, kind, id)
);
create index items_sync on public.items (user_id, updated_at);

create table public.item_versions (
  user_id uuid not null,
  kind text not null,
  id text not null,
  rev integer not null,
  name text not null,
  data jsonb not null,
  saved_at bigint not null,
  replaced_at timestamptz not null default now(),
  primary key (user_id, kind, id, rev),
  foreign key (user_id, kind, id) references public.items (user_id, kind, id) on delete cascade
);

create function private.items_before() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.rev := 1; new.updated_at := now(); return new;
  end if;
  new.user_id := old.user_id; new.kind := old.kind; new.id := old.id;
  if new.data = old.data and new.name = old.name and new.saved_at = old.saved_at
     and new.deleted_at is not distinct from old.deleted_at then
    new.rev := old.rev; new.updated_at := old.updated_at; return new;   -- nichts geändert
  end if;
  new.rev := old.rev + 1; new.updated_at := now();
  if new.data <> old.data or new.name <> old.name then
    insert into public.item_versions (user_id, kind, id, rev, name, data, saved_at)
      values (old.user_id, old.kind, old.id, old.rev, old.name, old.data, old.saved_at);
    delete from public.item_versions v
      where v.user_id = old.user_id and v.kind = old.kind and v.id = old.id
        and v.rev not in (select w.rev from public.item_versions w
          where w.user_id = old.user_id and w.kind = old.kind and w.id = old.id order by w.rev desc limit 10);
  end if;
  return new;
end $$;
revoke all on function private.items_before() from public, anon, authenticated;
create trigger items_before before insert or update on public.items
  for each row execute function private.items_before();

alter table public.items enable row level security;
alter table public.item_versions enable row level security;
revoke all on public.items, public.item_versions from anon, authenticated;
grant select, insert, update on public.items to authenticated;
grant select on public.item_versions to authenticated;

create policy "eigene lesen" on public.items for select to authenticated using ((select auth.uid()) = user_id);
create policy "eigene anlegen" on public.items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "eigene aendern" on public.items for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "eigene Fassungen lesen" on public.item_versions for select to authenticated using ((select auth.uid()) = user_id);

-- Audio: <user_id>/<sha256>, privat; nur lesen und anlegen, nie überschreiben oder löschen
insert into storage.buckets (id, name, public, file_size_limit) values ('samples','samples',false,52428800);
create policy "eigene Samples lesen" on storage.objects for select to authenticated
  using (bucket_id = 'samples' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "eigene Samples anlegen" on storage.objects for insert to authenticated
  with check (bucket_id = 'samples' and (storage.foldername(name))[1] = (select auth.uid())::text);
