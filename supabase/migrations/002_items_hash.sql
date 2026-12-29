-- Prüfsumme des Inhalts (rechnet die App), damit der Abgleich ohne Herunterladen vergleichen kann (#127)
alter table public.items add column hash text not null default '';
