-- Papierkorb leeren (#127, entschieden 30.12.): Einträge, die seit mehr als 90 Tagen gelöscht sind, endgültig entfernen
-- (ältere Fassungen gehen per Fremdschlüssel mit). Läuft täglich als pg_cron-Job am Server; die App hat weiter kein Löschrecht.
-- Audio im Bucket bleibt liegen (Supabase erlaubt kein Löschen in storage.objects per SQL).
-- Die 90 Tage stehen auch in js/cloud.js (CLOUD_TRASH_DAYS) für die Anzeige „noch n Tage“.
create function private.trash_purge() returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.items where deleted_at is not null and deleted_at < now() - interval '90 days';
  get diagnostics n = row_count; return n;
end $$;
revoke all on function private.trash_purge() from public, anon, authenticated;
-- Zeitplan nur, wo pg_cron vorhanden ist (lokaler Rechte-Test läuft ohne)
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    execute 'create extension if not exists pg_cron';
    execute $q$select cron.schedule('papierkorb-leeren', '41 3 * * *', 'select private.trash_purge()')$q$;
  end if;
end $$;
