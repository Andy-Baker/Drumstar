-- Wach halten (#127): Supabase Free pausiert nach etwa einer Woche ohne Nutzung. Die GitHub-Action
-- .github/workflows/supabase-wach.yml ruft alle 3 Tage diese Funktion auf. Liest und ändert nichts.
create function public.ping() returns integer language sql stable security invoker set search_path = '' as $$ select 1 $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
